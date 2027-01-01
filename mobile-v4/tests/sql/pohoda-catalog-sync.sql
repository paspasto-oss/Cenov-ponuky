-- psql -v ON_ERROR_STOP=1 -d <prázdna lokálna databáza> -f tests/sql/pohoda-catalog-sync.sql   (z priečinka mobile-v4)
\set QUIET on
set client_min_messages=warning;
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
grant usage on schema auth to authenticated;
create table public.app_users(user_id uuid primary key,role text,active boolean);
grant select on public.app_users to authenticated;
insert into public.app_users values('00000000-0000-0000-0000-000000000001','admin',true),('00000000-0000-0000-0000-000000000002','user',true);
create table public.pohoda_stocks(id uuid primary key default gen_random_uuid(),fingerprint text unique,plu text,code text,ean text,name text not null,unit text,
 storage_ref text,storage_name text,image_url text,purchase_price_ex_vat numeric(12,4),sell_price_ex_vat numeric(12,4),sell_price_inc_vat numeric(12,4),
 quantity_available numeric(14,3),margin_pct numeric(10,4),active boolean not null default true,raw_payload jsonb not null default '{}',synced_at timestamptz not null default now());
grant select,insert,update,delete on public.pohoda_stocks to authenticated;
\ir ../../supabase/migrations/20261227090000_pohoda_catalog_sync.sql
insert into pohoda_stocks(fingerprint,code,name,unit,storage_ref,purchase_price_ex_vat,sell_price_ex_vat,quantity_available,image_url,synced_at) values
 ('f1','A','Alfa','ks','2',1,10,1,'a.jpg','2026-01-01'),('f2','B','Beta','ks','2',1,20,1,null,'2026-01-01'),
 ('f3','M','Viac clenení','ks','2',1,30,1,null,'2026-01-01'),('f4','OLD','Mimo POHODY','ks','2',1,40,1,null,'2026-01-01');
create table cards(j jsonb); grant all on cards to authenticated;
insert into cards select jsonb_agg(jsonb_build_object('id',i::text,'code',c,'name',n,'unit','ks','storage_ref',s,'storage_name','Predaj/'||s,'quantity',1,'buy',1,'sell',p)) from (values
 (1,'A','Alfa','242',11),(2,'B','Beta','242',20),(3,'M','Viac clenení','242',30),(4,'M','Viac clenení','243',31),(5,null,'Bez kodu','7',9),
 (6,'D','Dup','242',5),(7,'D','Dup','242',6),(8,'NEW','Nova','242',7),(9,'X','Milion','242',480030001964)) t(i,c,n,s,p);
set role authenticated;
do $$
declare r jsonb; j0 jsonb; v timestamptz;
begin
 select j into j0 from cards;
 perform set_config('app.uid','00000000-0000-0000-0000-000000000002',true);
 begin perform public.spektra_sync_quote_catalog('53690036',2026,now(),j0); raise exception 'NON_ADMIN_ALLOWED';
 exception when raise_exception then if sqlerrm='NON_ADMIN_ALLOWED' then raise; end if; end;
 perform set_config('app.uid','00000000-0000-0000-0000-000000000001',true);
 r:=public.spektra_sync_quote_catalog('53690036',2026,now()-interval '9 min',j0);
 assert r->>'status'='preview' and (r->>'prices_changed')::int=1 and (r->>'new')::int=1 and (r->>'skipped')::int=6, r::text;
 assert (select sell_price_ex_vat from public.pohoda_stocks where code='A')=10,'preview wrote data';
 r:=public.spektra_sync_quote_catalog('53690036',2026,now()-interval '8 min',j0,false);
 assert r->>'status'='published',r::text;
 assert (select sell_price_ex_vat=11 and image_url='a.jpg' and fingerprint='f1' and storage_ref='2' from public.pohoda_stocks where code='A'),'identity lost';
 assert (select synced_at='2026-01-01' from public.pohoda_stocks where code='B'),'unchanged card touched';
 assert (select count(*)=1 and min(sell_price_ex_vat)=30 from public.pohoda_stocks where code='M'),'ambiguous code guessed';
 assert (select fingerprint='pohoda-code:["NEW","242"]' from public.pohoda_stocks where code='NEW'),'new card';
 assert (select active from public.pohoda_stocks where code='OLD') and not exists(select 1 from public.pohoda_stocks where code in('D','X')),'skipped cards';
 assert public.spektra_sync_quote_catalog('53690036',2026,now()-interval '8 min',j0,false)->>'status'='already_current','replay';
 -- zmena kódu aj názvu naraz nesmie založiť druhú kartu
 r:=public.spektra_sync_quote_catalog('53690036',2026,now()-interval '7 min 30 sec',(select jsonb_agg(case when e->>'id'='8' then e||'{"code":"NEW2","name":"Premenovana"}' else e end) from jsonb_array_elements(j0) e),false);
 assert (r->>'new')::int=0 and (select count(*)=1 from public.pohoda_stocks where pohoda_card_id='8' and code='NEW2' and name='Premenovana')
   and not exists(select 1 from public.pohoda_stocks where code='NEW'),'rename duplicated the card';
 perform public.spektra_sync_quote_catalog('53690036',2026,now()-interval '7 min 20 sec',j0,false);
 select max(synced_at) into v from public.pohoda_stocks;
 -- iná karta s rovnakým ID v novom roku nesmie prepísať cenu pôvodnej
 r:=public.spektra_sync_quote_catalog('53690036',2027,now()-interval '7 min',(select jsonb_agg(case when e->>'id'='1' then e||'{"id":"2"}' when e->>'id'='2' then e||'{"id":"1"}' else e end) from jsonb_array_elements(j0) e),false);
 assert r->>'status'='published' and (r->>'prices_changed')::int=0,r::text;
 assert (select pohoda_card_id='2' from public.pohoda_stocks where code='A'),'relink';
 assert (select max(synced_at)=v from public.pohoda_stocks),'relink forced a reload';
 assert public.spektra_sync_quote_catalog('53690036',2026,now(),j0,false)->>'status'='blocked','older year';
 assert public.spektra_sync_quote_catalog('53690036',2027,now(),jsonb_build_array(j0->0),false)->>'status'='blocked','partial export';
end $$;
reset role;
\echo pohoda-catalog-sync: OK

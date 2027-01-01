-- Automatický prenos cenníka z POHODY do katalógu Cenových ponúk (pohoda_stocks).
-- Volá ho Sync.ps1 zo Spektra-Servis. Ponuky ani obhliadky funkcia nemení.
begin;

do $$ begin
  if not has_database_privilege('authenticated',current_database(),'TEMP') then
    raise exception 'Rola authenticated nemá právo TEMP; funkcia by nefungovala.';
  end if;
end $$;

-- Samostatný stĺpec: existujúci pohoda_stock_id používa párovanie v aplikácii.
alter table public.pohoda_stocks add column if not exists pohoda_card_id text;
create unique index if not exists idx_stocks_pohoda_card_id
  on public.pohoda_stocks(pohoda_card_id) where pohoda_card_id is not null;

create table if not exists public.pohoda_catalog_sync (
  singleton boolean primary key default true check (singleton),
  accounting_year integer not null,
  exported_at timestamptz not null,
  received_at timestamptz not null default now(),
  card_count integer not null check (card_count > 0),
  summary jsonb not null default '{}'::jsonb,
  updated_by uuid not null
);
alter table public.pohoda_catalog_sync enable row level security;
revoke all on public.pohoda_catalog_sync from anon;
grant select,insert,update on public.pohoda_catalog_sync to authenticated;
drop policy if exists catalog_sync_read on public.pohoda_catalog_sync;
create policy catalog_sync_read on public.pohoda_catalog_sync for select to authenticated
  using (exists(select 1 from public.app_users where user_id=(select auth.uid()) and active));
drop policy if exists catalog_sync_admin on public.pohoda_catalog_sync;
create policy catalog_sync_admin on public.pohoda_catalog_sync for all to authenticated
  using (exists(select 1 from public.app_users where user_id=(select auth.uid()) and active and role='admin'))
  with check (exists(select 1 from public.app_users where user_id=(select auth.uid()) and active and role='admin'));

create or replace function public.spektra_sync_quote_catalog(
  p_company text, p_year integer, p_exported_at timestamptz, p_rows jsonb, p_dry_run boolean default true
) returns jsonb language plpgsql security invoker
set search_path='' set statement_timeout='60s' as $$
declare
  n integer; app_active integer; stamp timestamptz; result jsonb; issues jsonb; samples jsonb;
  previous public.pohoda_catalog_sync%rowtype;
  c_new integer; c_price integer; c_qty integer; c_meta integer; c_off integer; c_back integer;
  c_lost integer; had_sell integer; had_buy integer; lost_buy integer; c_issue integer; c_unlinked integer;
begin
  if not exists(select 1 from public.app_users where user_id=auth.uid() and active and role='admin') then
    raise exception 'Only an active administrator may synchronize'; end if;
  if p_company is distinct from '53690036' or p_year is null or p_year not between 2026 and 2100 then
    raise exception 'Wrong company or accounting year'; end if;
  if p_exported_at is null or p_exported_at>now()+interval '10 minutes' or p_exported_at<now()-interval '7 days' then
    raise exception 'Invalid export time'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Expected array'; end if;
  n:=jsonb_array_length(p_rows);
  if n<1 or n>100000 then raise exception 'Invalid card count'; end if;

  perform pg_advisory_xact_lock(53690036,2);
  select * into previous from public.pohoda_catalog_sync where singleton;
  if previous.accounting_year>p_year then
    return jsonb_build_object('status','blocked','reason','Export je zo staršieho účtovného roka než posledný prenos.'); end if;
  if not p_dry_run and previous.exported_at>=p_exported_at then
    return jsonb_build_object('status','already_current','count',previous.card_count); end if;
  select count(*) into app_active from public.pohoda_stocks where active;
  if n<greatest(coalesce(previous.card_count,0),app_active)*0.9 then
    return jsonb_build_object('status','blocked','reason',format('Export má iba %s kariet, aplikácia %s. Ceny sa nezmenili.',n,greatest(coalesce(previous.card_count,0),app_active))); end if;

  drop table if exists pg_temp.cat_in;
  create temp table cat_in on commit drop as
  select r.id, nullif(btrim(r.code),'') as code, nullif(btrim(r.plu),'') as plu, nullif(btrim(r.ean),'') as ean,
    btrim(r.name) as name, nullif(btrim(r.unit),'') as unit,
    nullif(btrim(r.storage_ref),'') as storage_ref, nullif(btrim(r.storage_name),'') as storage_name,
    round(r.quantity,3) as qty, round(r.buy,4) as buy, round(r.sell,4) as sell,
    null::uuid as target, null::text as issue, false as folded
  from jsonb_to_recordset(p_rows) as r(id text,code text,plu text,ean text,name text,unit text,
    storage_ref text,storage_name text,quantity numeric,buy numeric,sell numeric);
  if exists(select 1 from pg_temp.cat_in where id is null or id !~ '^[0-9]{1,20}$' or coalesce(name,'')='' or length(name)>2000
      or buy<0 or sell<0) then raise exception 'Invalid card'; end if;
  create unique index on pg_temp.cat_in(id); -- duplicitné ID ukončí celý prenos
  create index on pg_temp.cat_in(code);

  -- Bez kódu alebo rovnaký kód v tom istom členení s inou cenou: karta sa preskočí.
  update pg_temp.cat_in set issue='no_code' where code is null;
  update pg_temp.cat_in set issue='bad_price' where issue is null and (buy>=1000000 or sell>=1000000 or abs(qty)>=100000000);
  update pg_temp.cat_in c set issue='duplicate' from (
    select code,storage_ref from pg_temp.cat_in where code is not null and issue is null group by code,storage_ref
    having count(*)>1 and (count(distinct buy)>1 or count(distinct sell)>1 or count(distinct qty)>1 or count(distinct unit)>1)
  ) d where c.code=d.code and c.storage_ref is not distinct from d.storage_ref;
  -- Úplne zhodné duplicity sa berú ako jedna karta.
  update pg_temp.cat_in c set folded=true where c.issue is null and exists(
    select 1 from pg_temp.cat_in o where o.issue is null and o.code=c.code
      and o.storage_ref is not distinct from c.storage_ref and o.id::numeric<c.id::numeric);
  analyze pg_temp.cat_in;

  drop table if exists pg_temp.cat_app;
  create temp table cat_app on commit drop as
  select id,pohoda_card_id,nullif(btrim(code),'') as code,nullif(btrim(plu),'') as plu,name,nullif(btrim(storage_ref),'') as storage_ref,
    active,false as taken from public.pohoda_stocks;
  create index on pg_temp.cat_app(code); create index on pg_temp.cat_app(pohoda_card_id);
  analyze pg_temp.cat_app;

  -- 1. známe ID karty. V tom istom roku stačí ID (kód aj názov sa mohli zmeniť naraz). Po zmene roka musí
  -- sedieť kód alebo názov, aby prípadné prečíslovanie nepriradilo cudziu cenu.
  update pg_temp.cat_in c set target=a.id from pg_temp.cat_app a
    where c.issue is null and not c.folded and a.pohoda_card_id=c.id
      and (previous.accounting_year=p_year or a.code=c.code or a.name=c.name);
  update pg_temp.cat_app a set taken=true from pg_temp.cat_in c where c.target=a.id;
  -- 2. kód a členenie skladu
  update pg_temp.cat_in c set target=m.id from (
    select code,storage_ref,(array_agg(id order by active desc))[1] as id from pg_temp.cat_app
    where not taken and code is not null and storage_ref is not null
    group by code,storage_ref having count(*)=1 or count(*) filter(where active)=1
  ) m where c.target is null and c.issue is null and not c.folded and m.code=c.code and m.storage_ref=c.storage_ref;
  update pg_temp.cat_app a set taken=true from pg_temp.cat_in c where c.target=a.id and not a.taken;
  -- 2b. kód a PLU
  update pg_temp.cat_in c set target=m.id from (
    select code,plu,(array_agg(id order by active desc))[1] as id from pg_temp.cat_app
    where not taken and code is not null and plu is not null
    group by code,plu having count(*)=1 or count(*) filter(where active)=1
  ) m where c.target is null and c.issue is null and not c.folded and m.code=c.code and m.plu=c.plu
    and not exists(select 1 from pg_temp.cat_in o where o.code=c.code and o.plu=c.plu and o.id<>c.id and not o.folded);
  update pg_temp.cat_app a set taken=true from pg_temp.cat_in c where c.target=a.id and not a.taken;
  -- 3. kód jedinečný v POHODE aj v aplikácii (karta zmenila členenie)
  update pg_temp.cat_in c set target=m.id from (
    select code,(array_agg(id order by active desc))[1] as id from pg_temp.cat_app
    where code is not null group by code having (count(*)=1 or count(*) filter(where active)=1) and not bool_or(taken)
  ) m where c.target is null and c.issue is null and not c.folded and m.code=c.code
    and not exists(select 1 from pg_temp.cat_in o where o.code=c.code and o.id<>c.id and not o.folded);
  update pg_temp.cat_app a set taken=true from pg_temp.cat_in c where c.target=a.id and not a.taken;
  -- Kód je v POHODE vo viacerých členeniach a aplikácia už záznam s týmto kódom má: nehádaj, ktorá karta
  -- to je, a nezakladaj druhý. Šablóny hľadajú podľa kódu a dva záznamy by nevedeli rozlíšiť.
  update pg_temp.cat_in c set issue='ambiguous' where c.target is null and c.issue is null and not c.folded
    and exists(select 1 from pg_temp.cat_app a where a.code=c.code and a.active);

  create index on pg_temp.cat_in(target); analyze pg_temp.cat_in;
  drop table if exists pg_temp.cat_diff;
  create temp table cat_diff on commit drop as
  select c.id as card_id,s.id as target,s.active,s.sell_price_ex_vat as old_sell,s.purchase_price_ex_vat as old_buy,
    (s.sell_price_ex_vat is distinct from c.sell) as sell_ch,(s.purchase_price_ex_vat is distinct from c.buy) as buy_ch,
    (s.quantity_available is distinct from c.qty) as qty_ch,
    ((s.code,s.plu,s.ean,s.name,s.unit) is distinct from
     (c.code,coalesce(c.plu,s.plu),coalesce(c.ean,s.ean),c.name,c.unit)) as meta_ch,
    (s.pohoda_card_id is distinct from c.id) as link_ch
  from pg_temp.cat_in c join public.pohoda_stocks s on s.id=c.target;
  create unique index on pg_temp.cat_diff(card_id); create unique index on pg_temp.cat_diff(target); analyze pg_temp.cat_diff;

  select count(*) filter(where sell_ch or buy_ch),count(*) filter(where qty_ch),count(*) filter(where meta_ch),
    count(*) filter(where not active),count(*) filter(where old_sell>0),count(*) filter(where old_buy>0),
    count(*) filter(where old_sell>0 and coalesce(c.sell,0)=0),count(*) filter(where old_buy>0 and coalesce(c.buy,0)=0)
  into c_price,c_qty,c_meta,c_back,had_sell,had_buy,c_lost,lost_buy
  from pg_temp.cat_diff d join pg_temp.cat_in c on c.id=d.card_id;
  -- Používateľ POHODY bez práva na ceny posiela karty bez cien.
  if had_sell>=20 and c_lost>had_sell*0.1 or had_buy>=20 and lost_buy>had_buy*0.1 then
    return jsonb_build_object('status','blocked','reason',format('V exporte chýba %s predajných a %s nákupných cien, ktoré aplikácia má. Overte práva používateľa POHODY na ceny. Ceny sa nezmenili.',c_lost,lost_buy)); end if;

  select count(*) into c_new from pg_temp.cat_in where target is null and issue is null and not folded;
  select count(*) into c_issue from pg_temp.cat_in where issue is not null;
  -- Deaktivujú sa len karty, ktoré táto synchronizácia už poznala a v POHODE už nie sú.
  select count(*) into c_off from public.pohoda_stocks s where s.active and s.pohoda_card_id is not null
    and not exists(select 1 from pg_temp.cat_in c where c.id=s.pohoda_card_id)
    and not exists(select 1 from pg_temp.cat_in c where c.target=s.id);
  select count(*) into c_unlinked from pg_temp.cat_app a where a.active and not a.taken and a.pohoda_card_id is null
    and not exists(select 1 from pg_temp.cat_in c where c.code=a.code);
  select coalesce(jsonb_agg(x order by x.issue,x.code,x.id),'[]'::jsonb) into issues from
    (select id,issue,code,plu,name,sell from pg_temp.cat_in where issue is not null order by issue,code,id limit 500) x;
  select coalesce(jsonb_agg(x),'[]'::jsonb) into samples from (
    select c.code,c.name,d.old_sell,c.sell,d.old_buy,c.buy from pg_temp.cat_diff d join pg_temp.cat_in c on c.id=d.card_id
    where d.sell_ch or d.buy_ch order by abs(coalesce(c.sell,0)-coalesce(d.old_sell,0)) desc,c.id limit 20) x;
  result:=jsonb_build_object('count',n,'new',c_new,'prices_changed',c_price,'quantities_changed',c_qty,'details_changed',c_meta,
    'reactivated',c_back,'deactivated',c_off,'prices_lost',c_lost,'skipped',c_issue,'not_in_pohoda',c_unlinked,
    'price_samples',samples,'issues',issues);
  if p_dry_run then return jsonb_build_object('status','preview')||result; end if;

  -- synced_at je verzia pre telefóny: mení sa len na zmenených kartách a nikdy neklesá.
  select greatest(clock_timestamp(),max(synced_at)+interval '1 millisecond') into stamp from public.pohoda_stocks;
  -- Uvoľni ID, ktoré teraz patrí inej karte (jedinečný index).
  update public.pohoda_stocks s set pohoda_card_id=null where s.pohoda_card_id is not null and exists(
    select 1 from pg_temp.cat_in c where c.id=s.pohoda_card_id and c.issue is null and not c.folded and c.target is distinct from s.id);
  update public.pohoda_stocks s set pohoda_card_id=null from pg_temp.cat_diff d where d.target=s.id and d.link_ch and s.pohoda_card_id is not null;
  update public.pohoda_stocks s set pohoda_card_id=d.card_id from pg_temp.cat_diff d where d.target=s.id and d.link_ch;
  -- storage_ref ostáva: uložené ponuky a zostavy podľa neho hľadajú materiál (Excel a XML ho značia inak).
  update public.pohoda_stocks s set code=c.code,plu=coalesce(c.plu,s.plu),ean=coalesce(c.ean,s.ean),name=c.name,unit=c.unit,
    quantity_available=c.qty,
    purchase_price_ex_vat=c.buy,sell_price_ex_vat=c.sell,
    sell_price_inc_vat=case when d.sell_ch then null else s.sell_price_inc_vat end,
    margin_pct=case when d.sell_ch or d.buy_ch then null else s.margin_pct end,
    active=true,synced_at=stamp
  from pg_temp.cat_in c join pg_temp.cat_diff d on d.card_id=c.id
  where s.id=d.target and (d.sell_ch or d.buy_ch or d.qty_ch or d.meta_ch or not d.active);
  insert into public.pohoda_stocks(pohoda_card_id,fingerprint,code,plu,ean,name,unit,storage_ref,storage_name,
    quantity_available,purchase_price_ex_vat,sell_price_ex_vat,active,raw_payload,synced_at)
  select c.id,case when exists(select 1 from public.pohoda_stocks s where s.fingerprint=f.fp) then 'pohoda-id:'||c.id else f.fp end,
    c.code,c.plu,c.ean,c.name,c.unit,c.storage_ref,c.storage_name,c.qty,c.buy,c.sell,true,'{"source_format":"pohoda_sync"}'::jsonb,stamp
  from pg_temp.cat_in c cross join lateral (select 'pohoda-code:['||to_json(c.code)::text||','||to_json(coalesce(c.storage_ref,c.storage_name,''))::text||']' as fp) f
  where c.target is null and c.issue is null and not c.folded;
  update public.pohoda_stocks s set active=false,synced_at=stamp where s.active and s.pohoda_card_id is not null
    and not exists(select 1 from pg_temp.cat_in c where c.id=s.pohoda_card_id)
    and not exists(select 1 from pg_temp.cat_in c where c.target=s.id);

  insert into public.pohoda_catalog_sync(singleton,accounting_year,exported_at,card_count,summary,updated_by)
  values(true,p_year,p_exported_at,n,result,auth.uid())
  on conflict(singleton) do update set accounting_year=excluded.accounting_year,exported_at=excluded.exported_at,
    received_at=now(),card_count=excluded.card_count,summary=excluded.summary,updated_by=excluded.updated_by;
  return jsonb_build_object('status','published')||result;
end $$;
revoke all on function public.spektra_sync_quote_catalog(text,integer,timestamptz,jsonb,boolean) from public,anon;
grant execute on function public.spektra_sync_quote_catalog(text,integer,timestamptz,jsonb,boolean) to authenticated;

commit;

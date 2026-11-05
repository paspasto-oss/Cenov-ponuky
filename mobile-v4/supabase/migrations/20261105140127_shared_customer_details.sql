-- Preserve complete shared contacts and make retries idempotent. Existing RLS and grants remain unchanged.
create or replace function spektra_private.resolve_customer(
  payload jsonb, requested_id uuid, actor uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
  result uuid;
  previous public.customers%rowtype;
  merged public.customers%rowtype;
  contact_name text:=nullif(btrim(payload->>'name'),'');
  name_key text:=spektra_private.contact_fold(payload->>'name');
  phone_key text:=spektra_private.contact_phone(payload->>'phone');
  email_key text:=lower(btrim(coalesce(payload->>'email','')));
  address_key text:=spektra_private.contact_fold(payload->>'address');
begin
  if contact_name is null then
    raise exception using errcode='22023',message='Chýba meno alebo názov zákazníka.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(
    'customer:'||name_key,0));

  if requested_id is not null then
    select id into result from public.customers where id=requested_id for update;
  end if;
  if result is null then
    select id into result
    from public.customers c
    where not c.archived
      and spektra_private.contact_fold(coalesce(c.name,c.company))=name_key
      and (
        (length(phone_key)>=7 and spektra_private.contact_phone(c.phone)=phone_key)
        or (position('@' in email_key)>1 and lower(btrim(coalesce(c.email,'')))=email_key)
        or (phone_key='' and email_key='' and spektra_private.contact_phone(c.phone)=''
            and lower(btrim(coalesce(c.email,'')))='' and address_key<>''
            and spektra_private.contact_fold(c.address)=address_key)
      )
    order by c.created_at,c.id limit 1 for update;
  end if;

  if result is null then
    insert into public.customers(name,company,ico,dic,ic_dph,phone,email,address,street,city,notes,created_by,updated_by,source_app)
    values(contact_name,nullif(btrim(payload->>'company'),''),nullif(btrim(payload->>'ico'),''),
      nullif(btrim(payload->>'dic'),''),nullif(btrim(payload->>'ic_dph'),''),
      nullif(btrim(payload->>'phone'),''),nullif(lower(btrim(payload->>'email')),''),
      nullif(btrim(payload->>'address'),''),nullif(btrim(payload->>'street'),''),nullif(btrim(payload->>'city'),''),
      nullif(btrim(coalesce(payload->>'note',payload->>'notes')),''),
      actor,actor,coalesce(nullif(payload->>'source_app',''),'ponuky'))
    returning id into result;
  else
    select * into previous from public.customers where id=result for update;
    merged:=previous;
    merged.name:=contact_name;
    merged.company:=coalesce(nullif(btrim(payload->>'company'),''),previous.company);
    merged.ico:=coalesce(nullif(btrim(payload->>'ico'),''),previous.ico);
    merged.dic:=coalesce(nullif(btrim(payload->>'dic'),''),previous.dic);
    merged.ic_dph:=coalesce(nullif(btrim(payload->>'ic_dph'),''),previous.ic_dph);
    merged.phone:=coalesce(nullif(btrim(payload->>'phone'),''),previous.phone);
    merged.email:=coalesce(nullif(lower(btrim(payload->>'email')),''),previous.email);
    merged.address:=coalesce(nullif(btrim(payload->>'address'),''),previous.address);
    merged.notes:=coalesce(nullif(btrim(coalesce(payload->>'note',payload->>'notes')),''),previous.notes);
    merged.archived:=false;
    -- A changed full address invalidates old split address fields. RS2 must not
    -- prefer a stale street/city over the latest address saved by another agenda.
    if merged.address is distinct from previous.address then
      merged.street:=nullif(btrim(payload->>'street'),'');
      merged.city:=nullif(btrim(payload->>'city'),'');
    else
      merged.street:=coalesce(nullif(btrim(payload->>'street'),''),previous.street);
      merged.city:=coalesce(nullif(btrim(payload->>'city'),''),previous.city);
    end if;
    -- Retries and unchanged quote saves do not manufacture contact revisions.
    if merged is distinct from previous then
      update public.customers set name=merged.name,company=merged.company,ico=merged.ico,dic=merged.dic,
        ic_dph=merged.ic_dph,phone=merged.phone,email=merged.email,address=merged.address,
        street=merged.street,city=merged.city,notes=merged.notes,archived=merged.archived,
        updated_by=actor,updated_at=clock_timestamp(),source_app=coalesce(nullif(payload->>'source_app',''),source_app)
      where id=result;
    end if;
  end if;
  return result;
end $$;
notify pgrst,'reload schema';

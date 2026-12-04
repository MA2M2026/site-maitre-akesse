begin;
alter table public.assistant_whatsapp_reglage
  add column if not exists whatsapp_public boolean not null default false;
grant select (whatsapp_public) on public.assistant_whatsapp_reglage to service_role;

create or replace function public.assistant_whatsapp_public_etat()
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode='42501';
  end if;
  return (select whatsapp_public from public.assistant_whatsapp_reglage where unique_ligne);
end;
$$;
revoke all on function public.assistant_whatsapp_public_etat() from public,anon,authenticated;
grant execute on function public.assistant_whatsapp_public_etat() to authenticated;
commit;

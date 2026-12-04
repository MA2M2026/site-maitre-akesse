begin;

create table if not exists public.assistant_whatsapp_attente (
  session_id text primary key references public.assistant_whatsapp_reprises(session_id) on delete cascade,
  message_id text not null references public.assistant_whatsapp_receptions(message_id) on delete cascade,
  expediteur text not null check (expediteur ~ '^[1-9][0-9]{7,14}$'),
  texte text not null,
  media_id text check (media_id ~ '^[0-9]{5,30}$'),
  recu_le timestamptz not null,
  bail uuid,
  bail_expire_le timestamptz
);
alter table public.assistant_whatsapp_attente enable row level security;
revoke all on public.assistant_whatsapp_attente from public, anon, authenticated;
grant select, delete on public.assistant_whatsapp_attente to service_role;

create table if not exists public.assistant_whatsapp_reglage (
  unique_ligne boolean primary key default true check (unique_ligne),
  whatsapp_actif boolean not null default true,
  site_actif boolean not null default true,
  minutes integer not null default 10 check (minutes between 1 and 120),
  cle_reveil text not null default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
);
alter table public.assistant_whatsapp_reglage enable row level security;
revoke all on public.assistant_whatsapp_reglage from public, anon, authenticated;
insert into public.assistant_whatsapp_reglage default values on conflict do nothing;

create or replace function public.assistant_regler_disponibilite(
  p_site boolean default null, p_whatsapp boolean default null
) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode='42501';
  end if;
  if p_site is not null or p_whatsapp is not null then
    update public.assistant_whatsapp_reglage
    set site_actif=coalesce(p_site,site_actif), whatsapp_actif=coalesce(p_whatsapp,whatsapp_actif)
    where unique_ligne;
  end if;
  return (select jsonb_build_object('site',site_actif,'whatsapp',whatsapp_actif)
    from public.assistant_whatsapp_reglage where unique_ligne);
end;
$$;
revoke all on function public.assistant_regler_disponibilite(boolean,boolean) from public, anon, authenticated;
grant execute on function public.assistant_regler_disponibilite(boolean,boolean) to authenticated;
grant select (whatsapp_actif,site_actif) on public.assistant_whatsapp_reglage to service_role;

create or replace function public.assistant_whatsapp_delai(p_minutes integer default null)
returns integer language plpgsql security definer set search_path = '' as $$
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode = '42501';
  end if;
  if p_minutes is not null then
    update public.assistant_whatsapp_reglage set minutes=p_minutes where unique_ligne;
  end if;
  return (select minutes from public.assistant_whatsapp_reglage where unique_ligne);
end;
$$;
revoke all on function public.assistant_whatsapp_delai(integer) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_delai(integer) to authenticated;

create or replace function public.assistant_whatsapp_mettre_en_attente(
  p_session text, p_message text, p_expediteur text, p_texte text, p_recu timestamptz, p_media_id text default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assistant_conversations(session_id,role,contenu,cree_le)
  values (p_session,'user',p_texte,p_recu);

  insert into public.assistant_whatsapp_attente(session_id,message_id,expediteur,texte,recu_le,media_id)
  values (p_session,p_message,p_expediteur,p_texte,p_recu,p_media_id)
  on conflict (session_id) do update set message_id=excluded.message_id,expediteur=excluded.expediteur,
    texte=excluded.texte,recu_le=excluded.recu_le,media_id=excluded.media_id,bail=null,bail_expire_le=null
  where assistant_whatsapp_attente.recu_le <= excluded.recu_le;
end;
$$;
revoke all on function public.assistant_whatsapp_mettre_en_attente(text,text,text,text,timestamptz,text) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_mettre_en_attente(text,text,text,text,timestamptz,text) to service_role;

create or replace view public.assistant_whatsapp_attente_due with (security_invoker=true) as
select a.session_id
from public.assistant_whatsapp_attente a
join public.assistant_whatsapp_reprises r using (session_id)
cross join public.assistant_whatsapp_reglage g
where g.whatsapp_actif and not (r.pause and r.origine='administration')
  and greatest(a.recu_le,r.modifie_le) + make_interval(mins => g.minutes) <= clock_timestamp()
  and a.recu_le > clock_timestamp() - interval '23 hours'
  and (a.bail_expire_le is null or a.bail_expire_le <= clock_timestamp());
revoke all on public.assistant_whatsapp_attente_due from public, anon, authenticated;

create or replace function public.assistant_whatsapp_attente_prendre(p_cle text)
returns setof public.assistant_whatsapp_attente language sql security definer set search_path = '' as $$
  with candidat as (
    select a.session_id from public.assistant_whatsapp_attente a
    join public.assistant_whatsapp_attente_due d using (session_id)
    where exists (select 1 from public.assistant_whatsapp_reglage where cle_reveil=p_cle)
    order by a.recu_le limit 1 for update of a skip locked
  )
  update public.assistant_whatsapp_attente a
  set bail=gen_random_uuid(),bail_expire_le=clock_timestamp()+interval '90 seconds'
  from candidat c where a.session_id=c.session_id returning a.*;
$$;
revoke all on function public.assistant_whatsapp_attente_prendre(text) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_attente_prendre(text) to service_role;

create or replace function public.assistant_whatsapp_attente_terminer(
  p_session text, p_bail uuid, p_revision timestamptz
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.assistant_whatsapp_reprises
  where session_id=p_session and modifie_le=p_revision
    and not (pause and origine='administration')
  for update;
  if not found then return false; end if;
  delete from public.assistant_whatsapp_attente
  where session_id=p_session and bail=p_bail and bail_expire_le > clock_timestamp();
  return found;
end;
$$;
revoke all on function public.assistant_whatsapp_attente_terminer(text, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_attente_terminer(text, uuid, timestamptz) to service_role;

create or replace function public.assistant_whatsapp_reveil()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.assistant_whatsapp_attente where recu_le <= clock_timestamp() - interval '23 hours';
  if exists (select 1 from public.assistant_whatsapp_attente_due) then
    perform net.http_post(
      url := 'https://www.maitreakessemodelmanagement.com/api/whatsapp-assistant?tache=reprise',
      headers := jsonb_build_object('x-ma2m-reveil',(select cle_reveil from public.assistant_whatsapp_reglage where unique_ligne)),
      timeout_milliseconds := 40000
    );
  end if;
end;
$$;
revoke all on function public.assistant_whatsapp_reveil() from public, anon, authenticated;
select cron.schedule('ma2m-assistant-reprise', '* * * * *', 'select public.assistant_whatsapp_reveil()');

commit;

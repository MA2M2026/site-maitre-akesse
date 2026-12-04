begin;

create table if not exists public.assistant_site_relais (
  session_id text primary key check (session_id ~ '^ma2m_[0-9]+_[a-f0-9]{32}$'),
  empreinte text not null,
  pause boolean not null default false,
  intervention_le timestamptz,
  prochain_message uuid references public.assistant_conversations(id) on delete set null,
  bail uuid,
  bail_expire_le timestamptz,
  revision uuid not null default gen_random_uuid()
);
alter table public.assistant_site_relais enable row level security;
revoke all on public.assistant_site_relais from public, anon, authenticated;

create or replace function public.assistant_site_etat(p_session text, p_empreinte text, p_creer boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare etat jsonb;
begin
  if p_creer then
    insert into public.assistant_site_relais(session_id,empreinte) values(p_session,p_empreinte)
      on conflict do nothing;
  end if;
  select jsonb_build_object('pause',pause or prochain_message is not null or
    coalesce(intervention_le + make_interval(mins => (select minutes from public.assistant_whatsapp_reglage where unique_ligne)) > clock_timestamp(),false),
    'revision',revision,'permanente',pause,'temporaire',intervention_le is not null) into etat
  from public.assistant_site_relais where session_id=p_session and empreinte=p_empreinte;
  return etat;
end;
$$;
revoke all on function public.assistant_site_etat(text,text,boolean) from public, anon, authenticated;
grant execute on function public.assistant_site_etat(text,text,boolean) to service_role;

create or replace function public.assistant_site_messages_equipe(p_session text, p_empreinte text, p_apres uuid)
returns table(id uuid, contenu text, origine text) language sql security definer set search_path='' as $$
  select c.id,c.contenu,c.origine from public.assistant_conversations c
  join public.assistant_site_relais r using (session_id)
  where r.session_id=p_session and r.empreinte=p_empreinte
    and c.origine in ('equipe_site','assistant_site_differe')
    and (p_apres is null or (c.cree_le,c.id) > (select cle.cree_le,cle.id
      from public.assistant_conversations cle where cle.session_id=p_session and cle.id=p_apres))
  order by c.cree_le,c.id limit 30;
$$;
revoke all on function public.assistant_site_messages_equipe(text,text,uuid) from public, anon, authenticated;
grant execute on function public.assistant_site_messages_equipe(text,text,uuid) to service_role;

create or replace function public.assistant_site_historique(p_session text, p_empreinte text)
returns table(role text, contenu text, origine text)
language sql security definer set search_path='' as $$
  select derniers.role,derniers.contenu,derniers.origine from (
    select c.role,c.contenu,c.origine,c.cree_le,c.id from public.assistant_conversations c
    join public.assistant_site_relais r using (session_id)
    where r.session_id=p_session and r.empreinte=p_empreinte
    order by c.cree_le desc,c.id desc limit 12
  ) derniers order by derniers.cree_le,derniers.id;
$$;
revoke all on function public.assistant_site_historique(text,text) from public, anon, authenticated;
grant execute on function public.assistant_site_historique(text,text) to service_role;

create or replace function public.assistant_site_equipe(p_session text, p_pause boolean default null, p_texte text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare etat jsonb;
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode='42501';
  end if;
  if p_texte is not null then
    if char_length(btrim(p_texte)) not between 1 and 8000 then raise exception 'Message invalide'; end if;
    update public.assistant_site_relais set intervention_le=clock_timestamp(),revision=gen_random_uuid(),bail=null,bail_expire_le=null where session_id=p_session;
    if not found then raise exception 'Discussion indisponible'; end if;
    insert into public.assistant_conversations(session_id,role,contenu,cree_le,origine)
    values(p_session,'model',btrim(p_texte),clock_timestamp(),'equipe_site');
  elsif p_pause is not null then
    update public.assistant_site_relais set pause=p_pause,revision=gen_random_uuid(),intervention_le=null,prochain_message=null,bail=null,bail_expire_le=null where session_id=p_session;
  end if;
  select jsonb_build_object('pause',pause or prochain_message is not null or
    coalesce(intervention_le + make_interval(mins => (select minutes from public.assistant_whatsapp_reglage where unique_ligne)) > clock_timestamp(),false),
    'permanente',pause) into etat from public.assistant_site_relais where session_id=p_session;
  return etat;
end;
$$;
revoke all on function public.assistant_site_equipe(text,boolean,text) from public, anon, authenticated;
grant execute on function public.assistant_site_equipe(text,boolean,text) to authenticated;

create or replace function public.assistant_site_enregistrer_attente(p_session text,p_empreinte text,p_texte text)
returns void language plpgsql security definer set search_path='' as $$
declare message uuid;
begin
  perform 1 from public.assistant_site_relais where session_id=p_session and empreinte=p_empreinte for update;
  if not found then raise exception 'Session invalide' using errcode='42501'; end if;
  insert into public.assistant_conversations(session_id,role,contenu,cree_le)
    values(p_session,'user',left(p_texte,8000),clock_timestamp()) returning id into message;
  update public.assistant_site_relais set prochain_message=message,bail=null,bail_expire_le=null
  where session_id=p_session and intervention_le is not null and not pause;
end;
$$;
revoke all on function public.assistant_site_enregistrer_attente(text,text,text) from public,anon,authenticated;
grant execute on function public.assistant_site_enregistrer_attente(text,text,text) to service_role;

create or replace view public.assistant_site_attente_due with (security_invoker=true) as
select r.session_id from public.assistant_site_relais r
join public.assistant_conversations c on c.id=r.prochain_message and c.session_id=r.session_id
cross join public.assistant_whatsapp_reglage g
where g.site_actif and c.cree_le > clock_timestamp() - interval '24 hours' and not r.pause and r.intervention_le is not null
  and (r.bail_expire_le is null or r.bail_expire_le<=clock_timestamp())
  and greatest(r.intervention_le,c.cree_le)+make_interval(mins=>g.minutes)<=clock_timestamp();
revoke all on public.assistant_site_attente_due from public,anon,authenticated;

create or replace function public.assistant_site_attente_prendre(p_cle text)
returns jsonb language sql security definer set search_path='' as $$
  with candidat as (
    select r.session_id from public.assistant_site_relais r join public.assistant_site_attente_due d using(session_id)
    where exists(select 1 from public.assistant_whatsapp_reglage where cle_reveil=p_cle)
    order by r.intervention_le limit 1 for update of r skip locked
  ), pris as (
    update public.assistant_site_relais r set bail=gen_random_uuid(),bail_expire_le=clock_timestamp()+interval '90 seconds'
    from candidat where r.session_id=candidat.session_id
    returning r.session_id,r.prochain_message,r.bail,r.revision
  )
  select jsonb_build_object('session',p.session_id,'bail',p.bail,'revision',p.revision,'question',c.contenu,
    'historique',coalesce((select jsonb_agg(to_jsonb(h) order by h.cree_le,h.id) from (
      select a.id,a.role,a.contenu,a.origine,a.cree_le from public.assistant_conversations a
      where a.session_id=p.session_id and a.id<>p.prochain_message order by a.cree_le desc,a.id desc limit 16
    ) h),'[]'::jsonb))
  from pris p join public.assistant_conversations c on c.id=p.prochain_message;
$$;
revoke all on function public.assistant_site_attente_prendre(text) from public,anon,authenticated;
grant execute on function public.assistant_site_attente_prendre(text) to service_role;

create or replace function public.assistant_site_attente_terminer(p_session text,p_bail uuid,p_revision uuid,p_reponse text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  update public.assistant_site_relais
  set prochain_message=null,bail=null,bail_expire_le=null,intervention_le=null,revision=gen_random_uuid()
  where session_id=p_session and bail=p_bail and revision=p_revision and bail_expire_le>clock_timestamp()
    and not pause and (select site_actif from public.assistant_whatsapp_reglage where unique_ligne);
  if not found then return false; end if;
  if p_reponse is not null then
    insert into public.assistant_conversations(session_id,role,contenu,cree_le,origine)
    values(p_session,'model',left(p_reponse,8000),clock_timestamp(),'assistant_site_differe');
  end if;
  return true;
end;
$$;
revoke all on function public.assistant_site_attente_terminer(text,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.assistant_site_attente_terminer(text,uuid,uuid,text) to service_role;

create or replace function public.assistant_site_reveil()
returns void language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.assistant_site_attente_due) then
    perform net.http_post(
      url := 'https://www.maitreakessemodelmanagement.com/api/chat?tache=reprise_site',
      headers := jsonb_build_object('x-ma2m-reveil',(select cle_reveil from public.assistant_whatsapp_reglage where unique_ligne)),
      timeout_milliseconds := 40000
    );
  end if;
end;
$$;
revoke all on function public.assistant_site_reveil() from public,anon,authenticated;
select cron.schedule('ma2m-assistant-reprise-site','* * * * *','select public.assistant_site_reveil()');

commit;

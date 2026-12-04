begin;

create table if not exists public.assistant_liaisons_canaux (
  session_site text primary key references public.assistant_site_relais(session_id) on delete cascade,
  empreinte_code text unique,
  expire_le timestamptz not null,
  session_whatsapp text check (session_whatsapp ~ '^wa_[a-f0-9]{64}$'),
  derniers_chiffres text check (derniers_chiffres ~ '^[0-9]{4}$'),
  confirme_le timestamptz
);
alter table public.assistant_liaisons_canaux enable row level security;
revoke all on public.assistant_liaisons_canaux from public,anon,authenticated;
create index if not exists assistant_liaisons_whatsapp
  on public.assistant_liaisons_canaux(session_whatsapp) where confirme_le is not null;

create or replace function public.assistant_liaison_site(p_session text,p_empreinte text,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare code text; etat jsonb;
begin
  perform 1 from public.assistant_site_relais where session_id=p_session and empreinte=p_empreinte for update;
  if not found then raise exception 'Session invalide' using errcode='42501'; end if;
  if p_action='creer' then
    code := 'MA2M-LIEN-' || replace(gen_random_uuid()::text,'-','');
    insert into public.assistant_liaisons_canaux(session_site,empreinte_code,expire_le)
    values(p_session,encode(sha256(convert_to(code,'UTF8')),'hex'),clock_timestamp()+interval '10 minutes')
    on conflict(session_site) do update set empreinte_code=excluded.empreinte_code,expire_le=excluded.expire_le,
      session_whatsapp=null,derniers_chiffres=null,confirme_le=null;
    return jsonb_build_object('code',code,'etat','attente');
  elsif p_action='confirmer' then
    update public.assistant_liaisons_canaux set confirme_le=clock_timestamp()
    where session_site=p_session and session_whatsapp is not null and confirme_le is null
      and expire_le>clock_timestamp();
  elsif p_action='retirer' then
    delete from public.assistant_liaisons_canaux where session_site=p_session;
  elsif p_action<>'lire' then
    raise exception 'Action inconnue' using errcode='22023';
  end if;
  select jsonb_build_object('etat',case when confirme_le is not null then 'confirme'
      when session_whatsapp is not null then 'a_confirmer' else 'attente' end,
    'fin_whatsapp',derniers_chiffres) into etat
  from public.assistant_liaisons_canaux where session_site=p_session
    and (confirme_le is not null or expire_le>clock_timestamp());
  return coalesce(etat,jsonb_build_object('etat','absent'));
end;
$$;
revoke all on function public.assistant_liaison_site(text,text,text) from public,anon,authenticated;
grant execute on function public.assistant_liaison_site(text,text,text) to service_role;

create or replace function public.assistant_liaison_whatsapp(p_session text,p_empreinte_code text,p_fin text,p_message text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  insert into public.assistant_whatsapp_receptions(message_id)
  values(p_message) on conflict do nothing;
  if not found then return false; end if;
  if p_empreinte_code is null then
    delete from public.assistant_liaisons_canaux where session_whatsapp=p_session;
  else
    update public.assistant_liaisons_canaux set session_whatsapp=p_session,derniers_chiffres=p_fin,empreinte_code=null
    where empreinte_code=p_empreinte_code and expire_le>clock_timestamp()
      and session_whatsapp is null and confirme_le is null;
  end if;
  return found;
end;
$$;
revoke all on function public.assistant_liaison_whatsapp(text,text,text,text) from public,anon,authenticated;
grant execute on function public.assistant_liaison_whatsapp(text,text,text,text) to service_role;

create or replace function public.assistant_memoire_autre_canal(p_session text,p_question text)
returns jsonb language sql security definer set search_path='' as $$
  with liees as (
    select case when session_site=p_session then session_whatsapp else session_site end session_id
    from public.assistant_liaisons_canaux
    where confirme_le is not null and (session_site=p_session or session_whatsapp=p_session)
  ), termes as (
    select m from unnest(tsvector_to_array(to_tsvector('pg_catalog.french',left(p_question,800)))) m
    where char_length(m)>=3 limit 12
  ), extraits as (
    select c.role,c.origine,left(c.contenu,1000) contenu,c.cree_le
    from public.assistant_conversations c join liees using (session_id)
    where exists(select 1 from termes where to_tsvector('pg_catalog.french',c.contenu) @@ plainto_tsquery('pg_catalog.simple',termes.m))
    order by c.cree_le desc,c.id desc limit 4
  )
  select coalesce(jsonb_agg(to_jsonb(extraits) order by cree_le),'[]'::jsonb) from extraits;
$$;
revoke all on function public.assistant_memoire_autre_canal(text,text) from public,anon,authenticated;
grant execute on function public.assistant_memoire_autre_canal(text,text) to service_role;

select cron.schedule('ma2m-assistant-liaisons-expirees','42 3 * * *',
  $$delete from public.assistant_liaisons_canaux where confirme_le is null and expire_le<clock_timestamp()$$);

commit;

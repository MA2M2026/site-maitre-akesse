begin;

alter table public.assistant_conversations add column if not exists origine text;

create table if not exists public.assistant_whatsapp_reprises (
  session_id text primary key check (session_id ~ '^wa_[a-f0-9]{64}$'),
  pause boolean not null,
  modifie_le timestamptz not null default clock_timestamp(),
  modifie_par uuid,
  origine text not null check (origine in ('administration', 'whatsapp_business'))
);
alter table public.assistant_whatsapp_reprises enable row level security;
revoke all on public.assistant_whatsapp_reprises from public, anon, authenticated;
grant select on public.assistant_whatsapp_reprises to service_role;

create or replace function public.assistant_whatsapp_reprise(p_session text, p_pause boolean default null)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare resultat boolean;
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode = '42501';
  end if;
  if p_session is null or p_session !~ '^wa_[a-f0-9]{64}$'
     or not exists (select 1 from public.assistant_conversations where session_id = p_session) then
    raise exception 'Discussion WhatsApp introuvable' using errcode = '22023';
  end if;
  if p_pause is not null then
    insert into public.assistant_whatsapp_reprises (session_id,pause,modifie_par,origine)
    values (p_session,p_pause,auth.uid(),'administration')
    on conflict (session_id) do update set pause=excluded.pause, modifie_le=clock_timestamp(),
      modifie_par=excluded.modifie_par, origine=excluded.origine;
  end if;
  select pause into resultat from public.assistant_whatsapp_reprises where session_id=p_session;
  return coalesce(resultat,false);
end;
$$;
revoke all on function public.assistant_whatsapp_reprise(text, boolean) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_reprise(text, boolean) to authenticated;

create or replace function public.assistant_whatsapp_echo(p_session text, p_message text, p_texte text, p_date timestamptz)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assistant_whatsapp_receptions(message_id)
  values (p_message) on conflict do nothing;
  if not found then return; end if;

  insert into public.assistant_whatsapp_reprises(session_id,pause,modifie_le,origine)
  values (p_session,true,p_date,'whatsapp_business')
  on conflict (session_id) do update set pause=true, modifie_le=excluded.modifie_le,
     modifie_par=null, origine=excluded.origine
  where assistant_whatsapp_reprises.modifie_le <= excluded.modifie_le;

  if p_texte is not null and btrim(p_texte) <> '' then
    insert into public.assistant_conversations(session_id,role,contenu,cree_le,origine)
    values(p_session,'model',left(p_texte,8000),p_date,'equipe_whatsapp');
  end if;
end;
$$;
revoke all on function public.assistant_whatsapp_echo(text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_echo(text, text, text, timestamptz) to service_role;


create table if not exists public.assistant_whatsapp_relations (
  session_id text primary key check (session_id ~ '^wa_[a-f0-9]{64}$'),
  note text not null check (char_length(note) <= 1000),
  auteur uuid not null,
  modifie_le timestamptz not null default clock_timestamp()
);
create table if not exists public.assistant_whatsapp_consignes (
  id bigint generated always as identity primary key,
  texte text not null check (char_length(texte) between 1 and 1000),
  auteur uuid not null,
  active boolean not null default true,
  cree_le timestamptz not null default clock_timestamp()
);
alter table public.assistant_whatsapp_relations enable row level security;
alter table public.assistant_whatsapp_consignes enable row level security;
revoke all on public.assistant_whatsapp_relations, public.assistant_whatsapp_consignes from public, anon, authenticated;

create or replace function public.assistant_whatsapp_memoire(p_session text, p_question text)
returns jsonb language sql security definer set search_path = '' as $$
  with recents as (
    select id from public.assistant_conversations where session_id=p_session
    order by cree_le desc,id desc limit 12
  ), termes as (
    select word
    from unnest(pg_catalog.tsvector_to_array(pg_catalog.to_tsvector('pg_catalog.french', left(p_question,800)))) as t(word)
    where char_length(word) >= 3 limit 10
  ), passe as (
    select m.role, left(m.contenu,1000) contenu, m.origine, m.cree_le
    from public.assistant_conversations m
    where m.session_id=p_session and not exists (select 1 from recents where recents.id=m.id)
      and exists (select 1 from termes
        where pg_catalog.to_tsvector('pg_catalog.french',m.contenu) @@ pg_catalog.plainto_tsquery('pg_catalog.simple',termes.word))
    order by m.cree_le desc,m.id desc limit 4
  )
  select jsonb_build_object(
    'relation', (select note from public.assistant_whatsapp_relations where session_id=p_session),
    'passe', coalesce((select jsonb_agg(to_jsonb(passe) order by cree_le) from passe), '[]'::jsonb),
    'consignes', coalesce((select jsonb_agg(texte order by id) from
      (select id,texte from public.assistant_whatsapp_consignes where active order by id desc limit 20) c), '[]'::jsonb)
  );
$$;
revoke all on function public.assistant_whatsapp_memoire(text,text) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_memoire(text,text) to service_role;

create or replace function public.assistant_whatsapp_gerer_memoire(
  p_session text, p_action text default 'lire', p_texte text default null, p_id bigint default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode = '42501';
  end if;
  if p_session is null or p_session !~ '^wa_[a-f0-9]{64}$'
      or not exists (select 1 from public.assistant_conversations where session_id=p_session) then
    raise exception 'Discussion WhatsApp introuvable' using errcode = '22023';
  end if;
  if p_action = 'relation' and p_texte is not null and char_length(p_texte) <= 1000 then
    insert into public.assistant_whatsapp_relations(session_id,note,auteur)
    values(p_session,btrim(p_texte),auth.uid())
    on conflict(session_id) do update set note=excluded.note,auteur=excluded.auteur,modifie_le=clock_timestamp();
  elsif p_action = 'ajouter' and char_length(btrim(p_texte)) between 1 and 1000 then
    insert into public.assistant_whatsapp_consignes(texte,auteur) values (btrim(p_texte),auth.uid());
  elsif p_action = 'retirer' then
    update public.assistant_whatsapp_consignes set active=false where id=p_id;
  elsif p_action <> 'lire' then
    raise exception 'Action ou texte non valide' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'relation', coalesce((select note from public.assistant_whatsapp_relations where session_id=p_session),''),
    'consignes', coalesce((select jsonb_agg(jsonb_build_object('id',id,'texte',texte) order by id desc)
      from (select id,texte from public.assistant_whatsapp_consignes where active order by id desc limit 20) c),'[]'::jsonb)
  );
end;
$$;
revoke all on function public.assistant_whatsapp_gerer_memoire(text,text,text,bigint) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_gerer_memoire(text,text,text,bigint) to authenticated;

commit;

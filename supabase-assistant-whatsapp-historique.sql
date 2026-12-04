begin;

create table if not exists public.assistant_whatsapp_historique_essai (
  unique_ligne boolean primary key default true check (unique_ligne),
  pilote_modifie_le timestamptz not null,
  expire_le timestamptz not null,
  dernier_lot_le timestamptz,
  messages_importes integer not null default 0,
  erreur_meta integer
);
alter table public.assistant_whatsapp_historique_essai enable row level security;
revoke all on public.assistant_whatsapp_historique_essai from public,anon,authenticated;

create or replace function public.assistant_whatsapp_historique_etat(p_autoriser boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare revision timestamptz; resultat jsonb;
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode='42501';
  end if;
  select modifie_le into revision from public.assistant_whatsapp_pilote where unique_ligne and identifiant_meta is not null;
  if p_autoriser then
    if revision is null then raise exception 'Associez un compte pilote avant cet essai'; end if;
    insert into public.assistant_whatsapp_historique_essai(pilote_modifie_le,expire_le)
    values(revision,clock_timestamp()+interval '30 minutes')
    on conflict (unique_ligne) do update set pilote_modifie_le=excluded.pilote_modifie_le,expire_le=excluded.expire_le,
       dernier_lot_le=null,messages_importes=0,erreur_meta=null;
  end if;
  select jsonb_build_object('actif',expire_le > clock_timestamp(),'dernier_lot_le',dernier_lot_le,
    'messages_importes',messages_importes,'erreur_meta',erreur_meta)
  into resultat from public.assistant_whatsapp_historique_essai where pilote_modifie_le=revision;
  return resultat;
end;
$$;
revoke all on function public.assistant_whatsapp_historique_etat(boolean) from public,anon,authenticated;
grant execute on function public.assistant_whatsapp_historique_etat(boolean) to authenticated;

create or replace function public.assistant_whatsapp_historique_importer(
  p_identifiant text,p_session text,p_messages jsonb,p_erreur integer default null
) returns integer language plpgsql security definer set search_path='' as $$
declare nombre integer;
begin
  perform 1 from public.assistant_whatsapp_historique_essai h
  join public.assistant_whatsapp_pilote p on p.modifie_le=h.pilote_modifie_le
  where h.unique_ligne and h.expire_le>clock_timestamp() and p.identifiant_meta=p_identifiant
  for update of h,p;
  if not found then return 0; end if;
  with candidats as (
    select * from jsonb_to_recordset(p_messages) m(id text,contenu text,cree_le timestamptz,equipe boolean)
    where m.id ~ '^wamid\.[[:alnum:]_+=/-]{1,240}$' and char_length(m.contenu)>0
      and m.cree_le between clock_timestamp()-interval '181 days' and clock_timestamp()+interval '5 minutes'
  ), admis as (
    insert into public.assistant_whatsapp_receptions(message_id)
    select id from candidats on conflict do nothing returning message_id
  )
  insert into public.assistant_conversations(session_id,role,contenu,cree_le,origine)
  select p_session, case when m.equipe then 'model' else 'user' end,left(m.contenu,8000),m.cree_le,
    case when m.equipe then 'equipe_whatsapp' else 'historique_whatsapp' end
  from (select distinct on (id) * from candidats order by id,cree_le) m join admis a on a.message_id=m.id;
  get diagnostics nombre=row_count;
  update public.assistant_whatsapp_historique_essai set messages_importes=messages_importes+nombre,
    dernier_lot_le=clock_timestamp(),erreur_meta=coalesce(p_erreur,erreur_meta) where unique_ligne;
  return nombre;
end;
$$;
revoke all on function public.assistant_whatsapp_historique_importer(text,text,jsonb,integer) from public,anon,authenticated;
grant execute on function public.assistant_whatsapp_historique_importer(text,text,jsonb,integer) to service_role;

commit;

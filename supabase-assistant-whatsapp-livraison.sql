begin;

-- Le moteur web consulte exclusivement les consignes validées. Le rôle
-- service_role seul peut lire les colonnes nécessaires à cette sélection.
grant select (id, active, texte) on public.assistant_whatsapp_consignes to service_role;

create table if not exists public.assistant_whatsapp_livraison (
  reponse_id text not null,
  statut text not null check (statut in ('sent','delivered','read','failed')),
  signale_le timestamptz not null,
  erreur integer,
  primary key (reponse_id, statut)
);
alter table public.assistant_whatsapp_livraison enable row level security;
revoke all on public.assistant_whatsapp_livraison from public, anon, authenticated;
grant insert, select on public.assistant_whatsapp_livraison to service_role;

create or replace function public.assistant_whatsapp_bilan_livraison()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare resultat jsonb;
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode = '42501';
  end if;
  with reception as (
    select message_id, reponse_id, etat from public.assistant_whatsapp_receptions
    where cree_le >= clock_timestamp() - interval '7 days' and etat in ('envoye','refuse')
  ), bilan as (
    select r.etat, array_agg(l.statut) filter (where l.statut is not null) as statuts
    from reception r left join public.assistant_whatsapp_livraison l using (reponse_id)
    group by r.message_id, r.etat
  )
  select jsonb_build_object(
    'recues', count(*) filter (where statuts && array['delivered','read']),
    'echecs', count(*) filter (where (etat='refuse' or 'failed'=any(statuts)) and not coalesce(statuts && array['delivered','read'],false)),
    'en_attente', count(*) filter (where etat='envoye' and not coalesce(statuts && array['delivered','read','failed'],false))
  ) into resultat from bilan;
  return resultat;
end;
$$;
revoke all on function public.assistant_whatsapp_bilan_livraison() from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_bilan_livraison() to authenticated;

select cron.schedule('ma2m-assistant-livraisons-retention', '26 3 * * *',
  $$delete from public.assistant_whatsapp_livraison where signale_le < clock_timestamp() - interval '30 days'$$);

commit;

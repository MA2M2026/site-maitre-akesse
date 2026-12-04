-- Une publication photo peut être rattachée à un seul projet, sans reproduire ses participants.
alter table public.evenements add column if not exists agenda_projet_id uuid
  references public.agenda_projets(id) on delete set null;
create unique index if not exists evenements_agenda_projet_unique
  on public.evenements(agenda_projet_id) where agenda_projet_id is not null;
notify pgrst, 'reload schema';

alter table public.agenda_projets add column if not exists visuel_url text;

-- La sélection des projets et les champs visibles restent ceux de la fonction publique.
create or replace function public.agenda_public_avec_visuels()
returns setof jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) || jsonb_build_object('visuel_url', a.visuel_url)
  from public.agenda_public() p
  join public.agenda_projets a on a.id = p.id
  order by p.date_debut;
$$;
revoke all on function public.agenda_public_avec_visuels() from public;
grant execute on function public.agenda_public_avec_visuels() to anon, authenticated;
notify pgrst, 'reload schema';

-- Le parcours conserve exactement la sélection et les mannequins de la fonction existante.
create or replace function public.parcours_public_avec_visuels(p_debut date, p_fin date)
returns setof jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) || jsonb_build_object(
    'visuel_url', coalesce(nullif(a.visuel_url, ''), e.image_url),
    'publication_id', e.id
  )
  from public.parcours_public(p_debut, p_fin, null) p
  join public.agenda_projets a on a.id = p.id
  left join public.evenements e on e.agenda_projet_id = p.id
  order by p.date_debut desc, p.id;
$$;
revoke all on function public.parcours_public_avec_visuels(date, date) from public;
grant execute on function public.parcours_public_avec_visuels(date, date) to anon, authenticated;
notify pgrst, 'reload schema';

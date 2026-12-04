begin;

create table if not exists public.assistant_index_site (
  chemin text primary key check (chemin ~ '^/(en/)?[a-z0-9-]*$'),
  contenu text not null check (char_length(contenu) between 1 and 12000),
  actualise_le timestamptz not null default clock_timestamp(),
  termes tsvector generated always as (to_tsvector('pg_catalog.french', replace(chemin,'-',' ') || ' ' || contenu)) stored
);
alter table public.assistant_index_site enable row level security;
revoke all on public.assistant_index_site from public,anon,authenticated;
create index if not exists assistant_index_site_termes on public.assistant_index_site using gin(termes);

create or replace function public.assistant_index_rechercher(p_question text,p_anglais boolean)
returns table(chemin text) language sql security definer set search_path='' as $$
  with mots as (
    select string_agg(quote_literal(m),' | ') requete from unnest(
      tsvector_to_array(to_tsvector('pg_catalog.french',left(p_question,1000)))
    ) m where char_length(m)>=3
  ), requete as (select to_tsquery('pg_catalog.simple',mots.requete) q from mots)
  select d.chemin from public.assistant_index_site d cross join requete
  where d.actualise_le > clock_timestamp()-interval '2 days'
    and d.termes @@ requete.q and (d.chemin like '/en/%')=p_anglais
  order by ts_rank(d.termes,requete.q) desc, d.chemin limit 5;
$$;
revoke all on function public.assistant_index_rechercher(text,boolean) from public,anon,authenticated;
grant execute on function public.assistant_index_rechercher(text,boolean) to service_role;

create or replace function public.assistant_index_autorise(p_cle text)
returns boolean language sql security definer set search_path='' as $$
  select exists(select 1 from public.assistant_whatsapp_reglage where cle_reveil=p_cle);
$$;
revoke all on function public.assistant_index_autorise(text) from public,anon,authenticated;
grant execute on function public.assistant_index_autorise(text) to service_role;

create or replace function public.assistant_index_enregistrer(p_cle text,p_pages jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare nombre integer;
begin
  if not public.assistant_index_autorise(p_cle) then raise exception 'Accès refusé' using errcode='42501'; end if;
  insert into public.assistant_index_site(chemin,contenu)
  select chemin,left(contenu,12000) from jsonb_to_recordset(p_pages) as r(chemin text,contenu text)
  where chemin ~ '^/(en/)?[a-z0-9-]*$' and length(contenu)>0
  on conflict (chemin) do update set contenu=excluded.contenu,actualise_le=clock_timestamp();
  get diagnostics nombre=row_count;
  delete from public.assistant_index_site where actualise_le < clock_timestamp()-interval '7 days';
  return nombre;
end;
$$;
revoke all on function public.assistant_index_enregistrer(text,jsonb) from public,anon,authenticated;
grant execute on function public.assistant_index_enregistrer(text,jsonb) to service_role;

create or replace function public.assistant_index_reveil()
returns void language plpgsql security definer set search_path='' as $$
begin
  perform net.http_post(
    url := 'https://www.maitreakessemodelmanagement.com/api/chat?tache=index_site',
    headers := jsonb_build_object('x-ma2m-reveil',(select cle_reveil from public.assistant_whatsapp_reglage where unique_ligne)),
    timeout_milliseconds := 40000
  );
end;
$$;
revoke all on function public.assistant_index_reveil() from public,anon,authenticated;
select cron.schedule('ma2m-assistant-index-site','7,22,37,52 * * * *','select public.assistant_index_reveil()');

commit;

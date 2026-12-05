begin;

create table public.notifications_whatsapp_consentements (
  numero text primary key check (numero ~ '^[1-9][0-9]{7,14}$'),
  actif boolean not null,
  preuve text not null check (length(trim(preuve)) between 1 and 500),
  acteur uuid not null,
  modifie_le timestamptz not null default now()
);
create table public.notifications_whatsapp_file (
  reference text primary key,
  modele text not null,
  numero text not null references public.notifications_whatsapp_consentements(numero),
  cree_le timestamptz not null default now(),
  statut text not null default 'attente' check (statut in ('attente','pris','annule'))
);
alter table public.notifications_whatsapp_consentements enable row level security;
alter table public.notifications_whatsapp_file enable row level security;
revoke all on public.notifications_whatsapp_consentements, public.notifications_whatsapp_file from public, anon, authenticated;
grant select, insert, update on public.notifications_whatsapp_consentements to service_role;

-- Le journal de livraison du pilote a une rétention limitée. La première
-- preuve positive est conservée séparément pour le verrou d’activation.
create table public.notifications_whatsapp_modeles_valides (
  modele text primary key,
  valide_le timestamptz not null default now()
);
alter table public.notifications_whatsapp_modeles_valides enable row level security;
revoke all on public.notifications_whatsapp_modeles_valides from public, anon, authenticated;

create function public.notifications_whatsapp_activer_modeles()
returns text[] language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications_whatsapp_modeles_valides(modele)
  select e.modele from public.notifications_whatsapp_envois e
  where e.reference = 'pilote:' || e.modele and e.etat = 'accepte'
    and exists (select from public.assistant_whatsapp_livraison l
      where l.reponse_id = e.reponse_id and l.statut in ('read','delivered'))
  on conflict do nothing;
  return array(select modele from public.notifications_whatsapp_modeles_valides order by modele);
end;
$$;
revoke all on function public.notifications_whatsapp_activer_modeles() from public, anon, authenticated;
grant execute on function public.notifications_whatsapp_activer_modeles() to service_role;

create function public.notifications_whatsapp_numero(p_telephone text)
returns text language plpgsql immutable set search_path = '' as $$
declare n text := btrim(p_telephone);
begin
  if n is null or n !~ '^\+?[0-9 .()-]+$' then return null; end if;
  n := regexp_replace(n, '[ .()-]', '', 'g');
  if n ~ '^(\+|00)' then
    n := regexp_replace(n, '^(\+|00)', '');
  elsif n ~ '^0[157][0-9]{8}$' then
    n := '225' || n;
  elsif n !~ '^225(0[157][0-9]{8}|[0-9]{8})$' then
    return null;
  end if;
  if n ~ '^[1-9][0-9]{7,14}$' then return n; end if;
  return null;
end;
$$;

create function public.notifications_whatsapp_inscrire(p_reference text, p_modele text, p_telephone text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications_whatsapp_file(reference, modele, numero)
  select p_reference, p_modele, c.numero
  from public.notifications_whatsapp_consentements c
  join public.notifications_whatsapp_modeles_valides m on m.modele = p_modele
  where c.actif and c.numero = public.notifications_whatsapp_numero(p_telephone)
  on conflict do nothing;
$$;
revoke all on function public.notifications_whatsapp_inscrire(text,text,text) from public, anon, authenticated;

create function public.notifications_whatsapp_candidature()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  modele text := case new.status when 'retenue' then 'ma2m_candidature_retenue' when 'refusée' then 'ma2m_candidature_refusee' end;
begin
  if old.status is not distinct from new.status then return new; end if;
  update public.notifications_whatsapp_file set statut = 'annule'
    where reference like 'candidature:' || new.id::text || ':%' and statut = 'attente';
  if modele is not null and (new.mineur is false or (new.mineur and new.parent_confirme_le is not null)) then
    perform public.notifications_whatsapp_inscrire('candidature:' || new.id || ':' || modele || ':' || txid_current(),
      modele, case when new.mineur then new.parent_telephone else new.phone end);
  end if;
  return new;
end;
$$;
create trigger notifications_whatsapp_candidature after update of status on public.casting_applications
for each row execute function public.notifications_whatsapp_candidature();

create function public.notifications_whatsapp_destinataire(p_participant public.convocation_participants)
returns text language sql stable security definer set search_path = '' as $$
  select case when p_participant.parent or p_participant.model_id is null or exists (
    select from public.model_profiles m where m.id = p_participant.model_id
      and m.date_naissance <= current_date - interval '18 years'
  ) then p_participant.telephone end;
$$;
revoke all on function public.notifications_whatsapp_destinataire(public.convocation_participants) from public, anon, authenticated;

create function public.notifications_whatsapp_convocation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  participant public.convocation_participants;
begin
  if new.canal = 'email' and new.sorte = 'convocation' and new.statut = 'envoye' and old.statut <> 'envoye' then
    select * into participant from public.convocation_participants where id = new.participant_id;
    if exists (select from public.convocation_envois e where e.participant_id = new.participant_id
      and e.sorte = new.sorte and e.canal = 'whatsapp' and e.statut <> 'annule') then return new; end if;
    perform public.notifications_whatsapp_inscrire('convocation:' || new.id, 'ma2m_convocation', public.notifications_whatsapp_destinataire(participant));
  end if;
  return new;
end;
$$;
create trigger notifications_whatsapp_convocation after update of statut on public.convocation_envois
for each row execute function public.notifications_whatsapp_convocation();

create function public.notifications_whatsapp_confirmation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.reponse = 'confirme' and old.reponse is distinct from new.reponse then
    perform public.notifications_whatsapp_inscrire('confirmation:' || new.id, 'ma2m_confirmation', public.notifications_whatsapp_destinataire(new));
  end if;
  return new;
end;
$$;
create trigger notifications_whatsapp_confirmation after update of reponse on public.convocation_participants
for each row execute function public.notifications_whatsapp_confirmation();

create function public.notifications_whatsapp_prendre(p_modeles text[])
returns table(reference text, modele text, numero text)
language sql security definer set search_path = '' as $$
  with prochain as (
    select f.reference from public.notifications_whatsapp_file f
    join public.notifications_whatsapp_consentements c using (numero)
    where f.statut = 'attente' and c.actif and f.modele = any(p_modeles)
    order by f.cree_le, f.reference limit 1 for update of f skip locked
  )
  update public.notifications_whatsapp_file f set statut = 'pris'
  from prochain p where p.reference = f.reference returning f.reference, f.modele, f.numero;
$$;
revoke all on function public.notifications_whatsapp_prendre(text[]) from public, anon, authenticated;
grant execute on function public.notifications_whatsapp_prendre(text[]) to service_role;

create function public.notifications_whatsapp_annuler(p_reference text)
returns void language sql security definer set search_path = '' as $$
  update public.notifications_whatsapp_file set statut = 'annule'
  where reference = p_reference and statut = 'pris';
$$;
revoke all on function public.notifications_whatsapp_annuler(text) from public, anon, authenticated;
grant execute on function public.notifications_whatsapp_annuler(text) to service_role;

create function public.notifications_whatsapp_retirer()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.actif then
    update public.notifications_whatsapp_file set statut = 'annule'
    where numero = new.numero and statut = 'attente';
  end if;
  return new;
end;
$$;
create trigger notifications_whatsapp_retirer after update of actif on public.notifications_whatsapp_consentements
for each row execute function public.notifications_whatsapp_retirer();

create function public.notifications_whatsapp_etat()
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'modeles', array(select modele from public.notifications_whatsapp_modeles_valides order by modele),
    'attente', (select count(*) from public.notifications_whatsapp_file where statut = 'attente'),
    'acceptes', count(*) filter (where etat = 'accepte'),
    'anomalies', (select count(*) from public.notifications_whatsapp_file f
      where f.statut = 'pris' and f.cree_le < now() - interval '15 minutes'
        and not exists (select from public.notifications_whatsapp_envois x where x.reference = f.reference))
      + count(*) filter (where etat <> 'accepte' or exists (
      select from public.assistant_whatsapp_livraison l where l.reponse_id = e.reponse_id and l.statut = 'failed')),
    'livres', count(*) filter (where exists (
      select from public.assistant_whatsapp_livraison l where l.reponse_id = e.reponse_id and l.statut in ('read','delivered')))
  ) from public.notifications_whatsapp_envois e where reference not like 'pilote:%';
$$;
revoke all on function public.notifications_whatsapp_etat() from public, anon, authenticated;
grant execute on function public.notifications_whatsapp_etat() to service_role;

create function public.notifications_whatsapp_reveil()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select from public.notifications_whatsapp_file f
      join public.notifications_whatsapp_consentements c using (numero) where f.statut = 'attente' and c.actif)
    or exists (select from public.notifications_whatsapp_envois e
      join public.assistant_whatsapp_livraison l on l.reponse_id = e.reponse_id
      where e.reference = 'pilote:' || e.modele and l.statut in ('read','delivered')
        and not exists (select from public.notifications_whatsapp_modeles_valides m where m.modele = e.modele)) then
    perform net.http_get(
      url := 'https://www.maitreakessemodelmanagement.com/api/portail?tache=notifications-whatsapp',
      headers := jsonb_build_object('x-cle-convocations', (select valeur from public.reglages_prives where cle = 'convocations_cle')),
      timeout_milliseconds := 30000
    );
  end if;
end;
$$;
revoke all on function public.notifications_whatsapp_reveil() from public, anon, authenticated;
select cron.schedule('notifications-whatsapp-envois', '*/5 * * * *', $$select public.notifications_whatsapp_reveil();$$);

commit;

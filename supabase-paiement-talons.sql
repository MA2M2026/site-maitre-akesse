-- =====================================================================================================
-- MA2M Payment System — étape B : paiement en ligne des COURS DE TALONS par GeniusPay (01/12/2026, décision de la
-- propriétaire). À COLLER UNE FOIS dans Supabase (SQL Editor), APRÈS supabase-paiements-en-ligne.sql. Rien n’est
-- effacé, peut être recollé sans risque. Sans effet tant qu’aucun moyen de paiement n’est allumé « en ligne ».
--
-- Ce que la propriétaire a demandé :
--  - « Je paie maintenant » : la personne ne peut plus envoyer son dossier sans payer. Choix A : juste avant la page
--    de paiement, le dossier est enregistré « paiement en cours », INVISIBLE dans « À traiter » , payé, il devient une
--    vraie inscription « inscrite » (recette en Comptabilité, comme une validation de l’agence) , jamais d’argent reçu
--    sans dossier. Paiement abandonné ou refusé : le dossier passe « Paiera plus tard », l’agence le voit et relance.
--  - « Je paierai plus tard » : comme avant , l’agence envoie depuis l’Administration un lien de paiement DU SITE
--    (son lien personnel), et le paiement se range tout seul (inscription, Comptabilité).
--
--  - cours_talons.statut : + « paiement_en_cours ».
--  - pay_transactions : + objet « cours_talons » (inscription_id) , pour les talons, pas de mannequin ni de moyen
--    imposé (la personne choisit Wave, Orange Money, MTN, Moov ou la carte sur la page de GeniusPay).
--  - cours_talons_paiement_enregistrer : LE chemin unique d’un paiement de talons (recette en Comptabilité, statut
--    « inscrite ») : appelé par cours_talons_valider (l’agence) ET par pay_confirmer (paiement en ligne). Pas de copie.
--  - pay_talons_preparer / pay_talons_etat / pay_talons_nettoyer : réservées au serveur (service_role).
-- =====================================================================================================

-- 1. Le statut « paiement en cours » (dossier enregistré, paiement pas encore reçu)
alter table cours_talons drop constraint if exists cours_talons_statut_check;
alter table cours_talons add constraint cours_talons_statut_check
  check (statut in ('nouvelle', 'plus_tard', 'paiement_en_cours', 'paiement_envoye', 'inscrite', 'terminee', 'annulee'));

-- Paiement en ligne ouvert = au moins un moyen allumé « en ligne » (le même interrupteur que les mensualités)
create or replace function paiement_en_ligne_ouvert()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from moyens_paiement where actif and en_ligne);
$$;
revoke all on function paiement_en_ligne_ouvert() from public;
grant execute on function paiement_en_ligne_ouvert() to anon, authenticated, service_role;

-- « Je paie maintenant » avec le paiement en ligne : la PAGE le dit (paiement_en_ligne = vrai, elle ouvre aussitôt la page
-- de paiement) ET la base est ouverte : le dossier arrive « paiement en cours ». Sinon comme avant (« paiement envoyé, à
-- vérifier ») : une page qui a montré les tuiles Wave (moyens pas chargés, ancienne page) n’est jamais basculée.
alter table cours_talons add column if not exists paiement_en_ligne boolean not null default false;
create or replace function cours_talons_paiement_en_ligne()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not (new.decision = 'maintenant' and new.paiement_en_ligne) then new.paiement_en_ligne := false; end if;
  if new.paiement_en_ligne and new.statut = 'paiement_envoye' and paiement_en_ligne_ouvert() then
    new.statut := 'paiement_en_cours';
    new.moyen := null;   -- (le moyen est choisi sur la page de GeniusPay)
  else
    new.paiement_en_ligne := false;
  end if;
  return new;
end;
$$;
drop trigger if exists cours_talons_paiement_en_ligne on cours_talons;
create trigger cours_talons_paiement_en_ligne before insert on cours_talons for each row execute function cours_talons_paiement_en_ligne();

-- 2. Transactions : aussi pour une inscription aux cours de talons
alter table pay_transactions add column if not exists inscription_id uuid references cours_talons(id) on delete set null;
alter table pay_transactions alter column mannequin_id drop not null;
alter table pay_transactions alter column moyen drop not null;
alter table pay_transactions drop constraint if exists pay_transactions_objet_check;
alter table pay_transactions add constraint pay_transactions_objet_check check (objet in ('mensualite', 'cours_talons', 'inscription'));
alter table pay_transactions drop constraint if exists pay_transactions_mensualite_complete;
alter table pay_transactions add constraint pay_transactions_mensualite_complete
  check (objet <> 'mensualite' or (mannequin_id is not null and moyen is not null));
-- (une inscription supprimée plus tard par l’agence garde l’historique de son paiement : inscription_id devient vide)
create unique index if not exists pay_une_ouverte_talons on pay_transactions (inscription_id)
  where objet = 'cours_talons' and statut in ('cree', 'en_attente');

-- 3. LE chemin d’un paiement de talons : recette en Comptabilité + statut « inscrite » (une seule fois par inscription)
--    p_par : l’agence (auth.uid()) ou null (paiement en ligne, serveur) , p_en_ligne : payé par GeniusPay
create or replace function cours_talons_paiement_enregistrer(p_id uuid, p_montant int, p_especes boolean, p_en_ligne boolean, p_reference text)
returns cours_talons language plpgsql security definer set search_path = public as $$
declare
  d cours_talons;
  compte uuid;
  ecriture uuid;
  libelle_formule text;
  mode text;
begin
  select * into d from cours_talons where id = p_id for update;
  if d.id is null then raise exception 'Inscription introuvable.'; end if;
  if d.ecriture_id is not null or d.valide_le is not null then return d; end if;
  if d.statut = 'annulee' then raise exception 'Inscription annulée : rouvrez-la d''abord.'; end if;
  -- groupe payé mois par mois : ce premier paiement est le mois 1, jamais plus (les suivants : cours_talons_mois_payer)
  if d.formule = 'groupe' and d.paiement = 'mensuel' and d.nb_mois > 1 then p_montant := cours_talons_prix_mois(); end if;
  if coalesce(p_montant, d.montant, 0) <= 0 then raise exception 'Montant manquant.'; end if;
  -- payé en ligne : l’argent arrive chez GeniusPay (rangé sur le compte Wave en attendant un compte « GeniusPay »,
  -- PASSATION-GENIUSPAY.md) , le vrai moyen (Wave, Orange…) n’est pas connu : pas de moyen sur l’écriture
  mode := case when p_especes then 'especes' when p_en_ligne then 'wave' else coalesce(d.moyen, 'wave') end;
  compte := cours_talons_compte(mode, p_id);
  libelle_formule := case
    when d.formule = 'groupe' and d.nb_mois > 1 and d.paiement = 'mensuel' then 'en groupe, mois 1 sur ' || d.nb_mois
    when d.formule = 'groupe' and d.nb_mois > 1 then 'en groupe, ' || d.nb_mois || ' mois payés d''un coup'
    when d.formule = 'groupe' then 'en groupe (4 dimanches)'
    when d.formule = 'prive_salle' then 'privé en salle, ' || d.nb_seances || ' séance' || case when d.nb_seances > 1 then 's' else '' end
    else 'privé à l''extérieur, ' || d.nb_seances || ' séance' || case when d.nb_seances > 1 then 's' else '' end end;
  if compte is not null then
    insert into compta_ecritures (sens, date_op, montant, compte_id, categorie, libelle, tiers, moyen)
    values ('recette', current_date, coalesce(p_montant, d.montant), compte, 'cours_talons',
      left('Cours de talons ' || libelle_formule || case when p_en_ligne then ' — payé en ligne (GeniusPay ' || coalesce(p_reference, '') || ')' else '' end, 300),
      d.nom, case when p_en_ligne then null else mode end)
    returning id into ecriture;
  else
    perform journaliser('Cours de talons : paiement validé sans compte pour le recevoir', 'cours_talons', p_id::text, null, null);
  end if;
  update cours_talons set statut = 'inscrite', montant = coalesce(p_montant, montant), valide_le = now(), valide_par = auth.uid(), ecriture_id = ecriture,
    reference_wave = case when p_en_ligne then left(coalesce(p_reference, reference_wave), 120) else reference_wave end
  where id = p_id returning * into d;
  perform journaliser(case when p_en_ligne then 'Cours de talons : payé en ligne' else 'Cours de talons : paiement validé' end, 'cours_talons', p_id::text, null,
    json_build_object('montant', d.montant)::jsonb);
  return d;
end;
$$;
revoke all on function cours_talons_paiement_enregistrer(uuid, int, boolean, boolean, text) from public, anon, authenticated;

-- L’agence valide un paiement (même signature et même effet qu’avant : passe par le chemin unique)
create or replace function cours_talons_valider(p_id uuid, p_montant int default null, p_especes boolean default false)
returns cours_talons language plpgsql security definer set search_path = public as $$
begin
  if not portail_peut('paiements') then raise exception 'Accès refusé : seuls les encaissements et l''administrateur principal valident un paiement.'; end if;
  return cours_talons_paiement_enregistrer(p_id, p_montant, p_especes, false, null);
end;
$$;
revoke all on function cours_talons_valider(uuid, int, boolean) from public, anon;
grant execute on function cours_talons_valider(uuid, int, boolean) to authenticated;

-- 4. Préparer le paiement d’une inscription (le serveur a vérifié la demande). La personne est retrouvée par :
--    p_inscription (juste après l’envoi de son dossier : seulement « paiement en cours », moins de 24 h),
--    p_jeton (son lien personnel envoyé par l’agence) ou p_reference (« Réessayer » après un paiement non abouti).
create or replace function pay_talons_preparer(p_inscription uuid, p_jeton text, p_reference text, p_env text)
returns json language plpgsql security definer set search_path = public as $$
declare
  d cours_talons;
  t pay_transactions;
  montant_du int;
begin
  perform pay_exiger_serveur();
  if p_env not in ('sandbox', 'live') then raise exception 'Environnement inconnu.'; end if;
  if not paiement_en_ligne_ouvert() then raise exception 'Le paiement en ligne n''est pas encore ouvert.'; end if;
  if p_inscription is not null then
    select * into d from cours_talons where id = p_inscription and statut = 'paiement_en_cours' and cree_le > now() - interval '24 hours';
  elsif length(coalesce(p_jeton, '')) = 36 then
    select * into d from cours_talons where jeton = p_jeton;
  elsif coalesce(p_reference, '') ~ '^MA2M-[0-9]{4}-[0-9A-F]{10}$' then
    select c.* into d from pay_transactions x join cours_talons c on c.id = x.inscription_id where x.reference = p_reference and x.objet = 'cours_talons';
  end if;
  if d.id is null then raise exception 'Lien de paiement invalide : demandez-en un nouveau à l''agence.'; end if;
  if d.valide_le is not null or d.statut in ('inscrite', 'terminee') then raise exception 'Cette inscription est déjà payée. Merci !'; end if;
  if d.statut = 'annulee' then raise exception 'Cette inscription a été annulée : écrivez à l''agence.'; end if;
  -- (relecture) déjà payée par Wave et en cours de vérification : pas de second paiement
  if d.statut = 'paiement_envoye' then raise exception 'Votre paiement est déjà en cours de vérification par l''agence.'; end if;
  montant_du := case when d.formule = 'groupe' and d.paiement = 'mensuel' and d.nb_mois > 1 then cours_talons_prix_mois() else d.montant end;
  if coalesce(montant_du, 0) < 200 then raise exception 'Montant à confirmer avec l''agence.'; end if;
  perform pg_advisory_xact_lock(hashtext('pay:talons:' || d.id));   -- deux clics en même temps : l’un après l’autre
  select * into t from pay_transactions where inscription_id = d.id and objet = 'cours_talons' and statut in ('cree', 'en_attente');
  if found then
    if t.environnement = p_env and t.lien is not null and t.expire_le > now() + interval '10 minutes' and t.montant = montant_du then
      return json_build_object('reference', t.reference, 'montant', t.montant, 'lien', t.lien, 'reprise', true);
    end if;
    if t.statut = 'cree' and t.cree_le > now() - interval '1 minute' then
      raise exception 'Votre paiement est en cours de préparation : réessayez dans quelques secondes.'; end if;
    update pay_transactions set statut = 'annule', maj_le = now(), termine_le = now() where id = t.id;
    insert into pay_evenements (transaction_id, reference, source, resultat) values (t.id, t.reference, 'creation', 'remplacée par une nouvelle tentative');
  end if;
  -- (anti-abus) au plus 10 tentatives par heure et par inscription
  if (select count(*) from pay_transactions where inscription_id = d.id and cree_le > now() - interval '1 hour') >= 10 then
    raise exception 'Trop de tentatives de paiement : réessayez dans une heure ou écrivez à l''agence.'; end if;
  insert into pay_transactions (reference, environnement, objet, inscription_id, montant)
  values ('MA2M-' || to_char(now() at time zone 'Africa/Abidjan', 'YYMM') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 10)),
          p_env, 'cours_talons', d.id, montant_du)
  returning * into t;
  insert into pay_evenements (transaction_id, reference, source, resultat) values (t.id, t.reference, 'creation', 'tentative créée (cours de talons)');
  return json_build_object('reference', t.reference, 'montant', t.montant, 'lien', null, 'reprise', false,
    'nom', d.nom, 'telephone', d.telephone, 'formule', d.formule, 'nb_seances', d.nb_seances, 'nb_mois', d.nb_mois);
end;
$$;
revoke all on function pay_talons_preparer(uuid, text, text, text) from public, anon, authenticated;

-- 5. Où en est le paiement ? (page de retour du site : la référence seule, rien de personnel en retour)
create or replace function pay_talons_etat(p_reference text)
returns json language plpgsql stable security definer set search_path = public as $$
declare t pay_transactions;
begin
  perform pay_exiger_serveur();
  select * into t from pay_transactions where reference = p_reference and objet = 'cours_talons';
  if not found then return null; end if;
  return json_build_object('reference', t.reference, 'statut', t.statut, 'montant', t.montant, 'ref_externe', t.ref_externe,
    'inscrite', exists (select 1 from cours_talons where id = t.inscription_id and valide_le is not null));
end;
$$;
revoke all on function pay_talons_etat(text) from public, anon, authenticated;

drop function if exists cours_talons_paiement_abandonne(uuid);
-- 6. Paiement non abouti (refusé, annulé, expiré, ou GeniusPay n’a pas pu créer le paiement) : le dossier « paiement
--    en cours » devient « Paiera plus tard », visible dans « À traiter » (l’agence relance avec le lien de paiement)
create or replace function cours_talons_paiement_abandonne(p_inscription uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update cours_talons set statut = 'plus_tard',
    notes = left(coalesce(nullif(notes, '') || E'\n', '') || 'Paiement en ligne non abouti le ' || to_char(now() at time zone 'Africa/Abidjan', 'DD/MM/YYYY HH24:MI')
      || ' : à relancer (lien de paiement).', 2000)
   where id = p_inscription and statut = 'paiement_en_cours' and valide_le is null
     and not exists (select 1 from pay_transactions where inscription_id = p_inscription and statut in ('cree', 'en_attente'));
  return found;
end;
$$;
revoke all on function cours_talons_paiement_abandonne(uuid) from public, anon, authenticated;

-- Le serveur ne peut pas ouvrir le paiement (clés absentes…) : le dossier est rendu visible tout de suite
create or replace function pay_talons_abandonner(p_inscription uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform pay_exiger_serveur();
  return cours_talons_paiement_abandonne(p_inscription);
end;
$$;
revoke all on function pay_talons_abandonner(uuid) from public, anon, authenticated;

create or replace function pay_creation_echouee(p_reference text, p_motif text)
returns void language plpgsql security definer set search_path = public as $$
declare t pay_transactions;
begin
  perform pay_exiger_serveur();
  update pay_transactions set statut = 'echoue', maj_le = now(), termine_le = now() where reference = p_reference and statut = 'cree' returning * into t;
  insert into pay_evenements (transaction_id, reference, source, resultat) values (t.id, p_reference, 'creation', left('lien refusé : ' || coalesce(p_motif, '?'), 300));
  if t.objet = 'cours_talons' then perform cours_talons_paiement_abandonne(t.inscription_id); end if;
end;
$$;
revoke all on function pay_creation_echouee(text, text) from public, anon, authenticated;

-- Le matin (tâche du serveur) : dossiers « paiement en cours » restés sans paiement ouvert (page fermée, lien expiré)
create or replace function pay_talons_nettoyer()
returns int language plpgsql security definer set search_path = public as $$
declare n int := 0; c record;
begin
  perform pay_exiger_serveur();
  -- tentatives de plus de 2 h jamais payées : closes (page fermée). Un paiement fait quand même plus tard reste validé
  -- (pay_confirmer accepte « réussi » après « expiré »)
  update pay_transactions set statut = 'expire', termine_le = now(), maj_le = now()
   where objet = 'cours_talons' and statut in ('cree', 'en_attente') and cree_le < now() - interval '2 hours';
  for c in select id from cours_talons where statut = 'paiement_en_cours' and cree_le < now() - interval '2 hours' loop
    if cours_talons_paiement_abandonne(c.id) then n := n + 1; end if;
  end loop;
  return n;
end;
$$;
revoke all on function pay_talons_nettoyer() from public, anon, authenticated;

-- 7. Avis de GeniusPay / vérification du serveur : mensualités (comme avant) ET cours de talons
create or replace function pay_confirmer(p_reference text, p_ref_externe text, p_statut text, p_montant numeric, p_devise text,
  p_env text, p_frais numeric, p_net numeric, p_source text, p_evenement text, p_livraison text, p_signature_ok boolean)
returns json language plpgsql security definer set search_path = public as $$
declare
  t pay_transactions;
  nouveau text;
  pid uuid;
  v_resultat text;
  ev bigint;
  deja_paye boolean;
begin
  perform pay_exiger_serveur();
  if p_source not in ('webhook', 'verification') then raise exception 'Source inconnue.'; end if;
  -- avis déjà reçu (GeniusPay renvoie le même avis) : rien de plus. Seuls les avis authentiques gardent leur numéro de
  -- livraison : un faux avis ne peut pas « réserver » le numéro d’un vrai pour le faire ignorer ensuite.
  if p_livraison is not null and (p_signature_ok or p_source = 'verification')
     and exists (select 1 from pay_evenements where livraison = p_livraison) then
    return json_build_object('ok', true, 'deja', true);
  end if;
  insert into pay_evenements (reference, source, evenement, livraison, signature_ok, statut_recu, montant_recu, devise_recue, environnement, resultat)
  values (left(p_reference, 80), p_source, left(p_evenement, 60),
          case when p_signature_ok or p_source = 'verification' then left(p_livraison, 120) end, p_signature_ok, left(p_statut, 30), p_montant,
          left(p_devise, 5), case when p_env in ('sandbox', 'live') then p_env end, 'reçu')
  returning id into ev;
  if p_source = 'webhook' and p_signature_ok is not true then
    update pay_evenements set resultat = 'signature invalide : ignoré' where id = ev;
    return json_build_object('ok', false, 'raison', 'signature');
  end if;
  select * into t from pay_transactions where reference = p_reference for update;
  if not found then
    update pay_evenements set resultat = 'référence inconnue : ignoré' where id = ev;
    return json_build_object('ok', false, 'raison', 'reference');
  end if;
  update pay_evenements set transaction_id = t.id where id = ev;
  if t.ref_externe is not null and p_ref_externe is not null and t.ref_externe <> p_ref_externe then
    update pay_evenements set resultat = 'référence GeniusPay différente : ignoré' where id = ev;
    update pay_transactions set a_verifier = 'Avis avec une autre référence GeniusPay', maj_le = now() where id = t.id;
    return json_build_object('ok', false, 'raison', 'ref_externe');
  end if;
  if p_env is distinct from t.environnement then
    update pay_evenements set resultat = 'environnement différent (test / réel) : ignoré' where id = ev;
    return json_build_object('ok', false, 'raison', 'environnement');
  end if;
  nouveau := case lower(coalesce(p_statut, '')) when 'completed' then 'reussi' when 'success' then 'reussi' when 'failed' then 'echoue'
    when 'cancelled' then 'annule' when 'expired' then 'expire' when 'refunded' then 'rembourse' else 'en_attente' end;

  if nouveau = 'reussi' then
    if t.statut in ('reussi', 'rembourse') then
      update pay_evenements set resultat = 'déjà réussi : rien de plus' where id = ev;
      return json_build_object('ok', true, 'deja', true, 'statut', t.statut);
    end if;
    if coalesce(upper(p_devise), '') <> 'XOF' or p_montant is distinct from t.montant::numeric then
      update pay_evenements set resultat = 'montant ou devise différent : NON validé' where id = ev;
      update pay_transactions set a_verifier = left('Montant reçu ' || coalesce(p_montant::text, '?') || ' ' || coalesce(p_devise, '?')
        || ' au lieu de ' || t.montant || ' XOF', 300), maj_le = now() where id = t.id;
      return json_build_object('ok', false, 'raison', 'montant');
    end if;

    if t.objet = 'cours_talons' then
      -- (01/12/2026) inscription aux cours de talons : validée par le chemin unique (recette, « inscrite »)
      perform pg_advisory_xact_lock(hashtext('pay:talons:' || coalesce(t.inscription_id::text, t.id::text)));
      select valide_le is not null or statut = 'annulee' into deja_paye from cours_talons where id = t.inscription_id;
      if t.inscription_id is null or deja_paye is null or deja_paye then
        update pay_transactions set statut = 'reussi', frais = round(p_frais)::int, net = round(p_net)::int, termine_le = now(), maj_le = now(),
               ref_externe = coalesce(ref_externe, p_ref_externe),
               a_verifier = case when t.inscription_id is null or deja_paye is null then 'Inscription supprimée : paiement à rembourser'
                 when (select statut from cours_talons where id = t.inscription_id) = 'annulee' then 'Inscription annulée : paiement à rembourser'
                 else 'Inscription déjà payée : paiement en double, à rembourser' end
         where id = t.id;
        update pay_evenements set resultat = 'réussi mais inscription déjà payée, annulée ou supprimée : à rembourser' where id = ev;
        return json_build_object('ok', true, 'statut', 'reussi', 'doublon', true);
      end if;
      perform cours_talons_paiement_enregistrer(t.inscription_id, t.montant, false, true, coalesce(t.ref_externe, p_ref_externe, t.reference));
      update pay_transactions set statut = 'reussi', frais = round(p_frais)::int, net = round(p_net)::int,
             ref_externe = coalesce(ref_externe, p_ref_externe), termine_le = now(), maj_le = now() where id = t.id;
      update pay_evenements set resultat = 'réussi : inscription aux cours de talons payée, recette en Comptabilité' where id = ev;
      return json_build_object('ok', true, 'statut', 'reussi');
    end if;

    if t.objet = 'inscription' then
      -- (01/12/2026) inscription d’une nouvelle mannequin : fiche au registre et paiements validés seulement maintenant
      perform pg_advisory_xact_lock(hashtext('pay:insc:' || coalesce((select code from pay_inscriptions_attente where transaction_id = t.id), t.id::text)));
      v_resultat := pay_inscription_enregistrer(t.id, coalesce(t.ref_externe, p_ref_externe, t.reference));
      update pay_transactions set statut = 'reussi', frais = round(p_frais)::int, net = round(p_net)::int, a_verifier = v_resultat,
             ref_externe = coalesce(ref_externe, p_ref_externe), termine_le = now(), maj_le = now() where id = t.id;
      update pay_evenements set resultat = left(coalesce('réussi mais ' || v_resultat, 'réussi : inscription enregistrée et payée, reçu créé'), 300) where id = ev;
      return json_build_object('ok', true, 'statut', 'reussi', 'doublon', v_resultat is not null);
    end if;

    perform pg_advisory_xact_lock(hashtext('pay:' || t.mannequin_id || ':' || t.mois));
    if exists (select 1 from paiements_mannequins where mannequin_id = t.mannequin_id and objet = 'mensualite' and mois = t.mois and statut = 'valide') then
      -- payé deux fois (ancienne tentative payée après une nouvelle, ou déjà payé par Wave) : l’argent est arrivé,
      -- la mensualité n’est pas comptée deux fois, l’agence rembourse ou reporte sur le mois suivant
      update pay_transactions set statut = 'reussi', frais = round(p_frais)::int, net = round(p_net)::int, termine_le = now(), maj_le = now(),
             ref_externe = coalesce(ref_externe, p_ref_externe), a_verifier = 'Mois déjà payé : paiement en double, à rembourser ou à reporter'
       where id = t.id;
      update pay_evenements set resultat = 'réussi mais mois déjà payé : à rembourser' where id = ev;
      return json_build_object('ok', true, 'statut', 'reussi', 'doublon', true);
    end if;
    -- même chemin qu’un paiement validé par l’agence : déclaré puis validé (reçu, comptabilité, message de l’application)
    insert into paiements_mannequins (mannequin_id, objet, mois, montant, mode)
    values (t.mannequin_id, 'mensualite', t.mois, t.montant, t.moyen) returning id into pid;
    update paiements_mannequins set statut = 'valide', valide_le = now() where id = pid;
    update pay_transactions set statut = 'reussi', paiement_id = pid, frais = round(p_frais)::int, net = round(p_net)::int,
           ref_externe = coalesce(ref_externe, p_ref_externe), termine_le = now(), maj_le = now() where id = t.id;
    update pay_evenements set resultat = 'réussi : mensualité validée, reçu créé' where id = ev;
    return json_build_object('ok', true, 'statut', 'reussi', 'paiement_id', pid);
  end if;

  if nouveau = 'rembourse' then
    if t.statut = 'reussi' then
      update pay_transactions set statut = 'rembourse',
        a_verifier = case when t.objet = 'cours_talons' then 'Remboursé par GeniusPay : vérifier l''inscription aux cours de talons'
          when t.objet = 'inscription' then 'Remboursé par GeniusPay : vérifier l''inscription (fiche au registre et paiements validés)'
          else 'Remboursé par GeniusPay : vérifier la mensualité' end, maj_le = now() where id = t.id;
      v_resultat := 'remboursé : l''agence vérifie';
    else v_resultat := 'remboursement d''un paiement non réussi : ignoré'; end if;
  elsif t.statut in ('reussi', 'rembourse') then
    v_resultat := 'statut « ' || nouveau || ' » après réussite : ignoré';
  elsif nouveau = 'en_attente' then
    v_resultat := 'toujours en attente';
  elsif t.statut = 'annule' then
    v_resultat := 'tentative déjà remplacée : ' || nouveau;
  else
    update pay_transactions set statut = nouveau, termine_le = now(), maj_le = now(), ref_externe = coalesce(ref_externe, p_ref_externe) where id = t.id;
    v_resultat := 'paiement ' || nouveau;
    if t.objet = 'cours_talons' then perform cours_talons_paiement_abandonne(t.inscription_id); end if;
  end if;
  update pay_evenements set resultat = left(v_resultat, 300) where id = ev;
  return json_build_object('ok', true, 'statut', (select statut from pay_transactions where id = t.id));
end;
$$;
revoke all on function pay_confirmer(text, text, text, numeric, text, text, numeric, numeric, text, text, text, boolean) from public, anon, authenticated;

grant execute on function pay_talons_preparer(uuid, text, text, text), pay_talons_etat(text), pay_talons_nettoyer(), pay_talons_abandonner(uuid),
  pay_creation_echouee(text, text), pay_confirmer(text, text, text, numeric, text, text, numeric, numeric, text, text, text, boolean) to service_role;

-- =====================================================================================================
-- ÉTAPE C (même fichier, 01/12/2026, demande de la propriétaire) : paiement en ligne de l’INSCRIPTION des nouvelles
-- mannequins (25 000 FCFA : 15 000 d’inscription + 10 000 du 1er mois). Même principe, en plus sûr encore : RIEN n’est
-- enregistré ni consommé avant le paiement, le code reste valable (elle peut réessayer). Ses informations attendent dans
-- pay_inscriptions_attente (lisible par le serveur seulement, gardé au plus 4 jours). Paiement reçu : le chemin habituel
-- crée sa fiche au registre et ses deux paiements (inscription_simplifiee_payer, sans copie), puis ils sont validés :
-- reçu numéroté, Comptabilité et message de l’application se font tout seuls, par les déclencheurs en place.
-- =====================================================================================================
-- C1. Transactions : aussi pour une inscription

-- Informations de l’inscription en attente du paiement (jamais lisibles depuis un navigateur ni par l’équipe)
create table if not exists pay_inscriptions_attente (
  transaction_id uuid primary key references pay_transactions(id) on delete cascade,
  code text not null check (length(code) <= 100),
  naissance date not null,
  infos jsonb not null check (length(infos::text) <= 4000),
  cree_le timestamptz not null default now()
);
create index if not exists pay_inscriptions_attente_code on pay_inscriptions_attente (code);
alter table pay_inscriptions_attente enable row level security;
revoke all on pay_inscriptions_attente from anon, authenticated;

-- C2. Préparer le paiement (le serveur a reçu le code, la date de naissance, les 4 chiffres et les informations).
--    Tout est vérifié par un ESSAI à blanc du chemin habituel (inscription_simplifiee_payer), aussitôt annulé : mêmes
--    règles, aucune copie (code, règlement, parent d’une mineure…). Le montant est celui que ce chemin enregistre.
create or replace function pay_inscription_preparer(p_code text, p_naissance date, p_infos jsonb, p_env text)
returns json language plpgsql security definer set search_path = public as $$
declare
  code_n text := upper(trim(coalesce(p_code, '')));
  montant_du int;
  essai_id uuid;
  t pay_transactions;
begin
  perform pay_exiger_serveur();
  if p_env not in ('sandbox', 'live') then raise exception 'Environnement inconnu.'; end if;
  if not paiement_en_ligne_ouvert() then raise exception 'Le paiement en ligne n''est pas encore ouvert.'; end if;
  perform pg_advisory_xact_lock(hashtext('pay:insc:' || code_n));   -- deux clics en même temps : l’un après l’autre
  begin
    essai_id := inscription_simplifiee_payer(p_code, p_naissance, p_infos);
    select sum(montant) into montant_du from paiements_mannequins where mannequin_id = essai_id;
    raise exception 'ESSAI_A_BLANC_OK';
  exception when others then
    if sqlerrm <> 'ESSAI_A_BLANC_OK' then raise; end if;   -- (code invalide, règlement, parent… : la phrase d’origine)
  end;
  if coalesce(montant_du, 0) < 200 then raise exception 'Montant à confirmer avec l''agence.'; end if;
  select x.* into t from pay_transactions x join pay_inscriptions_attente a on a.transaction_id = x.id
   where a.code = code_n and x.objet = 'inscription' and x.statut in ('cree', 'en_attente') order by x.cree_le desc limit 1;
  if found then
    -- (relecture) un paiement peut encore être en cours de confirmation sur ce lien : on le redonne, jamais un second
    if t.lien is not null and t.expire_le > now() then
      update pay_inscriptions_attente set infos = p_infos, naissance = p_naissance where transaction_id = t.id;   -- (dernières corrections)
      return json_build_object('reference', t.reference, 'montant', t.montant, 'lien', t.lien, 'reprise', true);
    end if;
    if t.statut = 'cree' and t.cree_le > now() - interval '1 minute' then
      raise exception 'Votre paiement est en cours de préparation : réessayez dans quelques secondes.'; end if;
    update pay_transactions set statut = 'annule', maj_le = now(), termine_le = now() where id = t.id;
    insert into pay_evenements (transaction_id, reference, source, resultat) values (t.id, t.reference, 'creation', 'remplacée par une nouvelle tentative');
  end if;
  -- (anti-abus) au plus 10 tentatives par heure pour un même code
  if (select count(*) from pay_inscriptions_attente where code = code_n and cree_le > now() - interval '1 hour') >= 10 then
    raise exception 'Trop de tentatives de paiement : réessayez dans une heure ou écrivez à l''agence.'; end if;
  insert into pay_transactions (reference, environnement, objet, montant)
  values ('MA2M-' || to_char(now() at time zone 'Africa/Abidjan', 'YYMM') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 10)),
          p_env, 'inscription', montant_du)
  returning * into t;
  insert into pay_inscriptions_attente (transaction_id, code, naissance, infos) values (t.id, code_n, p_naissance, p_infos);
  insert into pay_evenements (transaction_id, reference, source, resultat) values (t.id, t.reference, 'creation', 'tentative créée (inscription)');
  return json_build_object('reference', t.reference, 'montant', t.montant, 'lien', null, 'reprise', false,
    'nom', left(p_infos ->> 'full_name', 120), 'telephone', left(p_infos ->> 'telephone', 40));
end;
$$;
revoke all on function pay_inscription_preparer(text, date, jsonb, text) from public, anon, authenticated;

-- C3. Paiement reçu : la fiche au registre et ses deux paiements, par le chemin habituel, puis validés
create or replace function pay_inscription_enregistrer(p_transaction uuid, p_ref_externe text)
returns text language plpgsql security definer set search_path = public as $$
declare
  a pay_inscriptions_attente;
  v_id uuid;
  pid uuid;
begin
  select * into a from pay_inscriptions_attente where transaction_id = p_transaction;
  if not found then return 'Informations de l’inscription introuvables : paiement à vérifier'; end if;
  begin
    v_id := inscription_simplifiee_payer(a.code, a.naissance, a.infos);
  exception when others then
    return left('Inscription impossible (' || sqlerrm || ') : paiement à rembourser ou à vérifier', 300);
  end;
  -- (le moyen réel, Wave, Orange…, n’est pas connu : l’argent arrive chez GeniusPay, rangé sur le compte Wave)
  update paiements_mannequins set statut = 'valide', valide_le = now() where mannequin_id = v_id and statut = 'declare';
  select id into pid from paiements_mannequins where mannequin_id = v_id and objet = 'inscription' limit 1;
  update pay_transactions set mannequin_id = v_id, paiement_id = pid where id = p_transaction;
  delete from pay_inscriptions_attente where code = a.code;   -- (données personnelles : plus besoin)
  perform journaliser('Inscription payée en ligne (GeniusPay ' || coalesce(p_ref_externe, '') || ')', 'agence_mannequins', v_id::text, null, null);
  return null;
end;
$$;
revoke all on function pay_inscription_enregistrer(uuid, text) from public, anon, authenticated;

-- C4. Où en est le paiement ? (page de retour : la référence seule)
create or replace function pay_inscription_etat(p_reference text)
returns json language plpgsql stable security definer set search_path = public as $$
declare t pay_transactions;
begin
  perform pay_exiger_serveur();
  select * into t from pay_transactions where reference = p_reference and objet = 'inscription';
  if not found then return null; end if;
  return json_build_object('reference', t.reference, 'statut', t.statut, 'montant', t.montant, 'ref_externe', t.ref_externe,
    'inscrite', t.mannequin_id is not null);
end;
$$;
revoke all on function pay_inscription_etat(text) from public, anon, authenticated;

-- C5. Le matin : informations gardées tant que le paiement peut encore être confirmé (le serveur revérifie pendant
--     3 jours, pay_a_verifier), puis effacées : tentative close depuis plus de 26 h, et dans tous les cas après 4 jours
create or replace function pay_inscriptions_nettoyer()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform pay_exiger_serveur();
  update pay_transactions set statut = 'expire', termine_le = now(), maj_le = now()
   where objet = 'inscription' and statut in ('cree', 'en_attente') and cree_le < now() - interval '4 days';
  delete from pay_inscriptions_attente a using pay_transactions t
   where t.id = a.transaction_id and ((t.statut not in ('cree', 'en_attente') and a.cree_le < now() - interval '26 hours') or a.cree_le < now() - interval '4 days');
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function pay_inscriptions_nettoyer() from public, anon, authenticated;

grant execute on function pay_inscription_preparer(text, date, jsonb, text), pay_inscription_etat(text), pay_inscriptions_nettoyer() to service_role;

-- 8. L’agence est prévenue (notification) quand un dossier « paiement en cours » est payé ou abandonné, et quand une
--    élève « Paiera plus tard » paie en ligne avec son lien (l’arrivée du
--    dossier, elle, n’est pas annoncée : api/notifications-webhook.js l’ignore tant qu’il n’est pas payé). Même
--    fonction que la notification d’une nouvelle inscription (rien de recopié, pas de secret dans ce fichier).
do $$
begin
  if exists (select 1 from pg_proc where proname = 'notifier_push_notification') then
    execute 'drop trigger if exists trg_notif_cours_talons_paye on cours_talons';
    execute 'create trigger trg_notif_cours_talons_paye after update of statut on cours_talons for each row '
      || 'when ((old.statut = ''paiement_en_cours'' and new.statut is distinct from ''paiement_en_cours'') '
      || 'or (old.valide_le is null and new.valide_le is not null and new.valide_par is null)) execute function notifier_push_notification()';
  end if;
end $$;

-- Vérification (doit afficher : statut ok, objet ok, fonctions 6, fonctions_inscription 4)
select (select pg_get_constraintdef(oid) like '%paiement_en_cours%' from pg_constraint where conname = 'cours_talons_statut_check') as statut_ok,
       (select pg_get_constraintdef(oid) like '%cours_talons%' and pg_get_constraintdef(oid) like '%inscription%' from pg_constraint where conname = 'pay_transactions_objet_check') as objet_ok,
       (select count(*) from pg_proc where proname in ('pay_talons_preparer', 'pay_talons_etat', 'pay_talons_nettoyer', 'cours_talons_paiement_enregistrer',
         'cours_talons_paiement_abandonne', 'paiement_en_ligne_ouvert')) as fonctions,
       (select count(*) from pg_proc where proname in ('pay_inscription_preparer', 'pay_inscription_enregistrer', 'pay_inscription_etat', 'pay_inscriptions_nettoyer')) as fonctions_inscription;

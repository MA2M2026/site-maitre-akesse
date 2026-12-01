-- =====================================================================================================
-- MA2M Payment System — étape A : paiement en ligne des mensualités par GeniusPay (30/11/2026, plan validé par
-- la propriétaire : PLAN-PAIEMENTS-GENIUSPAY.md). À COLLER UNE FOIS dans Supabase (SQL Editor). Rien n'est effacé,
-- peut être recollé sans risque.
--
-- Principe : le navigateur ne valide JAMAIS un paiement. Le serveur (api/paiement.js, clé secrète) prépare une
-- « transaction » avec le prix pris dans la base, demande le lien de paiement à GeniusPay, puis seul l'avis signé de
-- GeniusPay (ou la vérification du serveur auprès de GeniusPay) la passe à « réussi ». La mensualité est alors
-- enregistrée dans paiements_mannequins comme un paiement validé : le reçu numéroté, la comptabilité et le message de
-- l'application se font tout seuls, par les déclencheurs déjà en place (un seul reçu par paiement).
--
--  - moyens_paiement.en_ligne : un moyen allumé « en ligne » passe par GeniusPay (plus de numéro à copier ni de
--    « J'ai payé ») ; éteint, il reste comme avant. Rien à changer dans le site pour allumer ou éteindre.
--  - pay_transactions : chaque paiement en ligne (référence MA2M unique, référence GeniusPay, montant, statut…).
--    Une seule tentative ouverte par mois : un double clic ou un retour plus tard redonne le même lien.
--  - pay_evenements : journal de tout ce qui arrive (création, avis GeniusPay, vérifications), sans aucune donnée
--    bancaire, code PIN ni code de validation. Un avis rejoué (même identifiant de livraison) n'est traité qu'une fois.
--  - Fonctions pay_* : réservées au serveur (service_role), jamais appelables depuis un navigateur.
-- Le prestataire n'apparaît que dans la colonne « prestataire » : un autre pourra s'ajouter sans refaire les tables.
-- =====================================================================================================

-- 1. Moyens de paiement : interrupteur « en ligne »
alter table moyens_paiement add column if not exists en_ligne boolean not null default false;

create or replace function moyens_paiement_garde_fous()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- (comme les liens Wave : administrateur principal, avec un code récent — changer où arrive l’argent est sensible)
  if not portail_est_principal() then raise exception 'Seul l''administrateur principal peut modifier les moyens de paiement.'; end if;
  perform portail_exiger_auth_recente();
  if NEW.code <> OLD.code then raise exception 'Le code d''un moyen ne change pas.'; end if;
  if NEW.en_ligne and NEW.code not in ('wave', 'orange_money', 'mtn_money', 'moov_money', 'carte') then
    raise exception '% ne se paie pas en ligne.', NEW.nom; end if;
  -- (30/11/2026) payé en ligne par GeniusPay : pas besoin du numéro ni du lien de l'agence
  if NEW.actif and not NEW.en_ligne and NEW.code in ('orange_money', 'mtn_money', 'moov_money') and NEW.numero is null then
    raise exception 'Indiquez le numéro qui reçoit les paiements avant d''allumer %.', NEW.nom; end if;
  if NEW.actif and not NEW.en_ligne and NEW.code = 'carte' and NEW.lien is null then raise exception 'Indiquez le lien de paiement par carte avant de l''allumer.'; end if;
  if NEW.actif and NEW.code = 'virement' and NEW.rib is null then raise exception 'Indiquez la banque et le RIB avant d''allumer le virement.'; end if;
  NEW.maj_le := now(); NEW.maj_par := auth.uid();
  return NEW;
end;
$$;

-- Moyens allumés, pour les pages de paiement (aussi la page d’inscription, sans compte) : + « en_ligne »
create or replace function moyens_paiement_publics()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', code, 'nom', nom, 'numero', numero, 'titulaire', titulaire, 'lien', lien,
    'rib', rib, 'consignes', consignes, 'en_ligne', en_ligne) order by ordre), '[]'::jsonb)
  from moyens_paiement where actif;
$$;
revoke all on function moyens_paiement_publics() from public;
grant execute on function moyens_paiement_publics() to anon, authenticated;

-- 2. Contrôle commun « ce mois peut-il être payé ? » (UNE copie : mensualite_declarer et le paiement en ligne)
--    Renvoie null si oui, sinon la phrase à montrer.
create or replace function mensualite_controle(p_mannequin uuid, p_mois date)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  a agence_mannequins;
  m date := date_trunc('month', p_mois)::date;
  courant date := date_trunc('month', now())::date;
begin
  select * into a from agence_mannequins where id = p_mannequin and statut = 'actif';
  if not found then return 'Espace non rattaché à l''agence : contactez l''agence.'; end if;
  if mois_conge(m) then return 'Pas de mensualité en décembre, janvier et février : ce sont les congés.'; end if;
  if m < date_trunc('month', greatest(a.date_entree, a.cree_le::date)) or m > formation_fin(a.id)
     or (m > courant and (select count(*) from generate_series(courant + interval '1 month', m, interval '1 month') g where not mois_conge(g::date)) > 3) then
    return 'Mois hors de votre formation.';
  end if;
  if mensualite_etat_regle(a.id, m, formation_fin(a.id), mensualite_a_conge_paye(a.id)) in ('paye', 'attente') then
    return 'Ce mois est déjà payé ou en cours de vérification.'; end if;
  return null;
end;
$$;
revoke all on function mensualite_controle(uuid, date) from public, anon, authenticated;

create or replace function mensualite_declarer(p_mois date)
returns void language plpgsql security definer set search_path = public as $$
declare
  a agence_mannequins;
  m date := date_trunc('month', p_mois)::date;
  refus text;
begin
  select * into a from agence_mannequins where user_id = auth.uid() and statut = 'actif';
  if not found then raise exception 'Espace non rattaché à l''agence : contactez l''agence.'; end if;
  refus := mensualite_controle(a.id, m);
  if refus is not null then raise exception '%', refus; end if;
  insert into paiements_mannequins (mannequin_id, objet, mois, montant, mode) values (a.id, 'mensualite', m, a.mensualite, 'wave');
end;
$$;

-- 3. Tables
create table if not exists pay_transactions (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^MA2M-[0-9]{4}-[0-9A-F]{10}$'),
  prestataire text not null default 'geniuspay' check (prestataire in ('geniuspay')),
  environnement text not null check (environnement in ('sandbox', 'live')),
  ref_externe text unique check (ref_externe is null or length(ref_externe) <= 80),
  objet text not null check (objet in ('mensualite')),
  mannequin_id uuid not null references agence_mannequins(id),
  user_id uuid references auth.users(id),
  mois date,
  moyen text not null check (moyen in ('wave', 'orange_money', 'mtn_money', 'moov_money', 'carte')),
  montant int not null check (montant >= 200 and montant <= 2000000),
  devise text not null default 'XOF' check (devise = 'XOF'),
  frais int check (frais is null or frais >= 0),
  net int,
  statut text not null default 'cree' check (statut in ('cree', 'en_attente', 'reussi', 'echoue', 'annule', 'expire', 'rembourse')),
  a_verifier text check (a_verifier is null or length(a_verifier) <= 300),   -- ex. payé deux fois : à rembourser
  lien text check (lien is null or lien ~ '^https://[^\s]+$'),
  expire_le timestamptz,
  paiement_id uuid unique references paiements_mannequins(id),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  termine_le timestamptz,
  check (objet <> 'mensualite' or mois is not null)
);
-- une seule tentative ouverte par mensualité (double clic, deux onglets : la base refuse la seconde)
create unique index if not exists pay_une_ouverte on pay_transactions (mannequin_id, mois)
  where objet = 'mensualite' and statut in ('cree', 'en_attente');
create index if not exists pay_transactions_statut on pay_transactions (statut, cree_le);

create table if not exists pay_evenements (
  id bigserial primary key,
  transaction_id uuid references pay_transactions(id),
  reference text,
  source text not null check (source in ('creation', 'webhook', 'verification', 'agence')),
  evenement text check (evenement is null or length(evenement) <= 60),
  livraison text unique check (livraison is null or length(livraison) <= 120),
  signature_ok boolean,
  statut_recu text check (statut_recu is null or length(statut_recu) <= 30),
  montant_recu numeric,
  devise_recue text check (devise_recue is null or length(devise_recue) <= 5),
  environnement text check (environnement is null or environnement in ('sandbox', 'live')),
  resultat text not null check (length(resultat) <= 300),
  recu_le timestamptz not null default now()
);
create index if not exists pay_evenements_transaction on pay_evenements (transaction_id, recu_le);

alter table pay_transactions enable row level security;
alter table pay_evenements enable row level security;
revoke all on pay_transactions, pay_evenements from anon, authenticated;
grant select on pay_transactions, pay_evenements to authenticated;
drop policy if exists pay_transactions_lecture on pay_transactions;
create policy pay_transactions_lecture on pay_transactions for select using (portail_peut('paiements') or portail_peut('compta'));
drop policy if exists pay_evenements_lecture on pay_evenements;
create policy pay_evenements_lecture on pay_evenements for select using (portail_peut('paiements') or portail_peut('compta'));
-- (aucune règle d'écriture : seules les fonctions pay_* du serveur écrivent)
drop trigger if exists audit_pay_transactions on pay_transactions;
create trigger audit_pay_transactions after insert or update or delete on pay_transactions for each row execute function audit_ecriture();

-- 4. Fonctions du serveur
create or replace function pay_exiger_serveur()
returns void language plpgsql stable set search_path = public as $$
begin
  if not est_ecriture_serveur() then raise exception 'Réservé au serveur de l''agence.'; end if;
end;
$$;
revoke all on function pay_exiger_serveur() from public, anon, authenticated;

-- 4a. Préparer le paiement d'une mensualité (le serveur a vérifié le jeton de connexion : p_user = la mannequin).
--     Tentative ouverte encore valable avec le même moyen : on la redonne (pas de second paiement possible).
create or replace function pay_mensualite_preparer(p_user uuid, p_mois date, p_moyen text, p_env text)
returns json language plpgsql security definer set search_path = public as $$
declare
  a agence_mannequins;
  m date := date_trunc('month', p_mois)::date;
  t pay_transactions;
  refus text;
begin
  perform pay_exiger_serveur();
  if p_env not in ('sandbox', 'live') then raise exception 'Environnement inconnu.'; end if;
  if not exists (select 1 from moyens_paiement where code = p_moyen and actif and en_ligne) then
    raise exception 'Ce moyen de paiement n''est pas disponible en ligne.'; end if;
  select * into a from agence_mannequins where user_id = p_user and statut = 'actif';
  if not found then raise exception 'Espace non rattaché à l''agence : contactez l''agence.'; end if;
  perform pg_advisory_xact_lock(hashtext('pay:' || a.id || ':' || m));   -- deux clics en même temps : l'un après l'autre
  select * into t from pay_transactions where mannequin_id = a.id and mois = m and objet = 'mensualite' and statut in ('cree', 'en_attente');
  if found then
    if t.moyen = p_moyen and t.environnement = p_env and t.lien is not null and t.expire_le > now() + interval '10 minutes' then
      return json_build_object('reference', t.reference, 'montant', t.montant, 'lien', t.lien, 'reprise', true);
    end if;
    -- (double clic très rapide) le premier clic attend encore le lien de GeniusPay : on ne lance pas un second paiement
    if t.statut = 'cree' and t.cree_le > now() - interval '1 minute' then
      raise exception 'Votre paiement est en cours de préparation : réessayez dans quelques secondes.'; end if;
    -- autre moyen ou lien bientôt expiré : l'ancienne tentative est close ici (si elle est payée quand même, l'avis de
    -- GeniusPay la retrouvera : voir pay_confirmer, cas « payé deux fois »)
    update pay_transactions set statut = 'annule', maj_le = now(), termine_le = now() where id = t.id;
    insert into pay_evenements (transaction_id, reference, source, resultat) values (t.id, t.reference, 'creation', 'remplacée par une nouvelle tentative');
  end if;
  refus := mensualite_controle(a.id, m);
  if refus is not null then raise exception '%', refus; end if;
  -- (anti-abus) au plus 10 tentatives par heure et par mannequin : changer de moyen en boucle ne crée pas des dizaines
  -- de paiements chez GeniusPay
  if (select count(*) from pay_transactions where mannequin_id = a.id and cree_le > now() - interval '1 hour') >= 10 then
    raise exception 'Trop de tentatives de paiement : réessayez dans une heure ou écrivez à l''agence.'; end if;
  insert into pay_transactions (reference, environnement, objet, mannequin_id, user_id, mois, moyen, montant)
  values ('MA2M-' || to_char(now() at time zone 'Africa/Abidjan', 'YYMM') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 10)),
          p_env, 'mensualite', a.id, p_user, m, p_moyen, a.mensualite)
  returning * into t;
  insert into pay_evenements (transaction_id, reference, source, resultat) values (t.id, t.reference, 'creation', 'tentative créée');
  return json_build_object('reference', t.reference, 'montant', t.montant, 'lien', null, 'reprise', false,
    'nom', a.full_name, 'telephone', a.telephone, 'email', a.email, 'mois', m);
end;
$$;
revoke all on function pay_mensualite_preparer(uuid, date, text, text) from public, anon, authenticated;

-- 4b. GeniusPay a donné son lien (ou a refusé de le créer)
create or replace function pay_lien_enregistrer(p_reference text, p_ref_externe text, p_lien text, p_expire timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform pay_exiger_serveur();
  update pay_transactions set ref_externe = p_ref_externe, lien = p_lien, expire_le = coalesce(p_expire, now() + interval '23 hours'),
         statut = 'en_attente', maj_le = now()
   where reference = p_reference and statut = 'cree';
  if not found then raise exception 'Transaction introuvable ou déjà commencée.'; end if;
end;
$$;
revoke all on function pay_lien_enregistrer(text, text, text, timestamptz) from public, anon, authenticated;

create or replace function pay_creation_echouee(p_reference text, p_motif text)
returns void language plpgsql security definer set search_path = public as $$
declare t pay_transactions;
begin
  perform pay_exiger_serveur();
  update pay_transactions set statut = 'echoue', maj_le = now(), termine_le = now() where reference = p_reference and statut = 'cree' returning * into t;
  insert into pay_evenements (transaction_id, reference, source, resultat) values (t.id, p_reference, 'creation', left('lien refusé : ' || coalesce(p_motif, '?'), 300));
end;
$$;
revoke all on function pay_creation_echouee(text, text) from public, anon, authenticated;

-- 4c. Avis de GeniusPay (signature déjà vérifiée par le serveur) ou réponse d'une vérification du serveur.
--     Jamais de retour en arrière (un paiement réussi ne redevient pas « échoué ») ; montant, devise et environnement
--     doivent correspondre exactement, sinon rien n'est validé et l'agence est prévenue (a_verifier).
create or replace function pay_confirmer(p_reference text, p_ref_externe text, p_statut text, p_montant numeric, p_devise text,
  p_env text, p_frais numeric, p_net numeric, p_source text, p_evenement text, p_livraison text, p_signature_ok boolean)
returns json language plpgsql security definer set search_path = public as $$
declare
  t pay_transactions;
  nouveau text;
  pid uuid;
  v_resultat text;
  ev bigint;
begin
  perform pay_exiger_serveur();
  if p_source not in ('webhook', 'verification') then raise exception 'Source inconnue.'; end if;
  -- avis déjà reçu (GeniusPay renvoie le même avis) : rien de plus. Seuls les avis authentiques gardent leur numéro de
  -- livraison : un faux avis ne peut pas « réserver » le numéro d'un vrai pour le faire ignorer ensuite.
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
    perform pg_advisory_xact_lock(hashtext('pay:' || t.mannequin_id || ':' || t.mois));
    if exists (select 1 from paiements_mannequins where mannequin_id = t.mannequin_id and objet = 'mensualite' and mois = t.mois and statut = 'valide') then
      -- payé deux fois (ancienne tentative payée après une nouvelle, ou déjà payé par Wave) : l'argent est arrivé,
      -- la mensualité n'est pas comptée deux fois, l'agence rembourse ou reporte sur le mois suivant
      update pay_transactions set statut = 'reussi', frais = round(p_frais)::int, net = round(p_net)::int, termine_le = now(), maj_le = now(),
             ref_externe = coalesce(ref_externe, p_ref_externe), a_verifier = 'Mois déjà payé : paiement en double, à rembourser ou à reporter'
       where id = t.id;
      update pay_evenements set resultat = 'réussi mais mois déjà payé : à rembourser' where id = ev;
      return json_build_object('ok', true, 'statut', 'reussi', 'doublon', true);
    end if;
    -- même chemin qu'un paiement validé par l'agence : déclaré puis validé (reçu, comptabilité, message de l'application)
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
      update pay_transactions set statut = 'rembourse', a_verifier = 'Remboursé par GeniusPay : vérifier la mensualité', maj_le = now() where id = t.id;
      v_resultat := 'remboursé : l''agence vérifie la mensualité';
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
  end if;
  update pay_evenements set resultat = left(v_resultat, 300) where id = ev;
  return json_build_object('ok', true, 'statut', (select statut from pay_transactions where id = t.id));
end;
$$;
revoke all on function pay_confirmer(text, text, text, numeric, text, text, numeric, numeric, text, text, text, boolean) from public, anon, authenticated;

-- 4d. Où en est mon paiement ? (page de retour : la mannequin ne voit que les siens)
create or replace function pay_etat(p_user uuid, p_reference text)
returns json language plpgsql stable security definer set search_path = public as $$
declare t pay_transactions;
begin
  perform pay_exiger_serveur();
  select * into t from pay_transactions where reference = p_reference and user_id = p_user;
  if not found then return null; end if;
  return json_build_object('reference', t.reference, 'statut', t.statut, 'montant', t.montant, 'mois', t.mois, 'moyen', t.moyen,
    'ref_externe', t.ref_externe, 'environnement', t.environnement,
    'recu', (select numero from recus_paiements where paiement_id = t.paiement_id));
end;
$$;
revoke all on function pay_etat(uuid, text) from public, anon, authenticated;

-- 4e. Transactions à revérifier auprès de GeniusPay (avis perdu, page fermée) : en attente depuis plus de 5 minutes
create or replace function pay_a_verifier(p_limite int default 30)
returns table (reference text, ref_externe text, environnement text) language sql stable security definer set search_path = public as $$
  select reference, ref_externe, environnement from pay_transactions
   where statut = 'en_attente' and ref_externe is not null and maj_le < now() - interval '5 minutes' and cree_le > now() - interval '3 days'
   order by maj_le limit least(greatest(p_limite, 1), 100);
$$;
revoke all on function pay_a_verifier(int) from public, anon, authenticated;

-- Le serveur (service_role) appelle ces fonctions ; personne d'autre
grant execute on function pay_mensualite_preparer(uuid, date, text, text), pay_lien_enregistrer(text, text, text, timestamptz),
  pay_creation_echouee(text, text), pay_confirmer(text, text, text, numeric, text, text, numeric, numeric, text, text, text, boolean),
  pay_etat(uuid, text), pay_a_verifier(int) to service_role;

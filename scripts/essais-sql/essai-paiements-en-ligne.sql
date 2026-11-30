-- Essais de supabase-paiements-en-ligne.sql (base locale jetable). Chaque ligne « OK » ou « ÉCHEC ».
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
create table resultats (n serial, ok boolean, quoi text);
create function verifier(c boolean, q text) returns void language sql as $$ insert into resultats (ok, quoi) values (coalesce(c, false), q) $$;
create function refuse(sql text, attendu text) returns boolean language plpgsql as $$
begin execute sql; return false; exception when others then return sqlerrm ilike '%' || attendu || '%'; end $$;
grant execute on function verifier(boolean, text), refuse(text, text) to anon, authenticated, service_role;
grant insert on resultats to anon, authenticated, service_role; grant usage on sequence resultats_n_seq to anon, authenticated, service_role;

insert into auth.users values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into agence_mannequins (id, full_name, telephone, user_id, date_entree, mensualite) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'KONÉ AWA', '0701020304', '11111111-1111-1111-1111-111111111111', '2026-09-01', 10000),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'TRAORÉ BINTOU', '0705060708', '22222222-2222-2222-2222-222222222222', '2026-09-01', 20000);
-- la propriétaire allume Orange Money « en ligne » (sans numéro : GeniusPay s'en charge)
set essai.principal = '1';
update moyens_paiement set actif = true, en_ligne = true where code in ('orange_money', 'wave');
select verifier((select actif and en_ligne and numero is null from moyens_paiement where code = 'orange_money'), 'Orange Money allumé en ligne sans numéro');
select verifier(refuse($$update moyens_paiement set actif = true where code = 'mtn_money'$$, 'numéro'), 'MTN allumé sans en ligne : numéro toujours exigé');
select verifier(refuse($$update moyens_paiement set en_ligne = true where code = 'virement'$$, 'ne se paie pas en ligne'), 'virement : pas de paiement en ligne');
select verifier((select (x->>'en_ligne')::boolean from jsonb_array_elements(moyens_paiement_publics()) x where x->>'code' = 'orange_money'), 'moyens publics : « en_ligne » transmis aux écrans');
reset essai.principal;

-- 1. Un navigateur (visiteur ou mannequin connectée) ne peut rien appeler ni lire
set role anon;
select verifier(refuse($$select pay_mensualite_preparer('11111111-1111-1111-1111-111111111111', '2026-11-01', 'orange_money', 'sandbox')$$, 'permission'), 'visiteur : préparer un paiement refusé');
reset role;
set role authenticated; set essai.uid = '11111111-1111-1111-1111-111111111111';
select verifier(refuse($$select pay_confirmer('MA2M-2611-0000000000', null, 'completed', 10000, 'XOF', 'sandbox', 0, 10000, 'webhook', 'payment.success', 'x', true)$$, 'permission'), 'mannequin connectée : se valider soi-même refusé');
select verifier(refuse($$select pay_etat('11111111-1111-1111-1111-111111111111', 'x')$$, 'permission'), 'mannequin connectée : appel direct de pay_etat refusé');
select verifier((select count(*) from pay_transactions) = 0, 'mannequin connectée : ne lit aucune transaction');
reset role; reset essai.uid;

-- 2. Le serveur prépare le paiement de novembre 2026 d'AWA (prix pris dans la base : 10 000)
set role service_role;
create temp table r as select pay_mensualite_preparer('11111111-1111-1111-1111-111111111111', '2026-11-15', 'orange_money', 'sandbox') j;
select verifier((select (j->>'montant')::int = 10000 and j->>'lien' is null and (j->>'reprise')::boolean = false and j->>'reference' ~ '^MA2M-[0-9]{4}-[0-9A-F]{10}$' from r), 'préparer : référence MA2M, montant de la base (10 000)');
select verifier(refuse($$select pay_mensualite_preparer('11111111-1111-1111-1111-111111111111', '2026-11-01', 'orange_money', 'sandbox')$$, 'en cours de préparation'), 'double clic pendant la préparation : refusé, pas de second paiement');
select verifier(refuse($$select pay_mensualite_preparer('11111111-1111-1111-1111-111111111111', '2026-11-01', 'mtn_money', 'sandbox')$$, 'pas disponible en ligne'), 'moyen non allumé en ligne : refusé');
select verifier(refuse($$select pay_mensualite_preparer('11111111-1111-1111-1111-111111111111', '2026-12-01', 'orange_money', 'sandbox')$$, 'congés'), 'décembre (congés) : refusé');
select verifier(refuse($$select pay_mensualite_preparer('33333333-3333-3333-3333-333333333333', '2026-11-01', 'orange_money', 'sandbox')$$, 'non rattaché'), 'compte inconnu : refusé');
select pay_lien_enregistrer((select j->>'reference' from r), 'MTX-AAAA111111', 'https://geniuspay.ci/checkout/MTX-AAAA111111', now() + interval '24 hours');
select verifier((select statut = 'en_attente' and lien like 'https://geniuspay.ci/%' from pay_transactions where reference = (select j->>'reference' from r)), 'lien GeniusPay enregistré : en attente');
-- elle ferme la page puis revient : même lien, aucune nouvelle transaction
create temp table r2 as select pay_mensualite_preparer('11111111-1111-1111-1111-111111111111', '2026-11-01', 'orange_money', 'sandbox') j;
select verifier((select (j->>'reprise')::boolean and j->>'reference' = (select j->>'reference' from r) from r2) and (select count(*) from pay_transactions) = 1, 'reprise : même paiement, même lien, rien en double');
select verifier(refuse($$insert into pay_transactions (reference, environnement, objet, mannequin_id, mois, moyen, montant) values ('MA2M-2611-ABCDEF0123', 'sandbox', 'mensualite', 'aaaaaaaa-0000-0000-0000-000000000001', '2026-11-01', 'wave', 10000)$$, 'pay_une_ouverte'), 'la base refuse une 2e tentative ouverte pour le même mois');

-- 3. Avis GeniusPay
select verifier((select pay_confirmer((select j->>'reference' from r), 'MTX-AAAA111111', 'completed', 10000, 'XOF', 'sandbox', 550, 9450, 'webhook', 'payment.success', 'liv-faux', false)->>'raison') = 'signature', 'avis à fausse signature : ignoré');
select pay_confirmer((select j->>'reference' from r), 'MTX-AAAA111111', 'completed', 10000, 'XOF', 'sandbox', 550, 9450, 'webhook', 'payment.success', 'liv-4', false);
select verifier((select count(*) = 0 from pay_evenements where livraison = 'liv-4'), 'faux avis : son numéro de livraison n''est pas gardé (le vrai passera)');
select verifier((select pay_confirmer((select j->>'reference' from r), 'MTX-AAAA111111', 'completed', 100, 'XOF', 'sandbox', 0, 100, 'webhook', 'payment.success', 'liv-1', true)->>'raison') = 'montant', 'montant modifié (100 au lieu de 10 000) : NON validé');
select verifier((select a_verifier like 'Montant reçu 100%' and statut = 'en_attente' from pay_transactions where reference = (select j->>'reference' from r)), 'montant modifié : l''agence est prévenue, rien de validé');
select verifier((select pay_confirmer((select j->>'reference' from r), 'MTX-AAAA111111', 'completed', 10000, 'XOF', 'live', 550, 9450, 'webhook', 'payment.success', 'liv-2', true)->>'raison') = 'environnement', 'avis « réel » pour un paiement de test : ignoré');
select verifier((select pay_confirmer((select j->>'reference' from r), 'MTX-BBBB222222', 'completed', 10000, 'XOF', 'sandbox', 550, 9450, 'webhook', 'payment.success', 'liv-3', true)->>'raison') = 'ref_externe', 'autre référence GeniusPay : ignoré');
select verifier((select pay_confirmer((select j->>'reference' from r), 'MTX-AAAA111111', 'completed', 10000.00, 'XOF', 'sandbox', 550.4, 9449.6, 'webhook', 'payment.success', 'liv-4', true)->>'statut') = 'reussi', 'bon avis signé : paiement réussi');
select verifier((select statut = 'reussi' and frais = 550 and net = 9450 and paiement_id is not null from pay_transactions where reference = (select j->>'reference' from r)), 'transaction réussie, frais et net notés');
select verifier((select count(*) = 1 and bool_and(statut = 'valide' and mode = 'orange_money' and montant = 10000 and valide_le is not null) from paiements_mannequins where mois = '2026-11-01'), 'mensualité de novembre validée (Orange Money, 10 000)');
select verifier((select count(*) from recus_paiements) = 1, 'un reçu numéroté créé');
select verifier((select count(*) from messages_app where statut = 'valide') = 1, 'message « paiement bien reçu » dans l''application');
select verifier((select pay_confirmer((select j->>'reference' from r), 'MTX-AAAA111111', 'completed', 10000, 'XOF', 'sandbox', 550, 9450, 'webhook', 'payment.success', 'liv-4', true)->>'deja')::boolean, 'même avis rejoué : rien de plus');
select verifier((select (pay_confirmer((select j->>'reference' from r), 'MTX-AAAA111111', 'completed', 10000, 'XOF', 'sandbox', 550, 9450, 'verification', null, null, null)->>'deja')::boolean), 'vérification du serveur après coup : rien de plus');
select verifier((select count(*) from recus_paiements) = 1 and (select count(*) from paiements_mannequins) = 1, 'toujours UN paiement et UN reçu');
select pay_confirmer((select j->>'reference' from r), 'MTX-AAAA111111', 'failed', 10000, 'XOF', 'sandbox', 0, 0, 'webhook', 'payment.failed', 'liv-5', true);
select verifier((select statut = 'reussi' from pay_transactions where reference = (select j->>'reference' from r)), 'avis « échoué » après réussite : ignoré (pas de retour en arrière)');
select verifier(refuse($$select pay_mensualite_preparer('11111111-1111-1111-1111-111111111111', '2026-11-01', 'orange_money', 'sandbox')$$, 'déjà payé'), 'mois déjà payé : nouveau paiement refusé');

-- 4. Payé deux fois : BINTOU commence par Orange, change pour Wave, puis paie les deux
create temp table b1 as select pay_mensualite_preparer('22222222-2222-2222-2222-222222222222', '2026-11-01', 'orange_money', 'sandbox') j;
select pay_lien_enregistrer((select j->>'reference' from b1), 'MTX-CCCC333333', 'https://geniuspay.ci/checkout/MTX-CCCC333333', now() + interval '24 hours');
create temp table b2 as select pay_mensualite_preparer('22222222-2222-2222-2222-222222222222', '2026-11-01', 'wave', 'sandbox') j;
select verifier((select statut = 'annule' from pay_transactions where reference = (select j->>'reference' from b1)) and (select (j->>'montant')::int = 20000 from b2), 'changement de moyen : ancienne tentative close, nouvelle à 20 000');
select pay_lien_enregistrer((select j->>'reference' from b2), 'MTX-DDDD444444', 'https://geniuspay.ci/checkout/MTX-DDDD444444', now() + interval '24 hours');
select verifier((select pay_confirmer((select j->>'reference' from b2), 'MTX-DDDD444444', 'completed', 20000, 'XOF', 'sandbox', 600, 19400, 'webhook', 'payment.success', 'liv-6', true)->>'statut') = 'reussi', 'Wave payé : réussi');
select verifier((select (pay_confirmer((select j->>'reference' from b1), 'MTX-CCCC333333', 'completed', 20000, 'XOF', 'sandbox', 1000, 19000, 'webhook', 'payment.success', 'liv-7', true)->>'doublon')::boolean), 'ancien lien Orange payé quand même : repéré comme doublon');
select verifier((select a_verifier like 'Mois déjà payé%' from pay_transactions where reference = (select j->>'reference' from b1)) and (select count(*) from paiements_mannequins where mannequin_id = 'aaaaaaaa-0000-0000-0000-000000000002') = 1, 'doublon : à rembourser, mensualité comptée une seule fois');

-- 5. Échec, référence inconnue, remboursement
select verifier((select pay_confirmer('MA2M-2611-FFFFFFFFFF', null, 'completed', 10000, 'XOF', 'sandbox', 0, 0, 'webhook', 'payment.success', 'liv-8', true)->>'raison') = 'reference', 'référence inconnue : ignoré');
select pay_confirmer((select j->>'reference' from b2), 'MTX-DDDD444444', 'refunded', 20000, 'XOF', 'sandbox', 0, 0, 'webhook', 'payment.refunded', 'liv-9', true);
select verifier((select statut = 'rembourse' and a_verifier like 'Remboursé%' from pay_transactions where reference = (select j->>'reference' from b2)), 'remboursement : noté, l''agence vérifie');
select verifier((select count(*) >= 12 from pay_evenements), 'journal : chaque avis est noté');
select verifier((select pay_etat('11111111-1111-1111-1111-111111111111', (select j->>'reference' from r))->>'recu') like 'REC-%', 'page de retour : statut et numéro du reçu');
select verifier(pay_etat('22222222-2222-2222-2222-222222222222', (select j->>'reference' from r)) is null, 'page de retour : on ne voit pas le paiement d''une autre');
reset role;

-- 5 bis. Anti-abus : au plus 10 tentatives par heure (on simule 10 tentatives récentes de BINTOU)
set role service_role;
select verifier(refuse($$select pay_mensualite_preparer('22222222-2222-2222-2222-222222222222', '2026-11-01', 'wave', 'sandbox')$$, 'déjà payé'), 'BINTOU : novembre déjà payé, refusé');
reset role;
insert into pay_transactions (reference, environnement, objet, mannequin_id, mois, moyen, montant, statut)
  select 'MA2M-2611-' || upper(substr(md5(g::text), 1, 10)), 'sandbox', 'mensualite', 'aaaaaaaa-0000-0000-0000-000000000002', '2027-03-01', 'wave', 20000, 'echoue' from generate_series(1, 10) g;
set role service_role;
select verifier(refuse($$select pay_mensualite_preparer('22222222-2222-2222-2222-222222222222', '2026-11-01', 'wave', 'sandbox')$$, 'déjà payé'), 'contrôle du mois avant le compteur');
select verifier(refuse($$select pay_mensualite_preparer('22222222-2222-2222-2222-222222222222', '2027-03-01', 'wave', 'sandbox')$$, 'Trop de tentatives'), '11e tentative dans l''heure : refusée');
reset role;
delete from pay_transactions where mois = '2027-03-01' and mannequin_id = 'aaaaaaaa-0000-0000-0000-000000000002';

-- 6. L'agence (rôle Paiements) lit les transactions, sans pouvoir les modifier
set role authenticated; set essai.uid = '11111111-1111-1111-1111-111111111111'; set essai.module = 'paiements';
select verifier((select count(*) from pay_transactions) = 3, 'rôle Paiements : voit les transactions');
select verifier(refuse($$update pay_transactions set statut = 'reussi'$$, 'permission'), 'rôle Paiements : ne peut pas modifier une transaction');
reset role; reset essai.uid; reset essai.module;

-- 7. mensualite_declarer (Wave, comme avant) utilise le même contrôle
set role authenticated; set essai.uid = '11111111-1111-1111-1111-111111111111';
select verifier(refuse($$select mensualite_declarer('2026-11-01')$$, 'déjà payé'), 'Wave « J''ai payé » : mois payé en ligne refusé');
reset role; reset essai.uid;

select (case when ok then 'OK     ' else 'ÉCHEC  ' end) || quoi from resultats order by n;
select 'BILAN : ' || count(*) filter (where ok) || ' / ' || count(*) from resultats;

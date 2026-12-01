-- Essais de supabase-paiement-talons.sql (01/12/2026) : paiement en ligne des cours de talons (choix A de la
-- propriétaire). Rien ne part chez GeniusPay : le serveur est imité (rôle service_role), les avis aussi.
\set ON_ERROR_STOP 1
set search_path = public, extensions;
reset role;
select set_config('request.jwt.claims', '', false);

-- 0. Paiement en ligne FERMÉ (aucun moyen « en ligne ») : « Je paie maintenant » se comporte comme avant
set role service_role;
select formulaire_public_enregistrer('cours_talons',
  '{"id":"00000000-0000-0000-0000-0000000e0001","formule":"prive_salle","nom":"Avant Ouverture","telephone":"+2250700001001","age":25,"decision":"maintenant","nb_seances":2}'::jsonb, '9.1.0.1');
reset role;
select essai((select statut = 'paiement_envoye' from cours_talons where id = '00000000-0000-0000-0000-0000000e0001'), 'paiement en ligne fermé : « Je paie maintenant » reste « paiement envoyé, à vérifier » (comme avant)');
set role service_role;
select essai_refuse($$select pay_talons_preparer('00000000-0000-0000-0000-0000000e0001', null, null, 'sandbox')$$, 'paiement en ligne fermé : le serveur ne prépare aucun paiement');
reset role;

-- La propriétaire allume Wave « en ligne » (essai : sans passer par l’écran de l’administratrice principale)
set session_replication_role = replica;
update moyens_paiement set actif = true, en_ligne = true where code = 'wave';
set session_replication_role = default;
select essai(paiement_en_ligne_ouvert(), 'Wave allumé en ligne : paiement en ligne ouvert');

-- 1. « Je paie maintenant » : le dossier arrive « paiement en cours », invisible pour l’agence tant qu’il n’est pas payé
set role service_role;
select formulaire_public_enregistrer('cours_talons',
  '{"id":"00000000-0000-0000-0000-0000000e0002","paiement_en_ligne":true,"formule":"prive_salle","nom":"Aya Paie","telephone":"+2250700001002","age":25,"decision":"maintenant","nb_seances":2,"moyen":"wave","reference_wave":"FAUX"}'::jsonb, '9.1.0.2');
select formulaire_public_enregistrer('cours_talons',
  '{"id":"00000000-0000-0000-0000-0000000e0003","formule":"groupe","nom":"Plus Tard","telephone":"+2250700001003","age":25,"decision":"plus_tard"}'::jsonb, '9.1.0.3');
reset role;
select essai((select statut = 'paiement_en_cours' and moyen is null and montant = 50000 from cours_talons where id = '00000000-0000-0000-0000-0000000e0002'),
  'payer maintenant (en ligne ouvert) : « paiement en cours », 50 000 imposés par la base, moyen choisi plus tard chez GeniusPay');
select essai((select statut = 'plus_tard' from cours_talons where id = '00000000-0000-0000-0000-0000000e0003'), 'payer plus tard : inchangé (« Paiera plus tard »)');
-- (relecture) une page qui a montré les tuiles Wave (pas de signal « en ligne ») n’est jamais basculée
set role service_role;
select formulaire_public_enregistrer('cours_talons',
  '{"id":"00000000-0000-0000-0000-0000000e0007","formule":"groupe","nom":"Wave Classique","telephone":"+2250700001007","age":25,"decision":"maintenant","reference_wave":"T_W1"}'::jsonb, '9.1.0.7');
reset role;
select essai((select statut = 'paiement_envoye' and not paiement_en_ligne and reference_wave = 'T_W1' from cours_talons where id = '00000000-0000-0000-0000-0000000e0007'),
  'payé par Wave sur une page sans paiement en ligne : « paiement envoyé, à vérifier », jamais caché');
set role service_role;
select essai_refuse($$select pay_talons_preparer(null, (select jeton from cours_talons where id = '00000000-0000-0000-0000-0000000e0007'), null, 'sandbox')$$, 'déjà payé par Wave (à vérifier) : le lien personnel ne fait pas payer une 2e fois');
reset role;

-- 2. Personne d’autre que le serveur ne prépare ni ne confirme
select essai_refuse($$set role anon; select pay_talons_preparer('00000000-0000-0000-0000-0000000e0002', null, null, 'sandbox')$$, 'visiteur : préparer un paiement refusé');
reset role;
select essai_refuse($$set role authenticated; select pay_confirmer('MA2M-2612-0000000000', null, 'completed', 50000, 'XOF', 'sandbox', 0, 50000, 'webhook', 'payment.success', 'x', true)$$, 'personne connectée : se valider soi-même refusé');
reset role;
select essai_refuse($$set role authenticated; select pay_talons_etat('MA2M-2612-0000000000')$$, 'personne connectée : appel direct de pay_talons_etat refusé');
reset role;

-- 3. Le serveur prépare le paiement (prix de la base), le double clic ne crée pas un second paiement
set role service_role;
create temp table rt as select pay_talons_preparer('00000000-0000-0000-0000-0000000e0002', null, null, 'sandbox') j;
grant select on rt to service_role;
select essai((select (j->>'montant')::int = 50000 and j->>'lien' is null and j->>'reference' ~ '^MA2M-[0-9]{4}-[0-9A-F]{10}$' and j->>'nom' = 'Aya Paie' from rt), 'préparer : référence MA2M, 50 000 de la base');
select essai_refuse($$select pay_talons_preparer('00000000-0000-0000-0000-0000000e0002', null, null, 'sandbox')$$, 'double clic pendant la préparation : refusé');
select pay_lien_enregistrer((select j->>'reference' from rt), 'MTX-TAL0001', 'https://geniuspay.ci/checkout/MTX-TAL0001', now() + interval '23 hours');
select essai((pay_talons_preparer('00000000-0000-0000-0000-0000000e0002', null, null, 'sandbox')->>'lien') = 'https://geniuspay.ci/checkout/MTX-TAL0001', 'nouvel appui : le même lien est redonné (aucun second paiement)');
select essai_refuse($$select pay_talons_preparer('00000000-0000-0000-0000-0000000e0003', null, null, 'sandbox')$$, 'identifiant d’une inscription « plus tard » : refusé (seul son lien personnel le permet)');
select essai((pay_talons_etat((select j->>'reference' from rt))->>'statut') = 'en_attente', 'état : en attente');
reset role;
select essai((select count(*) from cours_talons where statut = 'paiement_en_cours') = 1 and (select count(*) from compta_ecritures where categorie = 'cours_talons' and libelle like '%GeniusPay%') = 0,
  'avant le paiement : rien en Comptabilité');

-- 4. Avis faux, montant modifié, autre environnement : rien n’est validé
set role service_role;
select essai((pay_confirmer((select j->>'reference' from rt), 'MTX-TAL0001', 'completed', 50000, 'XOF', 'sandbox', 0, 50000, 'webhook', 'payment.success', 'liv-faux', false)->>'raison') = 'signature', 'avis à fausse signature : ignoré');
select essai((pay_confirmer((select j->>'reference' from rt), 'MTX-TAL0001', 'completed', 100, 'XOF', 'sandbox', 0, 100, 'verification', null, null, null)->>'raison') = 'montant', 'montant différent : NON validé');
select essai((pay_confirmer((select j->>'reference' from rt), 'MTX-TAL0001', 'completed', 50000, 'XOF', 'live', 0, 50000, 'verification', null, null, null)->>'raison') = 'environnement', 'environnement différent : ignoré');
reset role;
select essai((select statut = 'paiement_en_cours' and valide_le is null from cours_talons where id = '00000000-0000-0000-0000-0000000e0002'), 'après ces avis : toujours « paiement en cours », rien de validé');

-- 5. Le vrai avis : inscription payée, recette en Comptabilité, une seule fois même si l’avis revient
set role service_role;
select essai((pay_confirmer((select j->>'reference' from rt), 'MTX-TAL0001', 'completed', 50000, 'XOF', 'sandbox', 1250, 48750, 'webhook', 'payment.success', 'liv-1', true)->>'statut') = 'reussi', 'avis authentique : réussi');
select essai((pay_confirmer((select j->>'reference' from rt), 'MTX-TAL0001', 'completed', 50000, 'XOF', 'sandbox', 1250, 48750, 'webhook', 'payment.success', 'liv-1', true)->>'deja')::boolean, 'même avis rejoué : rien de plus');
select essai((pay_confirmer((select j->>'reference' from rt), 'MTX-TAL0001', 'failed', 50000, 'XOF', 'sandbox', null, null, 'verification', null, null, null)->>'statut') = 'reussi', 'un « échoué » après réussite : ignoré');
select essai((pay_talons_etat((select j->>'reference' from rt))->>'inscrite')::boolean, 'état : inscription payée');
reset role;
select essai((select statut = 'inscrite' and valide_le is not null and valide_par is null and reference_wave = 'MTX-TAL0001' and ecriture_id is not null from cours_talons where id = '00000000-0000-0000-0000-0000000e0002'),
  'inscription « inscrite », validée par le paiement en ligne (référence GeniusPay notée)');
select essai((select count(*) from compta_ecritures e join cours_talons c on c.ecriture_id = e.id where c.id = '00000000-0000-0000-0000-0000000e0002'
  and e.montant = 50000 and e.categorie = 'cours_talons' and e.moyen is null and e.libelle like '%payé en ligne (GeniusPay MTX-TAL0001)%') = 1,
  'Comptabilité : une recette de 50 000 « payé en ligne (GeniusPay …) », une seule');
set role service_role;
select essai_refuse($$select pay_talons_preparer('00000000-0000-0000-0000-0000000e0002', null, null, 'sandbox')$$, 'inscription déjà payée : plus de paiement possible');
reset role;

-- 6. « Paiera plus tard » : l’agence envoie le lien personnel (jeton) ; payé → inscription et Comptabilité
set role service_role;
create temp table rj as select pay_talons_preparer(null, (select jeton from cours_talons where id = '00000000-0000-0000-0000-0000000e0003'), null, 'sandbox') j;
grant select on rj to service_role;
select essai((select (j->>'montant')::int = 30000 from rj), 'lien personnel (plus tard) : 30 000 pour le groupe');
select essai_refuse($$select pay_talons_preparer(null, 'pas-un-vrai-jeton-pas-un-vrai-jeton!', null, 'sandbox')$$, 'faux lien personnel : refusé');
select pay_lien_enregistrer((select j->>'reference' from rj), 'MTX-TAL0002', 'https://geniuspay.ci/checkout/MTX-TAL0002', now() + interval '23 hours');
select pay_confirmer((select j->>'reference' from rj), 'MTX-TAL0002', 'completed', 30000, 'XOF', 'sandbox', 0, 30000, 'verification', null, null, null);
reset role;
select essai((select statut = 'inscrite' and valide_le is not null from cours_talons where id = '00000000-0000-0000-0000-0000000e0003'), 'plus tard puis payé par le lien : « inscrite »');

-- 7. Paiement refusé : le dossier devient « Paiera plus tard » (visible, avec une note) ; « Réessayer » repart
set role service_role;
select formulaire_public_enregistrer('cours_talons',
  '{"id":"00000000-0000-0000-0000-0000000e0004","paiement_en_ligne":true,"formule":"prive_exterieur","nom":"Refus Carte","telephone":"+2250700001004","age":30,"decision":"maintenant","nb_seances":1,"adresse":"Cocody"}'::jsonb, '9.1.0.4');
create temp table rr as select pay_talons_preparer('00000000-0000-0000-0000-0000000e0004', null, null, 'sandbox') j;
grant select on rr to service_role;
select pay_lien_enregistrer((select j->>'reference' from rr), 'MTX-TAL0003', 'https://geniuspay.ci/checkout/MTX-TAL0003', now() + interval '23 hours');
select pay_confirmer((select j->>'reference' from rr), 'MTX-TAL0003', 'failed', 30000, 'XOF', 'sandbox', null, null, 'webhook', 'payment.failed', 'liv-3', true);
reset role;
select essai((select statut = 'plus_tard' and notes like '%Paiement en ligne non abouti%' from cours_talons where id = '00000000-0000-0000-0000-0000000e0004'), 'paiement refusé : « Paiera plus tard », note pour l’agence');
set role service_role;
select essai((pay_talons_preparer(null, null, (select j->>'reference' from rr), 'sandbox')->>'reference') <> (select j->>'reference' from rr), 'Réessayer (par la référence) : une nouvelle tentative');
reset role;

-- 8. GeniusPay ne répond pas à la création : le dossier passe « Paiera plus tard »
set role service_role;
select formulaire_public_enregistrer('cours_talons',
  '{"id":"00000000-0000-0000-0000-0000000e0005","paiement_en_ligne":true,"formule":"groupe","nom":"Panne Gp","telephone":"+2250700001005","age":30,"decision":"maintenant"}'::jsonb, '9.1.0.5');
select pay_creation_echouee(pay_talons_preparer('00000000-0000-0000-0000-0000000e0005', null, null, 'sandbox')->>'reference', 'GeniusPay 500');
reset role;
select essai((select statut = 'plus_tard' from cours_talons where id = '00000000-0000-0000-0000-0000000e0005'), 'GeniusPay en panne : « Paiera plus tard », visible pour l’agence');

-- 8 bis. Clés absentes côté serveur : le dossier est rendu visible tout de suite
set role service_role;
select formulaire_public_enregistrer('cours_talons',
  '{"id":"00000000-0000-0000-0000-0000000e0008","paiement_en_ligne":true,"formule":"groupe","nom":"Sans Cles","telephone":"+2250700001008","age":30,"decision":"maintenant"}'::jsonb, '9.1.0.8');
select essai(pay_talons_abandonner('00000000-0000-0000-0000-0000000e0008'), 'serveur pas prêt : le dossier est abandonné aussitôt');
reset role;
select essai((select statut = 'plus_tard' from cours_talons where id = '00000000-0000-0000-0000-0000000e0008'), 'serveur pas prêt : « Paiera plus tard », visible');

-- 8 ter. Inscription annulée pendant que l’élève paie : paiement noté « à rembourser », jamais une erreur
set role service_role;
select formulaire_public_enregistrer('cours_talons',
  '{"id":"00000000-0000-0000-0000-0000000e0009","formule":"groupe","nom":"Annulee Puis Payee","telephone":"+2250700001009","age":30,"decision":"plus_tard"}'::jsonb, '9.1.0.9');
create temp table ra as select pay_talons_preparer(null, (select jeton from cours_talons where id = '00000000-0000-0000-0000-0000000e0009'), null, 'sandbox') j;
grant select on ra to service_role;
select pay_lien_enregistrer((select j->>'reference' from ra), 'MTX-TAL0009', 'https://geniuspay.ci/checkout/MTX-TAL0009', now() + interval '23 hours');
reset role;
update cours_talons set statut = 'annulee' where id = '00000000-0000-0000-0000-0000000e0009';
set role service_role;
select essai((pay_confirmer((select j->>'reference' from ra), 'MTX-TAL0009', 'completed', 30000, 'XOF', 'sandbox', 0, 30000, 'verification', null, null, null)->>'doublon')::boolean,
  'annulée puis payée : pas d’erreur, paiement noté');
reset role;
select essai((select statut = 'reussi' and a_verifier like '%annulée%rembourser%' from pay_transactions where ref_externe = 'MTX-TAL0009')
  and (select statut = 'annulee' and valide_le is null from cours_talons where id = '00000000-0000-0000-0000-0000000e0009'), 'annulée puis payée : « à rembourser » pour l’agence, inscription laissée annulée');

-- 9. Nettoyage du matin : page fermée sans payer depuis plus de 2 h
set role service_role;
select formulaire_public_enregistrer('cours_talons',
  '{"id":"00000000-0000-0000-0000-0000000e0006","paiement_en_ligne":true,"formule":"groupe","nom":"Page Fermee","telephone":"+2250700001006","age":30,"decision":"maintenant"}'::jsonb, '9.1.0.6');
reset role;
update cours_talons set cree_le = now() - interval '3 hours' where id = '00000000-0000-0000-0000-0000000e0006';
-- (relecture) une tentative ouverte depuis plus de 2 h (page GeniusPay fermée) ne cache plus le dossier
set role service_role;
create temp table rn as select pay_talons_preparer('00000000-0000-0000-0000-0000000e0006', null, null, 'sandbox') j;
grant select on rn to service_role;
select pay_lien_enregistrer((select j->>'reference' from rn), 'MTX-TAL0006', 'https://geniuspay.ci/checkout/MTX-TAL0006', now() + interval '23 hours');
reset role;
update pay_transactions set cree_le = now() - interval '3 hours' where ref_externe = 'MTX-TAL0006';
set role service_role;
select essai(pay_talons_nettoyer() >= 1, 'nettoyage du matin : au moins un dossier abandonné rendu visible');
reset role;
select essai((select statut = 'plus_tard' from cours_talons where id = '00000000-0000-0000-0000-0000000e0006'), 'page fermée sans payer : « Paiera plus tard » le lendemain matin');
set role service_role;
select pay_confirmer((select j->>'reference' from rn), 'MTX-TAL0006', 'completed', 30000, 'XOF', 'sandbox', 0, 30000, 'verification', null, null, null);
reset role;
select essai((select statut = 'inscrite' from cours_talons where id = '00000000-0000-0000-0000-0000000e0006'), 'payé quand même plus tard sur ce lien : « inscrite » (rien n’est perdu)');

-- 10. L’agence valide toujours à la main comme avant (même chemin, une seule recette)
set role authenticated;
select essai_qui('00000000-0000-0000-0000-0000000000a1');   -- (l’administratrice principale : elle valide les paiements)
select essai((cours_talons_valider('00000000-0000-0000-0000-0000000e0001')).statut = 'inscrite', 'agence : validation à la main inchangée');
select cours_talons_valider('00000000-0000-0000-0000-0000000e0001');
reset role;
select essai((select count(*) from compta_ecritures e join cours_talons c on c.ecriture_id = e.id where c.id = '00000000-0000-0000-0000-0000000e0001' and e.montant = 50000 and e.moyen = 'wave') = 1,
  'agence : une seule recette de 50 000 par Wave (comme avant)');

-- 12. Inscription d’une nouvelle mannequin (étape C) : RIEN n’est enregistré ni consommé avant le paiement
insert into casting_applications (id, full_name, email, phone, genre, mineur)
values ('00000000-0000-0000-0000-0000000f0001', 'BINTA NOUVELLE', 'binta@test.ci', '+225 07 00 00 56 78', 'femme', false),
       ('00000000-0000-0000-0000-0000000f0002', 'CARINE REFUS', 'carine@test.ci', '+225 07 00 00 99 11', 'femme', false);
update casting_applications set status = 'retenue' where id in ('00000000-0000-0000-0000-0000000f0001', '00000000-0000-0000-0000-0000000f0002');
set role authenticated;
select essai_qui('00000000-0000-0000-0000-0000000000a1');
select code_individuel_creer('00000000-0000-0000-0000-0000000f0001');
select code_individuel_creer('00000000-0000-0000-0000-0000000f0002');
reset role;
select set_config('request.jwt.claims', '', false);
select set_config('essai.code1', (select code from codes_inscription where candidature_id = '00000000-0000-0000-0000-0000000f0001'), false);
select set_config('essai.code2', (select code from codes_inscription where candidature_id = '00000000-0000-0000-0000-0000000f0002'), false);
set session_replication_role = replica;
update moyens_paiement set actif = true, en_ligne = true where code = 'wave';
set session_replication_role = default;
set role service_role;
select essai_refuse($$select pay_inscription_preparer(current_setting('essai.code1'), '2000-01-01', '{"full_name":"Binta Nouvelle","telephone":"0700005678","reglement":"accepte","tel4":"0000"}', 'sandbox')$$,
  'inscription : mauvais 4 chiffres → refusé (comme avant)');
select essai_refuse($$select pay_inscription_preparer(current_setting('essai.code1'), '2000-01-01', '{"full_name":"Binta Nouvelle","telephone":"0700005678","tel4":"5678"}', 'sandbox')$$,
  'inscription : règlement pas accepté → refusé (même règle qu’avant, sans copie)');
create temp table ri as select pay_inscription_preparer(current_setting('essai.code1'), '2000-01-01', '{"full_name":"Binta Nouvelle","telephone":"0700005678","reglement":"accepte","tel4":"5678"}', 'sandbox') j;
grant select on ri to service_role;
select essai((select (j->>'montant')::int = 25000 and j->>'nom' = 'Binta Nouvelle' from ri), 'inscription : 25 000 (15 000 + 10 000), montant donné par le chemin habituel');
reset role;
select essai((select count(*) from agence_mannequins where full_name = 'BINTA NOUVELLE') = 0 and (select not utilise from codes_inscription where code = current_setting('essai.code1')),
  'inscription : avant le paiement, aucune fiche au registre, le code reste valable');
select essai_refuse($$set role authenticated; select * from pay_inscriptions_attente$$, 'personne connectée : les informations en attente ne sont pas lisibles');
reset role;
set role service_role;
select pay_lien_enregistrer((select j->>'reference' from ri), 'MTX-INS0001', 'https://geniuspay.ci/checkout/MTX-INS0001', now() + interval '23 hours');
select essai((pay_inscription_preparer(current_setting('essai.code1'), '2000-01-01', '{"full_name":"Binta Nouvelle","telephone":"0700005678","reglement":"accepte","tel4":"5678"}', 'sandbox')->>'lien') = 'https://geniuspay.ci/checkout/MTX-INS0001',
  'inscription : nouvel appui → le même lien (aucun second paiement)');
select essai((pay_inscription_etat((select j->>'reference' from ri))->>'statut') = 'en_attente', 'inscription : état en attente');
select essai((pay_confirmer((select j->>'reference' from ri), 'MTX-INS0001', 'completed', 25000, 'XOF', 'sandbox', 900, 24100, 'webhook', 'payment.success', 'liv-ins-1', true)->>'statut') = 'reussi',
  'inscription : avis authentique → réussi');
select essai((pay_inscription_etat((select j->>'reference' from ri))->>'inscrite')::boolean, 'inscription : état « inscrite »');
reset role;
select essai((select count(*) from paiements_mannequins p join agence_mannequins a on a.id = p.mannequin_id where a.full_name = 'BINTA NOUVELLE' and p.statut = 'valide') = 2
  and (select utilise from codes_inscription where code = current_setting('essai.code1'))
  and (select count(*) from pay_inscriptions_attente where code = upper(current_setting('essai.code1'))) = 0,
  'inscription payée : fiche au registre, inscription + 1er mois VALIDÉS, code utilisé, informations en attente effacées');
select essai((select count(*) from compta_ecritures e join paiements_mannequins p on p.id = e.paiement_id join agence_mannequins a on a.id = p.mannequin_id where a.full_name = 'BINTA NOUVELLE' and not e.annule) = 2,
  'inscription payée : 2 recettes en Comptabilité (déclencheurs habituels)');
set role service_role;
select essai(((pay_confirmer((select j->>'reference' from ri), 'MTX-INS0001', 'completed', 25000, 'XOF', 'sandbox', 900, 24100, 'webhook', 'payment.success', 'liv-ins-1', true))->>'deja')::boolean,
  'inscription : même avis rejoué → rien de plus (une seule fiche)');
select essai_refuse($$select pay_inscription_preparer(current_setting('essai.code1'), '2000-01-01', '{"full_name":"Binta Nouvelle","telephone":"0700005678","reglement":"accepte","tel4":"9911"}', 'sandbox')$$,
  'inscription déjà payée : le code ne resservira plus');
-- paiement refusé : rien n’est créé, le code reste valable, elle réessaie
create temp table rr2 as select pay_inscription_preparer(current_setting('essai.code2'), '2000-01-01', '{"full_name":"Carine Refus","telephone":"0700009911","reglement":"accepte","tel4":"9911"}', 'sandbox') j;
grant select on rr2 to service_role;
select pay_lien_enregistrer((select j->>'reference' from rr2), 'MTX-INS0002', 'https://geniuspay.ci/checkout/MTX-INS0002', now() + interval '23 hours');
select pay_confirmer((select j->>'reference' from rr2), 'MTX-INS0002', 'failed', 25000, 'XOF', 'sandbox', null, null, 'webhook', 'payment.failed', 'liv-ins-2', true);
reset role;
select essai((select count(*) from agence_mannequins where full_name = 'CARINE REFUS') = 0 and (select not utilise from codes_inscription where code = current_setting('essai.code2')),
  'inscription : paiement refusé → aucune fiche, le code reste valable');
set role service_role;
select essai((pay_inscription_preparer(current_setting('essai.code2'), '2000-01-01', '{"full_name":"Carine Refus","telephone":"0700009911","reglement":"accepte","tel4":"9911"}', 'sandbox')->>'reference') <> (select j->>'reference' from rr2),
  'inscription : elle réessaie avec son code → nouvelle tentative');
select essai(pay_inscriptions_nettoyer() >= 0, 'nettoyage du matin des inscriptions : passe');
reset role;

-- 11. Un moyen éteint « en ligne » : retour au fonctionnement d’avant
set session_replication_role = replica;
update moyens_paiement set en_ligne = false where code = 'wave';
set session_replication_role = default;
select essai(not paiement_en_ligne_ouvert(), 'Wave éteint en ligne : paiement en ligne fermé');

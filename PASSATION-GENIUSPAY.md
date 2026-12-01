# Passation — Paiement en ligne GeniusPay (« MA2M Payment System »)

Rédigée le 30/11/2026 au soir par la discussion « Agrégateur de paiement », à la demande de la propriétaire, pour la
discussion « Réorganisation » (qui a accès à Vercel). **Branche : `ccr-d5b83eec-pi7wnm`** (à fusionner dans votre
branche de travail ; elle part du `main` du 30/11 après la demande n° 492).

Documents à lire d'abord : `PLAN-PAIEMENTS-GENIUSPAY.md` (audit du prestataire, plan validé), puis la section
« MA2M Payment System » à la fin de `README-TECHNIQUE.md`.

## 1. Décisions de la propriétaire (30/11/2026)

- GeniusPay (**geniuspay.ci**, GENIUS GROUPS SAS / GeniusPay, Inc.) en attendant le RCCM ; plus tard, connexions
  directes aux opérateurs. **geniuspay.me est une AUTRE société (cryptomonnaie) : ne jamais l'utiliser.**
- Intégrer **dans les écrans existants** (tuiles de `js/moyens-paiement.js`), pas de nouvelle page.
- Tuiles : **le logo seul** (pas de texte), 3 par ligne.
- **Une seule mise en ligne** pour tout le paiement GeniusPay (limite Vercel) : terminer, tout essayer, puis publier.
- Candidature et entrée à l'agence restent gratuites.

## 2. Où en est le compte GeniusPay

- Dossier **GP-2026-06173** approuvé le 30/11/2026, compte **Startup**, mode **Sandbox** (test).
- **Contrat (CGU) PAS signé** : ne pas signer avant relecture avec la propriétaire (responsabilité limitée, société
  du Delaware) ; il ne sert qu'aux paiements réels.
- Badge « KYC requis » encore affiché dans leur tableau de bord : à ouvrir le moment venu.
- 6 questions envoyées par e-mail (retraits sans RCCM, plafonds, minimum 100 ou 200 F, remboursement, MCP…) :
  **pas encore de réponse**. Indispensable avant les vrais paiements.
- La clé publique Sandbox a été vue sur une capture : la propriétaire doit **« Régénérer les clés Sandbox »** avant
  usage (demandé, pas encore confirmé).

## 3. Ce qui est fait

| Élément | État |
|---|---|
| Logos dans les tuiles (3 écrans) | **EN LIGNE** (demande n° 492, 30/11, SonarCloud A partout) |
| « Bientôt » trop pâle (règle commune `bouton-ma2m.css` sur les boutons désactivés) | corrigé + testé sur la branche, **pas en ligne** |
| 2 remarques de lisibilité SonarCloud (`moyens-paiement.js`) | corrigées sur la branche, pas en ligne |
| Base : `supabase-paiements-en-ligne.sql` | **INSTALLÉE dans Supabase** le 30/11 (migration `paiements_en_ligne_geniuspay`), droits vérifiés, 11 fonctions identiques au fichier. Ne change rien tant qu'aucun moyen n'a `en_ligne = true` |
| Serveur : `api/_paiement.js` (appelé par `api/portail.js`) + `api/_geniuspay.js` | sur la branche, **pas en ligne** |
| Bouton « Payer » dans « Mes paiements » (`js/mes-paiements.js`) | sur la branche, pas en ligne |
| Essais | `bash scripts/essais-sql/lancer.sh` (47/47, vraie PostgreSQL locale), `test-paiement-serveur.js` (36/36), `test-paiement-en-ligne.js` (OK tél. + ordi), batterie complète passée sur les logos (146 essais) |

**Corrigé le 01/12/2026 : `api/paiement.js` était en fait la 13e fonction (le `middleware.js` compte aussi) : aperçus refusés par Vercel (« No more than 12 Serverless Functions »). Le code est désormais `api/_paiement.js`, appelé par `api/portail.js` ; l'adresse `/api/paiement` est renvoyée par `vercel.json` (rewrites) vers `/api/portail?service=paiement`. On reste à 12 fonctions, la limite.** Toute future
fonction devra être regroupée.

## 4. Ce qu'il reste à faire (dans l'ordre, une chose à la fois avec la propriétaire)

1. **FAIT le 01/12/2026** : clés Sandbox régénérées, 4 variables en Preview (branche ccr-d5b83eec-pi7wnm), webhook
   « MA2M Test » créé et actif (adresse de l'aperçu de la branche).
   **Clés de test dans Vercel** (variables d'environnement, **Preview seulement** pour l'instant) :
   `GENIUSPAY_API_KEY` (clé publique), `GENIUSPAY_API_SECRET` (clé secrète), `GENIUSPAY_ENV` = `sandbox`,
   puis `GENIUSPAY_WEBHOOK_SECRET` (le `whsec_…` donné UNE fois à la création du webhook). Jamais dans le code
   ni dans la conversation. Sans ces clés, le serveur répond « pas encore ouvert » (aucun risque).
2. **Webhook GeniusPay** (tableau de bord GeniusPay → Intégrations → Webhooks) vers
   `https://<adresse>/api/paiement?avis=geniuspay`, événements payment.success / failed / cancelled / expired /
   refunded. Remarque : en Sandbox sur un aperçu Vercel protégé, l'avis peut ne pas arriver ; ce n'est pas bloquant :
   au retour sur « Mes paiements », le serveur revérifie lui-même auprès de GeniusPay (`action: 'etat'`).
   **Le bouton « Tester un webhook » de GeniusPay** permettra de vérifier le format exact de la signature : le code
   accepte le contenu brut ET la forme « PHP json_encode » (la doc officielle est ambiguë).
3. **Essai réel en Sandbox** sur un aperçu Vercel, avec un compte mannequin de TEST (règle CLAUDE.md : création de
   compte / droits = essai pour de vrai avec accord de la propriétaire). Pour ce compte seulement : allumer un moyen
   « en ligne » demande `moyens_paiement.en_ligne = true`, ce qui le montre à TOUTES les mannequins : faire l'essai
   sur l'aperçu, puis remettre `en_ligne = false` avant la fin, ou attendre la mise en ligne finale.
   Vérifier : lien GeniusPay, page de paiement, retour, « Paiement reçu », reçu numéroté créé, comptabilité, message
   de l'application, `pay_evenements`.
4. **Rubrique « Finances & Paiements »** dans l'Administration (lecture de `pay_transactions` / `pay_evenements`,
   déjà autorisée par la RLS aux rôles Paiements et Compta) : totaux jour/semaine/mois, brut/frais/net, filtres,
   export CSV/PDF, et la liste des `a_verifier` (paiement en double, montant différent, remboursé).
5. **Cours de talons : FAIT le 01/12/2026** (choix A de la propriétaire, voir README-TECHNIQUE « Étape B ») :
   `supabase-paiement-talons.sql` (À COLLER par la propriétaire), page, serveur, Administration, essais.
   **Inscription (25 000 F) : FAIT le 01/12/2026** (étape C, même fichier SQL).
   Reste : **cachets versés aux mannequins** par les Payouts de GeniusPay (argent qui sort).
6. Revérification quotidienne : **FAIT le 01/12/2026** (`verifierLeMatin`, appelée par la tâche du matin `/api/portail`).
7. Comptabilité : la recette arrive aujourd'hui sur le compte du moyen (mobile money) ; prévoir un compte
   « GeniusPay » et les frais.
8. Avant les vrais paiements : réponse de GeniusPay (retraits sans RCCM, plafonds), contrat relu puis signé, phrase
   dans la politique de confidentialité (ARTCI : GeniusPay et les opérateurs reçoivent nom, téléphone, montant),
   décision « qui paie les frais » (environ 2,5 % + 100 F par Wave, 4,5 % + 100 F mobile money, 6 % + 100 F carte),
   clés réelles en Production, `GENIUSPAY_ENV` = `live`, **accord écrit de la propriétaire**.
9. Puis la **mise en ligne unique** (relecture `/code-review`, batterie complète, vérification en ligne, SonarCloud).

## 5. Pièges connus

- `paiements_mannequins` : seul le serveur (service_role) peut écrire un paiement validé ; `registre_garde_fous`
  laisse passer les écritures serveur SANS remplir `valide_le` : `pay_confirmer` le remplit lui-même.
- Le test de lisibilité (`lisibilite.js`) **ignore les boutons désactivés** (norme) : une tuile « Bientôt » est
  désormais un `<div role="img">`, pas un bouton ; `test-moyens-paiement.js` vérifie que le mot reste lisible.
- `faux-serveur.js` : un champ `statut` NUMÉRIQUE dans une réponse simulée = code HTTP ; en lettres = donnée.
- Après une correction visuelle, **regarder de nouveau la capture** (leçon du 30/11).
- Écrire en français à la propriétaire, une chose à la fois (CLAUDE.md).

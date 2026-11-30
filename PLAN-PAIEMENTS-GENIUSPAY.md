# MA2M Payment System — Audit et plan d'intégration de GeniusPay

Rédigé le 30/11/2026. **Phase 1 (audit) et phase 2 (plan) seulement : aucune modification du site n'a été faite.**
Le passage aux phases suivantes attend l'accord de la propriétaire.

---

## 1. Ce qu'il faut retenir (en clair)

1. **Le bon prestataire est GeniusPay de Côte d'Ivoire, sur `geniuspay.ci`.**
   **`geniuspay.me` est une autre entreprise** (américaine, paiements en cryptomonnaie « stablecoins »
   pour les banques, réseau « Ethpar ») : sans rapport avec le Mobile Money. **Ne pas l'utiliser.**
2. **GeniusPay n'encaisse pas lui-même l'argent.** Ses propres conditions le disent : « GeniusPay n'est pas un
   établissement de paiement, ni un agrégateur de paiement, ni un PSP ». C'est un **intermédiaire technique**
   qui envoie chaque paiement chez de vrais prestataires (Wave, PawaPay, Paystack, CinetPay, PaiementPro, PAL, Stripe).
3. **Les frais réels sont plus élevés que le « 1 % » affiché** : 1 % + 100 F de GeniusPay **plus** les frais de
   l'opérateur. Exemple pour 25 000 F : Wave ≈ 725 F, Mobile Money ≈ 1 225 F, carte Visa ≈ 1 600 F.
4. **Le mode « Startup » (sans RCCM) est annoncé, mais ses limites et ses règles de retrait ne sont écrites nulle
   part.** Sur le site, il passe par une « liste d'attente ». Il faut **demander par écrit à GeniusPay** ce qui est
   permis sans RCCM avant tout encaissement réel.
5. **Aucun remboursement automatique** n'est documenté : un remboursement se fera depuis l'espace GeniusPay,
   puis sera noté dans notre tableau de bord.
6. **Le site existant a déjà un espace Paiements, des reçus et une comptabilité.** Le nouveau système s'y branche,
   il ne les remplace pas.
7. **Tout peut être construit et testé en mode test (« sandbox »)** sans RCCM et sans argent réel.

---

## 2. Identité du prestataire (vérifiée sur ses pages officielles)

| Élément | Constat | Source |
|---|---|---|
| Site officiel | `geniuspay.ci` (doc API : `geniuspay.ci/docs/api`, aussi recopiée sur `pay.genius.ci/doc` et `docs.geniuspay.ci`) | pages lues le 30/11/2026 |
| Société qui exploite | **GeniusPay, Inc.**, société du Delaware (États-Unis), Dover ; représentant Jérémie N'da, fondateur | CGU art. 1 |
| Société mère | **GENIUS GROUPS SAS**, Abidjan, capital 1 000 000 F, RCCM CI-ABJ-03-2025-B17-00081, NCC 2504566 S, IDU CI-2025-0036630 F | CGU art. 1, page LBC-FT |
| Ancienneté | Société créée en 2025, service présenté comme en « beta » | CGU, page tarifs |
| Statut | **Pas** établissement de paiement, **pas** agrégateur, **pas** PSP agréé : « prestation d'intégration de moyens de paiement » | CGU art. 2 |
| Qui traite vraiment l'argent | Wave (direct), PawaPay, Paystack, CinetPay, PaiementPro, PAL, Stripe | page tarifs, doc API |
| Responsabilité | Limitée aux frais payés les 12 derniers mois ; service fourni « en l'état » ; litiges de paiement à voir avec l'opérateur | CGU art. 10 à 12 |
| Droit applicable | Droit ivoirien, tribunaux d'Abidjan | CGU |
| Données | Transactions gardées 10 ans ; le marchand (MA2M) est responsable des données de ses clients et doit les informer que GeniusPay est utilisé | CGU art. 9 |

**Risque à connaître** : prestataire jeune, petit capital, contrat soumis à une société américaine, responsabilité
très limitée. Ce n'est pas interdit, mais c'est une raison de plus pour que le système MA2M reste **indépendant
du prestataire** (point 16 de la demande) et garde sa propre trace de chaque paiement.

---

## 3. Ce que dit la documentation technique (rien n'est inventé)

- **Adresse de l'API** : `https://geniuspay.ci/api/v1/merchant` (la copie `pay.genius.ci` indique une adresse un peu
  différente : à confirmer en test).
- **Clés** : deux en-têtes, `X-API-Key` (clé publique `pk_sandbox_…` / `pk_live_…`) et `X-API-Secret`
  (clé secrète `sk_…`, **jamais** dans le navigateur).
- **Créer un paiement** : `POST /payments` avec `amount` (en XOF, minimum 200), `description`, `customer`,
  `success_url`, `error_url`, `metadata`. Sans `payment_method`, GeniusPay donne une **page de paiement hébergée**
  (`checkout_url`) où la cliente choisit Wave, Orange, MTN, Moov ou carte. **Ce lien expire après 24 h.**
- **Vérifier un paiement** : `GET /payments/{reference}` (référence du type `MTX-…`) ; liste : `GET /payments`.
- **Statuts** : `pending`, `processing`, `completed`, `failed`, `cancelled`, `refunded`, `expired`.
- **Webhooks** (avis automatiques) : `payment.success`, `payment.failed`, `payment.cancelled`, `payment.expired`,
  `payment.refunded`… Signature `X-Webhook-Signature` = HMAC-SHA256(`timestamp + "." + contenu`, secret `whsec_…`),
  horodatage `X-Webhook-Timestamp` (refuser au-delà de 5 min), identifiant `X-Webhook-Delivery`.
  ⚠️ L'exemple officiel recalcule le contenu, le guide des SDK dit d'utiliser le contenu brut : **à vérifier en test**
  avec le bouton « Tester un webhook ». Quoi qu'il arrive, notre serveur **redemande toujours** le statut à GeniusPay
  avant de valider : un faux avis ne peut rien valider.
- **Non documenté** : remboursement par l'API, clé anti-doublon (« idempotence »), limite de requêtes,
  adresse du serveur MCP (annoncé « MCP Server » sur la page d'accueil, mais aucune adresse publique trouvée).
- **Montants** : minimum 100 F (page tarifs) ou 200 F (doc API) — contradiction à faire confirmer ; maximum 2 000 000 F.
- **Versements** : paiements disponibles sous 24-72 h ouvrées ; retrait manuel 24-48 h ; retrait minimum 1 000 F ;
  retrait sans frais GeniusPay (l'opérateur peut en prendre).

### Frais (page tarifs officielle)

| Moyen | Frais totaux | Pour 25 000 F |
|---|---|---|
| Wave (direct) | 2,5 % + 100 F | ≈ 725 F |
| Orange / MTN / Moov (PawaPay, PAL, Paystack) | ≈ 4,5 % + 100 F | ≈ 1 225 F |
| Carte Visa / Mastercard (Paystack, CinetPay, Stripe) | 6 % + 100 F | ≈ 1 600 F |
| Passage par PaiementPro | 6 % (Mobile Money) à 11 % (carte) + 100 F | jusqu'à ≈ 2 850 F |

Décision à prendre plus tard : qui paie ces frais (l'agence, ou la cliente en supplément affiché avant paiement).

---

## 4. Compte sans RCCM (mode « Startup »)

- La page d'accueil annonce un **« Startup Mode — Pas de document juridique complexe requis »** et un
  « Enterprise Mode — pour les sociétés enregistrées, plafonds illimités ». On en déduit que le mode Startup a des
  **plafonds**, mais **ils ne sont publiés nulle part**.
- La politique anti-blanchiment demande pour une personne seule : **pièce d'identité** valide (CNI, passeport,
  carte consulaire ou CEDEAO), **justificatif de domicile récent**, parfois **vérification par selfie**.
  Pour une société : RCCM, DFE ou IDU, statuts, dirigeants et bénéficiaires.
- **Rien n'indique si l'argent encaissé peut être retiré sans RCCM.**

**Questions à poser par écrit à GeniusPay avant la production** (support via leur site ou WhatsApp officiel) :
1. Le mode Startup permet-il d'encaisser de l'argent réel et de le retirer vers Wave ou une banque sans RCCM ?
2. Quels plafonds (par paiement, par mois) ?
3. Quels documents exactement, et en combien de temps le compte est-il validé ?
4. Montant minimum : 100 ou 200 F ?
5. Le remboursement se fait-il depuis le tableau de bord, et en combien de temps ?
6. Quelle est l'adresse de votre serveur MCP ?

Règle : **on ne contourne aucune vérification d'identité**. Si la production est refusée sans RCCM, le système est
livré prêt en mode test, avec la liste des papiers à fournir.

---

## 5. Ce qui existe déjà sur le site (à garder)

- **Espace Paiements** (tableau de bord, rôle « Paiements ») : inscriptions et mensualités des mannequins, payées par
  lien Wave puis **déclarées** par la mannequin et **validées à la main** par l'agence
  (`paiements_mannequins`, `mensualites_appels`, `recus_paiements`, `rapprochements`).
- **Reçus numérotés** : un seul reçu par paiement, garanti par la base.
- **Comptabilité** (rôle « Compta », sans nom de mannequin) et **cachets** des mannequins.
- **Boutique** (commandes, billets) avec paiement « déclaré ».
- **Moyens de paiement** déjà préparés : Wave allumé ; Orange, MTN, Moov, carte, virement éteints.
- **Rôles existants** : administrateur principal, « Paiements », « Compta », « Site ». Toutes les règles sont dans la
  base (RLS), pas seulement dans l'écran.
- **Contrainte technique** : l'offre gratuite Vercel accepte 12 fonctions serveur, **11 sont déjà utilisées**.
  Tout le paiement tiendra donc dans **une seule** nouvelle fonction (`api/paiement.js`).
- La candidature et l'intégration à l'agence restent **gratuites** : rien ne change pour elles.

---

## 6. Architecture proposée

### Principe
Le navigateur ne décide **jamais** qu'un paiement est réussi. Seul le serveur, après avoir **lui-même redemandé**
le statut à GeniusPay, valide un paiement.

### Parcours d'un paiement
1. La cliente choisit la prestation (le **prix vient de la base**, jamais du navigateur).
2. Elle voit le montant, les frais éventuels, puis confirme.
3. Le serveur crée une « tentative », appelle GeniusPay, et renvoie la page de paiement sécurisée GeniusPay.
4. Elle paie (Wave, Orange, MTN, Moov ou carte).
5. GeniusPay prévient notre serveur (webhook signé). Le serveur vérifie la signature, l'horodatage, **redemande le
   statut et le montant** à GeniusPay, puis valide.
6. Reçu numéroté créé **une seule fois**, échéance mise à jour, écriture en comptabilité, message à la cliente.
7. Si l'avis n'arrive pas : la page de retour et une vérification quotidienne (la tâche déjà programmée chaque matin)
   redemandent le statut.

### Contre les doubles paiements
- Une seule tentative « en cours » par échéance : si elle clique deux fois, ou revient plus tard, **on lui redonne le
  même lien** tant qu'il n'a pas expiré (24 h).
- Chaque avis GeniusPay est noté avec son identifiant : un avis reçu deux fois n'est traité qu'une fois.
- Un paiement validé ne peut produire qu'**un seul reçu** (règle déjà présente dans la base).

### Nouvelles tables (Supabase), branchées sur l'existant
| Table | Rôle |
|---|---|
| `pay_prestations` | Catalogue : formation, mensualités, cours de talons, séances privées, coaching, concours, prestations, réservations, événements, factures. Prix, actif/éteint. |
| `pay_transactions` | Chaque paiement : référence MA2M unique, référence GeniusPay, montant, devise XOF, frais, net, statut, prestation, personne, environnement test/réel. |
| `pay_tentatives` | Chaque essai (lien GeniusPay, expiration), pour reprendre sans doubler. |
| `pay_evenements` | Journal de tous les avis reçus (signature valide ou non), sans donnée sensible. |
| `pay_echeances` | Échéancier des formations (pour les mensualités, réutilise `mensualites_appels`). |
| `pay_historique` | Chaque changement de statut, qui, quand. |

Les reçus réutilisent `recus_paiements`, la comptabilité `compta_ecritures`, le journal `audit_log`.
Aucun code PIN, code OTP ni numéro de carte n'est jamais enregistré (ils restent chez l'opérateur).

### Indépendance du prestataire
Le code GeniusPay est isolé dans un seul module (`api/_geniuspay.js`) : « créer », « vérifier », « lire un avis ».
Changer de prestataire un jour = écrire un autre module de même forme, sans toucher aux tables ni aux écrans.

### Moyens de paiement
Allumés ou éteints depuis Paramètres > Moyens de paiement (table `moyens_paiement` déjà existante), sans modifier le site.

### Rôles
| Rôle | Droits |
|---|---|
| Administrateur principal | Tout, réglages, prestations et prix, opérations sensibles (remboursement noté, annulation) |
| Compta | Lecture des transactions, rapprochements, exports CSV/PDF (sans nom de mannequin, comme aujourd'hui) |
| Paiements (encaissements) | Paiements utiles à son travail, saisie d'un encaissement manuel autorisé (espèces) |
| Équipe quotidienne | Rien de financier ; jamais les clés ni les réglages |

Contrôlé **dans la base** (RLS + fonctions protégées), pas seulement à l'écran.

### Clés et environnements
- Clés GeniusPay **uniquement** dans les variables Vercel : `GENIUSPAY_API_KEY`, `GENIUSPAY_API_SECRET`,
  `GENIUSPAY_WEBHOOK_SECRET`, `GENIUSPAY_ENV` (`sandbox` / `live`).
- Clés **test** sur la prévisualisation Vercel, clés **réelles** seulement en production, après votre accord.
- Jamais dans GitHub ni dans le navigateur.

### Écrans
- **Page de paiement** (mobile d'abord, couleurs MA2M #751D2A, #171313, #F8F5F3, blanc), FR/EN, gros boutons, logos
  des moyens de paiement, messages simples pour : réussi, en attente, échoué, annulé, expiré, remboursé.
- **Espace mannequin** : « Payer » à côté de chaque mensualité (à côté du lien Wave actuel, qui reste).
- **Tableau de bord > « Finances & Paiements »** (nouvelle rubrique, rien d'autre ne bouge) : totaux du jour, de la
  semaine, du mois ; réussis / en attente / échoués ; brut, frais, net ; historique ; par personne ; filtres (date,
  prestation, client, moyen, statut) ; export CSV et PDF ; rapprochement avec les versements GeniusPay.

---

## 7. Étapes proposées (une à la fois, une mise en ligne par jour au plus)

| # | Étape | Besoin de vous |
|---|---|---|
| 1 | Vous ouvrez un compte GeniusPay **en mode test** et posez les 6 questions du point 4 | Oui |
| 2 | Tables Supabase + règles de sécurité (sur une copie, puis sur la vraie base) | Accord |
| 3 | Fonction serveur `api/paiement.js` (créer, vérifier, recevoir les avis) avec les clés **test** | Les clés test (formulaire sécurisé) |
| 4 | Page de paiement + bouton dans l'espace mannequin | Avis sur l'apparence |
| 5 | Rubrique « Finances & Paiements » | Avis |
| 6 | Tests complets (voir point 8) sur une prévisualisation Vercel | Essai de votre côté |
| 7 | Rapport final | Lecture |
| 8 | Passage en réel | **Votre accord écrit + compte GeniusPay validé** |

Commencer par **une seule prestation** (ex. les mensualités) avant d'ouvrir les autres.

---

## 8. Tests prévus

Avec une fausse version de GeniusPay (aucun argent réel), puis la sandbox officielle :
paiement réussi, refusé, solde insuffisant, interrompu, connexion instable, double clic, avis reçu deux fois, avis
falsifié, avis trop ancien, montant modifié dans le navigateur, lien expiré, accès d'une personne non autorisée,
reçu unique, rapprochement, téléphone Android et iPhone, tablette, ordinateur, FR et EN (ajoutés aux tests
« comme un visiteur » existants).

Test de charge 500-1 000 connexions : **uniquement sur notre prévisualisation avec la fausse version de GeniusPay**,
jamais sur les serveurs de GeniusPay sans leur accord écrit.

---

## 9. Retour en arrière

- Un interrupteur « Paiement en ligne » dans les réglages : éteint = les boutons disparaissent, le lien Wave actuel reste.
- Le code est sur une branche séparée ; en cas de problème après la mise en ligne, Vercel permet de revenir à la
  version précédente en un clic (voir `docs/runbook-rollback.md`).
- Les nouvelles tables n'effacent ni ne modifient les anciennes données.

---

## 10. Blocages administratifs connus

1. Pas de RCCM : production possible seulement si GeniusPay confirme le mode Startup **avec retraits**.
2. Plafonds du mode Startup inconnus.
3. Pièce d'identité + justificatif de domicile de la responsable à fournir à GeniusPay.
4. Mentions à ajouter à la politique de confidentialité du site (GeniusPay et les opérateurs reçoivent le nom,
   le téléphone et le montant) — obligation ARTCI.
5. Contrat avec une société américaine à responsabilité très limitée : à lire avant la production.

Sources lues : geniuspay.ci (accueil, /docs/api, /docs/sdk, /pricing, /mentions/cgu, /mentions/privacy,
/mentions/lbc-ft), pay.genius.ci (/doc, /pricing), docs.geniuspay.ci, geniuspay.me.

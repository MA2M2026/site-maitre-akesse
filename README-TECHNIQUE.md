# README-TECHNIQUE.md — Maître Akesse Model Management (MA2M)

**Coordonnées publiques MA2M** — Les deux mobiles affichés ensemble sont
+225 05 45 65 66 87 et +225 01 41 98 13 86. La liste utilisée dans les documents
générés est dans `js/app.js`. Les pages de contact, le menu et les modèles de PDF
utilisent également cette paire. La note d’intégration privée reste gérée dans
l’administration.

**Assistant des pages publiques** — `js/ma2m-assistant.js` ouvre une fenêtre de discussion
non modale et appelle `/api/chat`. La discussion est conservée dans le stockage de session
du navigateur, séparément des champs de rappel. Le lien partageable `/assistant` redirige
vers l’accueil et ouvre une nouvelle discussion. Les textes du panneau suivent la langue
de la page. `api/_assistant-site.js` lit le plan et les pages publiques du site, puis transmet
à Gemini les extraits pertinents, sans accès aux espaces privés. Les PDF publics sont indexés
dans `api/_assistant-documents.json`. Après modification d’un PDF public, relancer
`python3 scripts/indexer-documents-assistant.py` avec Poppler. La fiche des frais Academy
est remise après l’envoi de la candidature selon le parcours existant. L’assistant lit les
profils et mensurations de The Book public pour les demandes de casting client et fournit
des liens vers les fiches publiées. La réservation suit le formulaire Sélection du site.
Les salutations courantes et les demandes de casting sans contexte clair peuvent
être traitées sans Gemini. Les temps de lecture, de génération et d’écriture sont
distingués dans l’en-tête Server-Timing de l’API. Une indisponibilité de Gemini
est renvoyée avec un court message de réessai.
`supabase-assistant-suivi.sql` active la consultation des échanges et des demandes de rappel
dans Administration → Messages → Assistant MA2M. Le visiteur fournit le nom et le numéro
WhatsApp uniquement en ouvrant « Parler à un agent ». La fenêtre de rappel
envoie la demande automatiquement dès que les coordonnées sont complètes,
puis se ferme après l’enregistrement. `test-assistant-accueil.js` simule l’API, sans envoi réel.

### MA2M ASSISTANT sur WhatsApp Cloud API

Le [cahier des charges WhatsApp](docs/MA2M-ASSISTANT-WHATSAPP.md) précise
la continuité des échanges, la priorité humaine, la mémoire et la recette avant ouverture.

Le point d’entrée `/api/whatsapp-assistant` réutilise la fonction de réponse
de `api/_chat.js` et les sources du site. Le webhook historique garde son
adresse et son fonctionnement. Le nouveau webhook exige la signature brute
`X-Hub-Signature-256` et vérifie les identifiants du compte et du numéro.
Il traite les messages texte entrants. Les statuts, réactions, médias et
échos éventuels sont ignorés. Les conversations WhatsApp sont regroupées
dans l’historique de l’assistant par une clé dérivée du numéro du correspondant.

1. Dans Vercel, créer en **Secret** `WHATSAPP_ASSISTANT_ACCESS_TOKEN`,
   `WHATSAPP_ASSISTANT_APP_SECRET` (clé secrète de l’app **MA2M ASSISTANT**)
   et `WHATSAPP_ASSISTANT_VERIFY_TOKEN` (secret choisi pour le branchement).
   Ajouter `WHATSAPP_ASSISTANT_WABA_ID=1408354257517667` et
   `WHATSAPP_ASSISTANT_PHONE_NUMBER_ID=1476896322163373`. Configurer
   `WHATSAPP_ASSISTANT_GRAPH_VERSION` si la version de l’application diffère
   de la version par défaut du serveur. Le moteur utilise la configuration
   Gemini existante. Une variable absente ou un mode non configuré rend
   l’envoi automatique inactif.
2. Avec le jeton injecté par un coffre dans l’environnement de test, exécuter
   `node scripts/verifier-whatsapp-meta.js`. Ce contrôle lit le compte et
   vérifie que le numéro y est rattaché. L’envoi pendant le pilote confirme
   l’accès effectif en messagerie. Les droits attendus sont
   `whatsapp_business_management` et `whatsapp_business_messaging`.
3. Installer `supabase-assistant-whatsapp.sql` avant d’activer le pilote.
   La table de réception est réservée au serveur. Un même identifiant
   WhatsApp est réservé de façon atomique. Une panne avant l’envoi permet
   à Meta de réessayer. Si le résultat de l’envoi est incertain, la
   réservation reste en place pour éviter les doublons. Vérifier alors
   manuellement l’envoi avant toute relance.
4. Déployer le webhook sur une URL HTTPS que Meta peut atteindre, puis
   déclarer `/api/whatsapp-assistant` dans la configuration Webhooks de
   **MA2M ASSISTANT**, avec le secret de vérification. Abonner l’app au
   champ `messages` et vérifier qu’elle est abonnée au compte attendu.
   Un aperçu Vercel derrière une connexion n’est pas joignable par Meta.
5. Installer `supabase-assistant-whatsapp-reprise.sql` et
   `supabase-assistant-whatsapp-pilote.sql`. Depuis Administration → Assistant
   MA2M, le compte principal peut autoriser un seul numéro dans « Essai privé
   sur WhatsApp » lorsque le mode Vercel est absent. Les modes explicites
   `off`, `pilot` et `live` sont prioritaires. Envoyer un message depuis un
   téléphone autorisé vers le numéro officiel. Vérifier la réception, la
   réponse sur ce même fil et l’absence de doublon. Vérifier également qu’un
   numéro hors pilote ne reçoit aucune réponse automatique. Passer le mode
   à `live` seulement après validation explicite. Mettre le mode à `off` pour
   désactiver les réponses WhatsApp.

Essais simulés : `node scripts/tests-visiteur/test-assistant-whatsapp.js`.
Le script de vérification du jeton n’envoie aucun message et n’affiche pas le jeton.

> **19/10/2026 (après-midi) — Administration v2.4, étape 1 en construction** (cahier v2.3 + mise à
> jour v2.4 validée par la propriétaire, document confidentiel hors du dépôt). Adresse séparée
> **admin.maitreakessemodelmanagement.com** (même projet Vercel ; redirections par hôte dans
> `vercel.json` : `/` → `/admin/` sur l'adresse admin, `/admin/*` de www → adresse admin). Fichiers :
> `admin/` (page, manifeste `id: /admin/`, service worker limité à /admin/), `css/portail.css`,
> `js/portail/noyau.js` (connexion mot de passe + code TOTP, code à 4 chiffres par appareil,
> verrouillage 15 min, 8 h max, menu « ☰ Menu » < 860 px), `js/portail/securite.js` (comptes,
> délégations, appareils, journal), `js/portail/espace-compta.js` (espace 3,
> comptabilité), `api/portail.js` (invitations, codes de secours, « Créer un compte
> admin » de l'ancien tableau de bord via `api/_creer-admin.js` : 11 fonctions au plus).
> Base : `supabase-administration.sql` (comptes, appareils, codes, journal ; rejouable, n'efface
> rien), essais `bash scripts/base-essai/lancer.sh` ; essai visiteur `test-administration.js`.
>
> **Espace 1 (19/10/2026, cahier v2.4 3.1)** : la tuile « Administration du site » ouvre
> `tableau-de-bord.html` DANS l'Administration (manifeste `scope: /`, même session : aucune
> deuxième connexion). `js/mode-administration.js` (chargé en tête, avant supabase-config) s'active
> sur l'hôte `admin.` ou si l'Administration a été ouverte sur l'appareil (localStorage
> `ma2m_mode_administration`) : `<html data-portail>`, accès vérifié par `portail_moi` (espace
> site), verrouillage partagé `js/portail/inactivite.js` (15 min → retour à /admin/ pour le code à
> 4 chiffres, puis retour à la page via sessionStorage `ma2m_retour_administration`), contrôle
> toutes les 5 min (révocation, 8 h). Rubriques cachées (`HORS_ESPACE_1`) : inscriptions/paiements
> Wave (→ espace 2), code de validation, « Créer un compte admin », code permanent ; CSS
> `css/mode-administration.css`. Actualités, événements, partenaires : pages publiques en mode
> Administration (barre `.adm-barre`, sans en-tête du site). `api/acces-tableau.js` accepte un jeton
> `aal2` (code TOTP < 8 h) à la place du code de validation. Base : déclencheur
> `staff_suivre_admins` (rôle « site » ↔ table `admins`). Essai : fin de `test-administration.js`.
>
> Candidatures (cahier v2.4 3.2) : « En étude » s'affiche « À revoir » (valeur en base inchangée),
> « À revoir » et « En attente » rangés à part (`aPart` dans DOSSIERS.casting, « Toutes » les exclut).
> Code individuel (3.3) : `code_individuel_creer(candidature)` (personne retenue, un code libre à la
> fois, lié par `codes_inscription.candidature_id`) depuis la fiche ; `casting_direct_creer` (fiche
> minimale `type_candidature = 'direct'`, retenue, + code) dans « Codes d'inscription » ; plus de code
> libre. Les anciens codes sans nom encore disponibles seront annulés à la mise en ligne finale.
>
> **Espace 2, morceau 1 — registre (19/10/2026, cahier v2.4 5.1/5.5)** : `js/portail/espace-paiements.js`
> (registre, ajout, fiche). Base (section 6 de `supabase-administration.sql`) : `agence_mannequins`
> (comptes du site repris + déclencheur `registre_suivre_comptes` sur model_profiles, ajouts à la
> main) et `paiements_mannequins` (inscription/mensualité ; déclaré = orange, validé = vert, refusé
> avec motif ; jamais effacé, validé figé sauf principal avec code récent). RLS : `portail_peut('paiements')`
> seulement ; mensualité changée par le principal seul (`registre_garde_fous`).
>
> **Espace 2, morceaux 2-3 (19/10/2026)** : « Paiements à valider » (`paiement_decider` : valide ou
> refuse avec motif, d'un geste, l'inscription et son 1er mois ; e-mail EmailJS + lien WhatsApp ;
> parent si mineur). **Inscription simplifiée** (cahier v2.4 §4) : `inscription-mannequin.html` FR/EN
> = 4 écrans (`js/inscription-simplifiee.js`, `css/inscription-simplifiee.css`), serveur
> `api/code-protege.js` types `inscription-code` (code individuel + date de naissance →
> `inscription_code_lire`) et `inscription-payer` (`inscription_simplifiee_payer` : code consommé,
> mannequin au registre, 15 000 + 10 000 « déclarés », orange). L'ancien formulaire complet
> (`js/inscription-mannequin.js`, photos, référence Wave) est retiré.
>
> **Code de l'espace mannequin (cahier v2.4 §5.4)** : table `codes_espace` (une fois, 7 jours, un seul
> valable par mannequin) ; `code_espace_creer` depuis la fiche du registre (inscription validée, pas de
> compte) ; « Créer mon compte » (`api/code-protege.js` types portail/portail-creer-compte) vérifie
> `code_espace_valable` puis `code_espace_utiliser` (rattache le compte à sa fiche, recopie les
> informations, consomme le code). L'ancien code permanent (`check_invite_code`) n'est plus utilisé.
>
> **Mensualités (cahier v2.4 §5.6-5.7, choix du 19/10/2026)** : espace 2 « Mensualités du mois »
> (actifs cochés, `mensualites_appeler`, e-mail EmailJS + file WhatsApp), relances du 3 et du 5 :
> tâche planifiée Vercel (`vercel.json` « crons » → GET `/api/portail`, `mensualites_relances`,
> e-mail EmailJS côté serveur : variables `EMAILJS_PRIVATE_KEY` et, conseillé, `CRON_SECRET` ; sans
> clé, rien ne part et c'est noté au journal). **Jamais de relance à qui a envoyé sa preuve** (« J'ai
> payé » en attente de validation) : ni les relances automatiques (`mensualite_etat` = `attente`), ni le
> filtre « Pas encore payé » de « Messages et relances » (décision de la propriétaire, 22/10/2026). Textes communs : `js/messages-mensualites.js`
> (navigateur + serveur). Mannequin : `mes-paiements.html` (`mes_mensualites`, 24 mois,
> `mensualite_declarer`). Fiche du registre : mensualité reçue par l'agence (Wave hors site, espèces).
>
> **Branche `administration-v23` (19/10/2026, cahier V3)** — administration reprise sur une branche à part
> (rien de mis en ligne sans accord écrit de la propriétaire). ⚠️ *Historique : depuis le déménagement du 22/10/2026,
> `/admin/` ne charge plus `espace-site.js` ni `css/portail.css` (voir « 🏛️ Nouvelle Administration » ; ces fichiers
> partent à la démolition).* **Espace 1 dans le portail** : `js/portail/espace-site.js`
> affiche l'ancien tableau de bord dans un cadre de même origine (`/tableau-de-bord.html?cadre=1#cle`) ;
> `js/mode-administration.js` détecte le cadre (classe `cadre-admin`, relais d'activité pour la déconnexion
> à 15 min) ; `vercel.json` : `frame-src 'self'` seul changement de sécurité (accord écrit). **Espace 2** :
> `espace-paiements.js` (tableau du mois, matrice mannequins × mois, récapitulatif PDF/xlsx, messages et relances,
> codes de l'espace mannequin, paramètres = liens Wave, correction/annulation d'un paiement) et
> `espace-paiements-suivi.js` (rapprochement Wave, sorties et suspensions, mois figés). **Espace mannequin** :
> `mes-paiements.js` (24 mois, lien Wave des Paramètres, numéro du payeur, historique avec reçus) et
> `inscription-simplifiee.js` (numéro du payeur). SQL, à exécuter dans cet ordre, rejouable :
> `supabase-administration.sql`, `supabase-parametres.sql` (table `liens_wave`),
> `supabase-bloc2-complements.sql` (récapitulatifs figés, sorties, reçus REC-AAAA-NNNNN automatiques à la validation,
> rapprochements, modèles et historique des messages, réglages, clôture comptable, `lien_paiement`,
> `mensualite_declarer_avec_numero`, `inscription_payer_avec_numero`, `mes_recus`). Les pages gardent un repli
> tant que le SQL n'est pas exécuté (`api/code-protege.js` retombe sur l'ancienne fonction). Orange, MTN et Moov :
> non activés, il faut d'abord un compte comptable par opérateur (aujourd'hui tout ce qui n'est pas « espèces »
> va au compte Wave). Tests : `test-tableau-du-mois`, `test-matrice-mois`, `test-recapitulatif`,
> `test-messages`, `test-parametres`, `test-correction-paiement`, `test-codes-espace`, `test-suivi-paiements`, `test-mensualites`.
>
> **Espace 3, morceau A — recettes, dépenses, trésorerie (cahier v2.4 §6)** : `js/portail/espace-compta.js`
> (tableau du mois, recettes, dépenses avec justificatif, trésorerie). Base, section 10 :
> `compta_comptes` (Caisse et Wave créés d'office, solde de départ à une date), `compta_ecritures`
> (recette / dépense / virement ; rien ne s'efface ni ne se modifie : annulation avec motif, seul le
> justificatif s'ajoute après coup — déclencheur `compta_garde_fous`), `compta_soldes()`. Un paiement
> validé dans l'espace 2 devient tout seul une recette sans nom de mannequin (déclencheur
> `compta_depuis_espace2`, une seule fois par paiement ; « avant le nouveau système » exclu).
> Justificatifs : stockage privé `compta-justificatifs` (photo ou PDF, 10 Mo), lus par lien
> temporaire de 5 minutes. Droits : `portail_peut('compta')`. Essai visiteur : `test-comptabilite.js`.
>
> **Espace 3, morceau B — suivi (cahier v2.4 §6, points 5, 7, 8)** : `js/portail/espace-compta-suivi.js`
> (se sert des outils `P.compta` de espace-compta.js, chargé avant). « Ce qu'on nous doit » /
> « Ce qu'on doit » : `compta_dettes` (créance d'un client, dette envers un fournisseur ; réglée en
> une ou plusieurs fois par des écritures liées `dette_id` — la base refuse un règlement plus grand
> que le reste ou de mauvais sens ; annulation avec motif seulement sans règlement). Personnel et
> prestataires : dépenses « personnel » liées à `compta_tiers` (pas de calcul de paie). Matériel
> durable : `compta_materiel`, acheté par `compta_materiel_acheter()` (dépense « Matériel » + ligne
> d'inventaire ensemble) ; achat figé, sortie définitive avec motif, dépense non annulable tant que
> le matériel est à l'inventaire. Carnet : `compta_tiers` (jamais les mannequins).
>
> **Espace 3, morceaux C, D, E (cahier v2.4 §6)** — base section 11. **Documents**
> (`js/portail/espace-compta-documents.js`) : `compta_documents`, créés seulement par
> `compta_document_creer(p)` (numéro suivant de la série `compta_numeros` type/année/fiscal, pris
> dans la même transaction → aucun trou ; totaux et TVA calculés par la base ; préfixe `NF-` tant
> que le mode légal est éteint). Facture → somme due (`compta_dettes`) ; devis/proforma → « Facturer » ;
> avoir ≤ reste dû (réduit la somme due : `compta_dette_reste`, `compta_dettes_etat`) ; reçu d'une
> recette saisie ; une facture/un avoir ne s'annule jamais. PDF : `js/portail/compta-pdf.js`
> (pdf-lib `js/vendor/pdf-lib-1.17.1.min.js`, chargé au premier PDF). **Impôts** : `compta_impots`
> (échéancier, répétition mois/trimestre/année), `compta_impot_payer` → dépense « impots ».
> **Mode légal** : `compta_reglages` (une ligne : identité, TVA, interrupteur) — administrateur
> principal seulement, code récent exigé, définitif ; FNE : numéro saisi à la main par facture
> (`fne_reference`) en attendant le branchement DGI. **Dossier du mois**
> (`js/portail/espace-compta-dossier.js`) : Excel 11 feuilles (`js/portail/compta-xlsx.js`, .xlsx écrit
> sans outil extérieur) et PDF résumé + justificatifs (PDF ajoutés, photos mises en page, formats
> illisibles listés ; trésorerie du mois calculée par la base, `compta_tresorerie`). Relecture du
> 19/10/2026 : paiement de l'espace 2 corrigé/refusé après validation → ancienne recette annulée et
> remplacée ; toujours une caisse et un Wave actifs ; justificatif jamais remplacé ; un document ne
> se date ni dans le futur ni avant le dernier de sa série ; nouveau reçu possible après annulation.
> Essai visiteur : `test-comptabilite-documents.js` (relit l'Excel avec openpyxl
> et le PDF avec pypdf, installés par `lancer.sh` s'ils manquent).
>
> Codes de secours : affichés à la première activation de la double authentification, et
> refaits à la demande dans Sécurité › « Mes codes de secours » (code récent demandé ; les
> anciens sont annulés). Ajouté le 19/10/2026 : un compte dont la double authentification
> existait déjà avant le portail ne passait jamais par l'activation, donc n'en avait aucun.

> **19/10/2026 — Administration (/admin) retirée, retour à l'ancien tableau de bord** (décision de la
> propriétaire). Tout ce qui concernait le portail /admin, les paiements, la comptabilité et
> l'inscription par code a été supprimé du site ; `tableau-de-bord.html`, ses scripts, `middleware.js`,
> les fonctions `api/` et l'espace mannequin sont revenus à leur état du 18/10/2026 (commit fb01d1e),
> en gardant l'apparence actuelle du site (couleurs, boutons, lisibilité sur photo). Dans la base,
> le texte « retour-ancien-tableau-de-bord.sql » (donné à la propriétaire) efface les tables,
> fonctions et règles de l'Administration. Les sections ci-dessous qui parlent du portail sont
> historiques.


Documentation pour tout développeur (humain ou IA) qui reprendrait ce
projet.

**Pour la propriétaire du site : si tu n'arrives plus à te connecter à
cette session Claude Code (compte perdu, session expirée, etc.), tu peux
ouvrir Claude Code sur n'importe quel autre compte, lui donner accès à ce
même dépôt GitHub (`MA2M2026/site-maitre-akesse`) et lui demander de lire
ce fichier en entier avant de continuer.** Il contient tout ce dont un
nouvel assistant a besoin pour reprendre le travail sans rien perdre :
la liste de tous les services connectés au site (Supabase, Vercel,
Cloudflare R2, Resend, EmailJS, Google Analytics/Search Console, le
domaine chez Spaceship), la méthode de déploiement à suivre, les pièges
déjà rencontrés et corrigés (pour ne pas les refaire), et où se trouve
chaque fonctionnalité dans le code. Rien d'important n'est stocké
uniquement "dans la tête" de cette conversation — tout ce qui compte est
écrit ici, dans `SECURITY.md`, et dans les commentaires du code lui-même.
Ce fichier est mis à jour à chaque changement important : le relire en
cas de doute donne toujours l'état le plus récent.

**Page d'accueil du dépôt (13/10/2026, demande de la propriétaire)** : `README.md` affiche en
rouge, à toute personne ou IA qui ouvre le dépôt, l'obligation de lire `CLAUDE.md`,
`SECURITY.md` et ce fichier avant toute modification ; `AGENTS.md` dit la même chose aux
agents de code (Codex, Copilot, Cursor…). `GUIDE-DE-SECOURS.md` est le guide de la
propriétaire pour se débrouiller sans IA (version PDF imprimable remise le 13/10/2026).

## 🏛️ Refonte « Agence + MA2M Academy » (25/11/2026, cahier des charges v0.2 et textes validés par la propriétaire)
Règle de fond : **on ne paie jamais pour entrer à l'agence, on paie seulement la formation**. La maison a deux
départements : l'Agence (Talent Network = représentation non exclusive, 2 ans ; Agency Roster = équipe, exclusif,
5 ans) et **MA2M Academy** (formation initiale 18 mois = 2 × 9 mois ; recyclage 9 mois pour une expérimentée qui
entre dans l'équipe, représentée dès la signature ; 15 000 FCFA d'inscription + 10 000 FCFA par mois de cours ;
Révision gratuite et facultative ensuite). Commission de l'agence : 20 %, mannequin payée sous 15 jours. Audit et
décisions : document « Audit — Restructuration MA2M » (Claude Docs) ; textes validés : un document par page.
- **Montants** : uniquement sur les pages de l'Academy (`academie.html`, `cours-talons.html`, l'inscription). Jamais
  sur `integrer-agence.html`, l'accueil, Qui sommes-nous, Services (essai `test-refonte-academie.js`).
- **`integrer-agence.html`** (FR/EN) : 3 portes (`data-porte` = `reseau` | `academie` | `equipe`), FAQ, critères.
  Le formulaire a la liste « Votre parcours » (`#ca-porte`) ; `js/integrer-agence.js` la règle depuis les cartes
  (Talent Network → déjà mannequin, Academy → débutant·e) et depuis l'adresse `#porte-academie` (bouton « Postuler »
  de la page Academy). La porte part en **première ligne du message** (`Parcours choisi : Talent Network`,
  `messageAvecLien()` de `js/formulaire-candidature.js`) : aucun changement de base n'était nécessaire.
- **`academie.html`** (FR/EN, nouvelle) : fabriquée à partir de la page Intégrer l'agence (même en-tête et scripts,
  sans formulaire) ; programme des 2 niveaux (même texte que `formation_programme`), recyclage 9 mois, frais, Atelier,
  FAQ. Menu, bas de page (`js/gabarit.js`), `sitemap.xml`, `pages-publiques.js`.
- **Messages** (`js/messages-candidats.js`) : `porteCandidature(d)` lit la première ligne du message ; `{candidature}`
  devient « pour rejoindre le Talent Network », « pour MA2M Academy », « pour rejoindre l'équipe de l'agence » ;
  porte Academy et inscriptions (`messageAcademy`) → en-tête `ENTETE_ACADEMY` et signature `SIGNATURE_ACADEMY`.
  L'Administration affiche la porte dans le type de la candidature (`typeDe`, `js/admin/site-dossiers.js`).
- **Base (à coller par la propriétaire, APRÈS la mise en ligne)** : `supabase-refonte-agence-academy.sql` — colonne
  `casting_applications.porte` remplie par un déclencheur depuis le message (anciennes candidatures reprises) ; table
  `relations_ma2m` (talent_network, agency_roster, formation_initiale, recyclage ; début, fin, statut ; RLS sans
  politique, fonctions `relations_liste`, `relation_enregistrer` réservées à l'équipe avec double vérification,
  `mes_relations` pour la mannequin) ; les mannequins déjà inscrites rangées en Agency Roster + formation initiale ;
  tâche de nuit `relations-fin-de-contrat` (relation échue → terminée, rien d'effacé). Essais :
  `scripts/base-essai/essais-refonte-agence-academy.sql`.
- **Reste à faire** (étapes suivantes, avec la propriétaire) : écrans de l'Administration pour les relations et les
  contrats ; contrats signés sur le site (textes du juriste) ; application qui s'adapte à la relation (rappels de
  mensualité seulement aux élèves) ; désactivation automatique du profil en fin de contrat ; nouveau PDF « Note
  d'information de MA2M Academy » ; documentation de l'agence.

### Deux départements au lieu de trois portes (25/11/2026, après la mise en ligne du matin, demande de la propriétaire)
- **Menu** : sous le grand bouton « Intégrer l'agence », deux sous-titres (`js/menu.js`, classe `menu-sous-rejoindre`,
  `order: 91` dans `css/menu.css`) : **MA2M Academy** (`academie.html`) et **Agence de représentation**
  (`representation.html`), comme Femmes / Hommes sous The Book. `js/gabarit.js` : les deux pages sont dans `PAGES`
  pour le bas de page seulement (`visible()` les retire du menu).
- **`integrer-agence.html`** : page d'aiguillage courte (deux cartes, gratuité, critères), sans formulaire ; garde son
  adresse pour les anciens liens.
- **`academie.html`** : présentation, vidéo, programme, recyclage, frais (écran coupé en deux : `data-ecran-coupe`),
  Atelier, FAQ, critères puis LE formulaire de candidature (même formulaire qu'avant). « Votre projet » (`#ca-porte`) :
  `academie` (me former) ou `equipe` (me former et intégrer l'agence) ; l'adresse `#porte-equipe` le règle d'avance.
- **`representation.html`** (page sans écrans) : deux boutons (`js/representation.js`) ; « Simple représentation »
  ouvre `#simple` et le formulaire, réglé d'avance dans le HTML (`#ca-porte` = `reseau` caché, déjà mannequin) ;
  « Intégrer l'agence et me faire représenter » ouvre `#integrer` et mène à `academie.html#porte-equipe`.
- Fabriquées par `outils` de la séance (gabarit d'Intégrer l'agence) ; essais : `test-integrer-parcours.js` réécrit,
  formulaires des autres essais pointés sur `academie.html`.
- **Police** : retour à **Cormorant Garamond** pour tous les titres (site, application, Administration : `--mag-titre`
  de `css/jetons.css`, `--display` de `css/style.css`) et pour la compcard, le CV, la carte mannequin et les cartes
  d'événement (graisse 600, la plus forte de Cormorant). Styles intégrés aux pages régénérés (`css-critique.mjs`).
- **Aucun montant sur le site, même sur l'Académie** (décision de la propriétaire, 25/11/2026) : la section `#tarifs`
  d'`academie.html` dit seulement ce que comprennent les droits d'inscription (dossier, tenues de formation) et les frais
  de formation (dimanche 15 h-18 h, thème mensuel, masterclasses, défilés, suivi et bulletin trimestriel), un bloc par
  écran (`data-ecran-coupe=".ac-inclus-bloc"`). Les montants sont dans la fiche
  `assets/documents/MA2M-Academy-Frais-de-formation.pdf` (cachée des moteurs : `robots.txt` et `X-Robots-Tag` dans
  `vercel.json`) ; après l'envoi d'une candidature Academy (porte `academie` ou `equipe`),
  `js/formulaire-candidature.js` ajoute le bouton « Consulter la fiche d'inscription » juste APRÈS `#ca-msg` (pas
  dedans : `afficherMsg` compare le texte du message). Pour changer les prix : refaire ce PDF (même nom).
- **Politique de confidentialité** (révision du 25/11/2026, 12 h 20) : candidature avec le projet (Academy ou
  représentation) et le lien vers le travail, inscription = MA2M Academy (paiement des seuls frais de formation, agence
  gratuite), relation avec MA2M (`relations_ma2m`), confirmation du parent par lien personnel. Version
  `POLITIQUE_VERSION = '2026-11-25'` (`api/portail.js`), enregistrée avec chaque consentement.
- **Libellés en clair pour l'agence** (25/11/2026) : `Partage.libellePorte(cle)` (`js/partage.js`) donne « Agence de
  représentation : simple représentation », « MA2M Academy : se former », « MA2M Academy : se former et intégrer
  l'agence ». Utilisé par l'e-mail envoyé à l'agence (`titreEmailCandidature`, `js/formulaire-candidature.js` : plus
  « candidature casting » hors casting) et par l'Administration (`typeDe`). « Talent Network » / « Agency Roster »
  restent les noms techniques écrits dans la ligne « Parcours choisi : … » lue par la base.
- **Agence de représentation, simple représentation : fiche et code d'espace sans paiement** (25/11/2026, accord de la
  propriétaire, `supabase-representation-fiche.sql`, essais `essais-representation-fiche.sql` et
  `test-admin-representation.js`). Sur la fiche d'une candidature retenue de porte `reseau` (`blocRepresentation`,
  `js/admin/site-dossiers.js`) : « Créer sa fiche » (`representation_creer_fiche` : fiche du registre recopiée de la
  candidature, `candidature_id` = une seule fiche, formation notée faite 18/18 donc aucune mensualité, relation
  `talent_network` « en_attente » du contrat ; mineur : seulement après la confirmation du parent), puis « Générer le
  code d'espace » (`code_espace_creer` accepte désormais, SANS paiement, une personne qui a une relation Talent Network
  en attente ou active ; les autres restent soumises à l'inscription payée). Message WhatsApp :
  `lienWhatsAppCodeEspaceRepresentation` (`js/messages-candidats.js`).
- **Message au parent d'une mineure** : `texteConfirmationParent(d, lien)` (`js/messages-candidats.js`, utilisé par
  `js/admin/site-dossiers.js`), trois versions validées : porte Academy (« Ici MA2M Academy… », signé « L'équipe MA2M
  Academy »), Talent Network (représentation, « démarche gratuite »), ancienne candidature sans porte (« Académie et
  Agence ») ; les candidatures de casting gardent le texte d'avant. Essai : `test-refonte-academie.js`.
- **`representation.html`** : un brouillon gardé ou un envoi coupé qui reprend rouvre tout seul le volet « Simple
  représentation » (`js/representation.js`), sinon le message d'envoi serait caché.
- **Textes modifiables** : `integrer-agence` a ses repères `data-texte` (16). `academie` et `representation` ne sont pas
  encore modifiables depuis l'Administration (à ajouter dans `PAGES` de `scripts/textes-pages.py`, `PAGES_TEXTES` de
  `middleware.js` et `js/admin/site-textes.js` si la propriétaire le demande).

## 🎬 Parcours des rubriques : couverture, fiche, formulaire comme une application (29/11/2026, maquette validée)
Décisions de la propriétaire (maquette des cours de talons validée, puis « applique à tout ») : **Cours de talons, MA2M
Academy, Agence de représentation, Postuler à un casting et Intégrer l'agence** (FR/EN) sont des suites d'écrans dans
`<main class="pc pc--<rubrique> pc--sans-cadre">` (`css/rubriques.css`, `js/rubriques.js`, essai `test-rubriques.js`) :
- **Couverture** (modèle validé par la propriétaire le 29/11/2026) : une photo ENTIÈRE d'une mannequin adulte, en
  plein écran, **jamais détourée ni retouchée, sans aucun voile** ; « MA2M » en Montserrat 800, **en blanc**, passe
  DERRIÈRE la tête de la mannequin grâce à un masque invisible (`assets/parcours/<rubrique>-masque.webp` : opaque
  partout, transparent sur la mannequin ; calculé avec GrabCut, OpenCV, script `masque-lettres.py` du scratchpad, puis
  vérifié à l'œil). Photos : talons (robe rose), Academy (plumes de paon, `alicia-5`), Représentation (blazer,
  `galerie-tailleur`), Casting (à genoux sur fond noir, `mina-cv`), Intégrer l'agence (tenue blanche, `galerie-blanc`).
  Hauteur des lettres : `--pc-lettres-k` (part de la hauteur de l'écran), `--pc-lettres-k-large` sur ordinateur.
  Seulement le nom du département et le titre en bas.
- **Fiche** : l'essentiel (prix seulement pour les talons ; l'Académie n'affiche aucun montant) + « Télécharger la
  documentation » (PDF complet, `assets/documents/MA2M-*-Documentation.pdf`, voir « Documents PDF »). Intégrer
  l'agence : la fiche est le choix entre les deux chemins (grandes cartes vers l'Académie et la Représentation).
- **Formulaire** : une question par écran, barre « 2/8 » et flèche ← en haut, grandes cartes avec photo pour les
  choix, **cases photos et case vidéo** (`js/cases-photos.js` : une case par photo demandée, avec une photo d'exemple
  `assets/parcours/exemple-*.webp` et son nom ; ✕ retire), choix courts en cases alignées, écritures blanches sur la
  même photo floutée (léger voile rouge mat). **« Continuer » toujours fixé en bas**, rouge mat ; il remonte au-dessus
  du bandeau des cookies (`--pc-bandeau`). Aucun bouton vers une autre rubrique.
  Candidatures (Académie, Représentation, Casting) : `js/candidature-etapes.js` en mode rubrique range les champs
  existants en écrans nommés (`projet`, `experience`, `vous`, `profil`, `parent`, `mesures`, `medias`, `resume` ;
  `window.CandidatureEtapes.nom()`), un écran sauté quand il ne concerne pas la personne. L'envoi ne change pas
  (`js/formulaire-candidature.js`) ; il annonce sa fin par l'événement `ma2m:candidature-envoyee`.
- **Écrans fixes** (propriétaire, 29/11/2026) : la page ne défile jamais (`html, body` sans défilement), ni bas de page
  ni bouton « Appli MA2M » ; chaque écran fait exactement la hauteur de l'écran et ne défile en lui-même que sur un très
  petit téléphone. Les feuilles de style de ces pages sont chargées NORMALEMENT (plus de « styles du haut » ni de
  `css-differe.js`, retirées de `scripts/css-critique.mjs`) : sinon le texte brut et l'icône Instagram du bas de page
  apparaissaient un instant (« temps mort »).
- **Tablette** (600-1099 px) : l'écran du téléphone agrandi à toute la largeur (`zoom` 1,45 à 1,7). **Ordinateur**
  (≥ 1100 px) : fiche et formulaire en plein écran (largeur `--pc-largeur`, textes et cartes agrandis, blocs de la fiche
  côte à côte, grandes cartes sur deux colonnes). Cases photos vides : seulement « + » et le nom (pas de photo d'exemple). Fond des écrans : la photo de
  la couverture de la page, floutée (9 px) ; photos à fond clair assombries d'abord (`--pc-fond-lumiere`), sinon rose.
- **Vidéo** (30/11/2026) : écran `#video` juste après la couverture (talons, Academy, Intégrer l'agence) ; la vidéo
  s'arrête quand on quitte l'écran. Vidéo des candidatures et des talons : **1 minute au plus**
  (`VIDEO_DUREE_MAX_SECONDES = 65`), allégée au maximum (`VIDEO_ALLEGEMENT_RAPIDE` : 640 px, ~3,5 Mo la minute).
- **Résumé « comme son application »** (candidatures ET cours de talons, code partagé `Rubriques.recapPartie`,
  `recapInfos`, `recapMedias` dans js/rubriques.js) : photos en grand, vidéo lisible, toutes les informations,
  « Modifier » sur chaque partie. Talons (30/11/2026) : `#ct-recap` dessiné en haut de la dernière étape (`dessinerRecap`
  dans js/cours-talons.js) : formule, durée ou séances, montant, créneaux, lieu ; moi ; parent (mineure) ; objectif et
  niveau ; photos et vidéo. Les photos et la vidéo partent au moment d'« Envoyer » (choix de la propriétaire).
- **Fin de l'envoi** (talons et candidatures) : « Restez sur cet écran » (`Rubriques.envoiCommence`), bouton rouge
  inactif pendant l'envoi ; quand tout est arrivé, l'avis devient vert « ✓ C'est envoyé ! » un court instant puis
  « Félicitations ! » s'ouvre TOUT SEUL (`Rubriques.envoiFini`, 30/11/2026 : le bouton vert « Terminer » est retiré à la
  demande de la propriétaire). Pas de bulle WhatsApp sur les écrans des rubriques (elle cachait la case et le bouton).
- **Félicitations** : `Rubriques.feliciter(boite)` : rond, titre, pluie de paillettes (blanc, or, rouge mat).
- Retour du téléphone : écran précédent ; une adresse directe (`#inscription`, `#candidature`, `#porte-equipe`) ouvre
  le bon écran. L'ancien système des « pages en écrans » (`js/pages-ecrans.js`) et le diaporama (`js/diaporama-luxe.js`)
  ont été retirés le 29/11/2026 (plus aucune page ne les utilisait).
- **Cours de talons** : programme caché dans la page (`#programme hidden`, lu par le formulaire). Photos : concours de
  Miss ou de beauté → 5 cases (visage, en pied, profil, de dos, au choix) et la vidéo obligatoires ; sinon 1 case
  « En pied », vidéo facultative (`photosMin`, `videoRequise`, `js/cours-talons.js`).

## 🖼️ Tout le site au design des rubriques (30/11/2026, demande de la propriétaire ; sauf le pied de page)

Tout est dans la fin de `css/charte-ma2m.css`. Cette feuille est aussi chargée par l'application des mannequins, le
reçu, etc. : les règles du nouveau design visent donc seulement les pages qui ont l'en-tête du site
(`body:has(.site-header-v2)`) ; essai : test-ecran-entree.js (fond photo sur Services, pas dans /app/).
- **Titres** : `h1` et `h2` en Montserrat 800, en capitales (la police des couvertures), à la MÊME TAILLE qu'avant (« Montserrat Titre » : la même police réduite à 75 % par `size-adjust`, car elle est bien plus large ; mesuré page par page, 30/11/2026) ; les variables
  `--display`, `--mag-titre`, `--police-titre` pointent sur Montserrat. Les textes restent en Work Sans.
- **Fond photo** : `body::before` est un calque fixe avec une photo de mannequin déjà floutée et teintée de rouge mat
  (`assets/fonds/fond-*.webp`, ~5 Ko, faites depuis `assets/parcours/*-photo.webp` : Pillow, flou 7, voile rouge
  multiplié à 74 %). Aucun flou n'est calculé par le téléphone. La photo dépend de la page (`data-page` de l'en-tête,
  sélecteurs `body:has(...)`) ; par défaut celle des talons. Les pages des rubriques (`main.pc`) gardent leur propre fond.
- Les grandes bandes rouges pleines (pages du magazine de l'accueil, `.fond-anthracite`) deviennent transparentes ou
  légèrement voilées ; le mur de photos des titres se fond vers le bas (masque).
- **En-tête** : une bande de la même photo (`assets/fonds/entete-*.webp`).
- **Accueil** : « MA2M » du diaporama en blanc, Montserrat 800, comme sur les couvertures.
- Ne jamais utiliser la photo d'une mineure pour ces fonds.
- `h1, h2` en capitales sauf « Bienvenue sur notre site » (`.ee-accueil`, écriture manuscrite Allison).
- **Écran de bienvenue** (`js/ecran-entree.js`, `diaporama`) : les 5 photos des couvertures passent derrière, NETTES et
  sans voile (choix de la propriétaire), une toutes les 3 s, sans nom ; chaque photo est chargée au moment de passer.
  Boutons et bouton « marche » en rouge mat pour rester lisibles sur les photos.
- **Tablette couchée** (écran tactile de 1100 px et plus) : mise en page tablette des rubriques, en plein écran
  (`(pointer: coarse)` dans `css/rubriques.css`) ; la mise en page « ordinateur » est réservée à la souris.
  `ajusterZoom` (js/rubriques.js) réduit l'agrandissement de la fiche jusqu'à ce qu'elle tienne dans l'écran.
- **Menu** : la photo floutée de la page sous le voile rouge, rubriques en Montserrat 800, « MA2M » en filigrane.
  (Essais du 30/11 refusés par la propriétaire, à ne pas refaire sans elle : photos nettes ou sans voile rouge sur les
  pages, bande rouge à gauche du menu. Elle décidera plus tard.)
- **Vidéo des rubriques en plein écran** (`.pc-video`, `object-fit: cover`) : d'un bord à l'autre, seule la bande
  « Continuer » reste en bas ; essai dans test-rubriques.js.
- test-lisibilite-photos.js ne mesure pas les couvertures des rubriques (`.pc-couv`) : lettres blanches sur la photo
  sans voile, choix de la propriétaire (contraste faible sur les photos claires d'Intégrer l'agence et de l'Academy).
- **« Télécharger la documentation »** (`.pc-doc`) : pastille en verre, bord blanc, rond blanc à flèche qui rebondit,
  étiquette PDF, reflet et halo ; compacte et centrée sur téléphone.

## 👥 Visite de 5 personnes et corrections (30/11/2026, demande de la propriétaire)

Cinq visiteurs simulés (téléphone Android, iPhone, tablette, ordinateur en anglais, petit téléphone en 3G lente) ont
visité le vrai site en lecture seule et fait les envois sur la copie locale (base simulée). Rapports :
`scratchpad/visite/<prénom>/rapport.md` (hors dépôt). Corrections :
- **Retour du téléphone dans les formulaires** (`js/rubriques.js` : `etapeVue`, `surEtape`, `etapeMemorisee`,
  `etapePrecedente`) : chaque question est une entrée de l'historique ; Retour = question d'avant ; page rechargée =
  question où l'on était (si le brouillon a gardé les réponses) ; après « Félicitations ! », Retour ramène à l'accueil.
  Branché dans `js/candidature-etapes.js` et `js/cours-talons.js`. Essai : `test-retour-etapes.js`.
- **Brouillon** (`js/brouillon.js`) : aussi pour les cours de talons (`#form-talons`, cases à choix reconnues par nom et
  valeur) ; l'encadré « réponses retrouvées » est petit et s'efface à la question suivante ; effacé par « Félicitations ! »
  (événement `ma2m:envoye`).
- Après « Félicitations ! » : plus de case d'accord, de jauges ni de boutons d'envoi (`.pc-fini`, css/rubriques.css).
- Bande « Appli MA2M » : se range pendant la lecture (seulement en haut et en bas de page), jamais sur le menu ouvert
  ni sur la fiche d'une mannequin. Barre « profils sélectionnés » : absente de la page Sélection et de la fiche.
- Page 404 bilingue (`js/introuvable.js`, chemins absolus dans 404.html).
- Cours de talons : connexion coupée → message clair et reprise automatique quand Internet revient (la page rouverte
  termine l'envoi gardé, EnvoiFiable) ; plus de « passez sur une autre application » pendant l'envoi.
- Casting fermé : avis dès la fiche et vrais boutons (Intégrer l'agence, Agenda).
- Vidéo des rubriques sur tablette debout : montrée entière (`object-fit: contain`), plein écran ailleurs.
- Textes de la fiche plus grands sur téléphone ; « Félicitations ! » et le Book tiennent en 320 px.
- Recherche du Book : mots anglais compris (English, French, dark skin…) ; petites fautes d'anglais corrigées.
- Message au parent après l'envoi d'une mineure ; lien « Pas encore de code ? » sur la page Inscription.
- Envois publics très nombreux à la même minute : la page réessaie jusqu'à ~4 min 30 (`insererAvecPatience`, js/app.js).
  Limites de la base (`formulaire_public_enregistrer`, SQL `supabase-limites-afflux.sql` collé par la propriétaire et
  vérifié) : candidature 300/min et 20 par adresse, talons 150/min et 20 par adresse, recruteur et contact 60/10.
- **Réponses de la propriétaire (30/11/2026)** :
  - Taille : minimum 1,75 m (femmes) et 1,85 m (hommes) pour les ADULTES seulement ; dès 14 ans, pas de taille
    minimale avant 18 ans, avec l'accord d'un parent (pages Academy FR/EN et documentation PDF Academy).
  - Talons pour une mineure : la case d'accord devient l'accord nominatif du parent (`majAccordParent`, js/app.js,
    partagé avec la candidature). Essai : test-cours-talons.js.
  - Google Analytics : chargé SEULEMENT après « Accepter » (js/analytics-config.js, `window.ma2mChargerGoogle`) ; rien
    avant le choix ni après « Refuser ». Essai : test-analytics-consentement.js.
  - Mentions légales (RCCM, forme juridique, responsable) : plus tard.
- Base d'essai : `scripts/base-essai/essais-avant-refonte.sql` (une mannequin d'essai datée pour que l'ancien essai
  passe encore avant la refonte).

## 📄 Documents PDF (charte commune, 29/11/2026)
`outils/documents-ma2m/charte-documents.css` (rouge mat, charbon, blanc ; jamais de rose) ; fabrication :
`node outils/documents-ma2m/faire-pdf.js <doc.html> <sortie.pdf> [aperçus]`. Ce script **aplatit** les photos à calques
(couverture « MA2M », photos voilées) en une seule image : certains lecteurs de PDF de téléphone affichaient les
transparences en rose. Documentations : talons et Académie (écrites à la main, `outils/documentation-*/`), Représentation,
Casting et Intégrer l'agence (fabriquées par `outils/documents-ma2m/documentations-rubriques.py`). Couverture = même photo
et même masque que la page du site (`faire-pdf.js` sert les documents par un petit serveur local : le navigateur
refuse les masques venus d'un fichier local).

## 🔗 Liens envoyés par WhatsApp : phrase rassurante (24/11/2026, demande de la propriétaire)
WhatsApp affiche « Ouvrir le lien ? » quand un lien vient d'un numéro absent des contacts de la personne (on ne peut pas
l'empêcher). `texteLienRassurant(texte)` (`js/app.js`, phrase `PHRASE_LIEN_SUR`) ajoute, juste après la ligne du premier
lien du site (www. ou mannequin.), une phrase qui explique que c'est une sécurité normale ; une seule fois, et rien si le
texte en parle déjà (« Ouvrir le lien ? », espaces quelconques). Appliquée à tous les messages WhatsApp (wa.me) préparés
par l'Administration et le portail : dossiers (candidats, lien du parent), messages groupés, infos, convocations et
tournées, places, mannequins (accord du parent, mot de passe provisoire), cours de talons, reçus et documents de compta,
paiements, rapport des profils. Pas sur les textes copiés (ils peuvent partir par SMS ou e-mail) ni sur le bouton public
« Partager » des pages. L'assistant IA de WhatsApp Business (réponses automatiques « IA ») se règle dans l'application
WhatsApp Business, pas dans le site.

## 👨‍👩‍👧 Candidatures de mineurs : le parent confirme lui-même (24/11/2026, décision de la propriétaire)
Constat : une candidate mineure avait écrit son propre nom, numéro et e-mail à la place de ceux de son parent.
- **Formulaire** (`js/formulaire-candidature-champs.js`, `js/candidature-etapes.js`) : champs du parent avec « * » ;
  message obligatoire ; à l'étape « Vous », refus si le WhatsApp, l'e-mail ou le nom complet du parent sont ceux de la
  candidate (règle commune `coordonneesParentCopiees`, `js/app.js` : 8 derniers chiffres, nom sans civilité ni accents,
  mots dans n'importe quel ordre ; le nom de famille seul peut être le même). Consignes de la vidéo (seule, face caméra,
  nom/âge/taille/commune puis quelques pas ; pas de TikTok, danse, chant, musique, filtres, amis) et case obligatoire
  « Ma vidéo respecte ces consignes » (`#ca-video-consignes`).
- **Base** (`supabase-parent-candidature.sql`, à coller AVANT la mise en ligne) : le déclencheur
  `casting_applications_parent` refuse ces copies (`PARENT_IDENTIQUE`, traduit par `api/portail.js` en
  `parentIdentique`) et donne un lien personnel (`parent_jeton`) à chaque candidature de mineur. Le parent répond sur
  `confirmation-parent.html` (`js/confirmation-parent.js`) : `candidature_parent_lire` / `candidature_parent_repondre`
  (prénom et nom : au moins 2 mots ; jamais exactement le nom de l'enfant). Un nom pris DANS celui de l'enfant n'est pas
  bloqué (en Côte d'Ivoire, l'enfant porte souvent les noms de ses parents) : l'Administration le signale
  (`nomPrisDansNomEnfant`, `js/app.js`). La réponse est définitive. `parent_confirme_le`, `parent_refuse_le`,
  `parent_confirme_nom` et le lien ne se modifient pas à la main. `candidature_parent_lien` (agence) crée le lien d'une
  ancienne candidature.
- **Administration** (`js/admin/site-dossiers.js`) : bloc « Parent ou tuteur » (état, alerte rouge si coordonnées
  recopiées, message complet expliquant la démarche avec le lien : WhatsApp directement vers le parent ; si son numéro est
  celui de l'enfant, « Candidature à refuser (règle de l'agence) » et aucun envoi ; e-mail ; « Copier le message »), pastille « Parent non confirmé » dans la liste,
  ville « Abidjan · commune », vidéo sur toute la largeur de sa carte sur le rouge profond (`css/admin-vivante.css`).
- Tests : `scripts/base-essai/essais-parent-candidature.sql`, `test-visiteur.js`, `test-confirmation-parent.js`,
  `test-nouvelle-admin-castings.js`, `test-anti-robots.js` ; le faux serveur des tests renvoie maintenant une erreur de
  fonction simulée comme la vraie base (refus avec son message).

## 🧾 Preuve du consentement et effacement des traces techniques (ARTCI, 23/11/2026, accord de la propriétaire)
- **Politique de confidentialité** (`politique-confidentialite.html`, `en/…`) mise à jour : cours de talons, Turnstile,
  WhatsApp Business, notifications, paiement, statistiques internes, durées, mineurs ; ligne « version du 23/11/2026 ».
  **Changer le texte = changer aussi `POLITIQUE_VERSION` dans `api/portail.js`** (et la date affichée).
- **Preuve** : `formulairePublic` (`api/portail.js`) ajoute `politique_version` à chaque envoi ; la base pose
  `consentement_le` elle-même (déclencheurs `*_consentement`) et empêche toute modification ensuite
  (`*_consentement_garder`). Tables : `casting_applications`, `cours_talons`, `messages_contact`, `recruiter_requests`.
- **Effacement automatique des traces techniques seulement** (choix de la propriétaire) : `effacer_traces_techniques()`,
  tâche `effacement-traces-techniques` chaque nuit à 3 h 47 : IP des formulaires et des connexions 12 mois (sauf IP encore
  bloquée), `journal_erreurs` 6 mois, `page_views` 14 mois. `audit_log` n'est **jamais** effacé (écriture seule).
  Aucune personne, fiche ni photo n'est effacée automatiquement (décision du 17/11/2026 inchangée).
- SQL : `supabase-conformite-consentement-traces.sql`, à coller AVANT la mise en ligne. Essais :
  `scripts/base-essai/essais-conformite.sql` ; `test-anti-robots.js` vérifie que la version vient du serveur.

## 🛡️ Minimisation des données (ARTCI, 22/11/2026, décisions de la propriétaire)
Dossier préparatoire : `conformite-artci/` (12 documents, jamais publiés : `.vercelignore`).
- **Candidatures** (`js/formulaire-candidature-champs.js`, commun aux 4 pages casting / intégrer l'agence FR-EN) : plus de
  date de naissance, de quartier, de situation scolaire ni de niveau d'études ; choix `ca-majorite` (« 18 ans ou plus » /
  « moins de 18 ans », 14 ans minimum annoncé) → colonne `casting_applications.mineur` ; poids facultatif ; raisons et
  conseil « pas d'informations sensibles » affichés. Administration : `mineurDe` (`js/admin/site-dossiers.js`) et
  `estMineurDossier` (`js/messages-candidats.js`) reconnaissent `mineur` OU une date de naissance (anciennes fiches).
- **Cours de talons** : `ct-majorite` → `cours_talons.mineure` (plus d'âge ni de quartier) ; `mineureDe` dans
  `js/admin/site-cours-talons.js`, `TalonsCommun.civilite(choix, true)` pour une mineure.
- **Serveur** (`COLONNES_FORMULAIRES`, `api/portail.js`) : les champs retirés sont refusés même si une ancienne page les envoie.
- **Inscription** : la date de naissance reste demandée (elle décide de l'accord du parent) ; elle n'est comparée à celle
  de la candidature que si celle-ci en a une (SQL `supabase-artci-majeure-mineure.sql`, à coller AVANT la mise en ligne).
- **Poids** : facultatif dans l'Espace mannequin, plus réclamé par `js/analyse-profil.js`, plus affiché ni lu par la fiche
  publique (`js/rendu-fiche.js`, `js/fiche-mannequin.js`, `middleware.js`) ; lecture fermée aux visiteurs par
  `supabase-artci-poids-prive.sql`, à coller APRÈS la mise en ligne. La Compcard (document envoyé par l'agence) le garde.
- **Page Inscription du site** (`inscription-mannequin.html`, `en/inscription-mannequin.html`) : même gabarit que les autres
  pages (en-tête, menu, langues, bas de page), même parcours `js/inscription-simplifiee.js` ; le menu y mène (plus vers
  l'application, qui garde `app/inscription-mannequin.html`). Test : `test-inscription-site.js`.

## 🔐 Rôle « Administrateur du site » sans argent (audit L-1, 16/11/2026, décision de la propriétaire du 15/11)

- **Paiements des cours de talons** : `cours_talons_valider` et `cours_talons_mois_payer` exigent
  `portail_peut('paiements')` (encaissements, principal ou délégation) — `supabase-l1-role-site.sql`, qui change
  seulement la ligne du contrôle dans la version de la base (`pg_get_functiondef`). Le déclencheur
  `trg_cours_talons_garder_paiement` empêche aussi une écriture directe des colonnes d'argent (validation, recette,
  mois payés, montant après paiement). L'équipe du site garde le suivi (notes, date, terminé, annulé, rouvert).
  Écran : `js/admin/site-cours-talons.js` ne montre les boutons d'encaissement qu'avec `P.moi.espaces.paiements`.
- **Suppression définitive d'une mannequin** (`api/supprimer-mannequin.js`) : administrateur principal seulement (un
  ancien compte admin sans fiche d'équipe garde l'accès) ; bouton caché aux autres (`js/admin/site-mannequins.js`).
- Essais : `scripts/base-essai/essais-l1-role-site.sql`, `test-admin-cours-talons.js` (rôle « site »),
  `test-admin-code-serveur.js`. Reste à décider (partie 2) : les contacts privés des candidatures pour ce rôle.

## 🖥️ Phase 2 : tout le site public écrit par le serveur (02/11/2026, demande de la propriétaire)

Chaque page publique part COMPLÈTE de `middleware.js` (texte, images, listes, en-tête og:/JSON-LD), la même pour
les visiteurs, Google, WhatsApp et Facebook (plus de petite page réservée aux robots). Les programmes de la page ne
font plus que l'interaction (menu, filtres, calendrier, galerie, formulaires).
- **Un seul dessin, partagé** : chaque fichier ci-dessous est un script classique (chargé par la page) ET importé par
  `middleware.js` ; il pose `window.X` / `globalThis.X`.
  `js/gabarit.js` (barre du haut, menu, bas de page, lien « Aller au contenu », bandeau « Vous êtes mannequin ? »,
  mur de photos), `js/partage.js` (listes des formulaires, outils de dates et d'agenda, fiche, petit document en
  mémoire `Partage.Noeud`), `js/rendu-agenda.js`, `js/parcours.js` (RenduParcours), `js/rendu-fiche.js`,
  `js/formulaire-candidature-champs.js`, `js/tailles.js`, `js/rendu-book.js`, `js/rendu-publications.js`.
- **Ordre de chargement** : `js/partage.js` AVANT `js/app.js` sur toutes les pages qui chargent app.js (site,
  `/admin/`, `/app/`) ; app.js reprend ses outils (`const { … } = window.Partage`). Il est aussi dans les copies hors
  ligne (`admin/sw.js`, `app/sw.js`). `js/rendu-agenda.js` avant `js/agenda.js`, `js/rendu-fiche.js` avant
  `js/fiche-mannequin.js`.
- **Agenda et parcours** : le serveur fait tourner le même code que la page dans un petit document en mémoire
  (`Partage.Noeud`, juste ce que ces dessins utilisent), puis le transforme en HTML.
- **Cache** : pages publiques `public, max-age=0, s-maxage=60, stale-while-revalidate=120`, `Vary: Sec-CH-UA-Mobile,
  User-Agent` ; liens personnels (`/recu`, `/places`) `private, no-store` ; en-têtes `x-ma2m-render: ssr` et
  `x-ma2m-build` (version). Une modification de l'Administration se voit au plus 180 s après (mémoire de 3 min).
- **Éléments tirés au hasard** (couverture, mur, diaporamas) : marqués `data-hasard`.
- **Plus aucune écriture depuis les pages publiques** (W4, 02/11/2026) : Actualités, Événements et Partenaires sont en
  lecture seule (`js/publications-lecture.js`) ; publier, modifier, supprimer se fait dans l'Administration
  (`js/publications-ecriture.js`, `js/partenaires-communs.js`, `js/images-site-ecriture.js`), pièces chargées par
  `js/admin/site.js` APRÈS la clé d'accès et protégées par le serveur (SCRIPTS_ADMIN : « introuvable » sans clé).
  `verifierAdmin` n'existe plus (les mentions plus anciennes de cette notice sont historiques).
- **Vérifier** : `NODE_USE_ENV_PROXY=1 node scripts/serveur-local.mjs 8787` (le dépôt servi comme Vercel, base lue
  en lecture seule) puis `node scripts/verify-dynamic.mjs --url http://127.0.0.1:8787` ; sur le vrai site :
  `--url https://www.maitreakessemodelmanagement.com`. Une ligne PASS/FAIL par contrôle. Inventaire :
  `docs/routes.md` ; exceptions justifiées : `tests/js-only-whitelist.json`.

## 💸 Payer les mannequins (Comptabilité, 22/10/2026, choix de la propriétaire : Wave d'abord)
« Rapport des cachets » (23/10/2026, `js/portail/espace-compta-cachets-rapport.js`, menu de la
Comptabilité) : cachets payés d'un mois ou d'une année (filtre sur `paye_le`), totaux (prestations,
commission = recette de l'agence, versé = dépense), par mannequin (photo) et détail ; PDF
(`P.comptaPdf`, mention « non fiscal » hors mode légal) et Excel (`P.xlsx`, feuilles « Par
mannequin » et « Détail »). Lecture seule. Essai : `test-rapport-cachets.js`.
Mineure payée sur le Wave de son parent (23/10/2026, `supabase-cachets-parent.sql`) : en
choisissant une mannequin mineure du registre, le formulaire annonce le versement au parent,
demande le nom du parent et met son numéro Wave ; `cachets_mannequins.parent_nom` garde à qui
l'argent est allé (« versé au parent » dans la liste, reçu WhatsApp envoyé à ce numéro). Un parent
manquant ou changé est enregistré par `cachet_enregistrer_parent` (Paiements ou Comptabilité
seulement) dans le registre et, si elle est inscrite, dans `contacts_parents` (sa fiche).
Essais : `test-cachets.js`, `scripts/base-essai/essais-cachets-parent.sql`.

Rubrique « Payer les mannequins » de l'espace 3 (`js/portail/espace-compta-cachets.js`, chargé dans
`/admin/`) ; base : **`supabase-cachets.sql`** (à exécuter une fois dans Supabase).
« ➕ Nouvel événement » (23/10/2026) : un cachet pour un événement absent de l'agenda l'y ajoute
(`cachet_nouvel_evenement`, réservé à `portail_peut('compta')`, non visible sur le site public).
Un cachet = une personne (registre `agence_mannequins` ou personne extérieure : nom + numéro Wave),
un montant, une prestation (projet de l'agenda ou texte). « Marquer payé » appelle `cachet_payer` :
la dépense « Cachets reversés aux mannequins » (`compta_ecritures`) est créée et le cachet passe payé,
ensemble ; réservé à l'administrateur principal, avec un code récent (`P.sensible`). Rien ne s'efface
(annulation avec motif). **Envoi direct par Wave (Payout API) : pas encore branché** — il faut une
agence constituée et une clé Wave Business avec l'autorisation « Payout », déposée par la propriétaire
dans Vercel (jamais donnée à l'assistant). Le serveur appellera alors `POST /v1/payout` (clé
d'idempotence = id du cachet) puis `cachet_payer(..., 'wave_api')`. Test : `test-cachets.js`.

**Motif et reçu** (22/10/2026, demande de la propriétaire) : motif choisi dans une liste
(`cachets_mannequins.motif`, repris en tête du texte de la prestation) ; au paiement, la base donne
un numéro de reçu (`MA2M-CA-AAAA-NNNN`) ; « Envoyer le reçu sur WhatsApp » (message prêt, avec le
lien personnel) et « Voir le reçu » ouvrent **`recu.html?r=<jeton>`** (`js/recu.js`, `css/recu.css`,
sans compte : `cachet_recu_lire`, seulement un cachet payé, sans la commission) ; la mannequin
retrouve ses cachets payés dans « Mes paiements » de son Espace (`mes_cachets`, `js/mes-paiements.js`).
Outils communs (motifs, message, lien) : `js/cachets-communs.js`. Base : **`supabase-cachets-recus.sql`**
(à exécuter une fois). Essais : `test-cachets.js`, `test-recu.js`, `test-mensualites.js`.

**Commission de l'agence** (22/10/2026, choix de la propriétaire : « A et 1 ») : on saisit le montant
TOTAL de la prestation ; la base (`cachet_commission`, **`supabase-cachets-commission.sql`**, à
exécuter une fois) garde la commission au pourcentage unique `compta_reglages.commission_taux`
(20 % par défaut, réglé sur la page par l'administrateur principal) et calcule `montant` (à verser) ;
le pourcentage est gardé sur le cachet. « Marquer payé » enregistre alors DEUX écritures sur le
même compte : la recette de la prestation (catégorie « prestation ») et la dépense du cachet ; la
différence est la commission (accord de la propriétaire, 22/10/2026). Dépense du cachet annulée →
recette annulée avec elle et cachet de nouveau « à payer » ; la recette seule ne s'annule pas
(`cachet_depense_annulee`). Tant que ce SQL n'est pas exécuté, la page reste en
« montant à verser » (pas de calcul). La page montre aussi la photo de la mannequin (registre).

## 🛍️ Boutique « Marketplace » retirée (23/10/2026)

Décision de la propriétaire (22/10/2026) : « dissoudre le marketplace, on en créera une autre au
moment venu ». Retirés : `marketplace/*.html`, `js/marketplace-*.js`, `js/gabarit-boutique.js`,
`css/marketplace.css`, le lien « Marketplace » de l'en-tête (`js/menu.js`), l'image d'aperçu
`assets/apercus/fr-boutique.jpg`, la catégorie d'envoi « boutique » (`api/r2-site-images.js`),
`test-boutique.js`. Les anciennes adresses `/marketplace…` mènent à l'accueil (`vercel.json`).
**Rien n'est effacé dans la base** (tables `boutique_*`, commandes) ni dans le stockage des photos :
une future boutique pourra s'en servir. Les sections plus bas qui parlent de la boutique sont
historiques.

## 🏛️ Nouvelle Administration (chantier du 22/10/2026 ; à l'adresse `/admin/` depuis le déménagement)

Feu vert de la propriétaire : nouvelle Administration aux couleurs du site (papier, rouge,
visages des mannequins), mêmes données, mêmes comptes, mêmes envois. Plan, règles du chantier
et avancement : **`PLAN-NOUVELLE-ADMINISTRATION.md`** (à lire avant d'y toucher). **Déménagement**
(feu vert de la propriétaire, 22/10/2026) : `/admin/` ouvre la nouvelle Administration ;
l'adresse d'essai `/admin/nouvelle/` renvoie vers `/admin/` (`vercel.json`) ; service worker
`admin/sw.js` en `administration-v10` (liste INTERFACE = fichiers de la nouvelle page) ; signal
d'appui des boutons (`js/bouton-appui.js`) gardé, avec son style dans `css/admin-vivante.css`.
**Démolition de l'ancien tableau de bord** (23/10/2026, accord de la propriétaire) : retirés
`tableau-de-bord.html`, `js/tableau-de-bord.js`, `js/tableau-v2.js`, `js/connexion-tableau.js`,
`css/tableau-v2.css`, `css/tableau-boutons.css`, `js/mode-administration.js` et
`css/mode-administration.css` (le « mode administration » des pages Actualités, Événements,
Partenaires), `js/portail/espace-site.js`, `css/portail.css`, `INVENTAIRE-BLOC1.md`. Repris
ailleurs, sans perte : l'invitation « Activer les notifications » et la réinscription du
téléphone (`js/admin/notifications.js`, table `push_abonnements`, service de fond
`/service-worker.js` dont le toucher ouvre `/admin/#/site/…` ; adresses envoyées par
`api/notifications-webhook.js`), le rattrapage des anciennes photos du Book
(`rattraperPhotosEnArrierePlan`, maintenant dans `js/photos.js`, lancé 8 s après l'accueil par
`js/admin/coque.js`). `/tableau-de-bord(.html)` renvoie vers `/admin/` (`vercel.json`) ; les
liens « Voir le tableau de bord » des pages publiques mènent à l'Administration. `middleware.js`
ne protège plus que les scripts réservés (`test-tableau-protege.js`, réécrit). Essais transposés
dans l'Administration : `test-convocations.js`, `test-journal-fichier.js`,
`test-note-integration.js`, `test-photos-webp.js` ; retirés : `test-admin.js`,
`test-tableau-largeur.js`, `test-code-permanent.js`, la partie « espace 1 » de
`test-administration.js`. Restent côté serveur, sans page qui s'en serve : l'espace 'admin' de
`api/connexion-protegee.js` et `api/code-validation-protege.js` ; à décider avec la propriétaire :
la gestion de la boutique (`js/marketplace-gestion.js`) demandait le code validé dans l'ancien
tableau de bord (`ma2m_code_valide`).
**Boutons de la nouvelle Administration** (choix de la propriétaire, 22/10/2026) : rouge pour les
actions importantes, clair (ou noir) pour les autres ; la règle « tous les boutons rouges » du
18/10/2026 reste celle du site public. Les essais (`scripts/tests-visiteur/boutons.js`) vérifient
dans l'Administration que chaque bouton reste lisible (contraste ≥ 4,5) et ne déborde pas ; ils
ouvrent les formulaires repliés par « ＋ » (`ouvrirSaisies`) et la lisibilité attend la fin des
apparitions en fondu (`lisibilite.js`). `test-espace1-cadre.js` (tuile de l'ancienne entrée) est retiré.

- **Page** : `admin/index.html` ; décoration `css/admin-vivante.css` ; coque, accueil
  vivant, visages et retouches automatiques (tableaux en cartes sur téléphone, écrans partagés
  harmonisés) : `js/admin/coque.js` ; noyau commun au portail : `js/portail/noyau.js`.
- **Bloc 1 « Administration du site »** : menu `js/admin/site.js` ; chaque rubrique est une
  pièce `js/admin/site-*.js` (dossiers, projets, mannequins, pilotage, contenu, vitrine, agenda,
  vidéo, accès, erreurs…), chargée seulement après la clé d'accès (`/api/acces-tableau`).
  Protection : `middleware.js` (`SCRIPTS_NOUVELLE_ADMIN`, `/js/admin/:fichier*`) et
  `vercel.json` (pas de cache public).
- **Photos en médaillon dans les Paiements** (demande de la propriétaire, 22/10/2026) : le
  Tableau du mois et le Registre (`photosDe` / `avecVisage`, `js/portail/espace-paiements.js`) mettent la photo du Book
  devant le nom des mannequins inscrits sur le site (`agence_mannequins.user_id` = id du profil),
  les initiales sinon. Seulement dans la nouvelle Administration (`P.photosCouverture` et
  `P.visage` de `js/admin/coque.js` ; l'ancienne garde la liste sans photo). Style `.nom-visage`.
- **Écrans partagés entre les deux maisons** (jamais de copie) : l'écran est dans
  `js/<nom>-gabarit.js` (`window.GABARIT_*`), la logique dans un `window.demarrer…()` :
  convocations, messages groupés, agenda, vidéo de l'accueil, photos mises de côté, rapport des
  profils, fiches événement, erreurs du site (`js/erreurs-site.js`), note d'intégration
  (`js/note-integration.js`) ; (17/11/2026) l'outil de nettoyage `js/nettoyage-supabase.js` est retiré.
- **Outils partagés créés pour l'occasion** : `js/photos.js` (affichage des photos, sorti de
  `js/app.js`, chargé avant lui sur toutes les pages), `PUBLICATIONS`, `sauverPublication`,
  `effacerPublication` (`js/publications-ecriture.js`), `js/partenaires-communs.js`,
  `lienWhatsAppCode` (`js/messages-candidats.js`), `allegerPhotoSite` et
  `pageAdministration()` (`js/app.js` : l'Administration n'est ni comptée comme visite ni
  dotée de la pastille WhatsApp publique).
- **Tests** : `test-nouvelle-admin*.js` (dans `lancer.sh`), données simulées
  `donnees-nouvelle-admin.js` ; tournée photographique pour les visites « patron d'agence » :
  `CAPTURES=dossier [ESPACE=paiements|compta] node scripts/tests-visiteur/tournee-nouvelle-admin.js`.
- **Piège des tests (22/10/2026)** : le petit serveur local doit être lancé avec
  `stdio: 'ignore'` ; sinon son journal non lu se remplit et il se fige (pages qui ne
  s'ouvrent plus, faux échecs).

## 🚪 Écran d'entrée de l'accueil (21/10/2026, validé par la propriétaire)
`index.html` et `en/index.html` chargent dans le `<head>` `js/ecran-entree.js` (SANS defer) et
`css/ecran-entree.css`. Une fois par visite (`sessionStorage` `ma2m_ecran_entree`) : animation
du logo (`assets/logo-intro-clair.png` découpé en 9 morceaux par `clip-path`, modèle Pinterest
choisi par la propriétaire, ≈ 3,7 s), puis « Bienvenue sur notre site » / « Welcome to our
website » en police manuscrite Allison (hébergée : `assets/polices/`, licence OFL à côté),
trois boutons en verre (Intégrer l'agence, Visiter le Book, Participer à un casting ; à
l'appui le bouton s'enfonce et son rond passe au vert) et un bouton rond « marche » « Entrer
sur le site » à longue ombre (modèle Pinterest ; il a remplacé le 21/10/2026 la jauge de 5 s, trop
courte pour lire et choisir : plus de compte à rebours, l'écran reste jusqu'au choix du visiteur). Le script pose aussitôt la classe `ee-actif` sur `<html>` : un voile du même fond
(CSS) cache l'accueil jusqu'à ce que l'écran soit construit (pas d'éclair). Mouvements réduits :
pas d'animation. Navigateurs automatisés (robots, tests) : pas d'écran, sauf
`localStorage.ma2m_test_ecran_entree = '1'` (test `test-ecran-entree.js`). Échap ou le bouton « Entrer »
ferment l'écran ; défilement de la page dessous bloqué (`verrouillerDefilement`). Aucune étape
d'historique (le bouton « retour » ramène d'où l'on vient). Maquette validée et vidéos : faites
dans la conversation du 21/10/2026.

## 🔘 En-tête : boutons ronds EN/FR et Menu ; plus de bandeau sur l'accueil (21/10/2026)
- Les boutons « EN/FR » et « Menu » de l'en-tête (toutes les pages, `js/gabarit.js`) reprennent le
  bouton rond « marche » à longue ombre de l'écran d'entrée (validé par la propriétaire). Ils
  portent `data-bouton-libre` pour sortir du bouton rouge commun (`css/bouton-ma2m.css`) ; style
  dans `css/charte-ma2m.css` (en `!important`, car `css/style.css` impose encore l'ancien bouton
  sombre à `.lang-switch`). À l'appui, `js/bouton-appui.js` pose `.rond-appuye` : le bouton
  s'enfonce et passe au vert. Le mot « Menu » reste lu par les lecteurs d'écran (caché à l'œil).
- Le bandeau défilant « Infos du jour » est retiré de l'accueil FR/EN (il surchargeait la
  nouvelle couverture). La rubrique « Bandeau d'information » est aussi retirée du tableau de bord et
  de l'Administration (21/10/2026) ; la table `bandeau_annonce` reste dans la base, inutilisée. Le bandeau de la boutique
  (`js/marketplace-vitrine.js`) n'est pas concerné.
- Essai : `test-ecran-entree.js` (plus de bandeau, boutons ronds, vert à l'appui, menu ouvert).
- Même bouton rond (classe `.lien-marche-rond`, style partagé avec l'en-tête) en haut de « Intégrer
  l'agence » et « Postuler à un casting » (FR/EN) : le lien vers l'autre formulaire est un
  `a.lien-marche` (bouton rond + libellé souligné) au lieu d'un lien perdu dans la phrase. Essai :
  `test-lien-marche.js`.

## 🔑 Retour des liens d'invitation et « mot de passe oublié » (21/10/2026)
La base (Supabase, « Redirect URLs ») n'accepte que les adresses du site principal : un lien qui
demandait à revenir sur `admin.…` retombait sur l'accueil public. Invitations (`api/portail.js`,
`RETOUR_ADMINISTRATION`) et « mot de passe oublié » (`js/portail/noyau.js`) reviennent donc par
`https://www.maitreakessemodelmanagement.com/admin/`, que `vercel.json` renvoie vers l'Administration en
gardant la clé du lien (le « # »). E-mail d'invitation en français : modèle « Invite user » de Supabase.
Essai : `test-retour-invitation.js`.

## ⚡ Rapidité de l'Administration (23/10/2026)
Rafraîchir une page de l'espace « Le site » prenait ~7 s avec une connexion d'Abidjan : les 36
pièces (`js/admin/site.js`, `PIECES`) étaient téléchargées l'une après l'autre. Elles sont
téléchargées toutes ensemble (`<link rel="preload" as="script">`) puis exécutées une par une dans
l'ordre, comme avant (la première qui manque arrête tout) : < 1 s.
« Payer les mannequins » envoie toutes ses questions à la base en même temps. Essai :
`test-rapidite-admin.js` (150 ms par requête simulés ; rafraîchi < 2,5 s, ouvert < 1 s).

## 🖼️ Photos des mannequins partout dans l'Administration (23/10/2026)
Demande de la propriétaire : partout où le nom d'une mannequin est écrit, sa photo à côté ; quand
on doit la choisir ou l'ouvrir, c'est la photo (avec le nom) qu'on touche. Tout passe par
`js/admin/coque.js`, sans recopie :
- **liens vers une fiche** : un écran écrit seulement le lien du nom — `#/paiements/fiche/<registre>`,
  `#/site/b2-mannequins-publies/<profil>` ou `#/site/b2-candidatures/<candidature>` — et
  `visagesDesFiches` place la photo cliquable devant (photos cherchées par paquets, une fois) ;
- **emplacements** `data-visage-registre` / `data-visage-profil` / `data-visage-candidature`
  (+ `data-nom`) : la photo dans une case à cocher ou un titre (fiche Paiements, participants des
  Convocations, Messages groupés) ; `data-visage-nom` : un nom seul (tiers de la Comptabilité,
  bénéficiaire d'un cachet) — photo seulement si c'est une mannequin du registre ;
- **choisir une mannequin** : `P.choixVisages` (grille de médaillons + recherche, champ caché au
  même nom que l'ancienne liste déroulante) — « Mannequins suivis » (Paiements), « Qui ? » d'un
  cachet ; cases à cocher à photo `caseVisage` (`js/agenda-outils.js`) — Agenda, Convocations ;
- classement, mannequin à la une, fiches événement, accueil : photo et nom mènent à la fiche ;
  fiche d'une candidature : sa première photo devant le nom (`P.photosDossiers`).
Essai : `test-visages-partout.js` parcourt tous les écrans (et les fiches, panneaux et fenêtres
qui s'ouvrent ensuite) et échoue si un nom de mannequin est sans photo.

## 📱 Application MA2M Mannequin (25/10/2026, maquette validée par la propriétaire)
- Adresse : **/app/** (`app/index.html`, `js/mannequin-app.js`, `css/mannequin-app.css`). Application
  installable par un simple lien (sans Play Store ni App Store) : manifeste `app/manifest.webmanifest`
  (« MA2M Mannequin », portée /app/, icônes `icons/mannequin-*.png`), service worker `app/sw.js`
  (copie de secours de l'interface, partagée avec l'Administration : `js/sw-interface.js` ;
  notifications : `service-worker.js`). Dans le navigateur : la connexion tout de suite, et la
  bande « Télécharger l'application » en bas (voir ci-dessous).
- Connexion : la même que l'Espace mannequin (`connexionMannequin`, js/app.js : serveur protégé
  api/connexion-protegee.js). Sur /app/, ni pastille WhatsApp, ni visite comptée (`pageApplicationMannequin`, js/app.js).
- Menu du bas, 5 onglets : **Accueil** (prochain rendez-vous, « Je confirme », raccourcis, castings
  ouverts, mensualité du mois) ; **Mes événements** (convocations à venir / passées, « Je
  confirme » / « Je ne pourrai pas venir » = `convocation_repondre`, passages du défilé =
  `defile_programme`, carte d'accès à montrer) ; **Mon profil** (score de l'analyse partagée
  js/analyse-profil.js, colonnes `MA2M_CHAMPS_ANALYSE`, photos, mensurations ; modifications sur
  l'Espace mannequin) ; **Mes paiements** (`mes_mensualites`, `mes_cachets` ; paiement sur
  /mes-paiements) ; **Alertes** (calculées : convocation à confirmer, rendez-vous proche,
  mensualité, profil incomplet, castings).
- Base : `supabase-app-mannequin.sql` — `app_mes_evenements()` : seulement SES convocations
  déjà envoyées (au moins un envoi « envoyé » ou « à envoyer à la main »), sa propre ligne (pas
  celle du parent), ou celles de sa fiche du carnet si elle est au registre avec un compte.
  Essais : essais-app-mannequin.sql, test-app-mannequin.js, test-admin-hors-ligne.js (sans réseau).
- **Autonome, sans repasser par le site** (demande de la propriétaire, 25/10/2026) :
  `app/espace-mannequin.html` (l'éditeur du profil, photos, compcard, CV, création du compte
  `#inscription`, mot de passe oublié `#mot-de-passe-oublie`) et `app/mes-paiements.html` (Wave,
  « J'ai payé », reçus, cachets) sont les pages du site OUVERTES DANS l'application : mêmes
  programmes (js/espace-mannequin.js, js/mes-paiements.js), sans l'en-tête du site, avec le menu
  du bas. `js/app-coque.js` (partagé) : le menu, le service worker et les liens du site qui ont
  leur version dans l'application (`DANS_APP`) y restent. « Tout le programme » du défilé
  s'affiche dans l'onglet Événements. Seuls sortent : l'itinéraire (Google Maps), Wave, un reçu
  à imprimer et le lien de l'e-mail « mot de passe oublié ».
- **Adresse propre : https://mannequin.maitreakessemodelmanagement.com** (sous-domaine Vercel +
  Cloudflare, 25/10/2026) : sur www, l'application entrait en conflit avec l'application du
  site déjà installée (portée « / ») et Chrome répondait « déjà installée ». vercel.json :
  mannequin…/ → /app/ ; www…/app… → mannequin…/app… ; et, **l'Espace mannequin du site étant
  fermé au profit de l'application** (décision de la propriétaire, démolition des anciennes pages
  prévue plus tard, après accord), /espace-mannequin, /mes-paiements et /inscription-mannequin
  (FR), sur tous les domaines, renvoient vers leur page dans l'application
  (`app/inscription-mannequin.html` : inscription après casting avec le code de l'agence,
  js/inscription-simplifiee.js, sans menu de l'application puisqu'on n'a pas encore de compte).
  Tous les messages envoyés aux mannequins (code d'inscription `LIEN_INSCRIPTION`,
  js/messages-candidats.js ; code du compte et mensualités, js/portail/espace-paiements.js et
  js/messages-mensualites.js, aussi utilisé par le serveur api/portail.js ; rapport des profils)
  pointent sur `MA2M_APPLI`, défini une seule fois dans js/messages-mensualites.js. Copie de
  secours (js/sw-interface.js) : une page « x.html » est rangée sous « x » (adresse propre de
  Vercel). Supabase › Authentication › URL Configuration doit contenir
  `https://mannequin.maitreakessemodelmanagement.com/**` (lien « mot de passe oublié »).
  La page anglaise en/inscription-mannequin.html reste sur le site.
- Session gardée (js/session-requise.js chargé avant supabase-config.js) : on se connecte une
  seule fois. « Se déconnecter » ne ferme que cet appareil (`scope: 'local'`).
- Garde-fou : test-app-mannequin.js vérifie que les pages de l'application chargent les mêmes
  programmes et styles que leur page du site. La fenêtre « Choisir une photo pour la compcard »
  est créée par js/espace-mannequin.js (`fenetreChoixBook`) ; initiales des visages sans photo :
  `initialesNom` (js/app.js, aussi pour l'Administration).
- Étape suivante prévue : notifications sur le téléphone.

## 📅 Projets sur plusieurs jours et textes sans « traces d'IA » (26/10/2026, demande de la propriétaire)
- Agenda, « Horaires et lieux, jour par jour » : chaque jour a ses heures ET son lieu (plusieurs
  lieux ou salles le même jour : séparés par une virgule), dans `agenda_projets.seances`
  (`{ jour, debut, fin, lieu }`, sans changement de la base). Programmation défilé : le lieu du
  jour à côté de chaque jour.
- Une seule façon d'écrire dates et lieux d'un projet (js/messages-convocations.js, partagé avec
  le serveur) : `periode` (« du mercredi 21 au jeudi 22 octobre 2026 »), `lieuxDuProjet`,
  `auxLieux` (« au Parc des Expositions et à la Tribe »). Utilisée par Informations agence (le
  projet entier : toutes ses dates, tous ses lieux), les convocations, relances, rappels et places
  limitées ; en base, `app_periode` et `app_lieux` (messages automatiques de l'application).
  Règles (identiques en JS et en SQL, essayées des deux côtés) : le lieu de chaque jour, le lieu
  général pour un jour sans lieu ; plusieurs lieux séparés par une virgule (comme l'indiquent les
  champs de l'agenda), jamais coupés sur « et » (« Parc des Expositions et des Congrès ») ; sans
  doublon, dans l'ordre des jours ; puis la ville, sauf si un lieu la nomme déjà (`villeEnPlus`).
  Un lieu écrit en minuscule avec « au », « à », « chez »… est gardé tel quel. Informations agence :
  champ Ville à part (« …, à Abidjan ») ; si la base n'a pas encore la colonne `date_fin`
  (PGRST204), l'information part quand même sans elle.
- Messages chaleureux (l'agence qui parle à ses mannequins), émojis choisis pour leur chaleur
  (✨ 👠 🤍 💌…). Tous les textes visibles (messages, écrans, titres des pages) : plus de tiret long
  « — » (outils de relecture : remplacé par une virgule, « · » entre deux éléments, « | » dans
  les titres des pages ; le « — » seul qui signifie « vide » reste).

## 🌍 Textes de l'Administration en anglais (26/10/2026, demande de la propriétaire)
- Base : **supabase-traductions.sql** (essais : essais-traductions.sql). `traductions_en`
  (cle = empreinte SHA-256 du texte français, `traduction_cle`, posée par déclencheur ; fr ; en).
  Lecture publique de `cle` et `en` seulement (le français stocké n'est jamais lisible) ; écriture
  uniquement par `traduction_enregistrer(p_fr, p_en)` (équipe du site ; anglais vide = retrait).
  Les 62 textes publiés au 26/10/2026 sont déjà traduits dans ce fichier.
- Pages anglaises : `versAnglais(lignes, champs)` (js/app.js) remplace les champs par leur anglais
  avant l'affichage (actualités, événements, agenda, partenaires, qui sommes-nous, mot du
  fondateur, présentation et types d'expérience de la fiche mannequin) ; sans traduction, le
  français reste ; l'agence connectée sur la page garde le français (elle modifie l'original).
- Administration › Contenu du site › **Traductions anglaises** (js/admin/site-traductions.js) :
  les textes à traduire d'abord, l'écran pour écrire ou corriger l'anglais (éditeur riche pour
  les textes mis en forme : P.outilsRedaction, js/admin/site-contenu.js).
- Un texte français modifié a une nouvelle empreinte : il redevient « à traduire ».
- Test : test-traductions.js (pages anglaise et française, écran de l'Administration).

## 🧱 Démolition de l'ancien espace mannequin du site (26/10/2026, décision de la propriétaire)
- Supprimés : espace-mannequin.html, mes-paiements.html, inscription-mannequin.html,
  en/inscription-mannequin.html, css/entete-site.css et leurs images d'aperçu, et les renvois de
  /espace-mannequin-ancien. Les renvois de /espace-mannequin, /mes-paiements et /inscription-mannequin
  vers l'application restent **jusqu'au 16/11/2026** (liens déjà envoyés aux mannequins jusqu'au
  25/10), puis seront retirés (décision de la propriétaire). Seule l'application compte :
  https://mannequin.maitreakessemodelmanagement.com/app/ (espace-mannequin.html, mes-paiements.html,
  inscription-mannequin.html), dont les programmes (js/espace-mannequin.js, js/mes-paiements.js,
  js/inscription-simplifiee.js) restent partagés.
- Menu et bas de page du site (js/gabarit.js) : « Espace mannequin » et « Inscription » ouvrent
  l'application ; la page « nouveau mot de passe » renvoie à l'espace de l'application.
- Tests : test-app-mannequin.js vérifie que les anciennes pages et leurs renvois n'existent plus.

## 📏 Grille de tailles de l'agence (26/10/2026, décision de la propriétaire)
- Femmes (js/tailles.js, et en base `mesures_incoherentes` : supabase-tailles-agence.sql) :
  XS poitrine 80-84 / taille 60-65 / bassin 88-92 · S 85-89 / 66-70 / 93-96 · M 90-93 / 71-74 /
  97-101 · L 94-99 / 75-81 / 102-109 ; XXS, XL, XXL, XXXL prolongés de 6 cm par taille.
- Règle n° 1 : une mesure pile sur la limite de deux tailles reste dans la plus petite.
- Équivalences étrangères : la norme (M = FR 38, L = FR 40), choix de la propriétaire.
- Essais : test-tailles.js, essais-tailles-agence.sql.

## 🧹 Grand nettoyage de l'Administration et de l'application (26/10/2026, demande de la propriétaire)
- Code recopié regroupé en un seul endroit : `P.pasActivee(motif)` (partie pas encore activée
  dans Supabase), `P.bornesPeriode` et `P.choixPeriodes` (choix d'un mois ou d'une année),
  `P.aujourdhui` partout (js/portail/noyau.js) ; `P.casesVisages` (cases à cocher avec visages,
  js/admin/coque.js) ; `P.sommesParCategorie` (Comptabilité, js/portail/espace-compta.js) ;
  `jourLong` (js/app.js, Administration et application).
- Listes de choix sans tiret long : « Choisir », « Aucun », « Nouvelle personne » (« Choose » en
  anglais). Le « — » seul qui signifie « vide » dans un tableau reste.

## ✉️ La « 3e voie » : tout arrive aussi dans l'application (26/10/2026, demande de la propriétaire)
- Ce que l'Administration envoie aux mannequins par WhatsApp et e-mail arrive AUSSI dans leur
  application (onglet **Messages**, ex-« Alertes ») et, si elles l'acceptent, en **notification**
  sur leur téléphone. Les parents (sans application) continuent de recevoir par WhatsApp/e-mail.
- Base : **supabase-app-messages.sql** (essais : essais-app-messages.sql).
  `app_messages` (la boîte : chacune ne lit que les siens ; l'agence relit), `app_messages_lus`,
  `app_compte_de` (clé « m:/r:/c:/e: » → compte), `app_messages_envoyer` (envoi par l'agence,
  gestion du site seulement), `app_push_abonnements` + `app_push_abonner` (téléphones),
  `infos_agence` (écran « Informations agence »).
- Envois AUTOMATIQUES par déclencheurs (une seule fois chacun, colonne `cle` ; jamais au point
  de bloquer l'envoi d'origine, `app_message_auto`) : sélection / convocation / rappels
  (`convocation_envois` passé à « envoyé » ou « à envoyer à la main », pas la ligne du parent),
  places limitées (lien parti, `places_invitations`), appel du 1er et relances du 3 et du 5
  (`mensualites_appels`), paiement confirmé ou non retrouvé (`paiements_mannequins`), cachet
  payé (`cachets_mannequins`).
- Envois par l'Administration (JS, `envoyerDansApplication` et `coeurMessage` / `texteApplication`
  dans js/messages-candidats.js) : **Informations agence** (js/admin/site-infos.js : casting,
  défilé, remerciement, information ; message rédigé tout seul, projet de l'agenda qui remplit
  tout et coche les convoquées, photo et fiche (R2, dossier `site/infos/`, PDF accepté :
  api/r2-site-images.js), puis e-mails et WhatsApp un par un avec suivi `faits_email`/`faits_wa`),
  **Messages groupés** (candidates retrouvées par leur e-mail), **Rapport des profils**.
- Notifications : chaque nouveau message déclenche `notifier_push_notification` (Extension 107,
  même secret que l'Administration) → api/notifications-webhook.js, qui pour `app_messages`
  n'écrit qu'aux téléphones de cette mannequin (icône MA2M Mannequin, page de l'application).
  Abonnement : `abonnementPush` + `MA2M_VAPID_PUBLIQUE` (js/app.js, partagés avec
  js/admin/notifications.js) ; bouton « Activer les notifications » dans l'onglet Messages.
  Au toucher : service-worker.js ouvre la page dans l'application (ou l'Administration).
- `P.personnesPossibles` (js/admin/coque.js) : les personnes à choisir avec leur visage, partagé
  par la Programmation défilé et les Informations agence.
- Essais : test-app-mannequin.js (onglet Messages, notifications), test-infos-agence.js,
  test-notifications-app.js (serveur), essais-app-messages.sql.

## 💳 Paiement à l'avance (26/10/2026, décision de la propriétaire)
- Jusqu'à **3 mois à l'avance, au même prix** (pas de réduction). « Mes paiements »
  (js/mes-paiements.js, aussi dans l'application : app/mes-paiements.html) : quand rien n'est à
  payer, carte « Payer à l'avance » (`#avance`) : 1 à 3 mois, un seul paiement Wave du montant
  total (lien des Paramètres pour ce montant via `lien_paiement`, sinon le lien de secours au bon
  montant), puis « J'ai payé » déclare tous les mois choisis EN UNE FOIS, tout ou rien :
  `mensualites_payer_avance(p_nb, p_numero)` (supabase-paiement-avance.sql ; chaque mois passe
  par `mensualite_declarer_avec_numero`, dans la même transaction donc à la même heure). L'écran
  « Paiements à vérifier » de l'Administration les regroupe en une ligne au montant total.
  Mois proposés : `moisPayablesAvance` (js/app.js, partagé avec l'onglet Paiements de
  l'application). Essais : essais-paiement-avance.sql, test-mensualites.js, test-app-mannequin.js.
- Onglet Paiements de l'application : « Payer avec Wave » seulement s'il y a un mois à payer ;
  à jour : « Rien à payer pour le moment », « Payer à l'avance » et « Mes mois et mes reçus ».

## ⬇️ Bande « Télécharger l'application » (25/10/2026, demande de la propriétaire)
- Une seule bande, partagée par le **site**, l'**Administration** et l'**application MA2M
  Mannequin** : `bandeInstallation` (js/app.js) + css/installation.css (chargé par toutes les pages
  qui chargent js/app.js). Elle remplace l'ancienne pastille du site et l'ancien écran
  d'installation de l'application (les mannequins s'y perdaient).
- Dès l'ouverture sur un téléphone, tant que l'application n'est pas installée (ouverte depuis
  l'icône ou, sur Chrome Android, `getInstalledRelatedApps` grâce à `related_applications` des
  manifestes) : bande rouge avec l'icône, « Télécharger l'application ». ✕ = fermée pour la
  visite (sessionStorage). Sur ordinateur : seulement si le navigateur propose l'installation.
  Site : après le choix des cookies, au-dessus du bouton WhatsApp ; application et
  Administration : au-dessus du menu du bas (`--ma2m-installer-bas`).
- Un appui : proposition du navigateur (`beforeinstallprompt`) → fenêtre « Installer » ;
  Android sans proposition (lien ouvert dans WhatsApp…) → la page est rouverte dans Chrome
  (`intent://…?installer=1`) ; rouverte dans Chrome et toujours sans proposition (Chrome attend
  parfois que la page ait été utilisée) → guide avec flèche vers le menu ⋮ › « Installer
  l'application » ; iPhone (Apple n'autorise aucune fenêtre d'installation) → guide en images
  Partager › « Sur l'écran d'accueil » › « Ajouter ». Le bouton « Installer l'application » de
  l'Administration passe par la même fonction (`window.MA2M_INSTALLATION.installer`).
- Essai : scripts/tests-visiteur/test-installation.js (Android, iPhone, ordinateur, FR/EN, CSP).

## 🎫 Cartes d'événement (25/10/2026, demande de la propriétaire)
- Rubrique « Cartes d'événement » (`b2-cartes`, `js/cartes-acces.js`, compartiment « Projets et
  convocations ») ; raccourcis « 🎫 Cartes » sur chaque projet de l'Agenda et dans la
  Programmation défilé (`data-action="cartes-acces"`).
- On choisit l'événement ; seules les mannequins qui ont **confirmé** leur présence
  (`convocation_participants.reponse = 'confirme'` : site, registre, carnet) apparaissent — jamais
  une carte pour une mannequin sans réponse ou absente. Nom sans civilité, N° 001… par ordre
  alphabétique. Toucher une mannequin → sa carte seule (PDF A5) ; « Toutes les cartes » → deux par
  feuille A4 couchée, trait de coupe au milieu. « Organisé par » : client du projet, sinon l'agence.
- **Photo ajoutée** (mannequin sans photo dans le Book, extérieure, autre agence) : « 📷 Ajouter une
  photo » → JPEG refait (1600 px, sans données de l'appareil) dans le stockage privé
  `cartes-photos`, table `cartes_photos` (clé `m:` / `r:` / `c:` + identifiant), gardée pour les
  prochains événements, l'ancienne retirée quand on la change. Jamais dans le Book ni sur le site.
  Base : `supabase-cartes.sql` (réservé à l'agence avec le code ; essais : essais-cartes.sql).
- Carte A5 dessinée sur canvas (220 ppp) : logo, « Former – Révéler – Valoriser », « Mannequin ·
  Accès événement », photo (ajoutée, sinon couverture du Book, sinon initiales), nom, numéro,
  QR code vers la fiche (profil publié seulement, cliquable dans le PDF), événement (titre, date,
  lieu, organisé par), bandeau bordeaux « ACCÈS MANNEQUIN · MA2M ». jsPDF et outils partagés de
  js/app.js. Essai : test-cartes-acces.js.

## 👠 Programmation défilé (24/10/2026, demande de la propriétaire ; à vendre un jour à d'autres agences)
- Rubrique « Programmation défilé » (`b2-defiles`, js/admin/site-defiles.js), compartiment
  « Projets et convocations ». Un défilé = un projet de l'Agenda sur un ou plusieurs jours, découpé
  en **passages** (jour, heure, salle ou lieu, thème ou créateur, nombre de femmes et d'hommes ;
  « Tous les jours » en un clic). **Vivier** : les mannequins retenues (profils du site, registre de
  l'agence sans compte, extérieures du carnet), comptées par sexe et origine.
- **Répartition** : `repartirDefile` (js/defile-repartition.js, partagé et essayé sans navigateur :
  test-defile-repartition.js) — nombre de femmes / hommes par passage, travail partagé (celles qui
  ont le moins de passages d'abord), jamais deux passages trop rapprochés pour une même mannequin
  (délai réglable, 1 h 30 par défaut, gardé par défilé sur l'appareil : `ma2m_ecart_defile_<id>` ;
  heure inconnue le même jour = prudence), choix faits à la main gardés (`a_la_main`), places
  impossibles signalées, absentes (réponse à la convocation) jamais replacées. Enregistrement
  (`enregistrerRepartition`) : nouvelles places d'abord, anciennes retirées ensuite — une coupure en
  route ne vide jamais le programme. Passages hors des dates du projet : affichés quand même. `conflitsDefile` : alerte après une
  modification à la main. Grille : un rond par place, visage (initiales sans photo), toucher un
  visage le retire, une place vide → choisir. Synthèse : passages par mannequin, ❌ absente (réponse
  à la convocation), « Remplacer » (ses places reprises par d'autres, le reste ne bouge pas).
- **Convoquer** : `defile_participants` (SQL) ajoute chaque mannequin placée au projet ou aux
  participants des convocations (registre et carnet, mêmes fonctions que les Places limitées), puis
  page Convocations. **Fiche programme** : sur « Confirmer ma présence » (lien personnel),
  `defile_programme(jeton)` (seulement pour une personne du vivier ; photo seulement si le profil est
  publié) donne ses passages (en tête, soulignés) et tout le programme avec les
  visages et les noms, sans aucun numéro (js/confirmer.js). **Imprimer le programme** : fenêtre
  d'impression (jour par jour, noms par passage ; « Enregistrer en PDF »).
- Base : `supabase-defiles.sql` (tables `defile_passages`, `defile_vivier`, `defile_affectations`,
  réservées à l'agence avec le code ; à exécuter AVANT la mise en ligne). Essais :
  test-defile.js (Administration et fiche programme, téléphone et ordinateur),
  scripts/base-essai/essais-defiles.sql.

## 📨 Convoquer une sélection (24/10/2026, demande de la propriétaire)
- `P.convoquerSelection(ids, valeurs)` (js/admin/coque.js) : petite fenêtre (titre, type, date, ville,
  client, « citer le client ») → projet ajouté à l'Agenda, caché du site, avec ces mannequins →
  page Convocations sur lui (« Annoncer la sélection » d'abord, puis la convocation).
- Utilisée par : la fiche d'une demande client (« 📨 Annoncer la sélection et convoquer »,
  js/admin/site-dossiers.js : projet proposé d'après sa demande) et la page Mannequins
  (« ☑️ Sélectionner pour convoquer », cases sur les visages, js/admin/site-mannequins.js).
- Client d'un projet : colonnes `client` et `citer_client` (`supabase-agenda-client.sql`, à exécuter
  AVANT la mise en ligne) ; champ « Client » de l'Agenda ; case « Citer le client » du panneau des
  convocations (enregistrée dans le projet : les envois programmés suivent) ; message
  « … pour *Client* » (`duClient`, js/messages-convocations.js).
- Essais : test-nouvelle-admin-castings.js, test-nouvelle-admin-mannequins.js, test-convocations.js.

## 📇 « Mes contacts » (24/10/2026, demande de la propriétaire)
`boutonContactTelephone(idTel, idNom, idEmail)` (js/app.js) : bouton à côté d'un numéro, qui ouvre
le répertoire du téléphone (API « Contact Picker », Chrome sur Android seulement ; ailleurs le
bouton n'apparaît pas) ; le contact choisi remplit le numéro, et le nom / l'e-mail s'ils sont vides.
La date de naissance n'est pas transmise par le navigateur (à taper). Posé dans : « Ajouter une
personne » (`champsPersonne`, Places et Convocations, mannequin et parent), registre des mannequins
(Paiements : mannequin et parent), « Casting direct » (Codes d'accès). Essai : `test-places.js`.

## 📱 Photos à la taille du téléphone (24/10/2026)
Lighthouse (mobile) : les grilles envoyaient la miniature de 800 px dans des cases de ~180 px
(« Properly size images », ~400 Ko de trop par page). Chaque photo du Book a désormais une
**petite version de 480 px** (dossier `petites/`, « -n480 », copie WebP comme les autres ;
colonnes `url_petite`/`chemin_petite`, fonction `photos_couverture_petites` :
`supabase-photos-petites.sql`, à exécuter AVANT la mise en ligne du code qui écrit ces colonnes).
- Fabrication : à l'envoi (`VERSIONS_PHOTO_BOOK`, `envoyerPhotoBook`, js/app.js) et, pour les
  photos déjà en ligne, par le rattrapage automatique de l'Administration (js/photos.js ; seulement
  si la colonne existe).
- (Petite de 480 px choisie sur tout téléphone : sur un écran très fin, case de ~180 px, elle
  est agrandie d'environ 10 %, sans flou visible.)
- Affichage : `lirePhotosCouverture` + `urlGrille` (js/photos.js) — petite version sur téléphone
  (écran < 700 px) pour l'accueil, The Book ; partout pour les petits visages (Parcours,
  Administration) ; miniature sinon. Avant l'installation SQL, l'ancienne fonction répond
  (rien ne change). Le serveur de l'accueil (middleware.js) transmet aussi `petite`.
- Suppression : `supprimerFichiersPhoto` (js/app.js) retire l'originale et TOUTES les versions
  (avant, la liste était recopiée à 5 endroits ; l'Espace mannequin oubliait miniature et moyenne).
- Logo de l'en-tête allégé (34 → 10 Ko). Essais : `test-accueil-serveur.js` (petite sur
  téléphone, miniature sur ordinateur), `scripts/base-essai/essais-photos-petites.sql`.

## 🖨️ CV et compcards en pleine qualité (24/10/2026)
Les CV et compcards étaient flous : (1) l'originale était réduite à l'envoi (2200 px, JPEG 0,85),
(2) certaines photos arrivent déjà petites (1280 px : photos envoyées par WhatsApp, irréparable par
le site — demander l'originale, ou WhatsApp « HD » / « document »). Désormais `compresserPhotoOrigine`
garde 4000 px en JPEG 0,92 (originale rangée chez Cloudflare R2), et les fiches sont dessinées jusqu'à
3000 px (`COTE_MAX_FICHE`, grande photo de la compcard) ou 1600 px (`COTE_PETITE_CASE` : grille de la
compcard, photo et portfolio du CV — moins de mémoire sur téléphone). Le site affiche toujours la miniature (800 px) ou la moyenne (1400 px) ;
la photo agrandie de la fiche publique prend la moyenne (`fiche-mannequin.js`). Les photos déjà
envoyées gardent leur taille ; seules les nouvelles (ou renvoyées) profitent de la pleine qualité.
Avertissement (24/10/2026) : `photosTropPetites` compte les photos qui feraient moins de 300 ppp
une fois imprimées à la taille de leur case (`PPP_FICHE_NETTE` ; même photo placée deux fois comptée
une fois) ; `messagePhotosFaibles` conseille d'envoyer les originales — après le téléchargement dans
l'Espace mannequin (`genererFiche(…, avertir)`, `genererCvFichier`) et sous l'aperçu du CV dans
l'Administration ; jamais aux visiteurs de la fiche publique.

## 🔁 Photos par Vercel (23/10/2026, décision de la propriétaire)
Le domaine Cloudflare des photos (`photos.maitreakessemodelmanagement.com`) coupe la connexion
(`ERR_CONNECTION_CLOSED`) ou ne répond plus depuis la box Orange CI de la propriétaire : l'accueil
restait sans photos jusqu'à 30 s. Décision : **toutes les photos et la vidéo passent par le relais
Vercel `/book-photos/`** — `PHOTOS_DIRECTES_ACTIVES = false` dans `js/photos.js` ET `middleware.js`.
Coût : le « Fast Data Transfer » Vercel (100 Go/mois gratuits ; 27,8 Go sur les 30 jours au
23/10/2026) — à surveiller dans Vercel → Usage. Revenir à Cloudflare = remettre `true` aux deux
endroits, seulement après avoir trouvé la cause côté Cloudflare (piste : Encrypted Client Hello).
Les essais (`test-photos-directes.js`, `test-accueil-serveur.js`, `test-video-accueil.js`) lisent
le réglage et vérifient alors qu'aucune photo n'est demandée à Cloudflare.

**Cause trouvée le 24/10/2026 (avec la propriétaire, sur son Wi-Fi Orange) : ECH (Encrypted Client
Hello)**, activé d'office par Cloudflare sur la zone (offre gratuite, aucun bouton dans le tableau de
bord). Preuves : `https://photos.…/cdn-cgi/trace` — téléphone Android en 4G : `sni=encrypted`, page
OK ; même téléphone en Wi-Fi Orange : `ERR_CONNECTION_CLOSED` ou chargement sans fin ; Mac (Chrome,
Safari, curl) sur le même Wi-Fi : `sni=plaintext`, OK. ECH désactivé par l'API (jeton créé par la
propriétaire, réglage `zones/<zone>/settings/ech` → `off`, réponse `success: true`) ; quelques
minutes après, le téléphone en Wi-Fi Orange ouvre l'adresse (`sni=plaintext`). Aucune perte de
sécurité réelle (les photos restent en HTTPS ; ECH ne cache que le nom de l'adresse). Prochaine étape
(avec son accord, après observation) : remettre `PHOTOS_DIRECTES_ACTIVES = true` aux deux endroits.
**Fait le 24/10/2026 vers 2 h (demande de la propriétaire, après son essai réussi en Wi-Fi Orange) : photos de nouveau par Cloudflare (`PHOTOS_DIRECTES_ACTIVES = true`), Vercel en secours.** Si le problème revient, vérifier d'abord que Cloudflare n'a pas réactivé ECH
(`GET zones/<zone>/settings/ech`).

## ⚡ Accueil servi déjà rempli (23/10/2026)
- **Pourquoi** : à la première visite, la photo de couverture arrivait après 5 à 12 s (même en
  Wi-Fi) : page vide → programmes téléchargés un par un → deux questions à la base → photo.
- **Serveur** : `middleware.js` (`ACCUEIL`, `accueilRempli`) sur `/`, `/index.html`, `/en`, `/en/`,
  `/en/index.html` : il relit la page statique (en-tête `x-ma2m-accueil`, pour ne pas boucler :
  chaque ouverture passe donc deux fois par le middleware, sans nouvelle fonction serveur), y pose
  la liste des mannequins publiées et leur photo (`<script type="application/json"
  id="accueil-donnees">`, JSON sans `<` brut) et la photo de couverture déjà en place (`#couv-img`
  avec `data-modele`). Photos : Cloudflare, version WebP (`photoLegere` = même règle que
  `urlLegere` ; **`PHOTOS_DIRECTES_ACTIVES` existe en double, dans `js/photos.js` et
  `middleware.js` : un retour en arrière se fait aux deux endroits**, vérifié par l'essai) ; la
  copie Vercel `/book-photos/` reste la roue de secours. Liste gardée 5 minutes en mémoire, lue une
  seule fois à la fois ; la page n'attend jamais la base plus de 0,8 s (sinon page normale, et la
  liste sert aux visiteurs suivants) ; base en panne : 1 minute sans réessayer.
- **Navigateur** : `js/accueil.js` lit `#accueil-donnees` (sinon interroge la base, comme avant),
  garde la couverture choisie par le serveur, puis vérifie d'une petite question que les
  mannequins affichées sont toujours publiées (une mannequin retirée disparaît aussitôt). Les
  programmes du bas de `index.html` et `en/index.html` sont en `defer` (téléchargés ensemble ;
  `gabarit.js` reste immédiat).
- **Essai** : `test-accueil-serveur.js` (FR/EN, téléphone/ordinateur, Cloudflare muet, base lente ou
  en panne, mannequin retirée, même adresse de photo que le navigateur).

## 🏁 Places limitées (premier arrivé, premier servi — 23/10/2026)
- **Base** : `supabase-places.sql` (rejouable, après `supabase-convocations.sql`). `places_appels`
  (un par projet de l'agenda : `places_femmes`, `places_hommes`, `ouvert`) et `places_invitations`
  (une par mannequin : `sexe` — catégorie « homme » ou civilité « Monsieur », sinon femme —,
  `jeton` de 36 caractères, `statut` invite/pris/desiste, `pris_par` mannequin/parent,
  `envoye_le` / `parent_envoye_le`). Tables réservées aux `admins`. Fonctions :
  `places_preparer` (agence : une invitation par mannequin pas en sourdine, publiée dans le Book ou pas encore,
  et par mannequin active du registre `agence_mannequins` sans compte (colonne `mannequin_id`, coordonnées par
  `places_contacts_registre` ; place prise → carnet `contacts_externes.mannequin_id` + participant du projet ;
  « ＋ Ajouter une personne » : personne extérieure du carnet, colonne `contact_id`, retirable tant que rien n'est parti), du sexe
  concerné, rejouable ; un homme « new-faces » sans civilité est compté femme : remplir sa
  civilité),
  `places_lire`, `places_prendre`, `places_rendre` (public, par le jeton seul). `places_prendre`
  verrouille la ligne de l'appel (`for update`) : jamais plus de places prises que prévu, même
  avec des clics simultanés. Une place prise ajoute la mannequin à `agenda_projets.mannequin_ids`
  (donc à « Convoquer ») ; un désistement l'en retire, la note « absente » dans les convocations
  et annule ses envois programmés ; une place reprise ensuite défait cela (plus « absente »,
  rappel de la veille reprogrammé). Déclencheur `places_garder_selectionnees` : un formulaire
  (agenda, convocations) enregistré avec une liste ancienne garde les sélectionnées. La grille
  publique ne montre que la photo (miniature) d'une personne majeure au profil publié, sinon les
  initiales : jamais le visage d'un(e) mineur(e), le lien pouvant être transféré.
- **Administration** : rubrique « Places limitées » (`b2-places`, `js/admin/site-places.js`) :
  nouvel appel (projet de l'agenda ou nouveau projet, ajouté à l'agenda), fiche avec la grille
  des visages (cliquables vers la fiche), « 💬 Envoyer le lien suivant » un par un (mineure ET
  parent, même lien, `&p=1` pour le parent ; envoi noté dans la base), « 📣 Annoncer une place
  libre » après un désistement (suivi pour la session : `sessionStorage`
  « ma2m_places_libre_<projet> »), nombre de places, fermer/rouvrir, « Ajouter les nouvelles
  mannequins », « Convoquer les sélectionnées » (`window.convoquerProjet`). Ajouts du 23/10/2026
  (demande de la propriétaire après un essai) : « Qui reçoit le lien ? » (une case par
  mannequin ; décochée = statut `exclu` : aucun message, son lien ne montre rien et ne prend
  rien ; « Ajouter les nouvelles mannequins » ne la recoche pas), « 👁️ Voir le message » (aperçu
  sans rien envoyer ni noter), « 🗑️ Supprimer cet appel » (liens et places effacés, le projet
  reste dans l'agenda ; les personnes déjà sélectionnées restent dans le projet).
  L'agence garde la main (24/10/2026) : « Retirer la place » (sélectionnée : `places_rendre`
  puis statut `exclu`, son lien ne peut plus la reprendre ; la place redevient libre),
  « Redonner la place » (désistement) et « Donner la place » (invitée, dans « Qui reçoit le
  lien ? ») : `places_prendre` avec son jeton, comme si elle l'avait prise elle-même.
- **Page publique** : `places.html` + `js/places.js` + `css/places.css` (sans compte, `noindex` ;
  code commun avec `confirmer.html` dans `js/lien-public.js`) :
  « Je prends ma place » → « Bravo… » (vert) ou « Oups… plus de place disponible. Rendez-vous au
  prochain projet ! » ; parent : « Votre fille / votre fils a déjà pris sa place » ; « Me
  désister ». La grille se relit toute seule toutes les 15 s.
- **Textes** : `messagePlaces` dans `js/messages-convocations.js` (appel et place libérée).
- **Essais** : `test-places.js` (Administration + page publique, téléphone/ordinateur) et
  `scripts/base-essai/essais-places.sql` (droits, premier arrivé, mineure/parent, désistement).

## 👤 Ajouter une personne : de l'agence ou extérieure (23/10/2026)
- **Base** : `supabase-personnes.sql` (rejouable, après `supabase-convocations.sql` et
  `supabase-places.sql`). `personne_ajouter(p_agence, p_civilite, p_nom, p_telephone,
  p_parent_nom, p_parent_telephone, p_email)` (agence seulement) : **de l'agence** → une ligne du
  registre `agence_mannequins` (sans compte sur le site ; le code d'accès se donne ensuite) ET une
  fiche du carnet `contacts_externes` liée (`mannequin_id`) ; **extérieure** (partenaire, majeure,
  jamais de parent) → le carnet seulement (`mannequin_id` vide). WhatsApp ou e-mail (au moins un) ;
  parent facultatif : nom ET WhatsApp, ou rien. Le carnet garde `parent_nom` / `parent_telephone`.
  Un enfant et son parent sont deux participants d'un même projet (index unique
  `convocation_participants (projet_id, contact_id, parent)`). `places_participant_registre` :
  parent connu et mineure (ou âge inconnu) → la mannequin ET son parent. `convocation_lire`
  renvoie `autre_reponse` (réponse déjà donnée par l'enfant ou le parent).
- **Formulaire partagé** : `champsPersonne(px, avecEmail)` et `personneEnregistrer(px)` dans
  `js/agenda-outils.js` (choix « Mannequin de l'agence » / « Mannequin extérieure », champs du
  parent montrés pour l'agence seulement). Utilisé par les Places limitées (préfixe `pl` ; agence
  → invitation `mannequin_id`, extérieure → `contact_id`) et les Convocations (préfixe `convoc`,
  `personnesDuCarnet` : elle et son parent, même `groupe`, une seule réponse pour les deux).
- **Envois** : Places limitées, le lien part aussi au parent si la mannequin est mineure OU si
  son parent est connu sans date de naissance. Page « Confirmer ma présence » : « … a déjà
  répondu » quand l'autre (enfant ou parent) a répondu.
- **Mannequins extérieures** : rubrique `b2-exterieures` (`js/admin/site-exterieures.js`, groupe
  Mannequins) : les fiches du carnet sans `mannequin_id`, leurs projets (convoquées, ou place
  prise ; projets annulés exclus), filtre par période, bouton WhatsApp. Lecture seule. Elles sont
  aussi proposées dans « Qui ? » d'un nouveau cachet (valeur `ext:<id>`, cachet sans
  `agence_mannequin_id`).
- **Essais** : `scripts/base-essai/essais-personnes.sql`, `test-places.js`,
  `test-convocations.js` (agence + parent, « déjà répondu »), `test-exterieures.js`,
  `test-cachets.js` (extérieure).

- **Rappeler l'information** (menu, 23/10/2026) : ligne `b2-rappel`, même écran que les
  Convocations avec le message `rappel_avant` (date, heure, lieu) envoyé à la main aux personnes
  déjà prévenues (pas aux absentes) ; il remplace le rappel automatique « quelques jours avant »
  de ces personnes (même ligne `participant_id, sorte, canal`).
- **Visages** : `P.initiales` ignore la civilité (« Mademoiselle GRÂCE YAO » → GY).

## 📨 Convocations des projets de l'agenda (Extension 141, 21/10/2026)
- **Base** : `supabase-convocations.sql` (rejouable, à exécuter une fois dans Supabase). Colonnes
  d'`agenda_projets` : `heure_evenement`, `heure_convocation`, `deroule` (heure + activité),
  `a_prevoir`, `message_modele`, `rappel_veille`, `rappel_heure`. Tables (agence seulement, RLS
  `admins`) : `contacts_externes` (carnet des non-inscrits), `convocation_participants`
  (coordonnées recopiées ; `parent` pour un mineur), `convocation_envois` (un par participant ×
  canal × sorte convocation/rappel ; statuts programme/en_cours/envoye/echec/a_faire/annule).
  `agenda_public` ne lit aucune de ces colonnes.
- **Tableau de bord** : page à part « 📨 Convocations » (section `b2-convocations`,
  `js/convocations-page.js`, demande du 21/10/2026), vierge à l'ouverture : on choisit un projet
  À VENIR de l'agenda (les projets passés ne sont pas proposés) ou « Nouveau projet », qui est
  enregistré dans l'agenda (date passée refusée) ; puis heures, déroulé, « À prévoir », message,
  mannequins. Le panneau d'envoi `js/convocations-admin.js` (participants, carnet, aperçu, quand,
  suivi, réponses, « Ouvrir WhatsApp ») s'ouvre ensuite. Dans l'Agenda, « 📨 Convoquer » (projets
  à venir seulement) ouvre cette page avec le projet choisi (`convoquerProjet`). Outils partagés
  Agenda/Convocations : `js/agenda-outils.js` (cases à cocher, lignes à deux champs, déroulé,
  `afficherMessageFormulaire` : un `.form-msg` ne se voit qu'avec la classe `ok` ou `err`).
  Message de la page : `#cv-etat` (`cv-msg` est déjà pris par « Code de validation »).
  En haut, « 📋 Voir les réponses » (demande du 21/10/2026) : liste des projets ayant au moins
  une convocation non annulée (le plus récent d'abord), puis réponses du projet choisi, sans
  rien envoyer. Dessin partagé avec le panneau : `window.dessinerReponsesConvocation`
  (`js/convocations-admin.js`).
  L'agence peut corriger une réponse (24/10/2026) : liste « ✅ Confirmé / ❌ Absent / ⏳ Sans
  réponse » sur chaque ligne (`choixReponse`), enregistrée pour la mineure ET son parent
  (`convocation_participants.reponse`) ; aucun rappel à une « absente » ; repassée « confirmée » ou « sans réponse », ses rappels à venir
  annulés par un désistement (places limitées) repartent, comme avec `places_prendre`.
  Relance des personnes sans réponse (22/10/2026) : un seul bouton « 💬 Relancer la suivante (X
  restantes) », comme « Envoyer le WhatsApp suivant », et seulement pour celles dont la convocation
  est vraiment partie (statut `envoye`) ; relances faites retenues pour la session
  (`sessionStorage` « ma2m_relances_<projet> »).
  « Maintenant » : e-mails envoyés depuis le navigateur (EmailJS).
  « Annoncer la sélection » (23/10/2026, `supabase-convocations.sql` : sorte `selection` ajoutée à
  `convocation_envois`) : choix « Quel message envoyer ? » (`#convoc-sorte`) dans le panneau ; le
  premier message (`MODELE_SELECTION`, toujours ce modèle) ne donne que félicitations, projet,
  date, heure, lieu et le même lien personnel de confirmation ; pas de rappel avec lui. Le
  panneau propose la sélection tant que rien n'est parti, puis la convocation ; changer de message
  recoche ceux qui ne l'ont pas reçu. Réponses et relances comptent dès la sélection.
  Textes validés par la propriétaire le 23/10/2026 (accord féminin / masculin par la civilité,
  version parent) ; relance et rappel : `messageRelance`, `messageRappel`. « 🔔 Rappel à la
  suivante » (23/10/2026) dans la liste des confirmés, même fonctionnement que la relance
  (`ajouterTournee`, `sessionStorage` « ma2m_rappels_<projet> »).
  Rappel automatique avant l’événement (23/10/2026, ajouté à `supabase-convocations.sql`, à rejouer en entier ; plus aucun autre fichier ne redéfinit ses fonctions) :
  `agenda_projets.rappel_avant` (coché d'office), `rappel_avant_jours` (2 à 14, 3 par défaut),
  `rappel_avant_heure` (10:00) ; sorte d'envoi `rappel_avant`, programmée avec la convocation
  (`heureRappelAvant`), message = celui du bouton « 🔔 Rappel » (+ lien de confirmation pour qui
  n'a pas répondu) ; suit les changements de date (`convocation_suivre_projet`) ; aucun rappel
  (veille ou avant) à une personne « absente » (`convocations_a_traiter`). Le formulaire ne
  montre et n'enregistre ce réglage que si la base a la colonne (fichier SQL exécuté).
  Ligne de menu « Annoncer la sélection » (`b2-selection`, `js/admin/site-convocations.js`) :
  le même écran que « Convocations », titre changé et message de sélection imposé
  (`window.convocationSorteImposee`).
- **Agenda public** : plus aucun nom de mannequin (`js/agenda.js`, décision du 21/10/2026) ; les
  noms restent dans « Parcours MA2M » (médaillons).
- **Envois programmés** : `pg_cron` toutes les 5 min → `convocations_reveil()` appelle (seulement
  s'il y a un envoi dû, `pg_net`) `GET /api/portail?tache=convocations` avec la clé tirée au hasard
  dans `reglages_prives` (vérifiée par `convocations_cle_valide`). Le serveur prend les envois
  (`convocations_a_traiter`, une seule fois chacun), envoie les e-mails (EmailJS, clé Vercel
  `EMAILJS_PRIVATE_KEY`, 3 essais à 10 min, `convocations_resultat`), passe WhatsApp/SMS « à faire »
  et prévient l'agence par e-mail. Rappel de la veille à `rappel_heure` (Abidjan = UTC) ; il suit
  les changements de date, et un projet annulé annule ses envois (déclencheur).
- **Textes** : `js/messages-convocations.js` (navigateur + serveur), repères `{salutation}`,
  `{introduction}`, `{date}`, `{heure_evenement}`, `{lieu}`, `{adresse}`, `{convocation}`,
  `{programme}`, `{a_prevoir}` ; une ligne dont le repère est vide disparaît.
- **Essais** : `test-convocations.js` (tableau de bord, téléphone/ordinateur, sans Extension 141),
  `test-convocations-serveur.js` (serveur, faux EmailJS). Le SQL a été essayé sur un PostgreSQL
  local (droits, reprise, échecs, rappel, annulation).

## 🔤 Polices hébergées sur le site (21/10/2026)
Plus aucune page n'appelle Google Fonts : `css/polices.css` (chargée par toutes les pages) décrit
les polices du site (Cormorant Garamond, Jost, Montserrat, Big Shoulders Display, Work Sans,
Cinzel, Allison pour l'écran d'entrée), fichiers `assets/polices/*.woff2` venant de Fontsource
(npm `@fontsource/<police>`, sous-ensembles « latin » et « latin étendu », licence SIL OFL). Pour
ajouter une graisse : copier le bloc `@font-face` du fichier `<graisse>.css` du paquet et le
fichier woff2 correspondant. Raison : une feuille Google bloquante et un serveur de plus
(jusqu'à ~0,9 s sur téléphone d'après Lighthouse), et plus aucune adresse IP de visiteur
envoyée à Google pour les polices.

## ⚡ Chargement des pages (21/10/2026)
- Le programme Sentry (`js-de.sentry-cdn.com`) est chargé en `async` sur toutes les pages : il
  bloquait l'affichage (jusqu'à 0,8 s sur téléphone d'après Lighthouse). `js/surveillance.js`
  attrape de toute façon les erreurs dès le début.
- `<link rel="preconnect" href="https://dfhghgmwmxiguhtxtsle.supabase.co" crossorigin>` sur
  toutes les pages qui lisent la base (≈ 0,3 s gagnées sur la première demande).
- Mesure Lighthouse depuis l'environnement de travail (qui bloque photos Cloudflare, Sentry et
  Google : les notes « Bonnes pratiques » 96 y viennent de ces blocages) : accessibilité 100,
  référencement 100 ; vitesse accueil ordinateur 93, téléphone 70 (avant : 86 / 52).

## 📶 Journal des erreurs : vraies erreurs seulement (21/10/2026, décision de la propriétaire)
Les signalements 🟢 « connexion du visiteur » (page très lente, réseau coupé, script non
chargé, bascule des photos vers le relais…) ne sont plus listés comme des erreurs : une seule
ligne les compte (« N visiteurs avaient une connexion faible », bouton Effacer). Le journal ne
montre que 🔴 et 🟠. Une erreur de `js/erreurs-corrigees.js` qui se reproduit APRÈS sa date de
correction est mise en tête, avec « ⚠️ Revenue après la correction du … » (aussi dans le fichier
pour Claude). Test : `test-journal-fichier.js`.

## 🆕 REFONTE « MAGAZINE » EN COURS (choisie le 20/10/2026)
Le site public va prendre l'allure d'un magazine qu'on feuillette (« Magazine 3 » : papier beige,
rouge MA2M, pages qui s'empilent). Choix, étapes et état d'avancement : **`PLAN-REFONTE-MAGAZINE.md`** ;
maquette : `maquettes/accueil-magazine.html` (fichiers non publiés, voir `.vercelignore`).

## 🆕 REFONTE OCTOBRE 2026 (cahiers v2.3 « Administration » et « Architecture ») — À LIRE EN PREMIER

Travail fait sur la branche `claude/dossier-ma2m-btywwr` du 17 au 19/10/2026, mis en ligne **en une
seule fois** (décision de la propriétaire). Ce qui change par rapport aux sections plus bas :

### Charte claire, un seul bouton (remplace « Fond noir partout » du 06/10/2026)
- **Tout le site est clair** (fond `#F6F5F3`, cartes blanches, rouge `#C8102E`, police Montserrat),
  y compris l'écran d'introduction, l'en-tête, le menu plein écran, la grande image d'accueil et le
  pied de page. Les couleurs vivent dans **`css/jetons.css`** (seul endroit où elles sont écrites) ;
  **`css/charte-ma2m.css`** rebranche les anciennes variables (`--noir`, `--bordeaux`…) sur la charte
  et déclare les rares zones sombres (classe `.contexte-sombre` : étiquettes posées sur une photo).
- **Un seul bouton pour tout le site** : `css/bouton-ma2m.css`, chargé sur TOUTES les pages (site,
  boutique, espace mannequin, portail, ancien tableau de bord). Les règles sont dans une couche
  `@layer bouton-ma2m` avec `!important` : elles passent devant tout autre style, il est inutile de
  les recopier. Exceptions : `.cliquable` (photos), WhatsApp flottant, logos de réseaux, attribut
  `data-bouton-libre`. Les liens dans un texte et les lignes de menu ne sont PAS des boutons.
- **Signal d'appui** : `js/bouton-appui.js` (toutes les pages) — liseré blanc à l'appui, points
  « en cours » à l'envoi d'un formulaire. Le bouton « choisi » (filtre, onglet) garde un liseré blanc.
- Logos pour fond clair : `assets/logo-header-clair.png`, `assets/logo-intro-clair.png` (tirés des
  logos blancs, même géométrie : l'animation `js/faisceau.js` en dépend).
- Titres h1–h3 et libellés de formulaires sans capitales forcées (maquettes).
- L'espace mannequin n'a plus de `<style>` : tout est dans `css/espace-mannequin.css`.

### Portail d'administration `/admin/` (application installable, remplace le tableau de bord)
- `admin/index.html` + `admin/manifest.webmanifest` + `admin/sw.js` (portée `/admin/` seulement ;
  monter `VERSION` à chaque changement des fichiers listés ; logo propre `icons/admin-*.png`, noir sur
  fond blanc, pour ne pas confondre avec l'application du site au logo blanc sur noir).
  Copie de secours (22/10/2026) : seule la page (`/admin`, `/admin/`, `/admin/index.html`) est rangée
  sous la clé `/admin/` ; avant, tout fichier du dossier (le manifeste) la remplaçait et, réseau coupé,
  on voyait le texte JSON « comme du code » (essai : `test-admin-hors-ligne.js`, serveur arrêté).
  Fond du tableau de bord dans le cadre : clair dès le début (`html.cadre-admin`, css/mode-administration.css),
  plus de fond noir pendant le chargement (essai retiré au déménagement du 22/10/2026).
  Identifiant de l'application : `/admin/?application=administration-ma2m` (changé le 19/10/2026 : une
  tablette gardait en mémoire l'ancienne installation et refusait de réinstaller). Sur téléphone et
  tablette en vertical (< 860 px), le menu est caché derrière « ☰ Menu » et glisse depuis la gauche
  (`.barre-menu`, `.voile-menu`, classe `menu-ouvert` sur `<html>`, refermé à chaque changement de page). Scripts : `js/portail/noyau.js`
  (connexion, double authentification TOTP obligatoire, 8 codes de secours, appareils, 15 min
  d'inactivité / 8 h de session, actions sensibles ré-authentifiées), `espace-site.js`,
  `espace-paiements.js`, `espace-compta.js`, `securite.js`. Styles : `css/portail.css`.
- Fonction serveur multi-actions : `api/portail.js` (invitations, codes de secours, inscription par
  code, lien de paiement personnel…, et « Créer un compte admin » de l'ancien tableau de bord via
  `api/_creer-admin.js`). **Limite réelle : 11 fichiers `api/*.js` sans « _ » + `middleware.js`** —
  une 12e fonction fait échouer TOUTES les mises en ligne (05/10 et 19/10/2026) ; vérifié par
  `scripts/tests-visiteur/test-portail-serveur.js`.
- ⚠️ *Historique (jusqu'au déménagement du 22/10/2026) : depuis, `/admin/` charge `js/admin/site.js` et
  ses pièces `js/admin/site-*.js` ; `espace-site.js` n'est plus chargé (démolition à suivre).*
- **L'ancien tableau de bord n'existe plus seul** (19/10/2026) : `middleware.js` renvoie toute
  adresse `/tableau-de-bord(.html)` vers `/admin/`, sauf `?integre=1` chargé DANS un cadre
  (en-tête `Sec-Fetch-Dest: iframe`) et la lecture interne `?depuis=interne`. Ses rubriques
  s'ouvrent dans l'administration (menu « Administration du site », groupes Mannequins, Castings et
  contacts, Contenu du site, Maintenance) : `js/portail/espace-site.js` (tableau `RUBRIQUES`) affiche
  un cadre `/tableau-de-bord.html?depuis=portail&integre=1#<rubrique>` après avoir demandé la clé
  d'accès (`api/acces-tableau.js`, double authentification du portail obligatoire pour un compte du
  portail — l'ancien code de validation ne suffit plus, `api/code-validation-protege.js` ne donne
  plus la clé à un compte du portail). `js/tableau-integre.js` + `css/tableau-integre.css` retirent
  l'en-tête, le menu et le pied de l'ancien tableau de bord ; son minuteur d'inactivité est coupé
  (celui de l'administration suffit). `vercel.json` : `frame-src 'self'` (cadre du site lui-même).
  Notifications du téléphone → `/admin/#/site/…`. Boutique : la connexion de l'administration
  (aal2) vaut la « vérification de sécurité ».
- **Appareils** : le portail envoie l'identifiant de son appareil (en-tête `x-appareil`) à la base
  ET à `api/portail.js`, qui le transmet. Sans cet en-tête, `portail_role()` ne donne aucun rôle.
  Révoquer un appareil remplit `staff_profiles.sessions_valides_apres` : toutes les sessions de la
  personne ouvertes avant (code saisi avant, lu dans `amr`) cessent de servir, sur tous ses
  appareils ; elle se reconnecte avec mot de passe + code.
- **Rôle « site » et table `admins`** (droits de l'ancien tableau de bord) : tenus à jour par la
  base (déclencheur `staff_suivre_admins`) au changement de rôle ou à la coupure ; le compte
  principal n'est jamais touché. L'invitation refuse une personne déjà dans le portail (son rôle
  se change dans la liste) et refuse de s'inviter soi-même.
- **Pages publiques** (inscription par code, lien de paiement) : compteur d'essais par adresse
  (`ip:…`), tout refus compte, une réussite ne remet pas à zéro ; la date de naissance est vérifiée
  AVANT de dire si un code a servi ou expiré ; jamais le message brut de la base en cas de panne.
  Le lien Wave et les messages demandent le **reste dû** d'un mois payé en partie (la
  confirmation, elle, annonce le montant payé).
- **Deuxième relecture complète (19/10/2026)** :
  - `portail_valider_paiement(..., p_automatique => true)` est réservé au serveur
    (`est_ecriture_serveur()`) ; `journaliser` n'est plus appelable par les comptes connectés.
  - Inscription : la fiche du registre naît **« pré-inscrit »** à la déclaration « J'ai payé » (aucune
    mensualité), devient « actif » quand l'inscription est **entièrement** payée ; un acompte
    (espèces en plusieurs fois) ne crée ni « inscrite » ni code d'espace — un seul code, au solde.
  - Rattachement automatique d'un compte au registre (`registre_rattacher_compte`) : même téléphone
    **et** même date de naissance (le téléphone de l'espace est saisi par le mannequin, l'e-mail
    n'est pas vérifié) ; sinon c'est le code personnel ESP qui rattache.
  - Téléphone révoqué : la ligne `admins` de la personne est retirée (ancien tableau de bord fermé),
    rendue à la prochaine connexion complète au portail (`portail_enregistrer_appareil`, principal
    et rôle « site »). `api/acces-tableau.js` refuse aussi un compte du portail coupé ou dont les
    sessions ont été coupées (`ficheStaff`, `dernierCode` dans `api/_commun.js`).
  - `api/_creer-admin.js` (appelé par `api/portail.js`, action `creer_admin`) : une personne du portail autre que le principal ne crée pas de compte
    admin. Nouveaux codes de secours : code saisi il y a moins de 10 minutes.
  - Page d'inscription : « mineur » vient de la base (`candidat.mineur`, âge de majorité réglable).
- **Registre et messages (cahier 7.1 et 7.5, 19/10/2026)** :
  - Registre : « Mannequins de l'agence déjà sur le site » (fiches lues par `contacts_mannequins_admin`
    et `profils_prives`, colonnes privées non lisibles directement) → registre avec la mensualité du
    mois et l'espace relié ; import CSV (modèle téléchargeable) ; la nouvelle inscription payée en
    espèces (25 000) est dans un volet à part. Saisie, import et reprise passent par `ajouterAuRegistre`.
  - Messages : cases à cocher (tout le monde, inscrits, non inscrits, non payés, catégorie, groupe
    enregistré `message_groupes`), envoi groupé ou à une personne, aperçu, envoi planifié
    (`message_planifies`, préparé par la tâche de 6 h). `portail_message_selection` →
    `message_preparer_selection` : seulement les échéances encore à payer (jamais une relance à une
    personne à jour). Les e-mails de CET envoi partent aussitôt (`envoyerFile(filtre)`). Sans la
    fonction en base, l'écran retombe sur `portail_message_echeance`.
  - Codes : « Générer le code » seulement pour une candidature « Retenue » (refus aussi en base) ;
    quitter « Retenue » annule le code donné. Code de l'espace mannequin valable 7 jours.
  - Candidatures en groupes : À traiter, Retenues (par défaut), Inscrites, Refusées (archivées).
- **Lisibilité sur photo** : `scripts/tests-visiteur/test-lisibilite-photos.js` cache chaque texte posé
  sur une photo, capture le dessous et mesure le contraste pixel par pixel (photo sombre et à
  rayures, claire et toute blanche, toutes les pages publiques, téléphone et tablette ; `PAGES=index.html` pour
  aller vite) ; seuls les textes entièrement visibles sont mesurés (pas à moitié sous la barre du
  haut) ; une capture de chaque défaut va dans `captures/illisible-*.png`.
- « Mannequin à la une » et « Mot de Maître Akesse » (19/10/2026, demande de la propriétaire) : plus
  de voile blanc, photo nette, textes en blanc sur une ombre foncée limitée au bas de l'image
  (`css/charte-ma2m.css`).
- Rôles : principal, site (aucun montant ni contact privé), caisse (paiements), compta (totaux sans
  nom). Les droits sont dans la base (RLS + fonctions `portail_peut`, `portail_est_principal`).

### Base de données : `supabase-portail.sql` (Extension 140, rejouable)
- À coller en entier dans Supabase › SQL Editor (aucune suppression de données). Tables du portail,
  du registre (`agence_mannequins`), des échéances (`fee_dues`), déclarations, paiements, reçus,
  comptabilité, codes d'inscription (`registration_codes`), **codes personnels de l'espace
  mannequin (`espace_codes`)**, journal d'audit en écriture seule.
- Parcours d'inscription : candidature « Retenue » → code `MA2M-XXXX-XX` → 4 écrans
  (`inscription-mannequin.html`, `js/inscription-nouveau-source.js` + `js/inscription-nouveau.js`) →
  « J'ai payé » → rapprochement dans le portail → `portail_valider_paiement` (reçu REC-AAAA-NNNNN,
  2 lignes de recette, code consommé) **et code personnel de l'espace `ESP-XXXX-XX`** envoyé.
- **Inscription payée à l'agence (espèces…)** : portail › Paiements › Registre ›
  `portail_inscription_agence` (même résultat qu'en ligne, en un geste).
- **Création de l'espace mannequin avec le code personnel** : `api/code-protege.js`
  (`portail-creer-compte`) vérifie `espace_code_verifier`, crée le compte, puis
  `espace_code_utiliser` reprend le casting (informations + photos, cases vides seulement). L'ancien
  code commun reste accepté pendant la transition.
- « Mes paiements » (`mes-paiements.html`, `js/mes-paiements.js`) : bandeau, Payer avec Wave,
  J'ai payé, **calendrier de la formation** (`portail_reglages.duree_formation_mois`, 24 par défaut),
  historique, reçus. Lien personnel sans compte : `paiement/?t=…`.
- Tâche quotidienne `portail_tache_quotidienne` (pg_cron 06:00) : échéances du 1er, relances, Non payé.

### Tests
- `bash scripts/base-essai/lancer.sh` : base Postgres LOCALE jetable + tous les fichiers SQL +
  `scripts/base-essai/essais-portail.sql` (droits, paiements, codes, inscription à l'agence…).
- `bash scripts/tests-visiteur/lancer.sh` : ajoute `test-portail.js`, `test-inscription-code.js`,
  `test-mes-paiements.js`, `test-code-espace.js` et `test-visuel.js` (lisibilité WCAG AA de 42 pages
  FR/EN + espace connecté, **contrôle des boutons** `boutons.js`, pied de page vide, styles bloqués
  par la CSP, aucun lien Admin, captures dans `captures/`).

### Reste à faire (cahier « Architecture », après la mise en ligne)
- Chantier A : ~1 200 couleurs écrites en dur et ~730 `!important` dans les anciennes feuilles
  (`python3 scripts/compter-couleurs.py`) à remplacer par les jetons. Chantier E : 14 pages ont
  encore un `<style>`. Chantier F : découpage de `app.js`, `tableau-de-bord.js`,
  `espace-mannequin.js`. Page « guide de style ». Voir aussi `CONVENTIONS.md`.

## ⚠️ HISTORIQUE DU 27-28 SEPTEMBRE 2026 — architecture photos revue
## À LIRE avant de retoucher à R2, au domaine personnalisé ou à `vercel.json`

**Mise à jour du 13/10/2026 — photos des pages publiques servies directement par
Cloudflare, avec roue de secours.** Le quota Vercel « Fast Data Transfer » (100 Go/mois)
montait trop vite (25 Go) parce que chaque photo affichée passait par le relais
`/book-photos/`. Décision de la propriétaire : faire passer les photos par le domaine
personnalisé R2 `photos.maitreakessemodelmanagement.com` (trafic gratuit chez Cloudflare),
avec secours automatique, puis quitter le relais une fois le rodage réussi.

- Vérifié le 13/10/2026 : le domaine résout partout (IP Cloudflare), sert une vraie photo
  (validateur W3C : `image/jpeg`), SSL Labs B (TLS 1.0/1.1 encore acceptés : à monter à
  1.2 minimum dans Cloudflare → SSL/TLS → Certificats Edge, optionnel). Chez la
  propriétaire : ordinateur, tablette et téléphone en 4G OK ; téléphone sur sa box Orange
  CI : `ERR_CONNECTION_CLOSED` pendant quelques minutes, puis OK sans rien changer
  (cloudflare.com s'ouvrait, pas d'IPv6 sur la box). Cause non élucidée → secours obligatoire.
- **Rien ne change en base** : les adresses restent `https://www.…/book-photos/…`. Seul
  l'affichage est converti, dans `js/app.js` : `urlLegere()` (déjà utilisée par l'accueil,
  The Book, la fiche, Qui sommes-nous, Parcours) renvoie la copie WebP **sur
  `photos.maitreakessemodelmanagement.com`**. Retour arrière immédiat :
  `PHOTOS_DIRECTES_ACTIVES = false`.
- **Roue de secours** (`urlDeSecours`, `prechargerPhoto`, `passerAuRelais`) : une photo
  directe en échec essaie d'abord le JPEG au même endroit (copie WebP absente ≠ panne),
  puis la même photo par le relais ; le visiteur ne bascule que si elle s'affiche par le
  relais (une photo supprimée, absente des deux côtés, ne compte pas). Garde-fou contre le
  chargement sans fin (aucune erreur n'arrive dans ce cas) : 8 s après une photo directe
  préparée (ou un défilement), s'il en reste d'attendues à l'écran, petite sonde vers une
  adresse inexistante de Cloudflare ; réponse (404) en moins de 5 s = connexion lente, on
  patiente ; sinon une seconde sonde part par le relais et Cloudflare a encore 5 s (**depuis le
  23/10/2026 : garde-fou à 2,5 s, les deux sondes partent ensemble et ont 2 s** — sur la box Orange
  de la propriétaire, Cloudflare coupait la connexion ou ne répondait plus, et l'accueil attendait
  ses photos ; `photos.js` surveille aussi, dès son arrivée, les photos déjà écrites dans la page) ; ni Cloudflare ni le relais ne répondent = connexion
  faible du visiteur, on patiente aussi (passer par Vercel n'aiderait pas et consommerait son
  quota — 21/10/2026) ; seul « Cloudflare muet, relais qui répond » fait basculer
  (`cloudflareSeulMuet`, aussi utilisé par `js/video-accueil.js`). Après la bascule, le
  visiteur est mémorisé 1 h (12 h avant le 21/10/2026)
  (`localStorage` `ma2m_photos_relais`, lu une fois par page), toute photo directe ajoutée
  ensuite à la page repart par le relais (MutationObserver : filtres, Sélection…), et le
  basculement est noté UNE fois dans le journal des erreurs (catégorie `photos`) : c'est
  l'indicateur du rodage. `js/surveillance.js` ignore les échecs des photos directes (déjà
  rattrapés). La page Sélection repasse aussi ses photos gardées en mémoire par `urlLegere`.
- **Étendu le 13/10/2026 (2e lot, demande de la propriétaire : « tout ce qui est photo et
  vidéo transite par Cloudflare, Vercel reste l'hébergeur »)** : actualités (liste +
  galerie `js/publications-lecture.js`), événements, partenaires (page + accueil + agenda), photo
  du mot du responsable (accueil, Qui sommes-nous), boutique (`js/marketplace-vitrine.js`)
  passent aussi par `urlLegere`. **Vidéo de l'accueil** (`js/video-accueil.js`) : servie
  directement, avec le même secours : erreur → même vidéo par le relais, au même moment
  (tout le site ne bascule que si l'échec est arrivé AVANT toute donnée et que le relais
  marche ; une coupure en pleine lecture n'accuse pas Cloudflare) ; lecture bloquée plus de
  12 s → la vidéo seule passe par le relais ; rien après 10 s et sonde muette → bascule ;
  une bascule décidée par les photos (événement `ma2m:photos-relais`) fait suivre la vidéo.
  Galerie agrandie partagée (`ouvrirGalerieLightbox`) : `urlLegere` aussi ; pour cela, `vercel.json` autorise
  `https://photos.maitreakessemodelmanagement.com` dans `media-src` (ajout seul, accord
  écrit de la propriétaire le 13/10/2026). `sonderPhotosDirectes()` est partagée par les
  photos et la vidéo.
- Restent sur le relais (peu de trafic, ou contrainte) : tableau de bord, Espace mannequin,
  gestion de la boutique, compcard/CV (téléchargés par `fetch`, `connect-src` sans ce
  domaine), sauvegarde Google Drive (lit les adresses de la base, inchangées).
- Tests : `scripts/tests-visiteur/test-photos-directes.js` (Cloudflare OK, connexion
  coupée, Cloudflare muet, connexion lente, photo supprimée, WebP absent, Sélection,
  actualités, événements, partenaires, téléphone et ordinateur, FR/EN) et
  `test-video-accueil.js` (vidéo directe, Cloudflare coupé ou muet → relais).

**Nouvelle architecture (28 septembre 2026, nuit) : les photos passent
maintenant par le domaine du site lui-même, plus jamais directement par un
domaine Cloudflare.** Après l'échec du domaine personnalisé R2 (incident
détaillé ci-dessous), plutôt que de re-tenter un nouveau sous-domaine, le
choix a été de faire de Vercel un relais : le navigateur du visiteur ne
contacte jamais R2 ni `r2.dev` directement, il contacte uniquement
`www.maitreakessemodelmanagement.com`, qui va lui-même chercher la photo
côté serveur.

- **`vercel.json`** : ajout d'une règle `rewrites` — toute requête vers
  `/book-photos/:path*` est transmise (proxy serveur-à-serveur, invisible
  pour le visiteur) vers
  `https://pub-bd96e72b6ed2444cab7b06f170bfe206.r2.dev/:path*`.
- **Pourquoi ça règle le bug mobile** : le problème d'origine
  (`ERR_CONNECTION_ABORTED` sur Android/iPhone) semble spécifique à la
  façon dont les navigateurs MOBILES contactent le domaine partagé
  `r2.dev`. En passant par Vercel (un serveur, pas un téléphone), c'est
  Vercel qui contacte `r2.dev` — jamais l'appareil du visiteur — donc ce
  problème ne peut plus se produire, quel que soit l'appareil ou le réseau
  du visiteur.
- **Avantage supplémentaire** : plus besoin d'un domaine personnalisé
  séparé, donc plus aucun risque de DNS/propagation comme celui rencontré
  cette nuit avec `photos.maitreakessemodelmanagement.com`. Pas de
  changement de CSP nécessaire non plus : les photos étant désormais
  servies par le même domaine que le site (`img-src 'self'`), l'ancienne
  règle CSP autorisant `*.r2.dev` reste seulement utile pour les mises en
  ligne (upload direct par URL signée), pas pour l'affichage.
- **`R2_PUBLIC_URL`** (Vercel, projet `site-maitre-akesse-kiw2`) doit
  valoir `https://www.maitreakessemodelmanagement.com/book-photos` — plus
  jamais une adresse `r2.dev` ni `photos.maitreakessemodelmanagement.com`
  directement.
- **Point à surveiller** : ce relais fait transiter le trafic des photos
  par le quota Vercel ("Fast Data Transfer", 100 Go/mois gratuits, 1 To
  sur le plan Pro à 20 $/mois). Vérifier périodiquement Vercel → Usage →
  "Transfert de données rapide". Le 28 septembre 2026, le site utilisait
  2,1 Go/100 Go avant même d'ajouter les photos — large marge, mais à
  re-vérifier si le nombre de mannequins ou de visites augmente fortement.

**Ce qui reste vrai de l'ancien diagnostic (voir aussi plus bas, section
"Photos du Book sur Cloudflare R2") :** le domaine partagé `r2.dev` en
lui-même n'est toujours pas fiable pour un accès DIRECT depuis un
navigateur (raison pour laquelle il ne faut jamais redonner cette adresse
brute à un visiteur) — mais il reste parfaitement utilisable comme
destination d'un appel serveur-à-serveur, ce que fait justement ce relais
Vercel.

**Chronologie de l'incident, pour comprendre le contexte :**
1. DNS du domaine migré de Spaceship vers Cloudflare, domaine personnalisé
   R2 connecté et affiché "Actif", variable Vercel `R2_PUBLIC_URL` et les
   276 lignes de `model_photos` basculées vers le nouveau domaine
   (Extension 90). Tout semblait correct côté configuration.
2. Le nouveau domaine `photos.maitreakessemodelmanagement.com` s'est mis à
   répondre `DNS_PROBE_FINISHED_NXDOMAIN` pour la propriétaire ET des tiers
   sans lien avec elle, sur wifi ET 4G, sur plusieurs appareils —
   **alors que dnschecker.org (sondes US, type A et CNAME) montrait une
   résolution mondiale normale, en vert, vers des IP Cloudflare
   classiques**. Contradiction jamais élucidée pendant cette session.
3. Peu après, le SITE PRINCIPAL (`www.maitreakessemodelmanagement.com`,
   qui ne passe pourtant pas par R2 ni par le domaine personnalisé — DNS
   uniquement chez Cloudflare, pointant vers Vercel) a présenté le même
   genre de symptôme pour au moins un utilisateur iPhone ("Safari n'a pas
   pu ouvrir la page car le serveur ne répondait plus"), avec le même
   paradoxe (dnschecker.org vert partout). La propriétaire, elle,
   gardait un accès normal au site — donc portée exacte de ce
   second symptôme non confirmée (un seul utilisateur rapporté, pas
   vérifié comme généralisé).
4. Pistes vérifiées et écartées pendant le diagnostic : DNSSEC désactivé
   à la fois chez Cloudflare et chez Spaceship (donc pas de conflit de
   clés DNSSEC) ; pas de VPN/filtre DNS côté utilisateurs concernés ; pas
   un problème de cache navigateur (testé en navigation privée) ; pas un
   problème de box/routeur (reproduit aussi en 4G, sur un réseau
   totalement différent).
5. Décision prise avec la propriétaire : revenir en arrière plutôt que de
   continuer à chercher en pleine nuit. Exécution de l'Extension 91
   (inverse de l'Extension 90, remet `r2.dev` dans `model_photos`) +
   remise de `R2_PUBLIC_URL` sur `r2.dev` sur Vercel (projet
   `site-maitre-akesse-kiw2`) + redéploiement. Confirmé fonctionnel par la
   propriétaire après coup.

**Pour la suite (prochain assistant, ou reprise plus tard) :**
- **Le domaine personnalisé R2 (`photos.maitreakessemodelmanagement.com`)
  n'est plus le plan retenu.** Il reste techniquement en place côté
  Cloudflare (rien supprimé), mais le site ne l'utilise plus du tout — la
  solution adoptée est le relais Vercel décrit plus haut, qui évite
  complètement le problème de fond (un nouveau nom de domaine à faire
  reconnaître mondialement). Ne pas y revenir sans raison précise.
- Si jamais le relais Vercel montrait à son tour un problème inattendu, la
  piste du domaine personnalisé reste documentée ici en dernier recours,
  avec la contradiction jamais élucidée à garder en tête : résolution
  mondiale confirmée OK (dnschecker) mais `NXDOMAIN` réel pour la
  propriétaire et des tiers en Côte d'Ivoire, y compris sur le site
  principal (indépendant de R2) au même moment — donc peut-être pas un
  problème spécifique à R2, plutôt un souci propre à la zone Cloudflare de
  ce compte à ce moment-là. Pistes déjà écartées : DNSSEC (désactivé des
  deux côtés), VPN/filtre, cache navigateur, box/routeur. À noter : les
  "domaines personnalisés R2" de Cloudflare ont un historique documenté de
  bugs discrets (ex. un bug HTTP/3 fin août/début septembre 2026, réglé le
  3 septembre — donc pas la cause directe de notre incident du 27-28, mais
  ça montre que cette fonctionnalité précise mérite prudence).
- **Décision de la propriétaire (28 septembre 2026) : on reste sur le
  relais Vercel, on ne retente pas le domaine personnalisé R2 pour
  l'instant.** Revoir cette décision seulement si le relais Vercel pose
  un problème réel (fiabilité ou coût de bande passante), pas par
  précaution préventive.
- L'Extension 90 (SQL, bascule vers l'ancien domaine personnalisé) et
  l'Extension 91 (retour à `r2.dev`) restent toutes les deux dans
  l'historique (`supabase-extension.sql`) à titre de référence, mais
  aucune des deux ne doit être ré-exécutée : la bonne adresse actuelle
  pour `model_photos` est désormais
  `https://www.maitreakessemodelmanagement.com/book-photos/...` (voir
  Extension 92).

## 🖼️ Photos des mannequins : cadrage validé (29 septembre 2026)

- **Ronds de l'accueil, vignettes du Book, photo ronde de la fiche** :
  `object-position: center top` : on garde le haut de la photo (le visage).
- **Couverture de la fiche** : plein cadre sur tous les écrans, haut de la
  photo gardé quand elle est plus étroite que le cadre (tablette, ordinateur).
  Dôme d'ombre qui monte du bas. L'essai « photo entière sur fond flou » a été
  refusé par la propriétaire : ne pas le remettre.
- **Vérifier qu'une mise en ligne est bien en Production** : sur Vercel →
  Deployments, la ligne du commit de `main` doit porter l'étiquette
  « Production ». Le 29/09, une fusion n'a produit qu'un « Aperçu » (limite
  quotidienne probable) : il a fallu une nouvelle fusion pour relancer.

## 📐 Accueil qui ne saute plus (24/10/2026)
Le « Mot de Maître Akesse » et l'annonce « Casting ouvert » remplaçaient, après le chargement,
les textes d'attente de la page : le bas de l'accueil sautait (journal des erreurs). Le serveur
(`completerAccueil`, middleware.js) les écrit désormais dans la page avant l'envoi ; les textes
des variantes sont dans la page elle-même (`data-mot`, `data-sommaire-mot`, `data-casting`,
`data-casting-lien`, index.html et en/index.html), lus par le serveur ET par js/accueil.js (qui
ne relit la base que si le serveur n'a pas pu ; le sommaire aussi). Comme la liste des
mannequins, ils sont gardés 5 minutes par le serveur : un casting fermé peut rester annoncé
5 minutes au plus. Essai : `test-accueil-serveur.js`.

## 📐 « Affichage qui saute » (29 septembre 2026)

- Actualités / Événements (FR/EN) : la hauteur du bloc « À la une » est réservée
  par la classe `.une-reservee` (css/style.css), posée dans le HTML et retirée par
  js/app.js dès que le bloc est rempli, que le message « Aucune… » s'affiche, ou
  après 12 s. Choix de la propriétaire : une règle comprise par TOUS les
  navigateurs, y compris anciens (remplace la version `:empty:not(:has(...))` du
  même jour, ignorée par les navigateurs d'avant 2023).
- Reste à traiter si la propriétaire le souhaite : le même défaut sur l'accueil,
  quand le « Mot de Maître Akesse » apparaît.

## 📝 À faire plus tard (demandé par la propriétaire — à lui rappeler)

- ✅ **Nettoyer les anciennes copies de photos sur Supabase Storage** : fait le 30/09/2026 —
  outil « Vérifier et nettoyer » (`js/nettoyage-supabase.js`, retiré le 17/11/2026 : travail terminé) pour les
  images du site et les anciennes photos de dossiers. Les photos des mannequins (`model-photos`)
  restent exclues par décision de la propriétaire (30/09) : ne les ajouter que si elle le demande.
- ✅ **Sécurité de l'Administration B+ → A+** (24/10/2026) : règle `/(admin|app)/(.*)` de vercel.json (aussi l'application des mannequins),
  `script-src 'self'` (aucun programme écrit dans la page, aucun `onclick=`). Posée par le SERVEUR :
  écrite dans la page (balise meta, essai du 23/10), elle empêchait le navigateur de précharger
  les programmes (5,5 s au lieu de 1,2 s). Tous les essais de l'Administration tournent avec elle
  (`seConnecter`, donnees-nouvelle-admin.js) ; `test-rapidite-admin.js` vérifie que rien n'est bloqué.
- ✅ **Code de l'application d'authentification obligatoire côté serveur** (24/10/2026) :
  `supabase-admins-aal2.sql` (la table `admins` n'est lisible qu'en `aal2`, donc toutes les règles
  « admin » l'exigent ; les fonctions `security definer` qui lisent `admins` sont réécrites
  automatiquement pour ajouter `portail_mfa_ok()`) et `adminVerifie` (api/_commun.js) pour les
  serveurs d'administration (photos R2, images du site, suppression de mannequin, création
  d'admin, déblocage des comptes et adresses `connexion-admin.js` ; les étapes de connexion gardent
  `estAdmin`). `ficheStaff` (api/_commun.js) écrite : « Créer un compte admin » plantait. ⚠️ Après avoir rejoué un AUTRE fichier
  SQL qui redéfinit des fonctions, rejouer `supabase-admins-aal2.sql` (sa dernière requête doit
  afficher 0). Essais : `scripts/base-essai/essais-admins-aal2.sql`, `test-admin-code-serveur.js`.

## Vue d'ensemble

Site statique (HTML / CSS / JavaScript, aucun framework, aucune étape de
build) pour une agence de mannequins à Abidjan. Aucun serveur applicatif :
Supabase joue le rôle de backend (base de données PostgreSQL,
authentification, stockage de fichiers), appelé directement depuis le
navigateur.

- **Hébergement** : Vercel, déployé automatiquement depuis GitHub (dépôt
  `MA2M2026/site-maitre-akesse`). Le propriétaire du site n'est pas
  développeur : il pousse les fichiers modifiés directement sur GitHub
  (interface web, pas de ligne de commande) et Vercel redéploie tout seul.
  **Ne jamais proposer de repasser au dépôt-par-zip sur Vercel** — c'était
  l'ancienne méthode, abandonnée.
- **Backend** : Supabase (projet `dfhghgmwmxiguhtxtsle`)
- **E-mails automatiques** : deux systèmes distincts, pour deux usages différents —
  ne jamais les confondre ni essayer d'en supprimer un au profit de l'autre :
  - **EmailJS** (`js/emailjs-config.js`) : notifie l'agence quand un visiteur
    remplit un formulaire (candidature, contact...). Site → agence.
  - **Resend**, branché comme fournisseur SMTP personnalisé dans Supabase
    (Authentication → Emails → SMTP Settings) : envoie les e-mails
    d'authentification de Supabase lui-même (réinitialisation de mot de passe,
    pour les mannequins comme pour l'admin). Sans lui, Supabase utilise son
    service gratuit interne, limité à quelques e-mails/heure pour tout le
    site — largement insuffisant, déjà rencontré en production. Le domaine
    `maitreakessemodelmanagement.com` est vérifié côté Resend (DKIM/SPF/DMARC,
    enregistrements DNS ajoutés chez Spaceship). Les adresses
    `.../tableau-de-bord.html` et `.../espace-mannequin.html` (en version
    normale ET en version "www.") doivent rester dans Supabase →
    Authentication → URL Configuration → Redirect URLs, sinon le lien de
    réinitialisation renvoie vers la page d'accueil au lieu du bon écran.
- **Domaine** : maitreakessemodelmanagement.com — bureau d'enregistrement
  (registrar) : Spaceship. **DNS géré par Cloudflare depuis fin septembre
  2026** (nameservers Cloudflare configurés chez Spaceship ; les
  enregistrements DNS eux-mêmes se gèrent désormais dans Cloudflare, plus
  chez Spaceship), condition nécessaire pour connecter le domaine
  personnalisé R2 (`photos.maitreakessemodelmanagement.com`, voir plus
  bas). Tous les enregistrements existants (Vercel, Resend/e-mail) ont été
  reportés en mode "DNS uniquement" (non proxié) dans Cloudflare pour ne
  rien changer à leur comportement.
- **Analytics** : Google Analytics (gtag.js, ID `G-1BX5MPZ6WE`), installé à
  l'identique sur les pages réelles du site. Depuis le 21/10/2026, le programme de Google
  n'est plus appelé dans le `<head>` des pages : `js/analytics-config.js` l'ajoute 1,5 s
  après le chargement complet de la page (au plus tard 4 s après l'arrivée) (sur connexion faible, il mettait jusqu'à 35 s et
  retardait tout ; les appels `gtag()` attendent dans `dataLayer`). Google Search Console est
  aussi vérifié (fichier `google5acb001b6b29c80f.html` à la racine — ne
  jamais le supprimer, c'est la preuve de propriété du site) et le
  sitemap (`sitemap.xml`) y est soumis.

## Tests « comme un visiteur » (07/10/2026) — à lancer avant chaque mise en ligne

`bash scripts/tests-visiteur/lancer.sh` (dossier non publié, voir `.vercelignore`).
`faux-serveur.js` remplace Supabase, EmailJS, Google Drive et les fonctions `/api/`
par des réponses simulées (rien n'est écrit pour de vrai) et note tout ce que le
site envoie. Parcours couverts : formulaire « Intégrer l'agence » (FR téléphone,
EN ordinateur) d'une mineure ; inscription mannequin avec code (FR/EN) ; tableau
de bord (connexion, liste des candidatures, fiche d'un mineur, changement de
statut, 1er message automatique, convocation, e-mail, Messages groupés). Ajouter
un parcours dès qu'une modification en touche un qui n'est pas couvert.

## Avant toute modification

1. Lire `SECURITY.md` en entier. Les règles qui y figurent ne sont pas
   optionnelles.
2. Toute modification touchant les droits d'accès (qui peut voir/modifier
   quoi) doit passer par une policy RLS dans `supabase-extension.sql`, pas
   uniquement par une condition JavaScript.
3. Ne jamais modifier `supabase-setup.sql` rétroactivement — ce fichier
   représente l'état initial. Toute évolution se fait en ajoutant une
   nouvelle "Extension N" à la fin de `supabase-extension.sql`, numérotée
   à la suite des précédentes, avec un commentaire expliquant son but.
4. **Le propriétaire du site n'est pas technique et n'a accès qu'à un
   téléphone.** Formuler les instructions de déploiement étape par étape,
   en évitant tout jargon non expliqué. Toujours préciser clairement :
   quel(s) fichier(s) remplacer, s'il y a du SQL à exécuter et dans quel
   ordre (le SQL passe toujours par Supabase → SQL Editor, indépendamment
   du dépôt des fichiers sur GitHub).
5. Avant d'affirmer qu'un correctif fonctionne, le vérifier en conditions
   réelles quand c'est possible (rendu live via un navigateur, pas
   seulement une relecture du code) — voir l'historique de ce projet : des
   bugs bloquants (inscriptions de mannequins impossibles) ont déjà été
   introduits par du code jamais vérifié en conditions réelles.
6. **Toute modification d'un script inline sur une page au CSP durci**
   (`index.html`/`en/index.html` notamment — repérable au commentaire
   d'avertissement juste avant le meta CSP) : lancer ensuite
   `python3 scripts/verifier-csp.py` avant de proposer le correctif comme
   fonctionnel. Sans ça, le script peut être bloqué en silence par le
   navigateur sans qu'aucune erreur ne le signale — voir la section
   "Porte d'entrée / verrou de scroll" plus bas pour l'incident qui a
   motivé ce garde-fou.

## Structure des fichiers

```
index.html                       Page d'accueil
services.html                     Présentation des services + valeurs
mannequins.html                    "The Book" — répertoire des mannequins
mannequin.html                      Fiche publique d'un mannequin (+ génération Compcard PDF)
actualites.html                      Actualités de l'agence (+ admin)
evenements.html                       "Nos Événements" — même architecture qu'actualites.html
                                        (bloc "à la une" + grille magazine + fiche modale avec
                                        galerie photo adaptative + admin), depuis fin septembre
                                        2026 — l'ancienne version (grille d'albums + page de
                                        détail séparée) a été entièrement remplacée à la demande
                                        du client, qui la trouvait moins belle qu'Actualités.
partenaires.html                      "Nos partenaires" (+ admin)
candidature.html                       Candidature casting (photos compressées, jamais publiées)
inscription-mannequin.html              Page d'inscription (redirige en pratique vers espace-mannequin.html)
espace-mannequin.html                    Espace personnel du mannequin (connexion, inscription par
                                           code d'invitation, mode guidé pour la 1ère publication,
                                           gestion du profil/projets/photos)
selection.html                            Sélection recruteur (localStorage + envoi par e-mail)
contact.html                               Formulaire de contact (enregistré en base)
tableau-de-bord.html                        Admin : statistiques, listes, modération, journal d'erreurs
reinitialiser-mot-de-passe.html            Page dédiée de "nouveau mot de passe" (lien reçu par e-mail)
mentions-legales.html / politique-confidentialite.html   Pages légales
google5acb001b6b29c80f.html                  Fichier de vérification Google Search Console — ne pas toucher

outils/carte-visite.html / qr-generateur.html / scannez-moi.html   Outils internes agence (cartes de visite, QR codes)

en/                                Version anglaise de chaque page publique (structure identique,
                                     PAS de version EN pour tableau-de-bord.html / espace-mannequin.html)

css/style.css                     Toutes les feuilles de style du site (fichier unique, ~1800 lignes)

js/app.js                          Fonctions partagées (voir plus bas), surveillance globale des
                                     erreurs, verrou de défilement (menu/modales), filet retour arrière
js/menu.js                          Ouverture/fermeture du menu plein écran
js/accueil.js (FR + EN)                Logique de la page d'accueil (porte d'entrée, carrousel hero,
                                        mannequin à la une, mot du fondateur, stats...)
js/mannequins.js (FR + EN)              Logique de "The Book" (filtres, sélection recruteur)
js/actualites.js                    Logique de la page Actualités (admin publication/édition inclus)
js/evenements.js                      Logique de la page Nos Événements (même schéma que
                                        js/actualites.js — champs date/lieu au lieu de
                                        catégorie/vidéo). Les versions en/ ont leur propre
                                        logique en script inline (comme en/actualites.html),
                                        pas ce fichier.
js/selection.js                      Logique de la page selection.html
js/app.js (fin du fichier)       Indicatifs téléphoniques et villes de Côte d’Ivoire (formulaires ; intégrés le 20/10/2026)
js/analytics-config.js               Initialise Google Analytics (dataLayer/gtag)
js/copyright-annee.js                 Remplit l'année du copyright dans le pied de page
js/supabase-config.js                 Connexion au projet Supabase (clé publique)
js/emailjs-config.js                   Connexion EmailJS (clé publique)

supabase-setup.sql                Schéma initial (tables, RLS de base) — ne jamais modifier
supabase-extension.sql              Toutes les évolutions, par "Extension N" numérotées et commentées
                                      — c'est ici qu'il faut regarder pour comprendre l'état actuel
                                      exact de la base (dernière extension = état le plus récent)

vercel.json                       En-têtes de sécurité HTTP (CSP, HSTS...) — inclut désormais les
                                    domaines Google Analytics dans le CSP
api/supprimer-mannequin.js          Fonction serveur Vercel (clé secrète Supabase) — supprime
                                      définitivement le compte de connexion d'un mannequin
api/r2-presigner.js                  Fonction serveur Vercel (clés R2) — URL signées pour
                                      envoyer/supprimer les photos du Book sur Cloudflare R2
api/_creer-admin.js                 (via api/portail.js, action creer_admin) (clé secrète Supabase) — crée un
                                      nouveau compte admin, réservé aux admins déjà connectés
package.json                     Dépendances npm des fonctions api/ (@aws-sdk/*) — Vercel les
                                   installe automatiquement, aucune étape manuelle
manifest.json / service-worker.js   PWA (installation sur écran d'accueil)
sitemap.xml / robots.txt             Référencement
assets/ , icons/                      Logos et icônes
```

## Fonctions JavaScript partagées à connaître

Définies dans `js/app.js`, chargées sur (presque) chaque page :

- **`echapperHtml(texte)`** — à utiliser systématiquement avant d'insérer
  une donnée saisie par un utilisateur dans le HTML, y compris dans un
  attribut (`src="${echapperHtml(url)}"`). Ne jamais insérer de donnée
  utilisateur brute dans un `innerHTML`.
- **`nomFichierSur(nom)`** — nettoie un nom de fichier avant de l'utiliser
  dans un chemin de stockage Supabase.
- **`ouvrirGalerieLightbox(urls, indexDepart)`** — ouvre le plein écran
  photo partagé (avec balayage tactile), réutilisé sur toutes les pages
  qui affichent des photos.
- **`convertirSiHeic(fichier)`** — convertit une photo iPhone (HEIC) en
  JPEG avant l'envoi, quand nécessaire. Depuis le 19/10/2026 dans
  `js/conversion-heic.js` (chargé juste avant `js/app.js` sur chaque page, et par
  l'Administration pour les justificatifs de la comptabilité).
- **`construireHtmlCv(donnees)`** — gabarit du "Model CV" (icônes, libellés
  de compétences, regroupement des expériences par catégorie), partagé
  entre l'aperçu personnel du mannequin (`espace-mannequin.html`, bouton
  "Voir mon CV") et l'outil admin du tableau de bord ("📄 Voir le CV" sur
  chaque mannequin publié, dans "Mannequins publiés — gérer les photos").
  Prend un objet de données simple (voir commentaire au-dessus de la
  fonction dans `js/app.js`) — chaque page construit cet objet à partir de
  sa propre source (état local pour le mannequin, requêtes Supabase directes
  pour l'admin) et affiche le résultat dans son propre conteneur `.cv-sheet`
  (styles CSS dupliqués dans les deux pages, qui ont chacune leur propre
  système de variables CSS — voir plus bas, "Durcissement CSP page par
  page"). Téléchargement en PDF via l'impression du navigateur
  (`window.print()`), pas de génération PDF côté serveur.
- **Surveillance globale des erreurs** (IIFE en tête de fichier) — capte
  silencieusement toute erreur JavaScript réelle (`error` et
  `unhandledrejection`) survenue chez un visiteur et l'enregistre dans la
  table `journal_erreurs` (voir plus bas). Ne capte **pas** les erreurs
  Supabase renvoyées normalement (`const { error } = await sb.from(...)`),
  seulement les exceptions non interceptées — pour ces erreurs "métier",
  chaque écran doit afficher lui-même un message clair incluant
  `error.message`.

⚠️ **Piège récurrent** : `js/supabase-config.js` définit
`const sb = (...) ? supabase.createClient(...) : null;` — si le CDN
Supabase ne charge pas (connexion mobile capricieuse), `sb` vaut `null`.
Tout code qui appelle `sb.xxx` sans avoir vérifié `if (!sb) return;` avant
provoque une exception non gérée. Plusieurs bugs de ce type ont déjà été
trouvés et corrigés dans ce projet — toujours vérifier ce garde-fou avant
d'ajouter un nouvel appel `sb.` en haut d'un script.

### Deux clients Supabase : `sb` (lecture publique) et `sbAdmin` (admin) — piège déjà rencontré

`js/supabase-config.js` définit **deux** clients, pas un seul :

- **`sb`** — utilisé pour toutes les lectures publiques (afficher les
  actualités, événements, partenaires, profils...). Sur les pages qui ne
  définissent pas `window.MA2M_SESSION_REQUISE = true` avant de charger ce
  script (actualités, événements, partenaires — pages publiques avec un
  panneau admin caché), `sb` est créé avec `persistSession: false` : il
  **ignore volontairement** toute session déjà connectée dans le
  navigateur, pour qu'une session périmée laissée par une connexion
  précédente au tableau de bord ne fasse jamais échouer les lectures
  publiques d'un simple visiteur (401 systématique — bug réel déjà
  rencontré, voir plus bas "profils invisibles").
- **`sbAdmin`** — utilisé UNIQUEMENT pour détecter qu'un admin est déjà
  connecté (`verifierAdmin()`) et pour les actions d'écriture admin
  (publier/modifier/supprimer une actualité, un événement, un partenaire).
  Sur ces mêmes pages publiques, `sbAdmin` est un second client créé avec
  `persistSession: true` : lui seul relit la session déjà posée dans le
  `localStorage` par une connexion faite depuis `tableau-de-bord.html`
  (même origine, même clé de stockage par défaut). Sur les pages qui
  définissent déjà `MA2M_SESSION_REQUISE = true` (`tableau-de-bord.html`,
  `espace-mannequin.html`), `sbAdmin` vaut simplement `sb` (même client,
  pas de doublon) puisque `sb` y persiste déjà la session normalement.

**Piège déjà rencontré (fin septembre 2026)** : un correctif du bug des
"profils invisibles" (voir plus bas) avait fait passer `sb` en
`persistSession: false` sur `actualites.html`/`evenements.html`/
`partenaires.html` sans introduire `sbAdmin` en remplacement pour les
usages admin — résultat, `verifierAdmin()` (qui appelait encore `sb.auth.
getUser()`) ne retrouvait plus jamais aucune session, même pour un admin
réellement connecté depuis le tableau de bord : le panneau de publication
et les boutons Modifier/Supprimer disparaissaient totalement, sans aucune
erreur visible (le `catch (e) {}` de `verifierAdmin()` avale l'échec en
silence, par design, pour ne jamais planter la page pour un visiteur
normal). **Règle à retenir** : toute lecture/écriture qui a besoin de
savoir si l'utilisateur est l'admin, ou d'agir en tant qu'admin, doit
utiliser `sbAdmin` — jamais `sb` — sur une page qui n'a pas
`MA2M_SESSION_REQUISE`. Les lectures purement publiques (visibles par
n'importe quel visiteur) continuent, elles, d'utiliser `sb`.

## Déploiement

1. Faire les modifications nécessaires aux fichiers concernés.
2. S'il y a des changements de base de données, les ajouter comme une
   nouvelle "Extension N" à la fin de `supabase-extension.sql`.
3. Donner au propriétaire du site, dans l'ordre où il doit les exécuter :
   - le SQL (à coller dans Supabase → SQL Editor → Run) — **toujours en
     premier**, c'est l'habitude prise ;
   - puis le(s) fichier(s) modifiés, à remplacer sur le dépôt GitHub
     `MA2M2026/site-maitre-akesse` (il les dépose via l'interface web de
     GitHub, pas en ligne de commande).
4. Vercel redéploie automatiquement dès que GitHub reçoit les fichiers —
   aucune action manuelle supplémentaire n'est nécessaire côté Vercel.
5. Toujours préciser explicitement le nombre exact de fichiers envoyés et
   ce qu'ils remplacent : le propriétaire du site tient une comptabilité
   stricte de ce qu'il a déployé et le vérifie à chaque fois.

## Variable d'environnement Vercel : `SUPABASE_SERVICE_ROLE_KEY`

Utilisée par `api/supprimer-mannequin.js`, ajoutée pour permettre à
l'agence de supprimer définitivement le profil ET le compte de connexion
d'un mannequin depuis le tableau de bord, par `api/r2-presigner.js`
(voir section suivante) pour vérifier qu'une demande d'envoi/suppression de
photo vient bien du mannequin propriétaire ou d'un admin, et par
`api/creer-admin.js` (bouton "Créer un compte admin", tableau de bord →
Bloc 3 → 3B — Sécurité & accès) pour créer un nouveau compte admin sans
passer par la manipulation manuelle dans Supabase (Authentication > Add
user, puis Table Editor > admins > Insert row) — réservé aux admins déjà
connectés (même contrôle que les deux fonctions précédentes), avec
annulation automatique du compte de connexion si l'ajout dans la table
`admins` échoue (jamais de compte orphelin sans rôle). Cette clé
**secrète** Supabase (jamais la clé publique déjà utilisée dans
`js/supabase-config.js`) ne doit jamais apparaître dans un fichier du
dépôt — elle se configure uniquement dans Vercel :

1. Sur Supabase : Project Settings → API → repérer la clé secrète /
   `service_role` (à ne jamais coller ailleurs que dans Vercel).
2. Sur Vercel : Project Settings → Environment Variables → ajouter
   `SUPABASE_SERVICE_ROLE_KEY` avec cette valeur, puis redéployer.

Sans cette variable, le bouton "🗑 Supprimer" du tableau de bord et l'envoi
de nouvelles photos échouent proprement (message d'erreur explicite), sans
jamais bloquer le reste du site.

## 📸 Photos des candidatures d'abord chez Cloudflare R2 (16/11/2026, chantier L-17)

Demande de la propriétaire : les photos de « Postuler à un casting » et « Intégrer l'agence » s'affichaient mal
depuis Google Drive dans l'Administration. Désormais :
1. **Cloudflare R2 d'abord** (`envoyerPhotosCandidatureR2` dans `js/app.js`, appelée par `envoyerMedias` de
   `js/formulaire-candidature.js`) : pour chaque photo, `api/r2-presigner.js` action `candidature_signer`
   (le SERVEUR choisit le nom `candidatures/<id>/<32 caractères au hasard>.jpg|png|webp`, rien n'est public ni listé),
   envoi direct, puis `candidature_verifier` : le serveur relit le début du fichier (`contenuR2` de `api/_r2.js`,
   faux fichier effacé) et note lui-même la photo dans `casting_photos` avec `chemin = 'r2:candidatures/…'`.
   Refusé si la candidature n'existe pas, n'est plus « nouvelle », a plus de 2 h, ou a déjà 12 photos R2 ;
   60 demandes par adresse IP au plus (`limiteDebit`).
2. **Copie Google Drive ensuite** (archive, circuit #453 inchangé). Si Cloudflare est en panne, les photos partent
   dans Drive comme avant ; une photo n'est « manquante » que si elle n'est arrivée NI chez Cloudflare NI dans Drive.
3. **Administration** (`photosDe` de `js/admin/site-dossiers.js`) : photo `r2:` → adresse signée d'1 heure
   (action `candidature_lire`, équipe seulement, double vérification) ; chaque ligne est une photo différente (voir 6 :
   rien n'est caché « au jugé »). Anciennes candidatures (Drive seul) : affichage inchangé. Suppression d'une photo ou d'un dossier :
   action `candidature_supprimer` (équipe seulement).
4. **Cours de talons** (même route, demande de la propriétaire du 16/11 15 h 20 : « toutes les photos suivent la même
   route ») : mêmes actions avec `dossier: 'cours-talons'` → `cours-talons/<numéro>/…`. L'inscription n'existe dans la
   base qu'APRÈS ses photos : le serveur signe seulement pour un numéro pas encore inscrit, 5 photos au plus (comptées
   chez Cloudflare) ; la page (`js/cours-talons.js`) met `r2:cours-talons/…` dans `photos` de l'inscription, la base
   (`supabase-l17-photos-talons.sql`) n'accepte que les photos Cloudflare de CE numéro, et n'y ajoute plus la copie
   Drive. Base pas encore prête (fichier non collé) : l'inscription repart avec les liens Drive, comme avant.
   Administration (`js/admin/site-cours-talons.js`) : adresses signées, photos dans l'ordre. Outils partagés de
   l'Administration : `P.photosR2` (`js/admin/coque.js`). Une photo de cours de talons n'est effacée par l'API que si
   son inscription n'existe plus (L-18 c, ci-dessous).
7. **L-18 (c), 17/11 : bouton « 🗑 Supprimer » d'une inscription au cours de talons** (`talons-supprimer`,
   `js/admin/site-cours-talons.js`) : administrateur principal seulement (règle de la base
   `supabase-l18-supprimer-talons.sql`, `portail_est_principal`) ; la base d'abord (ses séances partent avec elle,
   créneaux libérés), puis ses photos Cloudflare (`candidature_supprimer` accepte `cours-talons/` seulement si
   l'inscription n'existe plus). Test : `test-supprimer-talons.js`. Relecture de C : la table ne donnait pas le
   droit DELETE aux personnes connectées (`supabase-cours-talons.sql` le retire) : `grant delete` ajouté, la règle
   limite toujours au principal (sans lui, le bouton échouait dans la vraie base).
8. **L-18 (d), 17/11 : dossier Google Drive à la CORBEILLE quand l'agence supprime** (même fichier SQL) : un
   déclencheur `after delete` sur `casting_applications` et `cours_talons` (`medias_drive_vers_corbeille`) ne
   s'active que si une personne CONNECTÉE supprime (`auth.uid()` non nul : le clic du principal ; le nettoyage
   automatique de la nuit ne touche jamais au Drive ; il est d'ailleurs arrêté depuis le 17/11, voir plus bas) et si un dossier Drive est
   connu (`medias_drive`, genre `dossier`). Il note la demande (`medias_drive_corbeille`) et appelle le programme
   Google (pg_net, action `corbeille`). Le programme redemande à la base les dossiers à jeter
   (`media_drive_a_jeter`, mot secret obligatoire : la clé du programme est publique ; vide si la ligne existe
   encore ou si la demande ne vient pas de l'agence), vérifie que c'est bien un dossier de personne (sous-dossier
   du dossier principal, marqué `ref:` à son numéro ou pas encore marqué), le met à la corbeille (`setTrashed`,
   récupérable 30 jours, jamais d'effacement définitif) puis le signale (`media_drive_jete`, qui renvoie `true` :
   une fonction `void` ferait répondre 204, pris pour une erreur par `appelBase`). Les numéros des dossiers sont
   copiés dans `medias_drive_corbeille.dossiers` au moment de la suppression (la surveillance efface ensuite le
   journal `medias_drive` des lignes disparues). Google injoignable, Drive en panne, ou programme pas encore à jour :
   rien n'est noté comme fait, la tâche `medias-drive-corbeille` (chaque heure à h 17) redemande, 5 essais sur
   7 jours au plus. L'adresse et la clé du programme Google sont à un seul endroit : `medias_drive_appel_google`
   (aussi utilisée désormais par `medias_drive_demander`). Il faut coller la nouvelle version de
   `scripts/apps-script-photos-drive.gs`. Les textes de suppression de l'Administration le disent. Essais :
   `scripts/base-essai/essais-l18-corbeille.sql` (16 essais).
5. **Relecture de sécurité de D (16/11)** : avant de signer, le serveur compte les fichiers DÉJÀ DÉPOSÉS sous le
   dossier (vérifiés ou non : 12 par candidature, 5 par inscription) ; un fichier jamais déposé est refusé (404),
   rien n'est noté. **Nettoyage chaque matin** (tâche de 8 h, `api/portail.js` → `nettoyerPhotosNonCitees` de
   `api/_r2.js`) : efface les fichiers de `candidatures/` (après 2 h) et `cours-talons/` (après 7 jours, reprise
   possible) que plus aucune fiche ne cite ; jamais ailleurs, jamais un fichier cité, rien si la base est illisible.
6. **Relecture du superviseur (16/11, 22 h 30), corrigée par D** :
   - la ligne notée par le serveur a une `url` (obligatoire dans `casting_photos`) : `r2:…` en attendant sa copie Drive ;
   - **règle simple d'affichage** (décision du superviseur, 17/11 02 h 15 ; rien n'est jamais supprimé, aucune liaison
     par rang) : un dossier a N photos Cloudflare et M copies Drive → si M ≤ N, les copies Drive sont cachées ; si M > N,
     tout est montré (au pire un doublon, jamais une photo cachée). Une seule fonction : `P.photosR2.cacherDrive`
     (`js/admin/coque.js`), pour les candidatures et les cours de talons. Ancien programme Google : si TOUTES les photos
     sont chez Cloudflare, la page ne note aucun lien Drive ; sinon elle les note tous (refus « limite atteinte » non
     compté). Cours de talons : l'inscription porte les photos Cloudflare si toutes y sont arrivées, sinon les liens
     Drive (roue de secours gardée par la propriétaire) ;
   - la vérification accepte la dernière photo permise (le fichier vérifié est déjà compté), mais refuse au-delà ;
     une réponse de vérification perdue : la même photo est revérifiée, jamais déposée deux fois ;
   - reprise d'un envoi coupé photo par photo (`suivi` / `surArrivee` de `envoyerPhotosCandidatureR2`) ;
   - numéro de candidature mis en minuscules dès l'entrée ; format des noms écrit UNE fois (`lirePhotoDossier`,
     `nouvellePhotoDossier` de `api/_r2.js`) ; effacements par lots (`effacerFichiersR2`, refus signalés) ;
   - le nettoyage du matin passe APRÈS les relances des mensualités et ne fait jamais tomber la tâche ;
Pas de nouvelle fonction Vercel (limite de 12) : tout passe par `api/r2-presigner.js`.
Test : `scripts/tests-visiteur/test-photos-candidature-r2.js` (serveur, candidature FR/EN téléphone/ordinateur,
Cloudflare en panne, reprise, ancien programme Google, cours de talons, Administration).

## Photos du Book sur Cloudflare R2 (plus sur Supabase Storage)

Le plan gratuit Supabase limite la bande passante ("Cached Egress") à
5 Go/mois — dépassé deux fois (222%, puis 291%) à cause des photos du Book,
consultées en boucle par les visiteurs. Cloudflare R2 ne facture **aucune**
bande passante de sortie ; les photos du Book (bucket `model-photos` côté
DB, colonnes `model_photos.url` / `url_miniature` / `url_moyenne`
inchangées) y sont désormais envoyées à la place. Supabase reste utilisé
pour tout le reste (connexion, base de données) et pour les photos de
candidature/inscription (toujours vers Google Drive, sans rapport avec ce
quota — voir plus bas).

**Important — le quota n'était pas la seule cause des "profils invisibles" :**
deux bugs distincts, sans lien avec la bande passante, produisaient le même
symptôme (fiche mannequin vide) et ont été corrigés séparément :
1. `js/supabase-config.js` utilisait le nouveau format de clé Supabase
   (`sb_publishable_...`), rejeté par ce projet pour les appels REST directs
   (401 systématique) — remplacé par la clé "anon" historique (format JWT,
   récupérable dans Supabase → Settings → API → "Legacy anon, service_role
   API keys").
2. Extension 51 (verrouillage colonne par colonne pour `anon`, voir plus
   bas) n'avait jamais été mise à jour après l'ajout de la colonne
   `niveau_mannequin` à `model_profiles` — `mannequin.html`/`en/mannequin.html`
   la sélectionnent pour toute fiche individuelle, et PostgREST refuse la
   requête ENTIÈRE (401) dès qu'une seule colonne demandée n'a pas de droit
   de lecture pour `anon`, même si les autres colonnes sont autorisées. Le
   Book et l'accueil ne demandent pas cette colonne, d'où leur affichage
   normal pendant que les fiches individuelles échouaient (voir Extension 89).

**`api/r2-presigner.js`** — fonction serveur partagée par
`espace-mannequin.html` et `tableau-de-bord.html` : génère une URL R2
signée temporaire (5 minutes) pour un envoi (`PutObjectCommand`) ou une
suppression (`DeleteObjectCommand`), après avoir vérifié que l'appelant est
bien le mannequin propriétaire du dossier ciblé ou un admin — jamais les
clés R2 elles-mêmes côté navigateur. Utilise le SDK AWS officiel (R2 est
compatible S3), d'où le nouveau `package.json` du dépôt (`@aws-sdk/client-s3`,
`@aws-sdk/s3-request-presigner` — première fois que ce site a des
dépendances npm, Vercel les installe automatiquement au déploiement).

Variables d'environnement Vercel requises : `R2_ACCOUNT_ID`,
`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`,
`R2_PUBLIC_URL` (Cloudflare → R2 → compartiment `ma2m-photos` → jeton API
de type Account, lecture/écriture, scopé à ce compartiment).

**`R2_PUBLIC_URL` = domaine personnalisé, jamais `r2.dev` (fin septembre
2026) :** `R2_PUBLIC_URL` pointait au départ vers l'URL publique de
développement de Cloudflare (`https://pub-<hash>.r2.dev`), activée en
urgence lors de la migration initiale depuis Supabase Storage. Cloudflare
documente explicitement ce domaine comme non destiné à la production, et
c'est la cause réelle trouvée d'un bug signalé début : les photos du Book
étaient invisibles pour TOUS les mannequins, mais seulement sur
navigateurs mobiles (Android ET iPhone, sur wifi comme en données
mobiles) — desktop et tablette n'étaient jamais concernés. Symptôme
navigateur : `ERR_CONNECTION_ABORTED`. Corrigé en migrant vers un domaine
personnalisé R2 dédié (`photos.maitreakessemodelmanagement.com`,
Cloudflare → R2 → compartiment `ma2m-photos` → Paramètres → Domaines
personnalisés), ce qui a nécessité au préalable de faire gérer le DNS du
domaine principal par Cloudflare (voir section suivante) — un domaine
personnalisé R2 exige que la zone DNS soit déjà chez Cloudflare. Après
connexion du domaine personnalisé, `R2_PUBLIC_URL` a été mis à jour vers
`https://photos.maitreakessemodelmanagement.com` sur Vercel (redéploiement
nécessaire pour prise en compte) et les URLs déjà enregistrées dans
`model_photos` (`url` / `url_miniature` / `url_moyenne`) ont été réécrites
en une fois via SQL (Extension 90). **Ne jamais repasser `R2_PUBLIC_URL`
sur une URL `r2.dev`**, même temporairement pour dépanner : le bug mobile
reviendrait.

**CORS obligatoire sur le compartiment R2** `ma2m-photos` (Paramètres → Politique CORS) — CHAQUE adresse qui envoie
des photos doit y figurer (panne du 26/10 au 01/11/2026 : l'application déménagée sur mannequin.… n'y était pas,
aucune mannequin ne pouvait envoyer de photo ; vérification : requête OPTIONS avec l'en-tête Origin),
sinon le navigateur ne peut pas envoyer directement vers l'URL signée :

```json
[
  {
    "AllowedOrigins": [
      "https://www.maitreakessemodelmanagement.com",
      "https://maitreakessemodelmanagement.com",
      "https://mannequin.maitreakessemodelmanagement.com",
      "https://admin.maitreakessemodelmanagement.com"
    ],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

**Migration des photos déjà en ligne** : outil admin dans le tableau de
bord ("☁️ Migration des photos vers R2", Bloc 3 → 3A) — télécharge chaque
photo encore hébergée sur Supabase Storage depuis le navigateur de l'admin,
la renvoie vers R2 au même chemin, puis met à jour la fiche. Relançable
sans risque (une photo déjà migrée est ignorée). Les nouveaux envois
passent déjà par R2 dès ce déploiement ; cet outil ne concerne que
l'historique.

## Images du site (actualités, événements, partenaires) sur R2 également (28 septembre 2026)

Même cause, même remède que pour les photos du Book ci-dessus, mais
découvert plus tard : les images des actualités (`actualites-images`), des
événements (`evenements-images`), des logos de partenaires
(`partenaires-logos`) et de la photo du mot du fondateur (également dans
`partenaires-logos`, chemin `responsable/...`) restaient hébergées
directement sur Supabase Storage. Chaque visite d'une page publique les
rechargeait depuis Supabase, consommant le même quota gratuit de bande
passante ("Cached Egress") — repéré cette fois via un avertissement de
facturation Supabase (organisation restreinte à partir du 15 octobre 2026,
quota à 293%).

**`api/r2-site-images.js`** — même principe que `api/r2-presigner.js`
(URL R2 signée temporaire, jamais les clés côté navigateur), mais réservé
aux admins uniquement (ces images n'appartiennent à aucun mannequin).
Catégories autorisées : `actualites`, `evenements`, `partenaires`,
`responsable`. Chaque chemin envoyé doit commencer par
`site/<categorie>/` — vérifié côté serveur avant toute opération.

**`js/app.js`** — trois fonctions partagées par toutes les pages
concernées :
- `envoyerImageSite(categorie, chemin, fichier)` : upload avec 3 tentatives
  (délai croissant) avant d'abandonner.
- `supprimerImageSite(categorie, chemin)` : suppression sur R2, échoue en
  silence (une image déjà supprimée ou introuvable ne doit jamais bloquer
  la suppression de la fiche qui la référence).
- `supprimerCheminsImagesSite(categorie, bucketSupabase, chemins)` :
  aiguille chaque chemin vers R2 ou vers l'ancien Supabase Storage selon
  qu'il commence par `site/<categorie>/` ou non — nécessaire pendant la
  période de transition où une même actualité/événement peut avoir des
  photos encore anciennes (Supabase) et des photos nouvelles (R2).

Toutes ces images sont servies via le même relais Vercel `/book-photos/`
déjà en place pour le Book (voir plus haut) — aucune nouvelle variable
Vercel, aucun nouveau réglage DNS ou CORS nécessaire, le compartiment R2
est le même (`ma2m-photos`), seul le préfixe de chemin change
(`site/<categorie>/...` au lieu de `<model_id>/...`).

**Migration des images déjà en ligne : faite.** Outil admin « ☁️ Migration
des images du site vers R2 » (tableau de bord, section Migration des photos
vers R2, PR #192) — lancé par la propriétaire le 28 septembre 2026, réponse
« Aucune image à migrer — tout est déjà sur R2 ». Rien à faire avant la
restriction Supabase du 15 octobre 2026.

### Méthode actuelle quand l'assistant IA a accès à git/GitHub (depuis fin
### septembre 2026) — à préférer à la méthode manuelle ci-dessus

Le propriétaire du site reste non-technique et ne passe jamais par la ligne
de commande — mais quand l'assistant IA a lui-même accès à git et à
l'API GitHub (`$GITHUB_TOKEN`), la méthode retenue avec lui est :

1. Toujours synchroniser sur `origin/main` d'abord, puis créer **une
   branche isolée par correctif/fonctionnalité** (jamais commiter
   directement sur `main`, jamais empiler plusieurs sujets différents sur
   la même branche/PR) — il tient à pouvoir tester et valider chaque
   changement indépendamment des autres.
2. Committer avec un message clair expliquant le POURQUOI (pas juste le
   quoi), pousser la branche, ouvrir une Pull Request via l'API GitHub.
3. **Vérifier le diff réel de la PR** (`GET /pulls/{n}/files`) — ne jamais
   se fier uniquement au message de commit.
4. Attendre/vérifier que le déploiement Vercel de la PR (preview) réussit
   (`GET /commits/{sha}/status`), puis donner au propriétaire le lien de la
   PR **et** le lien direct de l'aperçu Vercel (`https://<projet>-git-
   <branche>-<org>.vercel.app`, retrouvable dans les commentaires du bot
   Vercel sur la PR) pour qu'il teste avant de merger.
5. ~~C'est lui qui merge~~ — **changé le 28 septembre 2026** : la
   propriétaire demande désormais que l'assistant **merge et publie
   directement lui-même** une fois le travail terminé et l'aperçu Vercel
   au vert (squash merge), sans attendre son clic.
6. Après confirmation du merge, `git fetch`/`git merge --ff-only
   origin/main` pour resynchroniser la copie locale, et **vérifier
   concrètement** que le fichier mergé contient bien le changement
   (`git show origin/main:<fichier> | grep <repère>`), pas seulement se
   fier au message de fusion GitHub.

**Piège récurrent à connaître** : un lien d'aperçu Vercel de PR (`*-git-
<branche>-*.vercel.app`) reste **figé sur le dernier commit de cette
branche au moment du merge** — il ne se met JAMAIS à jour avec des
correctifs mergés séparément après coup, même sur `main`. Si le
propriétaire du site reteste sur un vieux lien d'aperçu après avoir dit
qu'un bug persiste, vérifier d'abord si ce lien correspond bien à la
dernière version de `main`, ou lui redonner le lien de production
(`maitreakessemodelmanagement.com`) pour un test fiable.

## Mode guidé pour les nouveaux mannequins

Colonne `model_profiles.premiere_publication_faite` (Extension 43). Tant
qu'une personne n'a jamais publié son profil avec succès une première
fois, seul le bouton final "Enregistrer mon profil" (bloc 5,
`form-publication`) est visible — les boutons d'enregistrement autonomes
des blocs 1 et 3 restent cachés, pour forcer à tout remplir en une fois
avant la première publication. Une fois la première publication réussie,
ces boutons réapparaissent définitivement (`appliquerModeGuide()` dans
`espace-mannequin.html`). Les blocs "Mes réalisations" (projets) et "Mes
photos" restent, eux, toujours autonomes (ajout/suppression possibles à
tout moment, même en mode guidé) — **il faut ajouter au moins un projet et
une photo avant de pouvoir publier**, la validation finale du bloc 5 le
vérifie.

## "New Face" et types de projet

Dans "Mes réalisations" (`espace-mannequin.html`), le champ "Type de projet"
inclut une option **"New Face"** destinée aux mannequins qui n'ont encore
aucune expérience réelle (défilé, shoot, pub, casting) — sans elle, un
débutant n'aurait aucun moyen de satisfaire l'exigence "au moins un projet"
requise pour publier son profil. Choisir "New Face" fait disparaître les
champs annexes (nom du projet, période, pays, ville, promoteur), qui n'ont
pas de sens dans ce cas. Une option "Autre" existe aussi, avec un champ
libre, pour tout type de projet non prévu dans la liste fixe.

## Mot de passe oublié (mannequins ET admin)

`sb.auth.resetPasswordForEmail()` est appelé depuis `tableau-de-bord.html`
(écran de connexion admin) et `espace-mannequin.html` (écran de connexion
mannequin), avec `redirectTo` pointant vers **`reinitialiser-mot-de-passe.html`**
— une page dédiée, à usage unique, séparée du tableau de bord et de l'espace
mannequin.

Ce choix vient d'un bug réel : quand le lien de récupération ramenait
l'utilisateur directement sur `tableau-de-bord.html`/`espace-mannequin.html`,
une course entre deux traitements asynchrones au démarrage de la page
(la reconnexion automatique habituelle vs. l'événement `PASSWORD_RECOVERY`,
qui attend une validation réseau du jeton) pouvait faire gagner la
reconnexion automatique et sauter complètement l'écran "nouveau mot de
passe". Plutôt que de continuer à rustiner cette logique de démarrage
partagée, `reinitialiser-mot-de-passe.html` n'a aucune autre logique au
chargement : elle détecte `type=recovery` directement dans l'URL (test
synchrone, sans attendre aucun appel réseau), affiche le formulaire de
nouveau mot de passe si présent, appelle `sb.auth.updateUser({ password })`
à la soumission, puis propose des liens vers le tableau de bord et l'espace
mannequin. Aucune course possible : rien d'autre ne dispute l'écran.

Dépend entièrement du SMTP personnalisé Resend (voir plus haut) et des
Redirect URLs Supabase correctement configurées.

## Miniatures des photos (consommation Supabase)

Le plan gratuit Supabase limite le "Cached Egress" (bande passante servie
aux visiteurs) à 5 Go/mois, renouvelés chaque mois — contrairement au
stockage réel des photos (1 Go), qui lui ne se remet jamais à zéro. Le book
public (`mannequins.html`) et la galerie de chaque fiche (`mannequin.html`)
affichaient jusqu'ici les photos en pleine résolution même en petite
vignette, ce qui a fait dépasser cette limite (222% constaté un mois).

Solution mise en place en deux temps :

1. **Extension 45** : chaque photo uploadée génère désormais, à côté de
   l'originale, une miniature légère (`model_photos.url_miniature` /
   `chemin_miniature`, ~500px, JPEG qualité 0.70) stockée dans un
   sous-dossier `miniatures/` du même dossier utilisateur. Utilisée
   uniquement pour l'affichage en grille (book public, galerie de la fiche).
   Un outil admin dans `tableau-de-bord.html` ("🖼️ Miniatures des photos")
   permet de rattraper les photos déjà en ligne qui n'ont pas encore de
   miniature ; ce rattrapage peut lui-même échouer si le quota mensuel est
   déjà dépassé (télécharger l'originale pour la réduire consomme de la
   bande passante) — dans ce cas, attendre le renouvellement du cycle
   (visible dans Supabase → Usage) avant de relancer l'outil.

2. **`compresserPhotoOrigine()`** (`espace-mannequin.html`) : contrairement
   à ce qui avait été décidé initialement (photos du book jamais
   compressées, pour préserver la qualité Compcard), l'originale elle-même
   est désormais compressée modérément à l'envoi — 2200px de côté maximum,
   JPEG qualité 0.85, uniquement si le fichier dépasse 900 Ko. Ce réglage
   reste supérieur à ce qu'il faut pour imprimer net à 400 DPI sur la plus
   grande case du Compcard (~2050px), donc aucune perte visible attendue,
   tout en réduisant nettement le poids de chaque photo (stockage ET bande
   passante) — resserré depuis 3000px/0.90 (un excédent bien au-delà du
   besoin réel d'impression) après un second dépassement de quota (291%).
   La version "moyenne" (grandes photos plein écran de l'accueil,
   `url_moyenne`/`chemin_moyenne`) est passée de 1600px/0.82 à 1400px/0.78
   pour la même raison. Ne s'applique qu'aux nouveaux envois — les photos
   déjà en ligne avant ce changement restent à leur poids d'origine (aucun
   rattrapage automatique prévu sur les originales, contrairement aux
   miniatures : modifier une originale déjà publiée est plus risqué qu'en
   ajouter une copie réduite à côté).

3. **`cacheControl` sur chaque upload Storage** : les photos ne changent
   jamais après leur envoi, mais étaient mises en cache seulement 1 heure
   (valeur par défaut de `supabase-js`) — un visiteur qui revient (même le
   jour même) retéléchargeait donc la même image. Chaque `.upload(...)` de
   `model-photos` passe désormais `{ cacheControl: '31536000' }` (1 an),
   pour que le navigateur ET le CDN Supabase réutilisent l'image déjà
   servie au lieu de la retélécharger. Ne s'applique, là aussi, qu'aux
   nouveaux envois (une valeur de cache ne se change pas rétroactivement
   sans réenvoyer le fichier).

## Surveillance des erreurs réelles (alternative aux audits manuels)

**Depuis le 28 septembre 2026 : `js/surveillance.js`**, chargé tout en haut de
chaque page (juste après Sentry). La propriétaire veut que le site détecte TOUT
dysfonctionnement, pas seulement les plantages — les bugs du jour (QR code du CV
bloqué par le CSP, photos absentes depuis Facebook) étaient silencieux. Il signale,
dans `journal_erreurs` ET dans Sentry, avec une catégorie entre crochets : erreurs
JS, images/scripts/styles non chargés, blocages CSP (`securitypolicyviolation`),
requêtes réseau en échec (fetch surveillé ; 401/403/404/406/409 ignorés car
normaux), `console.error`, page très lente (> 12 s, avec les fichiers les plus
longs), supabase-js jamais chargé. L'appli d'origine (Facebook, Instagram…) et le
type de réseau sont ajoutés en première ligne de `pile` et affichés dans le tableau
de bord. Envoi direct par fetch à l'API REST (clé anon), indépendant de supabase-js.
Anti-doublon par session, 25 signalements max par page. Depuis le code :
`window.signalerErreur(catégorie, message, détail)` (ou `signalerProbleme()` dans
`js/app.js`) pour tout échec rattrapé sans planter.

Journal du 12/10/2026 : ne sont plus signalés les styles en ligne ajoutés par les navigateurs
Brave (iPhone) et PHX (TECNO / Infinix) sans fichier d'origine, une « erreur » sans message ni
fichier, le code du navigateur intégré d'Instagram (`connect.facebook.net`) et l'erreur de
lecture d'une vidéo déjà rattrapée par le formulaire. Les erreurs corrigées s'effacent toutes
seules du journal grâce à `js/erreurs-corrigees.js` ; l'essai `scripts/tests-visiteur/test-journal.js`
vérifie, avec de vraies lignes du journal, ce qui est effacé et comment le reste est classé.

Table `journal_erreurs` (Extension 44) + capture globale dans `js/app.js`
+ section "🔴 Erreurs réelles du site" dans `tableau-de-bord.html`.
Écriture ouverte à tout visiteur anonyme (comme pour les autres tables
d'analytics du site), lecture réservée aux admins. Le propriétaire du site
consulte cette section régulièrement plutôt que de demander un audit
manuel complet à chaque doute — c'est la méthode retenue avec lui pour
détecter les bugs réels en production sans re-vérifier tout le code à
chaque fois.

## Ce qui a été audité pour la sécurité (état à ce jour)

Voir `SECURITY.md` pour le détail. En résumé : RLS activé et vérifié sur
toutes les tables, protection XSS systématique, statuts métier verrouillés
par triggers SQL, buckets de stockage restreints par type/taille de
fichier, en-têtes de sécurité HTTP en place, dépendances externes figées à
une version précise.

## Limites connues

Voir la section "Limites connues" de `SECURITY.md` — notamment l'absence
de vérification approfondie du contenu réel des fichiers uploadés (au-delà
du type déclaré), qui demanderait une fonction serveur supplémentaire non
mise en place à ce jour.

## Porte d'entrée / verrou de scroll (accueil et superpositions du site)

`index.html`/`en/index.html` bloquent le scroll tant que le bouton "Entrer"
n'a pas été cliqué, pour forcer l'utilisateur à voir l'écran d'accueil avant
de naviguer. Le même mécanisme verrouille aussi le menu plein écran, les
fiches actualité/partenaire, la galerie photo, et les modales/tiroir du
tableau de bord.

**⚠️ Piège déjà rencontré, ne pas répéter** : `overflow: hidden` sur
`body`/`html` (ancienne méthode, retirée) **ne bloque PAS le défilement
tactile sur iOS Safari** — limitation connue et documentée d'iOS, pas un bug
ponctuel. Un visiteur pouvait faire défiler la page À TRAVERS la porte
d'entrée sans jamais cliquer "Entrer", ce qui cassait tout le mécanisme
(sessionStorage jamais posé, la porte revenait sans cesse). Découvert et
corrigé fin septembre 2026 après plusieurs itérations infructueuses avec
`overflow:hidden`.

**Méthode actuelle, seule fiable sur tous les appareils** : figer la page en
`position:fixed` à sa position de scroll exacte (`document.body.style.top =
'-' + scrollY + 'px'`), restaurée à l'identique au déverrouillage — plus un
blocage direct du geste tactile (`touchmove`, `preventDefault()`) en
seconde ligne de défense pour les navigateurs/WebViews embarqués les plus
récalcitrants. Fonctions partagées `window.verrouillerDefilement()` /
`window.deverrouillerDefilement()` (avec compteur, pour empiler plusieurs
verrous sans conflit) :

- Définies **au tout début de `<body>`** dans `index.html`/`en/index.html`
  (avant tout le reste de la page) — **et non dans `js/app.js`**, qui
  charge trop tard (fin de page). Un deuxième bug a été trouvé pour cette
  raison précise : sur une connexion lente ou avec un visiteur rapide, le
  temps que `js/app.js` charge, l'utilisateur pouvait déjà faire défiler
  avant que le verrou ne s'active, et se retrouvait bloqué au milieu de la
  page au lieu du haut. Toute page avec un élément à verrouiller **dès le
  chargement** (pas juste au clic d'un bouton) doit définir/activer le
  verrou le plus tôt possible dans `<body>`, jamais compter sur `js/app.js`.
- `js/app.js` ne redéfinit ces fonctions **que si elles n'existent pas déjà**
  (`if (!window.verrouillerDefilement) (function(){...})();`) — pour toutes
  les autres pages (qui n'ont besoin du verrou qu'au clic d'un bouton, donc
  sans le même problème de timing). Ne jamais retirer ce garde-fou : sans
  lui, une redéfinition écraserait un verrou déjà posé et le laisserait
  bloqué en permanence (compteur désynchronisé).
- Zones avec leur propre défilement interne légitime (à ne jamais bloquer) :
  `.menu-overlay, .news-modal-contenu, .modal-overlay, .tdb-menu-panel,
  .projets-liste-scroll` — liste vérifiée via `e.target.closest(...)` dans
  le blocage tactile.

**Règle de sécurité impérative, toujours valable** : le verrou doit
TOUJOURS pouvoir se libérer tout seul, même si Supabase ne répond jamais
(connexion coupée, quota dépassé, etc.). Le clic sur "Entrer" attend au
maximum 4 secondes (`Promise.race` avec un `setTimeout`) le chargement du
mannequin à la une, puis débloque la page dans tous les cas. Ne jamais
retirer ce filet de sécurité.

## `100vh` à bannir — toujours utiliser `100dvh`

Plusieurs bugs de ce projet (bandeau d'annonce qui dépassait de l'écran
verrouillé, grand vide noir après rotation d'écran sur tablette/mobile,
piste probable d'un blocage au scroll signalé par le client) viennent tous
de la même cause : `100vh` ne suit pas la barre d'outils dynamique des
navigateurs mobiles (elle apparaît/disparaît pendant le scroll), donc la
hauteur réelle visible change sans que `100vh` se mette à jour. **Toujours
utiliser `100dvh`** (avec un repli `100vh` juste avant, pour les très
vieux navigateurs) pour toute hauteur pleine page — jamais `100vh` seul,
et jamais de solution en JavaScript (`--vh` recalculé sur un listener
`resize`), qui peut elle-même provoquer une boucle resize↔scroll sur
mobile. `100dvh` est natif, se recalcule sans JS, donc sans ce risque.

## Fond de page en photo — tenté puis abandonné (ne pas refaire à l'identique)

Une tentative d'utiliser une photo comme fond de page globale (au lieu du
dégradé + texture bruit actuel) a été testée puis annulée à la demande du
client. Deux causes techniques ont empêché que ça fonctionne, à connaître
avant de retenter l'expérience :

1. **Les sections de contenu recouvrent le fond du `body`.** La quasi-
   totalité des sections (`.fond-noir`/`.fond-anthracite`, la porte
   d'entrée, le pied de page...) ont leur propre fond opaque — le fond du
   `body` n'est donc jamais visible derrière, sauf dans de rares zones sans
   fond propre. Rendre ces fonds semi-transparents (`rgba(...)` à ~86%
   d'opacité) résout ce point sans nuire à la lisibilité du texte.
2. **`background-size: cover` sur `body` se calcule sur la page entière,
   pas sur l'écran, dès que `background-attachment` n'est pas `fixed`.**
   Sur mobile, `background-attachment: fixed` a volontairement été
   désactivé (coûteux au scroll sur Safari iOS), ce qui repasse en
   `scroll` — et dans ce mode, `cover` dimensionne l'image sur la hauteur
   totale du document (potentiellement plusieurs milliers de pixels), pas
   sur le viewport. Résultat : l'image apparaît écrasée/quasi invisible
   sur mobile, même après avoir réglé le point 1.

   La bonne approche pour une prochaine tentative n'est **pas**
   `background-image` sur `body`, mais un pseudo-élément dédié :
   `body::before { position: fixed; inset: 0; z-index: -1;
   background-image: url(...); background-size: cover; }` — un élément
   `position: fixed` se dimensionne nativement sur le viewport (jamais sur
   le document), et les navigateurs mobiles le composent bien plus
   efficacement qu'un `background-attachment: fixed` classique, donc pas
   besoin non plus de désactiver quoi que ce soit sur mobile.

## Durcissement CSP page par page (chantier en cours)

`vercel.json` pose un en-tête CSP global qui inclut `'unsafe-inline'` (pour
ne casser aucune page pas encore migrée). L'objectif à terme est de retirer
`'unsafe-inline'` **partout**, page par page, en isolé — jamais tout d'un
coup, le propriétaire du site veut pouvoir tester/valider chaque page
migrée indépendamment avant de passer à la suivante.

**Méthode** : chaque page migrée reçoit son propre
`<meta http-equiv="Content-Security-Policy" content="script-src 'self'
https://cdn.jsdelivr.net https://www.googletagmanager.com 'sha256-...';
style-src 'self' https://fonts.googleapis.com https://cdn.jsdelivr.net;">`
dans `<head>` — additif au header global (intersection des deux, jamais un
remplacement), donc chaque migration reste isolée et réversible. Les scripts
`<script>` inline restants sur une page migrée (filet de sécurité "reveal",
JSON-LD) doivent avoir leur hash SHA-256 exact dans ce meta CSP — calculé en
Python : `hashlib.sha256(texte_exact_du_script.encode('utf-8')).digest()`
puis encodé en base64. Le texte à hasher est EXACTEMENT le contenu entre
`<script>` et `</script>`, espaces/retours à la ligne compris — toute
modification ultérieure de ce script change son hash et casse la page tant
que le meta CSP n'est pas mis à jour en conséquence.

Tous les `style=""` inline doivent être remplacés par une classe utilitaire
(voir section suivante) avant de retirer `'unsafe-inline'` de `style-src` —
sinon la mise en forme concernée disparaît silencieusement.

**⚠️ Piège déjà rencontré** : du JS qui génère du `style=""` via
`innerHTML`/template literal est LUI AUSSI bloqué par un CSP strict (alors
que `element.style.propriete = valeur` en JS classique ne l'est PAS) —
plusieurs bugs de ce type ont déjà été trouvés en migrant des pages
(bouton de sélection sur "The Book", message "Profils bientôt disponibles",
instructions d'installation PWA, intégration vidéo des actualités) : la
correction a toujours été de remplacer le style calculé par une classe CSS
togglée via `classList`. Quand la valeur elle-même est vraiment calculée
(largeur de barre en %, ex. le classement Top 10 du tableau de bord) : ne
JAMAIS l'écrire dans une chaîne de gabarit `style="width:${valeur}%"`
(bloqué) — poser un `data-*` dans le gabarit, puis juste après l'injection
du HTML, boucler sur les éléments et faire `el.style.largeur =
el.dataset.xxx + '%'` (assignation JS classique, autorisée).

**⚠️ Autre piège rencontré (attributs `onXxx=""`)** : un attribut
`onclick=""`/`onerror=""`/... inline est bloqué par un `script-src` strict
même avec les bonnes empreintes de `<script>` — le message d'erreur du
navigateur le précise explicitement ("hashes do not apply to event
handlers... unless the 'unsafe-hashes' keyword is present"). Trouvé sur
`mannequin.html`/`en/mannequin.html` (bouton "Réessayer" du profil, corrigé
en hotfix après coup) et sur `tableau-de-bord.html` (deux `onerror=""`
d'aperçus photo). Correction : retirer l'attribut du gabarit, ajouter un
`addEventListener` (ou une assignation `img.onerror = ...`) juste après
l'injection du HTML dans le DOM — jamais dans le HTML lui-même. Avant de
considérer une page comme migrée : `grep -noE '\son[a-z]+=' fichier.html`
doit être vide (en excluant les faux positifs dans les commentaires).

**⚠️ Piège rencontré sur une page à plusieurs `<style>`** : `style-src`
exige une empreinte par bloc `<style>...</style>` PRIS SÉPARÉMENT — sur
`tableau-de-bord.html`, qui a 11 blocs `<style>` distincts accumulés au fil
des refontes, n'avoir haché QUE le nouveau bloc ajouté a bloqué en silence
les 10 autres (`violatedDirective: style-src-elem` dans
`securitypolicyviolation`, repéré uniquement par test navigateur). Un
fichier avec plusieurs `<style>` doit avoir TOUTES leurs empreintes dans le
meta CSP, pas seulement celle du dernier ajouté. `scripts/verifier-csp.py`
vérifie maintenant aussi les `<style>` (pas seulement les `<script>`)
pour détecter ce cas automatiquement.

**État à ce jour (fin septembre 2026)** — **les 28 pages du site sont
migrées** (plus `'unsafe-inline'` du tout) : toutes les pages FR
(`index.html`, `mannequins.html`, `mentions-legales.html`,
`politique-confidentialite.html`, `services.html`, `actualites.html`,
`candidature.html`, `contact.html`, `evenements.html`, `mannequin.html`,
`partenaires.html`, `selection.html`, `inscription-mannequin.html`,
`espace-mannequin.html`, `tableau-de-bord.html`) + leurs équivalents `en/`
existants (13 pages, `espace-mannequin.html`/`tableau-de-bord.html` n'ont
pas de version anglaise). `espace-mannequin.html` et `tableau-de-bord.html`
ont été migrées séparément et en dernier, une à la fois, avec des tests
dédiés plus poussés (navigateur headless + écoute de l'événement
`securitypolicyviolation` pour repérer précisément quel bloc pose
problème) — ce sont les deux pages les plus riches en JavaScript du site
(respectivement ~80 et ~163 `style=""` inline avant migration, des blocs
`<script>` de plusieurs dizaines de milliers de caractères, et pour
`tableau-de-bord.html` plusieurs générations de scripts "patch" empilées
qui se recouvrent partiellement — toutes ont dû être corrigées, pas
seulement la version qui semble "active").

`vercel.json` garde son `'unsafe-inline'` global par prudence (une page qui
serait ajoutée sans meta CSP dédié doit continuer à fonctionner), mais
n'a plus aucun effet protecteur réel puisque toutes les pages existantes
ont désormais leur propre CSP restrictif qui prime.

Pour les pages avec un formulaire dont le JavaScript génère lui-même du
HTML via `innerHTML`/template literal (aperçus photo, listes filtrées,
etc.) : les `style=""` qui apparaissent DANS ce JavaScript (pas seulement
dans le HTML statique) doivent aussi être remplacés par des classes,
sinon ils sont bloqués en silence exactement comme un `<script>` non
haché — voir le piège déjà rencontré ci-dessus. Chaque page migrée reçoit
ses propres classes utilitaires dans un `<style>` posé dans son
`<head>` (nommées `<prefixe>-1`, `<prefixe>-2`, ... — préfixe court propre
à la page), pour rester page par page et isolé sans gonfler
`css/style.css` de classes à usage unique ; seules les valeurs qui
correspondent exactement à une classe `.u-*` déjà existante sont
réutilisées telles quelles.

## Classes utilitaires CSS (`.u-*`)

Ajoutées au fil du durcissement CSP ci-dessus, pour remplacer les
`style=""` inline sans dupliquer de CSS : `.u-hidden`, `.u-tc`,
`.u-flex-center`, `.u-mt-*` / `.u-mb-*` / `.u-ml-*` / `.u-pt-*` / `.u-pb-*`
/ `.u-py-*` (espacements, suffixe = valeur en rem avec `-` pour la
décimale, ex. `.u-mt-1-5` = `margin-top: 1.5rem`), `.u-maxw-520` /
`.u-maxw-60ch` / `.u-maxw-60ch-texte`, `.u-texte-doux` / `.u-c-texte-doux`
/ `.u-texte-gris`, `.u-border-y-gris`, `.u-cta-row`, `.u-icone-partage` et
variantes `.u-ic-*`. Toutes définies en fin de `css/style.css`, section
"Classes utilitaires". Avant d'ajouter une nouvelle classe utilitaire,
vérifier qu'une existante ne convient pas déjà — l'objectif est d'éviter
la prolifération de variantes quasi identiques.

## Nettoyage de code mort — méthode à respecter

Un audit de nettoyage (fin septembre 2026) a retiré du CSS/JS mort
confirmé (ancien système de menu mobile, ancien header, blocs "Hero
ancienne mise en page"/"Équipe" jamais utilisés, classes isolées jamais
référencées). **Ne jamais supprimer un sélecteur/une fonction en le
supposant inutilisé** — vérifier systématiquement par recherche exhaustive
sur TOUT le repo (`.html` ET `.js`, racine + `en/` + `outils/`), y compris
les classes ajoutées dynamiquement (`classList.add(...)`, `className =
...`) qui n'apparaîtront jamais dans un simple grep sur le HTML statique.

## Fonctionnalités majeures ajoutées récemment (repères pour s'orienter)

- **heic2any retiré (28 septembre 2026)** — ~90 % du journal d'erreurs était
  une « EvalError » : heic2any (conversion des photos HEIC d'iPhone) utilise
  `new Function`, interdit par le CSP (pas de `'unsafe-eval'`, à ne pas
  ajouter). Il plantait à chaque chargement des 12 pages d'envoi de photos,
  sans jamais pouvoir convertir, et pesait 1,3 Mo par page. Remplacé par une
  conversion faite par le navigateur (`window.heic2any` défini dans
  `js/app.js`, même signature) : fonctionne là où le HEIC est lisible
  (Safari iPhone/Mac) ; ailleurs les pages envoient le fichier d'origine,
  comme avant. Le tableau de bord affiche aussi désormais le détail technique
  de chaque erreur (fichier/ligne/adresse), pour diagnostiquer depuis une
  simple capture d'écran.
- **Cases photo du CV et de la compcard remplies automatiquement**
  (28 septembre 2026) : si le mannequin n'a pas choisi sa photo de CV ou
  une photo pour une case de la compcard, la case est complétée avec ses
  photos du Book (photo de profil en premier), sans doublon tant qu'il en
  reste d'autres — `completerEmplacementsPhotos()` / `photosCvCompletees()`
  dans `js/app.js`, utilisés par le CV (HTML + fichier), la compcard
  (fichier FR/EN + aperçu de l'espace mannequin). Le choix du mannequin
  reste prioritaire ; rien n'est écrit en base (c'est un remplissage à
  l'affichage, qui disparaît dès qu'il choisit lui-même).
- **Allègement du site (28 septembre 2026)** — plainte de la propriétaire :
  site très lourd depuis le navigateur intégré de Facebook, photos qui ne
  s'affichent pas. Constats et corrections :
  - `vercel.json` posait `Cache-Control: no-cache, must-revalidate` sur
    TOUT (`/(.*)`), y compris les photos du relais `/book-photos/*` : le
    téléphone ne gardait jamais une photo, chaque visite repassait par le
    relais Vercel → r2.dev. Ajout de règles plus bas dans `headers` (la
    dernière règle correspondante l'emporte) : `/book-photos/*` en cache
    1 an `immutable` (chaque photo a un nom unique horodaté, elle ne change
    jamais) + `CDN-Cache-Control` pour que Vercel la garde aussi ;
    `/assets/*` et `/icons/*` en cache 1 jour. HTML/JS/CSS inchangés
    (toujours revalidés, pour que les mises à jour se voient tout de suite).
  - `assets/logo-header.png` (bandeau de toutes les pages) : 492 Ko → 20 Ko,
    `assets/logo-dark-bg.png` : 840 Ko → 34 Ko (redimensionnés à 600 et
    800 px + palette 256 couleurs, rendu identique ; restent assez grands
    pour la compcard 400 dpi et le CV 300 dpi).
  - Fiche mannequin : couverture en `url_moyenne`, médaillon en
    `url_miniature` au lieu de l'originale.
- **CV téléchargé (PDF/JPEG, `construireCanvasCv()` dans `js/app.js`)** —
  28 septembre 2026 : hauteur exacte (le dessin est fait deux fois, d'abord
  « à blanc » pour mesurer, plus aucune estimation qui laissait un grand
  vide en bas) ; bas de page réorganisé (compétences sur deux colonnes, puis
  portfolio en une rangée de photos, puis « En ligne » : Instagram + lien
  vers la fiche + QR code, cliquables dans le PDF). Le QR code est désormais
  calculé localement (`js/qrcode-generator.js`, copie de qrcode-generator
  1.4.4) : l'ancien appel à api.qrserver.com était bloqué par `connect-src`
  du CSP et le QR disparaissait en silence du fichier.
- **Fiche mannequin publique (`mannequin.html` / `en/mannequin.html`) en
  mise en page « profil » façon Facebook/Instagram** (28 septembre 2026) :
  couverture plein écran cliquable (ouvre la galerie du Book), photo de
  profil en médaillon à gauche qui chevauche le bas de la couverture,
  mensurations en liste aérée à sa droite, boutons « Sélectionner » et
  « Compcard » (un seul bouton → menu PDF / JPEG) juste dessous, puis cartes
  À propos + Contact / Parcours (frise) + Vidéo, sur deux colonnes dès
  900px. Styles : classes `.fiche-*` en fin de `css/style.css`. Le CV reste
  privé (espace mannequin et tableau de bord uniquement).
  2e passe le même jour : boutons dans la typographie de « MENU » (pilules
  fines), barre d'onglets (À propos / Parcours / Photos / Contact, simples
  ancres), et contact officiel déplacé tout en bas, après le Book
  (`#fiche-contact-bas`, rempli en JS) — objectif de la propriétaire : qu'on
  ait l'impression d'être sur la page Facebook du mannequin, sans copier
  Facebook.
- **`evenements.html`** — "Nos Événements", reconstruite fin septembre 2026
  sur exactement la même architecture qu'`actualites.html` (bloc "à la
  une", grille magazine, fiche modale, galerie photo adaptative, éditeur
  plein écran) — voir `js/evenements.js` et la section dédiée plus haut.
- **Refonte visuelle premium de "The Book"** (`mannequins.html`).
- **Éditeur de texte enrichi** (Quill) pour les champs
  commentaire/description des actualités, événements et partenaires — voir
  `creerEditeurRiche()`/`rendreContenuRiche()` dans `js/app.js`, qui gèrent
  aussi la conversion des anciens textes bruts déjà enregistrés.
- **Validation admin à deux facteurs (2FA)**, avec récupération par e-mail,
  pour l'accès à `tableau-de-bord.html`.
- **Refonte de la navigation du tableau de bord** en 3 blocs + menu mobile
  dédié (`.tdb-menu-panel`/`.tdb-menu-toggle`) — voir aussi la section
  verrou de défilement plus haut, ce tiroir en fait partie.
- **Messages groupés : convocation au casting de l'agence (7 octobre 2026)**
  — `js/messages-groupes.js`. Le message « Retenue » d'« Intégrer l'agence »
  est écrit pour WhatsApp (`*gras*`, `_italique_`) avec `{date}`, `{heure}`,
  `{lieu}` remplis par trois cases au-dessus du message (`#mg-infos-rdv`,
  visibles seulement si le message contient ces mots). Date : dimanche
  suivant par défaut ; heure et lieu retenus dans `localStorage`
  (`ma2m_mg_heure`, `ma2m_mg_lieu`). L'e-mail reçoit le même texte passé par
  `pourEmail()` (signes WhatsApp retirés, phrase « Un e-mail de confirmation…
  » retirée). Le suivi « déjà envoyé » tient compte de date/heure/lieu : une
  nouvelle date = un nouvel envoi possible pour tout le monde.
  **Texte unique** dans `js/messages-candidats.js` (ex-`convocation-agence.js`) (`CONVOCATION_AGENCE`,
  `dimancheSuivantISO`, `dateLongueFr`, `infosRdvMemorisees`/`memoriserInfosRdv`,
  `sansPhraseEmail`, `messagePourEmail`) : utilisé aussi par la fiche d'une
  personne (« Écrire sur WhatsApp » → Convocation, candidat(e)s « agence »
  seulement ; casting précis et inscriptions gardent l'ancienne convocation).
  La fiche propose les mêmes date/heure/lieu et a un bouton « ✉️ Envoyer aussi
  par e-mail ». Sans adresse e-mail, la phrase « Un e-mail de confirmation… »
  est retirée du WhatsApp (fiche et messages groupés).
  **Premiers messages** (changement de statut d'une candidature sur la fiche,
  `MODELES_NOTIFICATION.casting` dans `tableau-de-bord.html`) : réécrits le
  07/10/2026 (en étude, en attente, retenue, refusée) au même format WhatsApp ;
  l'e-mail (automatique et bouton) passe par `messagePourEmail`.
  **Seconds messages** (Messages groupés, 07/10/2026) : casting précis retenu =
  `CONVOCATION_CASTING` (même cases date/heure/lieu, même `DRESS_CODE` que
  l'agence ; aussi sur la fiche) ; nouvelle / en étude / en attente = relances
  (`messageCandidature`). « Refusée » et « annulée » ne sont plus proposées
  (`SANS_SECOND_MESSAGE`) : pas de second message après un refus.
  **Tous les messages, seul OU en groupe (07/10/2026)** : catalogue
  `MESSAGES_CANDIDATS` dans `js/messages-candidats.js` (1er message de chaque
  statut, relances, convocation, rappel). La fiche (« Écrire sur WhatsApp »,
  valeurs `c:<clé>`) et Messages groupés (case « Quel message ? » `#mg-type`)
  proposent exactement les mêmes textes ; `personnaliserMessage()` les remplit.
  Les premiers messages du changement de statut (`MODELES_NOTIFICATION.casting`)
  viennent aussi du catalogue. « Refusée » revient dans Messages groupés avec son
  seul 1er message (inscriptions : « annulée » toujours exclue).
- **L'e-mail partout + contacts du parent (07/10/2026, Extension 129)** —
  formulaire d'inscription : e-mail obligatoire (`ins-email`, passé par
  `api/code-protege.js` → `p_email`), téléphone renommé « WhatsApp ». Les trois
  formulaires (FR/EN) : « WhatsApp du parent » + `parent_email` (obligatoires
  pour un mineur). Espace mannequin : bloc « Parent ou tuteur » pour une
  mineure, enregistré dans la table **`contacts_parents`** (une ligne par
  mannequin, RLS : la mannequin ne voit que la sienne, l'agence tout) — et non
  dans `model_profiles`, dont les droits colonne par colonne ne cachent rien aux
  comptes connectés (ils ont la lecture de toute la table). ⚠️ Mettre en ligne
  APRÈS l'Extension 129 : sinon la candidature d'un mineur (colonne
  `parent_email` absente) et toute inscription (fonction à 12 paramètres
  absente) échouent.
- **Téléphone / e-mail des mannequins verrouillés (07/10/2026, Extension 130)** —
  le rôle `authenticated` n'a plus la lecture de TOUTE la table `model_profiles`,
  seulement de toutes les colonnes sauf `phone` et `contact_email` (avant, un
  compte connecté pouvait les lire pour toutes les fiches publiées). Conséquences
  pour le code : jamais de `select()` / `select('*')` sur `model_profiles` côté
  navigateur (toujours nommer les colonnes) ; ⚠️ toute NOUVELLE colonne doit être
  ouverte : `grant select (col) on model_profiles to authenticated;` (et `to anon`
  si publique), sinon les pages qui la lisent échouent.
- **Toutes les informations personnelles verrouillées (07/10/2026, Extension 131)** —
  date et lieu de naissance, nationalité, quartier, établissement, commentaire de
  refus : plus lisibles directement par un compte connecté. La mannequin (sa fiche)
  et l'agence les obtiennent par `profils_prives(ids)` ; côté code, toujours lire
  `model_profiles` avec `sansChampsPrives('…')` puis `completerProfilsPrives(lignes)`
  (`js/app.js`, `CHAMPS_PRIVES_PROFIL`). Tant que l'extension n'est pas exécutée,
  `completerProfilsPrives` relit ces champs directement (pas de panne).
- **Messages : le 1er message n'est plus dans les listes (07/10/2026)** — il part
  tout seul au changement de statut (`premier: true` dans `MESSAGES_CANDIDATS`) ;
  « Message tout prêt » (fiche) et « Quel message ? » (groupés) ne proposent que les
  messages suivants (relances, convocation, rappel, libre). « Refusée » : rien.
  L'accusé de réception « Nouvelle » a été retiré (07/10/2026) ; Messages groupés
  ne montre que les statuts qui ont un message à envoyer. Libellés sans tiret long
  (demande de la propriétaire : pas de « traces d'IA » dans les textes).
- **Mineurs : les messages partent vers le parent (07/10/2026)** — `contactsEnvoi(d)`
  (`js/messages-candidats.js`) : moins de 18 ans + contacts du parent ⇒ WhatsApp et
  e-mail du parent, texte « parent » du catalogue (`parent:` sur chaque message,
  `messageParent`, repère `{parent}` = `salutationParent(parent_nom)`). La civilité
  (Madame / Monsieur / Mademoiselle) est choisie dans les formulaires et l'Espace
  mannequin et rangée DEVANT le nom dans `parent_nom` (« Madame Kouassi Marie ») ;
  sans civilité : « Madame, Monsieur Kouassi Marie ». Messages groupés : case
  « Version pour les parents (mineurs) » (`#mg-message-parent`), visible seulement si
  la liste contient un mineur joint par son parent. Fiche : `contactsFiche()`.
  Inscriptions : même chose (07/10/2026).
- **Civilité et inscriptions dans le catalogue (07/10/2026)** — `{prénom}` devient
  « Mademoiselle / Monsieur + nom complet » selon le genre (`nomAvecCivilite`). Le
  catalogue `MESSAGES_CANDIDATS` a une `source` : 'casting' ou 'inscription'
  (1ers messages vérification / validée / refusée, relances paiement / vérification,
  convocation à la première formation `CONVOCATION_FORMATION`, versions parent).
  Fiche et Messages groupés les proposent pour les deux ; les anciens textes
  d'inscription en dur ont été retirés.
- **Civilité choisie par la candidate (07/10/2026, Extension 132)** — case
  « Civilité » (Madame / Mademoiselle) visible quand le genre est « Femme » dans
  les 6 formulaires ; « Monsieur » d'office pour un homme. Colonne `civilite`
  (candidatures et inscriptions, `p_civilite` dans `soumettre_inscription_mannequin`).
  `nomAvecCivilite` l'utilise en priorité. ⚠️ Mettre en ligne APRÈS l'Extension 132.
  Civilité partout (même jour) : formulaire de contact, demande des recruteurs
  (`selection.html`) et commande de la boutique → civilité rangée DEVANT le nom
  (« Madame Kouassi Marie »), sans colonne ; Espace mannequin → colonne
  `model_profiles.civilite` (ouverte en lecture à `authenticated`), lue et
  enregistrée à part (rien ne bloque si la colonne manque).

## Diagnostic sécurité du 28 septembre 2026 (nuit)

Revue complète de la sécurité et des connexions, à la demande de la
propriétaire, faite pendant que le site tournait normalement (lecture et
vérification uniquement, aucune modification risquée). Rapport complet :
https://claude.ai/artifact/6VhrViMnZ8cRxJvsnnrNtD

**Résumé** : fondations déjà solides — RLS activé sur les 36 tables sans
exception, les 43 fonctions `SECURITY DEFINER` ont `set search_path`
(protection contre le détournement de chemin de recherche), aucun secret
dans le code, aucun lien mort, endpoints d'administration (créer admin,
supprimer mannequin) correctement vérifiés côté serveur.

Deux points mineurs relevés sur le tout nouveau système de cœurs
(Extension 93 de la même nuit) ont été corrigés dans la foulée
(Extension 95) : limite anti-spam par visiteur (réutilise
`limiter_soumissions_publiques`, Extension 75) et cœurs désormais
réservés aux profils publiés.

Recommandations restantes (aucune urgente) : confirmer Resend par un
envoi réel, envisager une vérification plus poussée du contenu des
fichiers uploadés (limite déjà documentée dans `SECURITY.md`), faire
tourner Mozilla Observatory / SSL Labs pour un second avis extérieur.

## Audit complet du 28 septembre 2026 (soir) — demandé par la propriétaire

Revue de bout en bout (analyse statique de tout le code + chargement de chaque
page FR/EN en navigateur réel, mobile et ordinateur, avec base simulée — vide,
absente, puis remplie de fausses données contenant du code malveillant pour
vérifier qu'aucun texte n'est jamais exécuté). Corrigé :

- **Faille d'envoi de fichiers** (`api/r2-presigner.js`, `api/r2-site-images.js`) :
  le type de fichier n'était pas vérifié. Un compte mannequin pouvait envoyer un
  fichier HTML/SVG « déguisé » en photo, servi ensuite depuis le domaine du site
  (relais `/book-photos`) → exécution de code possible, vol de session. Désormais
  seules les vraies images sont acceptées (JPEG, PNG, WebP, GIF, HEIC, AVIF), les
  remontées de dossier (`..`) sont refusées, et `vercel.json` sert tout
  `/book-photos/*` avec un CSP `sandbox` (aucun code ne peut s'y exécuter, même
  si un mauvais fichier y était déjà). Conséquence : un logo partenaire en SVG est
  désormais refusé à l'envoi (message clair) — utiliser PNG.
- **Comptage des visites** (`js/app.js`) : toutes les fiches mannequin
  partageaient la même clé de session → seule la première fiche vue était
  comptée, le classement « Top 10 » était faussé. Clé désormais par fiche.
- **Page « nouveau mot de passe »** : formulaire affiché trop tôt (attribut
  `style="display:none"` bloqué en silence par le CSP) → règle déplacée dans
  `css/style.css`.
- **espace-mannequin-ancien.html** (filet de secours) : entièrement cassé
  (constantes redéclarées, déjà fournies par `js/app.js`) → réparé ; heic2any
  retiré aussi.
- Bouton « Sélectionner » : ne plante plus si le stockage du navigateur est
  indisponible. Liens Instagram de l'accueil limités à `https://`.
- Surveillance : ignore les `<img src="">` en attente et les services d'audience
  bloqués par les bloqueurs de pub (ipify, Google Analytics) — sinon bruit inutile.
- `robots.txt` : chemins sans `.html` (le site utilise `cleanUrls`).
- **Suppressions dans le bon ordre** (photo du Book côté mannequin et admin,
  photo de dossier, actualité, événement, partenaire — FR/EN) : la fiche en base
  est supprimée d'abord, les fichiers ensuite seulement si la base a accepté.
  Avant, les fichiers partaient en premier et l'erreur de base était ignorée →
  élément toujours listé mais image cassée. En cas d'échec : message clair.
- Types `image/jpg` et `image/pjpeg` (certains Android) acceptés par les `/api`.
- **espace-mannequin-ancien.html supprimé** (même soir, sur conseil de l'assistant
  et accord de la propriétaire) : doublon inutilisé du nouvel espace, encore basé
  sur Supabase Storage, et une page de connexion de plus à protéger. Redirection
  permanente vers `/espace-mannequin` dans `vercel.json`. Récupérable à tout
  moment dans l'historique git si besoin. Les mentions qui restent dans les
  commentaires du code sont historiques.
- **Aucun flux photo vers Supabase** (règle de la propriétaire, restriction
  Supabase du 15 octobre 2026) : `espace-mannequin-ancien.html` envoyait encore
  les photos vers Supabase Storage → envoi et suppression de photos désactivés sur
  cette page de secours (message renvoyant vers le nouvel espace). Restent
  seulement, côté tableau de bord, des suppressions (libèrent de la place, sans
  bande passante) et l'affichage des très anciennes photos de candidatures d'avant
  Google Drive (URL signées, uniquement à l'ouverture de ces vieux dossiers).
- Outils internes (`outils/`) : logos introuvables (mauvais chemin) corrigés.

**Recommandation non appliquée (demande une décision + du SQL)** : le code de
validation admin (2ᵉ facteur) n'est vérifié que dans le navigateur
(`sessionStorage`). Quelqu'un qui aurait le mot de passe d'un admin pourrait
appeler directement Supabase et les `/api` sans le code. Le rendre vraiment
obligatoire suppose de le vérifier côté base (RLS) et côté `/api` — chantier à
part, à préparer avec soin pour ne pas bloquer l'accès de la propriétaire.

### Vérification espace mannequin / envoi de photos (28 septembre 2026, suite)

Demande de la propriétaire (« les mannequins disent que télécharger des images
c'est compliqué »). Simulation complète en navigateur (session simulée, envoi réel
jusqu'à `/api/r2-presigner` + PUT + insertion en base) sur iPhone SE, iPhone 12,
Galaxy S9+, iPad et ordinateur — NB : moteur Chromium uniquement (Safari/WebKit
indisponible dans l'environnement de l'assistant), d'où en plus une vérification
statique de compatibilité iOS. Corrigé :
- `crypto.randomUUID` (iOS ≥ 15.4 seulement) utilisé par candidature, sélection,
  actualités/événements/partenaires : équivalent ajouté en tête de `js/app.js`
  pour les iPhone plus anciens (l'envoi plantait sans message).
- `??` dans `espace-mannequin.html` (iOS ≥ 13.4) : remplacé — sur un iPhone plus
  ancien, tout le script de l'espace mannequin ne se chargeait pas.
- Photos lourdes non-JPEG (captures PNG, WebP > 900 Ko) désormais compressées en
  JPEG avant envoi (avant : envoyées telles quelles, parfois 10-20 Mo).
- Envoi de plusieurs photos : message « Envoi de la photo 2 sur 5… » puis bilan.
- Coupure réseau : message en français au lieu de « Failed to fetch » /
  « Load failed ».
Résultat : 0 appel au stockage Supabase, 3 versions par photo vers R2, fiche en
base ; Book, fiche mannequin FR/EN et accueil : toutes les images chargées sur les
5 appareils, sans erreur ni débordement.

### Journal d'erreurs du 28 septembre 2026 (soir) — analyse et corrections

- **Sentry ne fonctionnait pas** : le chargeur (`js-de.sentry-cdn.com`) télécharge
  ensuite le SDK complet depuis `browser.sentry-cdn.com`, absent du CSP → bloqué
  partout, Sentry n'a jamais rien enregistré. Ajouté à `script-src` (vercel.json +
  meta CSP des 29 pages) et à `connect-src`.
- Navigateurs intégrés Instagram/Facebook : ils injectent leur propre code
  (`iabjs://…`, « Java object is gone ») et re-téléchargent par `fetch` les
  scripts/polices de la page → faux signalements. `connect-src` autorise
  désormais `cdn.jsdelivr.net`, `fonts.googleapis.com`, `fonts.gstatic.com` ;
  `js/surveillance.js` ignore les erreurs de code étranger (`codeEtranger()`) et
  les réponses « opaques » (statut 0, ex. Google Analytics).
- Aucune erreur du journal ne venait d'une page du site ni d'une photo non
  affichée (y compris depuis Facebook).


## 🔗 Aperçu des liens partagés + boutons Partager (29 septembre 2026)

- Ouvrir une actualité ou un événement met son adresse précise dans le navigateur
  (`?actu=ID` / `?evenement=ID`), et la fiche propose **Partager** (téléphone),
  **WhatsApp** et **Copier le lien** (`window.ficheOuverte` / `window.ficheFermee`
  dans `js/app.js`, appelés par `js/actualites.js`, `js/evenements.js` et les
  pages anglaises).
- `middleware.js` (Routing Middleware Vercel) : **seuls les robots d'aperçu**
  (WhatsApp, Facebook, Telegram, X, LinkedIn…) reçoivent une petite page avec les
  balises `og:` de la fiche (titre, texte, photo). Les visiteurs ne sont jamais
  concernés ; au moindre problème, le robot reçoit la page normale.
- La photo d'aperçu passe par l'optimiseur d'images de Vercel
  (`/_vercel/image?...&w=1080`, réglé par la clé `images` de `vercel.json`) :
  WhatsApp n'affiche pas les photos trop lourdes.
- Ne pas ajouter les navigateurs intégrés des applis (Instagram, « FBAN »,
  Snapchat, LINE…) à la liste des robots : ce sont de vraies personnes.

## 🛍️ Marketplace — Boutique MA2M (29 septembre 2026 — construite, fermée au public)

- **Cahier des charges** validé par la propriétaire (boutique de l'agence, paiement
  Wave / Orange Money / MTN avec référence, livraison à domicile).
- **Base de données** : Extension 98 (`supabase-extension.sql`), lancée dans Supabase
  le 29/09. Tables `boutique_*`, prix calculés par la base, stock verrouillé,
  factures numérotées sans trou, annulation automatique des commandes non payées.
  Testée sur PostgreSQL 16 avant envoi (y compris l'achat simultané du dernier article).
- **FERMÉE au public** tant que `boutique_reglages.ouverte = false` : les règles RLS
  ne laissent rien lire à un non-admin ; les pages `marketplace/` affichent alors
  « Page introuvable ». Ne PAS passer `ouverte` à true avant la fin de la construction,
  la relecture des CGV et l'accord de la propriétaire.
- **Nom retenu : « La Maison MA2M ».** Règle de la propriétaire : la boutique réutilise les composants du site officiel (eyebrow, titres capitales + point rouge, .btn, .filtre-btn, .form-champ, .fil-ariane, .vedette-fullbleed, .btn-mini-admin) et des textes naturels — pas d’interface ni de phrases « génériques IA ».
- **Pages** : `marketplace/index.html` (vitrine), `produit.html?p=<slug>` (fiche),
  `gestion.html` (tableau de bord de la boutique : exige un admin connecté ET le code
  de validation saisi dans cet onglet). Code : `js/marketplace-commun.js` (accès,
  prix, panier), `js/marketplace-vitrine.js`, `js/marketplace-gestion.js`, styles
  `css/marketplace.css` (préfixe `mp-` / `mpg-`, aucun effet sur le reste du site).
  Aucun script en ligne : CSP stricte sans empreinte à maintenir.
- **Photos produits** : Cloudflare R2, dossier `site/boutique/<produit>/`, catégorie
  `boutique` ajoutée à `api/r2-site-images.js`. Allégées dans le navigateur avant
  envoi (1800 px + miniature 640 px). Jamais de photo sur Supabase.
- **Lien « Marketplace »** (js/menu.js) : visible seulement pour un admin connecté ;
  dans la barre du haut sur ordinateur/tablette, en tête du menu sur téléphone (sur
  téléphone, un 4e bouton écrasait le logo).
- **Direction artistique (29/09, version « affiche »)** : ouverture reprise de
  l'affiche FORM choisie par la propriétaire (nuit laquée, filets de lumière, grand
  « M A 2 M » espacé, trait, accroche, ornement trait-point-trait), **rouge et noir
  uniquement — aucun doré** (`--or` est redéfini en rouge dans `.mp-corps`).
  **Tous les boutons** ont la forme ronde des boutons de l'en-tête (EN / Admin /
  Marketplace). Polices de la boutique : Bodoni Moda (titres) + Tenor Sans (textes).
- **Adresses absolues partout** (`/marketplace/gestion`, `/css/…`) : avec les
  adresses propres de Vercel, `/marketplace` sans « / » final cassait les liens
  relatifs (page 404 signalée le 29/09). Pages générées par un script (même
  en-tête, barre, panier, pied) : garder cette règle en cas d'ajout.
- **Trois univers** (colonne `type` des produits) : Articles (`physique`, livrés),
  Billets (`billet` : date, lieu, « stock » = places ; un billet à code + QR par
  place, émis à la validation du paiement), Services (`service` : modalités,
  rendez-vous après paiement). Vitrine : section « Trois portes », puis filtres
  univers → catégories.
- **Parcours client complet** : `commande.html` (coordonnées, zone de livraison
  seulement s'il y a un article, CGV obligatoires) → `suivi.html?n=&j=` (paiement :
  numéro Wave/OM/MTN + saisie de la référence ; puis étapes, livreur, billets QR,
  facture) → `facture.html?n=&j=` (imprimable / PDF, numéro F-AAAA-NNNNN). Suivi
  aussi par numéro + téléphone. `cgv.html` = **projet à faire valider par un juriste**.
- **Gestion** : onglet Commandes (« À vérifier » en tête ; confirmer / refuser le
  paiement, préparer, remettre au livreur, terminer, rembourser ; WhatsApp client ;
  historique), onglet Billets (contrôle à l'entrée ; le QR ouvre
  `/marketplace/gestion?billet=CODE`, un billet ne sert qu'une fois), Réglages
  (identité légale du vendeur imprimée sur les factures : RCCM, NCC, mention fiscale
  à valider avec le comptable).
- **Base** : Extension 99 (colonnes événement/service, `type_produit` des lignes,
  table `boutique_billets`, fonctions `boutique_emettre_billets`,
  `boutique_controler_billet`, suivi enrichi, « payée → terminée » pour billets et
  services). Testée sur PostgreSQL 16 (installée deux fois, billets sans doublon,
  refus d'un événement passé, contrôle réservé aux admins).
- **Rayons** (Extension 100) : chaque catégorie appartient à une porte
  (`boutique_categories.univers`). Rayons de départ : Articles (Vêtements,
  Accessoires, Objets de l'agence), Billets (Défilés, Galas et soirées, Castings,
  Ateliers et masterclass), Services (Shooting photo, Formation privée, Coaching et
  accompagnement, Autres services). Tous visibles dans la boutique, « bientôt »
  quand ils sont vides ; l'éditeur de produit ne propose que les rayons de la porte
  choisie.
- **Bandeau défilant** (Extension 101) : message réglable dans Gestion → Réglages
  (`bandeau_texte`, `bandeau_actif`) ; désactivé ou vide = texte habituel.

## 🧭 Confort de navigation et cookies (29 septembre 2026)

Liste de la propriétaire, triée avec elle : ajouté ce qui manquait et avait du sens.
- **Bandeau cookies** (`js/analytics-config.js`) : Google Analytics en « mode
  consentement » — refusé par défaut, accordé seulement après « Accepter »
  (`localStorage.ma2m_cookies` = oui / non). Bouton « Modifier mon choix » sur la
  page Confidentialité (`[data-cookies-modifier]`), dont le paragraphe Cookies a été
  corrigé (il disait à tort « aucun traceur tiers »).
- **`js/confort.js`** (chargé après app.js sur toutes les pages, et sur
  reinitialiser-mot-de-passe) : œil sur chaque champ mot de passe (y compris ajoutés
  plus tard), bouton « retour en haut » (coin droit, rehaussé au-dessus de « Ma
  sélection »), lien « Aller au contenu » visible seulement au clavier.
- **Liens partagés marqués (UTM)** : actualités / événements partagés par WhatsApp,
  lien copié ou partage du téléphone → `utm_source`, `utm_medium=partage`,
  `utm_campaign=actualite|evenement` (sans effet sur les aperçus, middleware.js).
- **Date de dernière mise à jour** en bas des mentions légales et de la
  confidentialité (FR + EN) — à changer à chaque modification de ces pages.
- Écartés avec la propriétaire : mode sombre (le site est noir), barre de progression,
  bouton copier sur les textes, recherche globale ; FAQ en attente de ses questions.

## ⚖️ Conformité et sécurité (30 septembre 2026)

Audit à partir d'une liste générale fournie par la propriétaire (beaucoup de points
déjà en place ou sans objet : pas d'IA, pas de connexion Google, pas de paiement
par carte). Corrigé :
- **Case d'accord obligatoire** (`.form-consentement`, `required`) sur les formulaires
  d'inscription, de contact et de sélection (FR + EN) ; la candidature l'avait déjà.
- **Plus d'appel à ipify** : l'adresse IP des visiteurs n'est plus envoyée à un tiers.
  `empreinteVisiteur()` (js/app.js) = identifiant aléatoire, gardé dans le navigateur
  seulement si les cookies de mesure sont acceptés, sinon pour la visite en cours.
  `api.ipify.org` retiré du CSP (vercel.json).
- **Prestataires déclarés** dans la politique de confidentialité (#prestataires).
- **jsDelivr retiré** de tous les CSP : plus aucun code chargé depuis ce CDN (jsPDF de
  en/mannequin.html passé en copie locale, empreinte CSP mise à jour).
- **Accessibilité** : audit axe-core (WCAG 2 A/AA) sur toutes les pages — seuls défauts :
  étiquettes non reliées à leur champ (connexion admin, espace mannequin, codes du
  tableau de bord) → corrigées. Contrastes et textes alternatifs : conformes.
- Déjà en place : limite anti-spam des formulaires publics
  (`limiter_soumissions_publiques`), code de validation admin vérifié par la base avec
  limite de tentatives, aucune redirection ouverte.
- **Reste** : documents légaux de l'entreprise (CGU, page cookies, remboursement des
  droits d'inscription) — en attente des documents de la propriétaire (rappel le 04/10).
  Le « code validé » de l'administration n'est gardé que dans l'onglet (les règles de
  la base ne le vérifient pas) : pour une vraie double authentification, activer le MFA
  de Supabase Auth.

## 💾 Sauvegardes de la base (30 septembre 2026)

Supabase est en offre **gratuite** (choix de la propriétaire) : aucune sauvegarde
fournie. D'où `.github/workflows/sauvegarde-base.yml` + `scripts/sauvegarde-base.sh` :
- chaque **dimanche à 3 h UTC** (et à la demande : onglet Actions → « Run workflow »),
  copie du schéma `public` (structure + données + règles RLS) et de `auth.users`
  (données), compressée puis **chiffrée AES-256** (gpg) avec la phrase secrète de la
  propriétaire ; gardée **90 jours** en « Artifact » de l'exécution ;
- secrets GitHub requis : `SUPABASE_DB_PASSWORD` (mot de passe de la base seul — le serveur « Session pooler » est fixé dans le script ; plus simple et sans risque de caractère spécial) ou, à défaut, `SUPABASE_DB_URL` (adresse « Session pooler » de Supabase →
  bouton Connect, mot de passe compris ; les machines GitHub n'ont pas d'IPv6, la
  connexion directe ne marcherait pas) et `BACKUP_PASSPHRASE` ;
- échec (secret faux, base injoignable, fichier < 2 Ko) → e-mail automatique de GitHub.
- **Restauration testée** le 30/09 sur une base locale : données et 16 règles RLS
  identiques. Procédure :
  `gpg --decrypt ma2m-base-AAAA-MM-JJ.sql.gz.gpg | gunzip | psql "<base vide>" -v ON_ERROR_STOP=1`
  (la base cible doit déjà avoir les schémas Supabase `auth`, `storage` — c'est le cas
  d'un nouveau projet Supabase).
- Les photos ne sont pas dans la base (Cloudflare R2).

## 🔎 Visite complète du site (30 septembre 2026, nuit)

Visite de toutes les pages publiques (FR/EN) sur iPhone, Android, tablette et ordinateur,
avec gestes réels (menu, langue, filtres du Book, sélection, visionneuse, compcard,
fiches) et formulaires remplis jusqu'au bout — **sans aucune écriture** : toutes les
écritures (base, Drive, EmailJS, compteurs de visites, statistiques) étaient interceptées.

- **Formulaires publics et afflux** : la base limite les envois (anti-robots). Les
  formulaires candidature / contact / sélection passent par `insererAvecPatience()`
  (`js/app.js`) : un envoi refusé pour cette seule raison est retenté 3 fois (15, 25,
  35 s) avec un compte à rebours, au lieu d'afficher « Erreur lors de l'envoi ».
  **Extension 102** (à lancer dans Supabase) relève les plafonds : candidatures 60/min
  pour le site et 6/min par connexion ; contact et recruteurs 30/min et 3/min.
- **Charge (lecture seule, site réel)** : une visite de 6 pages = 24 petites lectures
  (≈ 50 Ko). Jusqu'à 50 visiteurs arrivant à la même seconde : tout fonctionne (réponses
  de la base 1 à 4 s). Au-delà, la machine de test elle-même saturait (test témoin sur un
  simple fichier du site) : pas de mesure fiable possible depuis l'environnement de test.
- **Accueil** : les photos des 6 médaillons arrivent en une seule demande groupée
  (`photos_couverture_mannequins`, comme le Book) au lieu de 6 demandes successives.
- **Adresse /en** : Vercel transforme `/en/index.html` en `/en` ; les liens relatifs de
  l'accueil anglais menaient alors aux pages françaises. `js/adresse-en.js` remet la
  barre finale (`history.replaceState`, sans rechargement).
- **Sauts d'affichage corrigés** : Partenaires, Ma sélection (`js/selection-etat.js`),
  The Book (largeur des cartes fixée avant l'arrivée des photos).
- **Outils** : empreintes CSP à recalculer après toute retouche d'un script inline
  (`scripts/verifier-csp.py` pour vérifier).

## 📌 Rappels et suivis (mis à jour le 30 septembre 2026)

Liste de tout ce qui reste à faire ou à surveiller, pour la propriétaire et pour Claude.

**Chantiers « zéro critique » décidés le 06/10/2026 (dans cet ordre, une mise en ligne par chantier)**
1. **Essais automatiques à chaque modification** : ranger les essais Playwright (sans
   écriture réelle) dans le dépôt et les faire tourner par GitHub Actions sur chaque
   pull request, avec `node --check` et `scripts/verifier-csp.py` (déjà
   `.github/workflows/verifier-csp.yml`) ; la fusion est refusée si un essai échoue.
   Programmé : nuit du 7 au 8 octobre, 1 h.
2. ~~Sauvegarde des photos des mannequins~~ : FAIT le 06/10/2026 au soir, sur Google
   Drive (voir « Sauvegarde des photos des mannequins sur Google Drive » plus bas).
3. **Pages HTML en double** (paires FR/EN, en-têtes et pieds de page recopiés) : environ
   5 000 lignes à mettre en commun.
4. Un jour : relecture complète par un développeur humain.

**Rappels programmés**
- **Dimanche 4 octobre 2026** : documents légaux (CGU, page cookies, politique de
  remboursement dont les 45 000 FCFA d'inscription, relecture des CGV de la boutique,
  infos vendeur, mention fiscale) — dès que la propriétaire a les documents de la société.
- **Lundi 5 octobre 2026, puis chaque lundi à 6 h 47 (Abidjan)** : visite automatique du
  site sur 4 appareils, rapport par notification et e-mail. La visite signale ; les
  corrections se font ensuite dans une conversation.
- **Jeudi 8 octobre 2026** : vérifier la consommation Supabase du nouveau mois
  (https://supabase.com/dashboard/org/_/usage) — « Cached Egress » était à 294 % sur le
  mois 6 sept.–6 oct. (photos servies par Supabase avant leur passage chez Cloudflare),
  restriction annoncée au 15 octobre si le dépassement continuait.

**À faire par la propriétaire**
- Corriger dans le tableau de bord les fautes de ses propres textes : « Afik » →
  « Afrik » (actualité Afrik Fashion Week) ; titres « FASHION WEEKS », « FOLIES DE MODE
  14 » ; « 15hrs » → « 15 h » (bandeau, casting Newface) ; « AFRICA IN RHYTHM » et
  NOOM/Noum ; « Les belles créations » ; « Créations signées GILLES TOURÉ » ; partenaire
  « GILLES TOURÉ » ; fiche Cha Kane (un « 1 » isolé et des `` à la fin).
- Alerte de disponibilité du site (UptimeRobot) et droits sur les photos (audit de conformité).
- Supprimer le secret GitHub devenu inutile SUPABASE_DB_URL (facultatif).

**Prochaines étapes techniques**
- ✅ **Tableau de bord (30/09)** : menu limité au bloc choisi (BLOC 1/2/3), page gardée
  dans l'adresse (#…) au rechargement, boutons « touche de clavier » (css/tableau-boutons.css),
  avatar « MA » retiré, cloche 🔔 → page « À traiter ».
- ⚠️ **Limite de publication Vercel (offre gratuite, 100 publications / 24 h)** : chaque
  demande de fusion compte DEUX publications (aperçu + mise en ligne). Les jours de gros
  travaux, regrouper les changements pour ne pas atteindre la limite (atteinte le 30/09).
- ✅ **Vidéo de candidature envoyée en morceaux de 4 Mo** (30/09, programme Google
  version 7, autorisation « service externe » donnée) : une vidéo de 20 Mo d'un seul bloc
  faisait échouer le programme (2 et 8 Mo passaient). Essai réel de 20 Mo réussi.
- ✅ **Numéro de l'agence : +225 05 45 65 66 87** (corrigé partout le 30/09 ; l'ancien
  « 68 87 » était faux).
- ✅ **Nouveau formulaire de candidature — EN LIGNE le 30/09** (Extension 104 exécutée,
  programme Google remplacé par scripts/apps-script-photos-drive.gs → version 6, même
  adresse ; si le programme est un jour modifié, repartir de cette copie) :
  - « Intégrer l'agence » : première question « Avez-vous déjà été mannequin ? » Oui / Non.
  - **Non (débutant·e)** — tout obligatoire : nom, e-mail, WhatsApp, date de naissance,
    genre, résidence (ville ; commune si Abidjan ; quartier), niveau d'études, taille
    (blocage 1,75 m F / 1,85 m H déjà en place), poids, taille de vêtements (liste),
    **3 photos** minimum, **vidéo de présentation** (1 minute maximum depuis le 30/09, 60 Mo).
  - **Oui (déjà mannequin)** et **tout casting précis** — tout obligatoire : le formulaire
    complet (taille, poids, pointure, poitrine, tour de taille, hanches, taille de
    vêtements), résidence complète, niveau d'études, **4 photos** minimum, vidéo.
  - Niveau d'études en trois listes : Primaire (CP1 → CM2), Secondaire (6e → Terminale),
    Supérieur (BTS, Licence 1-3, Master 1-2, Doctorat, Autre) ; plus « Je ne suis plus à
    l'école » (dernier niveau atteint) et « Jamais scolarisé(e) ».
  - Tableau de bord : « Débutant·e » / « Déjà mannequin », niveau d'études, quartier,
    lien vers la vidéo. Vidéos rangées dans le Google Drive (jamais dans Supabase).
- Envoi d'e-mails : passer à un service gratuit à 300 e-mails/jour (EmailJS actuel :
  200/mois) — création d'un compte par la propriétaire, guidée pas à pas.
- FAQ du site : quand la propriétaire aura envoyé ses questions.
- Plus tard : vraie double authentification admin ; détection « page figée » sur iPhone.

**Liens de consommation**
- Vercel : https://vercel.com/ma-2-m/~/usage (au 30/09 : 3 % de la bande passante)
- Supabase : https://supabase.com/dashboard/org/_/usage
- Cloudflare (photos) : https://dash.cloudflare.com/?to=/:account/r2/overview (4 % du gratuit)

**Accès de Claude (réglés le 30/09)** : lecture des pages du site et des données
publiques de la base, comme un visiteur. Pas d'accès au tableau de bord, aux données
privées ni aux écrans de consommation (connexion de la propriétaire nécessaire).

## Vidéos tutoriels (30/09/2026)

Trois vidéos de démonstration (présentation du site, comment postuler, inscription à
l'Espace mannequin) ont été filmées en format téléphone, sans rien écrire dans la base :
toutes les écritures sont simulées pendant l'enregistrement.

## Vidéo de candidature allégée, jauges et aperçu (30/09/2026)

- `js/video-allegee.js` : avant l'envoi, l'appareil du candidat réduit sa vidéo en 720p,
  30 images/s, ~1,8 Mbit/s (outil libre Mediabunny, licence MPL-2.0, copié dans
  `js/vendor/mediabunny-1.61.0.min.js`, chargé seulement quand une vidéo est choisie).
  Aucun service extérieur. Si l'appareil ne sait pas le faire, la vidéo d'origine part
  telle quelle (60 Mo maximum, comme avant).
- Formulaire FR/EN : jauges « Photos » et « Vidéo » qui se remplissent pendant l'envoi,
  image d'aperçu de la vidéo, photos agrandies au toucher (`css/jauges-envoi.css`).

## 🤖 Tri des photos par IA, revue des books, adresses lisibles (05–06/10/2026)

> **Retiré le 07/10/2026** (décision de la propriétaire) : `api/trier-photo.js` et
> `api/_revue-book.js` sont supprimés, plus aucun appel à l'IA. Les deux premiers points
> ci-dessous ne sont plus qu'un historique ; la table `revues_book` et les colonnes `tri_*`
> restent en base sans être utilisées (sauf `tri_statut = 'ecartee'`, toujours filtré).
> Section du tableau de bord remplacée par « Photos mises de côté »
> (`js/photos-mises-de-cote.js`) : remettre / garder / supprimer d'un clic, avec confirmation.

- **Tri à l'envoi** (`api/trier-photo.js`, Claude Opus 5.5, clé `ANTHROPIC_API_KEY`
  sur Vercel, crédit prépayé Anthropic) : chaque nouvelle photo est classée `book`
  ou `digital` (rubrique « Digitals & Lifestyle » de la fiche) ; une photo
  clairement inutilisable (certitude ≥ 0,8) est supprimée ; en cas de doute
  `a_verifier`. Colonnes `tri_*` de `model_photos` (Extension 116).
- **Revue des books** (`api/_revue-book.js`, appelée par `api/trier-photo.js` avec
  `action: 'revue'` — fichier préfixé `_` car l'offre Vercel limite le nombre de
  fonctions) : l'IA voit tout le book d'un mannequin (images 560 px envoyées par le
  tableau de bord), classe les photos, **propose** les suppressions (jamais de
  suppression sans le clic de l'agence), rédige un rapport, une fiche technique et
  un message WhatsApp (table `revues_book`, Extension 117). Consignes de l'agence :
  défilés, shootings professionnels et campagnes toujours gardés.
- **Numéro fixe des photos** (`model_photos.numero`, Extension 117) : affiché dans
  l'Espace mannequin et cité dans les rapports.
- **Adresses lisibles** (Extension 118, colonne `model_profiles.slug`) :
  `/book/nom-du-mannequin` et `/en/book/…`. `middleware.js` retrouve le mannequin et
  sert `mannequin.html` à cette adresse (en-tête `x-middleware-rewrite`) ; aperçus
  WhatsApp/Facebook inchangés. La fiche a un `<base href="/">` (`/en/` en anglais)
  pour charger ses fichiers depuis n'importe quelle adresse ; `js/adresse-fiche.js`
  lit le nom d'adresse, garde les liens « # » dans la page et affiche la jolie
  adresse dans la barre du navigateur. Les anciennes adresses `?id=` restent valables.
- **Fonction partagée** `convertirSiHeic` dans `js/app.js` (remplace 14 copies).

## 📋 Fiches événement et compcard depuis le tableau de bord (06/10/2026)

- **Fiche événement** (Extension 120) : table privée `fiche_evenement` (régime et
  allergies, TikTok, Facebook, droit à l'image ; les colonnes taille haut / bas ne
  servent plus depuis les tailles calculées de l'Extension 121), remplie par la
  mannequin à l'étape « physique » de son Espace (chaque mannequin ne lit que sa
  ligne). Le tableau de bord (Bloc 2 → « Fiches événement », `js/fiches-evenement-admin.js`)
  télécharge un PDF via `fiche_evenement_admin(id)` (réservée aux admins ; depuis
  l'Extension 121, sans téléphone ni e-mail du mannequin : le PDF n'affiche que les
  contacts de l'agence, `MA2M_TELEPHONES` / `MA2M_EMAIL` dans `js/app.js`). Jamais de
  pièce d'identité. Les mannequins ne peuvent pas télécharger cette fiche.
- **Compcard choisie par l'agence** : liste « Compcard 1 à 5 » sous chaque photo dans
  la fenêtre photos d'un mannequin publié. Fonction commune `affecterCaseCompcard`
  (`js/app.js`) avec l'Espace mannequin : l'ancienne photo d'une case la quitte
  toujours (corrige les doubles photos sur une case signalées le 06/10/2026).
- Constantes partagées `MA2M_SITE` et `MA2M_CONTACT_PDF` (`js/app.js`) pour les PDF.
- Noms des fichiers téléchargés horodatés (`horodatageFichier`, `js/app.js`).

## 📏 Mensurations complètes et tailles calculées (06/10/2026)

- **`js/tailles.js`** (fichier partagé : espace mannequin, fiche publique FR/EN,
  compcard, CV, fiche événement) : les tailles ne sont **jamais saisies**, elles
  sont calculées d'après les mensurations (barèmes standard du prêt-à-porter).
  Femmes : haut = tour de poitrine, bas = tour de hanches. Hommes : haut = tour
  de poitrine, bas = tour de taille. Taille générale = haut et bas (ex. « M-L »).
  Équivalences FR/EU, IT, UK, US, BR, JP, KR, CN (tableau sur la fiche publique).
- **Grille des mensurations MA2M** (décision du 06/10/2026, soir, Extension 123) : les
  tailles XS à L suivent la grille de l'agence (femmes : poitrine XS 78–83, S 84–87,
  M 88–93, L 94–100 ; taille 58–63 / 64–67 / 68–73 / 74–80 ; bassin 84–89 / 90–93 /
  94–99 / 100–106 — hommes : poitrine 86–91 / 92–95 / 96–101 / 102–108 ; taille
  68–73 / 74–77 / 78–83 / 84–90 ; bassin comme les femmes). Pile sur une limite = la
  taille du dessus. La pointure n'entre pas dans le calcul. Maximum L pour tous.
- **Haut, bas et taille maximum** (décisions du 06/10/2026, soir) : selon la norme du
  prêt-à-porter, **haut = tour de poitrine seul** ; **bas = le plus grand entre tour de
  bassin et tour de taille** (femmes comme hommes). Femmes : S ou M recommandé, L toléré ;
  hommes (07/10/2026) : M ou L recommandé, XL toléré. Au-delà
  — `MAX_FEMMES` / `MAX_HOMMES` dans `js/tailles.js` — « Mensurations
  excessives » en rouge dans l'Espace (accueil et étape physique) et dans le Rapport des
  profils, avec les repères S/M(/L) ; rien n'est caché au public pour autant.
- **Mesures incohérentes** : femmes, bas plus grand que le haut de plus de 2
  tailles (ou plus petit de plus d'1) ; hommes, haut plus grand que le bas de plus
  de 2 tailles (ou plus petit de plus d'1). Écarts adaptés aux morphologies
  africaines (décision de la propriétaire). Effets : cases en rouge « Mensuration
  pas exacte, à reprendre » dans l'espace, aucune taille donnée, mensurations
  cachées sur la fiche publique et la compcard ; **après 7 jours sans correction,
  la fiche est invisible du public** (règle de lecture de la base) ; tout revient
  automatiquement dès la correction.
- **Extension 121** : colonnes `shoulder_cm`, `arm_cm`, `neck_cm`, `head_cm`,
  `mesures_a_reprendre_depuis` (posée par la base, jamais par la mannequin),
  fonctions `rang_taille` / `mesures_incoherentes` — **même barème et même règle
  que `js/tailles.js` : toute modification se fait aux deux endroits** —, nouvelle
  version de `fiche_evenement_admin` (sans téléphone ni e-mail du mannequin) et de
  la règle « Profils publiés visibles de tous ».

## 🩺 Rapport des profils (tableau de bord, 06/10/2026)

- **`js/rapport-profils-admin.js`**, rubrique « Rapport des profils » (Bloc 2) :
  pour chaque mannequin, mensurations manquantes ou incohérentes (`js/tailles.js`),
  photo de profil, couverture, book (10 photos minimum, Book et Lifestyle ensemble, décision du 07/10/2026 ; le
  message dit combien il en reste à publier ; les cases de compcard non
  choisies se complètent seules avec le book), photos
  « à remplacer » laissées par la revue stricte des books (aucun nouvel appel à
  l'IA). Message personnel prêt (modifiable), envoi WhatsApp une personne après
  l'autre (un appui chacune ; sans numéro, le message est copié) ; date du dernier
  envoi notée sur l'appareil. Un profil prévenu le jour même passe dans « Messages
  envoyés aujourd'hui » ; bouton « Actualiser » pour refaire l'analyse.
- **Fonctions partagées ajoutées dans `js/app.js`** : `numeroWhatsApp(tel)` (format
  wa.me), `prenomDe(nom)`, `lireToutesLignes(fabrique)` (lecture par paquets de 1000),
  `texteMensurationsCv(p, sexe)`, constantes `MA2M_TELEPHONES` / `MA2M_EMAIL`.
- **Règle de cohérence écrite deux fois** (JS pour l'affichage immédiat dans l'Espace,
  SQL pour le délai de 7 jours) : voir la section Mensurations ci-dessus.

## 📄 Note d'intégration et frais d'intégration (14/10/2026)

- **Frais** : 25 000 FCFA (inscription 15 000 + premier mois de formation 10 000), au lieu de
  45 000 — pages `inscription-mannequin.html` FR/EN, lien Wave `amount=25000`, reçu.
  Paiement par Wave uniquement (lien, vérification manuelle de la référence). Le paiement
  intégré Wave (Checkout + confirmation automatique) demanderait un compte Wave Business avec
  accès API : chantier possible plus tard.
- **Note d'information et procédure d'intégration (PDF)** : remise aux mannequins seulement
  après un code d'inscription valable. Jamais dans le dépôt (public). Rangée dans R2 sous
  `prive/note-integration/<32 caractères hexadécimaux>.pdf` (`CHEMIN_NOTE_INTEGRATION`,
  `notesIntegration()`, `nettoyerNotesIntegration()` dans `api/_r2.js`) : le stockage public ne
  permet pas de lister les fichiers, le nom ne se devine pas.
  - Dépôt : tableau de bord → Sécurité & accès → Codes d'inscription → « Note d'intégration
    (PDF) » (`js/tableau-de-bord.js`, `actionImageSite()` / `envoyerImageSite()` de `js/app.js`),
    via `api/r2-site-images.js` catégorie `note-integration` (PDF seul, nom secret obligatoire,
    actions `lire` et `nettoyer`, admin seulement). Un nouveau dépôt remplace l'ancien.
  - Remise : `api/code-protege.js`, type `inscription`, ajoute `note` (chemin du document le
    plus récent, en 3 s au plus, sinon `null`) quand le code est valable ;
    `js/inscription-mannequin.js` affiche alors l'encadré avec un lien vers l'adresse photos
    Cloudflare. **Jamais par le relais `/book-photos/`** : Vercel le garde un an en mémoire,
    un document remplacé y resterait accessible.
  - Nettoyage : seuls les documents PLUS ANCIENS que le nouveau sont retirés, et rien si le
    document indiqué n'existe pas (deux dépôts proches ne s'effacent jamais l'un l'autre).
    Un échec du nettoyage n'annule pas le dépôt (refait au dépôt suivant).
  - Traitement à part dans `api/r2-site-images.js` (`traiterNoteIntegration()` de
    `api/_r2.js`), sans toucher aux contrôles des images.
  - Test : `scripts/tests-visiteur/test-note-integration.js`.
  - Variables Vercel `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
    `R2_BUCKET_NAME`, `R2_PUBLIC_URL` : cochées aussi pour **Preview** le 14/10/2026 (sinon la
    version d'essai affiche « Configuration serveur incomplète »). Une variable modifiée ne
    s'applique qu'aux versions construites ensuite (les 5 cochées et vérifiées le 14/10/2026).

- **Code permanent « Créer mon compte » (14/10/2026)** : après « Définir ce code », le code reste
  affiché avec un bouton « Copier le code » (`brancherCopieCode()` de `js/tableau-de-bord.js`,
  partagé avec les codes d'inscription). Test : `test-code-permanent.js`.

## 💾 Sauvegarde des photos des mannequins sur Google Drive (06/10/2026)

- **Extension 122** : table privée `cle_sauvegarde_photos` (empreinte sha256 d'une clé
  secrète, jamais la clé elle-même) et fonction `photos_a_sauvegarder(cle)` qui, avec la
  bonne clé, renvoie la liste de toutes les photos (mannequin, numéro, adresse). Relancer
  le dernier bloc de l'Extension 122 crée une nouvelle clé et annule l'ancienne.
- **`scripts/sauvegarde-photos-google-drive.gs`** : script Google Apps Script installé
  dans le compte Google de l'agence (script.google.com), avec la clé collée à la ligne
  `CLE_SAUVEGARDE`. Fonction `installer()` lancée une fois : passage automatique toutes
  les heures. Dossier Drive « Sauvegarde photos MA2M », un sous-dossier par mannequin ;
  seules les nouvelles photos sont copiées (index `_index-sauvegarde.json`, enregistré
  toutes les 10 photos ; photo introuvable sur le site = notée « absente », plus
  réessayée), liste lue par paquets de 1000, un seul passage à la fois (verrou), dossier
  d'une mannequin retrouvé par son identifiant même si son nom change ; rien n'est jamais
  effacé du Drive ; bilan du dernier passage dans `_dernier-passage.txt`. Version
  installée le 06/10 au soir : la première ; la version améliorée du dépôt est à recoller
  dans le script Google (même clé) à l'occasion.
- La base Supabase reste sauvegardée chaque semaine par `.github/workflows/sauvegarde-base.yml`.

## 🎬 Page « Qui sommes-nous » animée (06/10/2026)

- Pages : `qui-sommes-nous.html` et `en/qui-sommes-nous.html` (« About us »), style dans
  `css/qui-sommes-nous.css`, comportement dans `js/qui-sommes-nous.js` (partagé FR/EN).
- Lien du menu ajouté **une seule fois** par `js/menu.js` (juste après « Accueil / Home »),
  pour toutes les pages ; les deux pages elles-mêmes l'ont en dur (classe `actif`).
- Photos lues dans la base (lecture publique) : photos des événements (`evenement_photos`,
  la photo de couverture `image_url` ne sert qu'en dernier recours car c'est souvent une
  affiche), portrait du fondateur (`mot_responsable`), une photo par mannequin publié
  (`model_photos`, profils masqués exclus par la base). Chaque événement enregistré dans le
  tableau de bord reçoit automatiquement sa carte (un même titre sur plusieurs dates = une carte).
- **Aucun montant ni moyen de paiement** sur cette page (décision de la propriétaire) : l'inscription dit seulement
  que l'agence confirme l'inscription (ni montant ni moyen de paiement cités, demande du 06/10/2026).
- Pas de couverture animée (faisceau ou vidéo de couverture) sur ces deux pages, retirée à la
  demande de la propriétaire : les photos des défilés ouvrent directement la page.
- Animations : toutes sous la classe `.qsn-mouvement`, posée par le JS uniquement si
  l'appareil accepte les animations (`prefers-reduced-motion`). Sans JS ou en mode
  « réduire les animations », la page est fixe et entièrement lisible.
- Piège connu : un élément caché par son propre `clip-path` n'est jamais signalé visible par
  `IntersectionObserver` dans Chrome ; le JS observe donc le **parent** des `.qsn-rideau`.
- Polices : on garde Cormorant Garamond + Jost (un essai Bodoni Moda + Hanken Grotesk a été
  montré puis refusé par la propriétaire le 06/10/2026).

## 📅 Agenda MA2M (06/10/2026)

- Idée de la propriétaire : montrer aux clients le programme de l'agence (shootings, défilés,
  castings, formations, événements) avec le photographe, les partenaires et les mannequins.
- Base : **Extension 124** (`agenda_projets`, lisible et modifiable par les admins seulement ;
  fonction publique `agenda_public()`). Le public ne reçoit **jamais** l'heure, l'adresse ni les
  notes internes (sécurité des mannequins, dont des mineures) ; seuls les mannequins dont le
  profil est visible sur le site sont cités (mêmes règles que le Book). Projets de plus de
  12 mois et projets « cachés du site » exclus.
- Tableau de bord : Bloc 3 → « Agenda du site » (`js/agenda-admin.js`, section
  `data-section="b3c-agenda"`). Chargement au premier affichage de la rubrique.
- Site : pages `agenda.html` / `en/agenda.html` et encart « À venir » de l'accueil FR/EN
  (`data-agenda-accueil`, caché s'il n'y a rien à venir), tous remplis par `js/agenda.js`,
  style `css/agenda.css`. Libellés des types et format des dates partagés dans `js/app.js`
  (`MA2M_TYPES_AGENDA`, `libelleTypeAgenda`, `dateAgenda`).
- Page Agenda = **agenda en ligne** d'après le modèle montré par la propriétaire (calendrier
  de sa tablette) : `#agenda-calendrier`, vues Année / Mois / Semaine / Jour, numéros de semaine
  ISO (semaine du lundi au dimanche), projets écrits dans les cases avec une couleur par type
  (points de couleur sur téléphone), panneau du jour choisi en grand + prochains projets avec
  compte à rebours (« dans 2 jours »). Un clic sur un jour remplit la liste détaillée
  (`#agenda-avenir`, bouton « Voir tous les projets à venir » pour revenir). Les projets sont
  indexés par jour une seule fois (`indexParJour`) ; le focus clavier est conservé à chaque
  nouveau dessin (attributs `data-cle`), et une zone invisible annonce le mois aux lecteurs d'écran.
- Menu : `js/menu.js` ajoute « Agenda » après « Événements » (et « Qui sommes-nous » après
  « Accueil ») pour toutes les pages, une seule fois.
- **Extension 125 (agenda généraliste)** : types élargis (défilé, show, shooting, casting,
  essayages, masterclass, formation, rencontre, événement, autre — liste partagée
  `MA2M_TYPES_AGENDA`), **intervenants** libres (`intervenants` jsonb : rôle + nom, rôles
  proposés dans `MA2M_ROLES_INTERVENANTS` ; l'ancien champ `photographe` est repris), **lieu**
  visible, **horaires jour par jour** (`seances` jsonb : jour, début, fin) montrés au public
  seulement si `horaires_publics` est coché. Un nouveau partenaire peut être enregistré depuis
  le formulaire de l'agenda (il rejoint la table `partenaires`, donc la page Partenaires).
- Ordre de mise en service : exécuter l'Extension 124 dans Supabase **avant** la mise en
  ligne ; sinon la page affiche simplement « Nos prochains projets seront affichés ici très bientôt ».

## ⬛ Fond noir partout (06/10/2026, décision de la propriétaire) — REMPLACÉ le 18/10/2026 par la charte claire (voir « REFONTE OCTOBRE 2026 » en haut)

- Les fonds du site sont **noirs**, sans teinte rouge bordeaux : `--noir` (#060606), `--noir-doux`
  (#0f0f10) et `--anthracite` (#0e0e0f) sont neutres ; les sections `.fond-anthracite` ont un
  léger reflet « noir brillant » (`--noir-brillant`). Le bordeaux reste réservé aux accents
  (boutons, liens, petits survols, filets), jamais aux grands fonds de section.

## 📅 Agenda : couleurs par type, fonds noirs, événements repris, listes courtes (06/10/2026, soir)

- L'agenda garde **une couleur par type de projet** (défilé, shooting, casting…), voulue par la
  propriétaire pour reconnaître les événements d'un coup d'œil. Ce qui doit rester **noir**,
  partout sur le site, ce sont les **fonds** et les **survols** (aucune lueur ni fond bordeaux) ;
  le bordeaux reste pour les écritures d'accent, les filets et les boutons.
- Les **événements de la page « Événements »** (table `evenements`) sont repris
  automatiquement dans le calendrier et dans « Réalisés » (`evenementsDuSite` dans
  `js/agenda.js`) : jours consécutifs d'un même titre regroupés, pas de doublon avec un projet
  déjà saisi dans l'agenda, lien « Voir les photos sur la page Événements ».
- Listes affichées **par paquets de 6** avec un bouton « Voir plus » (`PAQUET`), pour que la
  page reste lisible avec des dizaines ou des centaines de projets ; « Réalisés » en cartes
  compactes.
- `titreLisible()` (js/app.js, partagée avec « Qui sommes-nous ») met en forme les titres
  saisis en capitales (« Africa in Rythm », « Parc des Expositions d'Abidjan »).

## 🧹 Regroupement du code recopié (nuit du 07/10/2026)

Aucun changement visible : le même code était recopié dans plusieurs fichiers, il n'existe
plus qu'à un seul endroit.

- **Fonctions serveur** : `api/_commun.js` (le « _ » évite que Vercel le compte dans la
  limite de 12 fonctions) regroupe la vérification du jeton de connexion
  (`verifierUtilisateur`), la vérification administrateur (`lignesAdmin` / `estAdmin`,
  refus si la base ne répond pas), la lecture du jeton et du corps de la requête,
  les en-têtes de la clé serveur (`enTetesService`), la connexion au stockage photos R2 (`creerClientR2`), le contrôle des chemins de
  fichier (`cheminSur`), l'adresse IP et l'identifiant d'appareil. Utilisé par
  r2-presigner, r2-site-images, code-protege,
  code-validation-protege, connexion-protegee, connexion-admin, creer-admin,
  supprimer-mannequin.
- **Envoi d'une photo de Book** : une seule chaîne dans `js/app.js`,
  `envoyerPhotoBook(modelId, fichier)` (conversion HEIC, compression de l'originale,
  miniature 800 px, moyenne 1400 px, envoi R2 avec 3 essais), utilisée par l'Espace
  mannequin et le tableau de bord. Outils associés au même endroit : `uploaderVersR2`,
  `supprimerDeR2`, `jetonSessionCourante`, `idAppareilMa2m`, `aleatoire()` /
  `suffixeAleatoire()` (hasard sûr `crypto.getRandomValues`, plus de `Math.random`).
  Remplacement d'une photo au tableau de bord : la base est mise à jour d'abord, les
  anciens fichiers effacés ensuite ; si la base refuse, les fichiers tout juste envoyés
  sont retirés (pas de fichier « orphelin »). Le mannequin concerné est mémorisé au début
  de l'envoi (fermer la fenêtre pendant l'envoi ne mélange plus rien). Seul petit
  changement : au tableau de bord aussi, une capture PNG/WebP de plus de 900 Ko est
  désormais allégée en JPEG (comme dans l'Espace mannequin depuis le 28/09/2026).
  Le tri automatique par IA après un envoi passe par `trierPhotoEnArrierePlan(photoId)`
  (js/app.js), commun aux deux pages.
- **Compcard** : une seule fonction de dessin `construireCanvasCompcard(ficheData, langue)`
  et `genererFiche(format, ficheData, idPdf, idJpeg, langue)` ; `langue = 'en'` pour la fiche
  anglaise (libellés anglais, mesures impériales `enPieds`/`enPouces`/`enLivres`/`pointureUS`,
  couleurs traduites `enAnglais`). Les mensurations viennent de `champsCompcard()` : masquage
  « à reprendre » et libellé « Bassin » en français conservés. Vérifié : fiches FR et EN
  identiques au pixel près avant/après.
- ✅ Scripts FR/EN : un seul script par page depuis le 11/10/2026 (voir « Scripts partagés FR/EN »).
  Le reste signalé en double par SonarCloud (24/10/2026) : l'en-tête `<head>` des pages FR/EN
  (balises propres à chaque page, sans étape de construction possible) et d'anciens fichiers SQL
  d'historique, jamais rejoués.

## ✅ Remarques de fiabilité SonarQube traitées (07/10/2026, matin — demande de la propriétaire)

- **Étiquettes de formulaires** (95 remarques) : chaque champ a une étiquette lue par les
  lecteurs d'écran — `<label for="id">` quand un libellé visible existe juste au-dessus,
  sinon `aria-label` (repris du texte d'exemple ou du libellé du sélecteur d'indicatif pour
  les numéros de téléphone). À respecter pour tout nouveau champ.
- **Actions lancées en arrière-plan** (`chargerActualites()`, `demarrer()`,
  `supprimerDeR2()`…) : marquées `void appel();` pour dire « on n'attend pas la réponse,
  volontairement ». Leur éventuel échec n'est pas perdu : il est capté par la surveillance
  globale (`js/surveillance.js`, `unhandledrejection` → journal d'erreurs + Sentry).
- Lecture des vidéos : `Promise.resolve(v.play()).catch(...)` (plus de test « si p » sur une
  promesse). Polices de la Compcard : `await document.fonts.ready`.
- Hasard : `aleatoire()` utilise toujours `crypto.getRandomValues` (plus de `Math.random`) ;
  le souffle des effets sonores est tiré par `remplirBruitBlanc(donnees)` (js/app.js), par
  paquets de 16 384 valeurs (limite du navigateur).
- Boutique : un code de billet venant de l'adresse (`?billet=`) n'est gardé en mémoire
  d'onglet après nettoyage par `codeBilletPropre()` (espaces retirés, majuscules, code
  reconstruit à partir des seuls lettres, chiffres et tirets, 4 à 40 caractères ; sinon ignoré).
- CSS : propriétés écrasées ou inconnues retirées sans changement visible ; la barre du
  nouveau code d'inscription (`.tdb-20`) reste cachée tant qu'aucun code n'est généré
  (avant, une barre vide s'affichait).
- `supabase-extension.sql` : l'ancienne mise à jour de tous les niveaux porte `where true`
  (toutes les fiches, voulu) et le déclencheur des adresses de fiche compare des longueurs
  au lieu de chaînes vides (même résultat ; avertissement SonarQube pensé pour Oracle).
  Rien à exécuter dans Supabase : comportement identique.

## 📸 Instagram obligatoire, tour de tête retiré (07/10/2026, décision de la propriétaire)

- **Instagram** : obligatoire à l'étape « Identité » de l'Espace mannequin — soit un compte,
  soit la case « Je n'ai pas Instagram » (colonne `sans_instagram`, **Extension 126**, lue et
  enregistrée à part pour ne jamais bloquer l'étape si la colonne manque). Fonctions
  `lireInstagramFormulaire()` / `enregistrerSansInstagram()` (js/espace-mannequin.js).
  L'étape 1 n'est « complète » qu'avec l'un des deux.
- **Tour de tête** : n'est plus demandé (Espace), ni affiché (fiches FR/EN, fiche événement),
  ni réclamé par le rapport des profils. La colonne `head_cm` reste en base (rien d'effacé) et
  n'est plus jamais réécrite.

## 📝 Rapport des profils — nouvelle version (07/10/2026, demande de la propriétaire)

`js/rapport-profils-admin.js` (tableau de bord, « Rapport des profils ») rédige un message WhatsApp
(*gras*, _italique_, symboles ; premier texte proposé, choisi par la propriétaire) de
**sensibilisation** (jamais de menace) : « Mlle » / « Monsieur » + nom, points forts, profil
complet à x % (barre), 3 priorités classées (mensurations > identité > parcours > photos),
puis identité, expérience et parcours (projets `model_projects`, études, formation, langues),
mensurations avec les tailles calculées haut / bas / générale (femmes S ou M recommandé, L toléré ;
hommes M ou L recommandé, XL toléré ; au-delà : conseil bienveillant), et les photos en dernier (photo de profil = couverture, moins de
10 photos : « il vous reste N photos à publier »). **Aucune remarque de l'IA** n'est reprise (`tri_raison` ignoré). Lien
New Face sans expérience : jamais réclamée (message encourageant). Lien Espace mannequin en fin de message ; WhatsApp de l'agence cité sans lien (le message part de ce numéro). Constante `MA2M_WHATSAPP` (js/app.js) pour le bouton flottant. Historique des envois remis à
zéro (clé `ma2m_rapport_profils_envois_v2`) + bouton « Réinitialiser l'historique ».
**Message WhatsApp** (décision du 07/10/2026, soir) : toujours et seulement ce qui reste à
régler, bloc par bloc (Identité, Physique, Formation, Expérience, Photos), avec les mêmes
chiffres que les ronds rouges de l'Espace (`ma2mPointsParBloc`, js/analyse-profil.js). Plus
de points forts, de priorités, de « bravo » ni de « Bon à savoir ». L'historique des envois
ne sert plus qu'à ranger les mannequins déjà prévenues aujourd'hui.
Le paragraphe sur les deux catégories de photos s'active avec `CATEGORIES_PHOTOS_ACTIVES`.
Photos : le diagnostic suit **la logique de la fiche publique**, fonction partagée `photosAffichees()` (js/app.js, utilisée aussi par mannequin.html FR/EN) : sans photo de
profil choisie, la fiche montre la plus ancienne photo ; sans couverture choisie, elle reprend la
photo de profil. Le rapport dit donc « vous n'avez pas choisi… votre fiche affiche la même photo
aux deux endroits » au lieu de « ajoutez une photo de profil » (cas réel du 07/10/2026).

## 📒🌿 Photos : Book et Lifestyle, classées par le site sans IA (07/10/2026)
> **⚠️ Supprimé le 24/10/2026 (décision de la propriétaire : le tri se trompait, des photos de
> studio partaient en Lifestyle).** Toutes les photos vont dans le Book : `categoriePhoto` et ses
> outils, `enregistrerCategoriePhoto`, l'étiquette de l'Espace mannequin, le choix de
> l'Administration et la section « Digitals & Lifestyle » de la fiche sont retirés ; l'envoi écrit
> `categorie = 'book'`, et la colonne n'est plus lue à l'affichage. Le texte ci-dessous est historique.

- Colonne `model_photos.categorie` (`book` | `lifestyle`, défaut `book`) — **Extension 127**.
  Toutes les photos existantes sont dans le Book.
- À l'envoi d'une photo (`envoyerPhotoBook`, js/app.js), `categoriePhoto(fichier)` lit l'EXIF
  de la photo d'origine AVANT compression (`lireInfosAppareil`) : logiciel de retouche pro
  (Photoshop, Lightroom, Capture One…) ou appareil photo (Canon, Nikon, Sony Alpha, Fujifilm…)
  → `book` ; téléphone (Apple, Samsung, Tecno, Infinix, Xiaomi…, caméra avant, fichier HEIC)
  → `lifestyle` ; doute → `book` (règle d'origine, remplacée le 12/10/2026, voir ci-dessous). La catégorie est
  enregistrée dès l'insertion de la photo (Extension 127 obligatoire AVANT la mise en ligne).
- Correction : la mannequin peut seulement passer une photo du Book vers Lifestyle (étiquette
  « 📒 Book » dans son Espace) ; seule l'agence remet une photo dans le Book (règle aussi
  imposée par la base, **Extension 128**, déclencheur `proteger_categorie_photo`). Étiquette sur chaque photo de l'Espace
  mannequin, liste déroulante dans la fenêtre photos du tableau de bord.
- Fiche publique FR/EN : section « Book » puis « Digitals & Lifestyle » d'après `categorie`
  (et non plus `tri_statut` de l'IA). Le rapport des profils explique les deux catégories
  (`CATEGORIES_PHOTOS_ACTIVES = true`).
- **Règles plus minutieuses (12/10/2026, books de Lucrèce Ori et Divine Tama, choix « A » de la
  propriétaire)**, dans cet ordre : HEIC/HEIF (iPhone ; « .HIF » des appareils pros exclu) →
  `lifestyle` ; téléphone reconnu → `lifestyle` MÊME retouché (Lightroom…) ; polaroïd
  (`estPolaroid` : cadre de papier clair et uni, plus épais en bas, mesuré sur une version de
  240 px ; JPEG seulement ; avec un appareil pro, un fond blanc pur n'est jamais un cadre) →
  `lifestyle`, même pris avec un appareil pro ;
  appareil ou logiciel pro → `book` ; nom de fichier de téléphone (WhatsApp, capture,
  FullSizeRender, Pixel, Samsung) → `lifestyle`, d'appareil pro (`_MG_`, `3O2A1234`, `DSC_`,
  `DSCF`, Capture One, RAW) → `book` ; sans aucune information : forme de téléphone
  (`formeDeTelephone` : 4 × 3 ou 9 × 16 et plus étroite) → `lifestyle`, sinon `book`. Limite
  connue : une photo pro recadrée en 4 × 3 ou 9 × 16 et transférée par WhatsApp arrive en
  Lifestyle (l'agence la remet dans le Book d'un clic), de même qu'une photo d'appareil moyen
  format ou Micro 4/3 (4 × 3) ; les « digitals » prises à l'appareil pro restent à ranger à la
  main. Essai : `scripts/tests-visiteur/test-tri-photos.js` (règles + envoi réel depuis l'Espace).
- **Plus de tri par l'IA à l'envoi** (`trierPhotoEnArrierePlan` retiré) : décision de la
  propriétaire (logos des organisateurs et même tenue sous plusieurs angles signalés à tort).
  `api/trier-photo.js` a ensuite été supprimé (07/10/2026, voir plus haut).

## Espace mannequin : téléphone (07/10/2026)

`css/espace-mannequin-correctifs.css` : la liste des pays (`#f-tel-indicatif`) et la case du
numéro (`#f-tel-numero`) passent l'une sous l'autre quand la place manque (téléphone,
tablette) et restent côte à côte sur ordinateur. Avant, la liste prenait toute la largeur
et la case du numéro faisait 30 px, hors de l'écran. Contrôle de tous les formulaires
(script de mesure : case trop étroite, hors écran, chevauchement) sur 5 largeurs : aucun
autre cas.

## Pastilles rouges de l'Espace mannequin (07/10/2026)

Règle unique **`js/analyse-profil.js`** (`ma2mAnalyserProfil`, `MA2M_PHOTOS_MINIMUM = 10`),
chargée par `tableau-de-bord.html` (Rapport des profils) et `espace-mannequin.html`.
Dans l'Espace, `pointsARemplir()` (js/espace-mannequin.js) refait cette analyse sur l'état
du formulaire : un rond rouge chiffré sur chaque onglet (assistant) et chaque bloc
(tableau de bord) — éléments manquants **et** mensurations incohérentes (à reprendre / à
vérifier) ; photos = photos manquantes pour arriver à 10 + profil + couverture. En ouvrant
le bloc, `marquerChampsARemplir()` encadre les cases en rouge (classe `champ-a-remplir`,
styles dans `css/espace-mannequin-correctifs.css`) et affiche une phrase d'explication ;
le rouge d'une case s'efface dès qu'elle est remplie, le chiffre se met à jour à
l'enregistrement. L'alerte « Votre profil n'est pas complet » suit la même règle.

## Journal du 07/10/2026 : corrections (mise en ligne du 07/10, fin d'après-midi)

- `js/surveillance.js` : fausses alertes filtrées (traduction automatique et Dark Reader :
  styles en ligne ; feuilles de traduction Google ; `www.google.com/g/collect` ; erreurs à
  une ligne qui n'existe pas dans la page = code ajouté par le navigateur) ; « Média non
  chargé » seulement si le serveur répond une erreur ; « Réseau injoignable » une fois par
  page ; zoom des cases à cocher ignoré ; blocs plein écran (100vw) considérés comme coupant.
- `js/app.js` : photos de compcard / CV re-téléchargées une fois si elles ne se décodent
  pas, et réduites à 2000 px (`COTE_MAX_FICHE`) ; `relancerChargementFiche` = second essai
  automatique de la fiche mannequin FR/EN (rechargement unique si la base n'est pas chargée).
- CSS : filtres de niveau des mannequins qui passent à la ligne en 320 px ; place réservée
  au calendrier de l'agenda (`#agenda-calendrier:empty`) et à la fiche pendant son
  chargement ; photos du book avec `aspect-ratio: auto 2 / 3` (la grille ne saute plus).
- Non modifié : la vidéo de couverture des pages Espace / candidature / tableau de bord
  (c'est la bannière visible en haut de ces pages) ; ses échecs passagers ne sont plus signalés.

## « Créer mon compte » bloqué (corrigé le 11/10/2026, Extension 133)

Depuis le 04/10/2026, `api/code-protege.js` crée le compte d'une nouvelle mannequin
côté serveur (clé service_role) puis sa fiche `model_profiles`. Le déclencheur
`proteger_proprietaire_profil()` (Extension ~93) refusait toute écriture sans
utilisateur connecté : la fiche échouait, le compte était supprimé et la mannequin
voyait « La création du compte a échoué ». L'Extension 133 laisse passer le rôle
`service_role` (serveur seulement) ; rien ne change pour les mannequins et les admins.
**Extension 134 (règle unique)** : `est_ecriture_serveur()` = la requête ne vient pas d'un
navigateur (rôle ni `anon` ni `authenticated` : serveur du site, base elle-même, éditeur
SQL). `proteger_proprietaire_profil()` et `proteger_proprietaire_photo()` la consultent en
premier ; la seconde aurait aussi bloqué la suppression d'un compte de mannequin ayant
des photos (suppression en cascade). ⚠️ Tout NOUVEAU garde-fou commence par
`if est_ecriture_serveur() then return … end if;`.
`api/code-protege.js` écrit maintenant toute panne de création de compte dans le journal
des erreurs (`[Création de compte mannequin] échec : …`, avec la raison de la base).
**Pourquoi l'incident a duré** : le changement de sécurité du 04/10 n'a été essayé qu'avec
une base simulée, jamais avec un vrai compte ; l'échec était silencieux pour l'agence.

## Mise en sourdine d'un profil (11/10/2026, Extension 135)

Bouton « 🔇 Mettre en sourdine / 🔊 Réactiver » sur chaque carte de la liste des
mannequins publiés du tableau de bord (`changerSourdine` dans `tableau-de-bord.html`),
qui appelle la fonction `definir_sourdine(p_model, p_desactive)` (admins seulement).
Rien n'est supprimé : colonnes `model_profiles.desactive`, `desactive_le`, `desactive_par`.
- **Site public** : `profil_visible_public(publie, a_reprendre_depuis, desactive)` (3
  arguments) cache le profil partout (liste, fiche, book, photos, projets, `agenda_public`,
  middleware) puisque toutes ces lectures passent par la règle de lecture des profils.
- **Espace mannequin** : `Store.load` lit `desactive` à part (`state.meta.desactive`) ;
  `render()` n'affiche alors que `viewSourdine()` (message « L'administrateur a désactivé
  votre profil » + lien WhatsApp de l'agence + bouton de déconnexion).
- **Base** : déclencheur `bloquer_profil_en_sourdine()` sur `model_profiles`,
  `model_photos` et `model_projects` : la mannequin ne peut ni changer `desactive`, ni
  rien modifier tant que son profil est en sourdine (serveur et admins passent).

## Formulaire de candidature partagé (11/10/2026, nettoyage du code recopié)

`candidature.html`, `integrer-agence.html` et leurs versions `en/` utilisent un seul script :
`js/formulaire-candidature.js` (avant : quatre copies de ~650 lignes dans les pages).
- Parcours : `<form id="form-casting" data-parcours="projet">` (postuler à un casting précis :
  liste des castings, 4 photos) ou `data-parcours="agence"` (intégrer l'agence : débutant·e
  = formulaire allégé et 3 photos, déjà mannequin = complet et 4 photos).
- Langue : `<html lang="en">` ; chaque texte est écrit `T('français', 'anglais')`.
- Essai visiteur : `scripts/tests-visiteur/test-visiteur.js` couvre les quatre pages.

## Bande au logo animé retirée (11/10/2026, décision de la propriétaire)

La « couverture » (bande noire avec le logo animé ou la vidéo de couverture, au-dessus de la
barre du menu) faisait doublon avec le logo de la barre et prenait un quart de l'écran du
téléphone. Retirée des 21 pages qui l'avaient (`js/couverture-faisceau.js` supprimé), ainsi
que la rubrique « Couverture du site (vidéo) » du tableau de bord. La barre du menu est
maintenant en haut de toutes les pages. Conservés : l'intro de l'accueil (bouton « Entrer »,
`js/faisceau.js` + `js/intro-faisceau.js`) et la « Vidéo de la page d'accueil ». Les règles
CSS `.couverture-faisceau` / `--couv-h` restent sans effet (nettoyage CSS à faire).

## Scripts partagés FR/EN (nettoyage du code recopié, suite, 11/10/2026)
- `js/mannequins.js` : « Nos mannequins » FR et EN (`js/mannequins-en.js` supprimé).
- `js/app.js` : `EN` (page en anglais) et `T('français', 'anglais')` — le traducteur commun à
  tous les scripts FR/EN ; aussi `remplirSelectListe` (« Autre »/« Other »), `urlHttpSure`,
  `verifierAdmin` (panneau d'ajout des pages publiques), `urlIndiqueRecuperationMdp`,
  `URL_SCRIPT_PHOTOS_CASTING`, `redimensionnerImage`, `fichierEnBase64`.
- `js/filet-reveal.js` : filet d'affichage (33 pages, chargé en `async`).
- Un seul script FR/EN par page : `js/accueil.js`, `js/inscription-mannequin.js`,
  `js/contact.js`, `js/demande-recruteur.js` (page Sélection), `js/partenaires.js`,
  `js/actualites.js`, `js/evenements.js` (+ `js/publications-lecture.js`, fonctions communes à ces deux).
- Essai visiteur `scripts/tests-visiteur/test-pages-publiques.js` : ces pages en FR et EN.
- `js/fiche-mannequin.js` : fiche d'une mannequin, `mannequin.html` et `en/mannequin.html`
  (avant : deux scripts de ~400 lignes dans les pages). Textes `T('fr', 'en')` ; en anglais,
  équivalents impériaux (`enPieds`, `enPouces`, `enLivres`, `pointureUS` de `js/app.js`).

## Structure commune des pages et formulaire de candidature (11/10/2026, suite du nettoyage)
- `js/gabarit.js` écrit la barre du haut, le menu et le bas de page des 33 pages publiques
  FR/EN. Chaque page ne contient que des emplacements vides (`data-gabarit="entete" |
  "menu" | "pied"`, avec `data-page="nom-du-fichier"` sur la barre du haut) et charge le
  script juste après eux. **Ajouter une page au menu = une ligne dans `PAGES`.**
  `data-autre-langue` : page de l'autre langue quand elle n'existe pas (Espace mannequin).
  Pages non concernées : tableau de bord, 404, réinitialisation du mot de passe, boutique.
- `js/formulaire-candidature-champs.js` : les champs du formulaire de candidature, écrits une
  seule fois pour les 4 pages (casting / intégrer l'agence, FR / EN), dans la bonne langue.
- `js/tableau-de-bord.js` : programme principal du tableau de bord (avant écrit dans la page).
- `.sonarcloud.properties` : le journal SQL (historique des Extensions) est exclu du seul
  calcul des doublons SonarQube.
- Essai visiteur `test-pages-publiques.js` : vérifie aussi lien de langue, menu et bas de page.

## Parcours MA2M (11/10/2026, Extension 136)
Bilan public des activités des mannequins, **calculé à partir de l'agenda** (aucune saisie en
double) : un projet passé, visible et non annulé compte automatiquement.
- Tableau de bord, Agenda : champs **Pays** et **Projet annulé** (`agenda_projets.pays`,
  `.annule` ; un projet annulé disparaît aussi de l'agenda public).
- Base : `parcours_public(début, fin[, mannequin])` — type, titre, dates, lieu, ville, pays et
  mannequins publiques (id, nom, slug). Jamais l'adresse exacte, l'heure, les notes, les contacts.
- Page `parcours.html` / `en/parcours.html` (`js/parcours.js`, `css/parcours.css`) : frise des
  24 derniers mois, chiffres animés, mur des visages (mannequins actives du mois, 18 puis
  « Voir les autres »), détail par mannequin, projets du mois par type ; animations coupées si
  le visiteur demande moins de mouvement.
- Fiche mannequin : la rubrique « Avec MA2M » a été retirée le 12/10/2026 (demande de la
  propriétaire) ; les projets de l'agence restent dans les expériences (« Parcours » de la fiche).
- Outils communs dans `js/app.js` : `ma2mParcours`, `ma2mCompteParType`, `nombreTypeAgenda`,
  `lienFicheMannequin` (aussi utilisé par `js/agenda.js`).
- Essais : `test-pages-publiques.js` (page FR/EN + fiche), `test-admin.js` (pays + annulé).

## Menu « Modèle A » (11/10/2026, choisi par la propriétaire parmi 4 maquettes)
Menu plein écran, grands titres numérotés 01, 02… (police des titres), rubrique ouverte en
rouge (écrite droite comme les autres, demande du 11/10/2026), « Intégrer l'agence » en grand bouton rouge et « Espace mannequin » en bouton
contour. Style : `css/menu.css` (appelé par un `<link>` avant `css/style.css` ou `css/entete-site.css`,
sélecteurs préfixés `html body` pour passer devant l'ancien tiroir). Ordre et libellés : liste
`PAGES` de `js/gabarit.js`. Le Parcours MA2M n'affiche que les projets où au moins une de nos
mannequins publiées est cochée (`ma2mParcours`, js/app.js).
`js/menu.js` ajoute Femmes / Hommes sous The Book puis pose `--rang` (ordre d'apparition en
cascade) sur chaque ligne ; le lien « Marketplace » des administratrices reste non numéroté, en
rouge. L'ancien voile sombre et les titres de groupes du tiroir ont été supprimés. L'ordre du
bas de page suit `PAGES`. Essais : `test-pages-publiques.js` vérifie l'ordre du menu, le bouton
« Intégrer l'agence » et qu'un projet sans nos mannequins n'apparaît pas dans le Parcours.

## « Autres mannequins » dans l'agenda (Extension 137, 11/10/2026)
Une mannequin de l'agence sans profil sur le site (nouvelle recrue) peut être écrite à la main
sur un projet : champ `#agenda-autres` du tableau de bord (un nom par ligne, 40 noms de 80
caractères au plus, doublons retirés par `lireAutres()` dans `js/agenda-admin.js`), enregistré
dans `agenda_projets.mannequins_libres`. La fonction SQL `mannequins_publics_projet(ids, noms)`
est la règle unique qui fabrique la liste publique des mannequins d'un projet (profils visibles
du public + noms écrits, ces derniers avec `id` et `slug` vides, une seule fois chacun et
jamais en double d'une mannequin cochée) pour `agenda_public` et
`parcours_public`. Côté site, `lienFicheMannequin(m)` renvoie un lien vide pour ces noms :
agenda et Parcours les affichent sans lien ni photo (logo par défaut). Tant que l'Extension 137
n'est pas collée, le formulaire n'envoie le champ que si des noms sont écrits (message clair
en cas d'erreur). Essais : `test-admin.js` (envoi des noms) et `test-pages-publiques.js`.

## Menu agrandi et animé (11/10/2026, demande de la propriétaire)
`css/menu.css` : ouverture et fermeture en cercle depuis le bouton Menu (`clip-path`), rubriques qui montent une à une (`--rang`), très grands titres
(`clamp(2rem, 8.6vw, 3.6rem)`), deux colonnes à partir de 1024 px de large pour que tout tienne
sur une page. Aucune animation si le visiteur a demandé moins de mouvement.

## Bas de page du tableau de bord (11/10/2026)
`body.zone-admin` en colonne flexible, hauteur minimale de l'écran, bas de page poussé en bas
(`css/style.css`, fin du fichier) : l'écran de connexion n'a plus l'air coupé en deux.

## « Autres partenaires » et bandeau « Vous modifiez » dans l'agenda (Extension 138, 11/10/2026)
Un partenaire INDIRECT d'un projet (venu par un intermédiaire) s'écrit à la main dans
`#agenda-autres-partenaires` (un nom par ligne) : enregistré dans
`agenda_projets.partenaires_libres`, jamais ajouté à la table `partenaires` (page Partenaires).
`agenda_public` le renvoie dans `partenaires` avec `id` et `logo_url` vides ; `js/agenda.js`
l'affiche sans lien. Même précaution que l'Extension 137 tant que la colonne manque.
Règle commune des noms écrits (mannequins et partenaires) : `noms_libres_publics(noms, exclus)`,
utilisée par `mannequins_publics_projet` et `partenaires_publics_projet`. Un nom écrit qui est
déjà l'un de nos partenaires est coché automatiquement à l'enregistrement. Les ids d'un projet
modifié absents des listes chargées sont gardés (`idsGardes`).
« Modifier » ouvre un bandeau `#agenda-en-cours` (titre + dates du projet) et encadre sa ligne
(`.agenda-ligne.en-modif`) : le 11/10/2026, la propriétaire avait ouvert Abidjan Border Forum
(premier bouton « Modifier », liste « À venir ») en croyant ouvrir Cacao Fashion Show.
Essais : `test-admin.js` (étapes 8 et 9) et `test-pages-publiques.js` (page Agenda).

## Expériences des mannequins synchronisées avec l'agenda (12/10/2026)
Chaque projet réalisé avec l'agence (agenda → `parcours_public`, filtré sur la mannequin)
apparaît tout seul dans ses expériences : fiche publique (parcours, sans mention « avec MA2M » depuis le 12/10/2026), CV
(Espace mannequin et tableau de bord), Espace mannequin (bloc « Ajoutés automatiquement par
l'agence », en lecture seule). Rien n'est écrit ni effacé dans `model_projects` : la fusion se
fait à l'affichage, règle unique dans `js/app.js` : `ma2mExperiencesAgence(id)`,
`fusionnerExperiences(agence, propres)`, `memeProjet(a, b)` (même nom, majuscules, accents,
ponctuation et années ignorés, et même année si la mannequin en a indiqué une),
`experiencePourCv(e)`. Un nom d’au moins trois mots contenu mot pour mot dans l’autre compte aussi
(« JNCC/ cacao fashion show » = « Cacao Fashion Show »). Seuls les défilés, shows, shootings, événements et projets comptent
(pas les castings, essayages, formations, masterclasses, rencontres). `ma2mParcours` garde
ses réponses en mémoire : un seul appel au serveur par page et par période. Une ligne écrite par la
mannequin pour le même projet est remplacée par celle de l'agence (et signalée dans son Espace,
où elle peut la supprimer). Parcours MA2M : visages ronds. Essais : `test-pages-publiques.js`
(fiche avec doublons) et `test-espace-experiences.js` (Espace + CV).

## Formulaire d'expérience enrichi (Extension 139, 12/10/2026)
Espace mannequin, étape « Expérience » : type, nom, date (ou année, texte libre), pays, ville,
lieu (salle, hôtel, studio… — nouvelle colonne `model_projects.lieu`), promoteur / styliste /
marque / institution (`promoteur`). Tout est facultatif. Conversion unique
`experienceDepuisBase` / `experienceVersBase` (js/espace-mannequin.js) ; la colonne `lieu`
n'est envoyée que si elle est remplie tant qu'elle n'a pas été vue (avant l'Extension 139).
La fiche publique affiche lieu, ville et pays ; le CV reste court (nom, ville, date) pour ne
pas le surcharger ; la compcard ne liste pas les expériences (seulement leur nombre).

## Menu, Parcours, fiche et Espace (12/10/2026, suite)
- Menu : rubriques à la taille et dans la police du bouton « Espace mannequin de l'agence »
  (0,95 rem, lettres espacées) ; ouverture : rubriques qui arrivent floues puis nettes, grand
  filigrane « MA2M » qui traverse le fond ; appui du doigt : voile rouge qui se remplit, puis la
  page s'ouvre 0,25 s plus tard (`js/menu.js`, classe `appui`).
- Parcours : motion design au défilement (`mettreEnScene`, IntersectionObserver, classes
  `pm-entree` / `pm-vu`) : compteurs lancés à leur arrivée, visages qui éclosent avec anneau et
  pastille, cartes avec filet, titre mot à mot (`decouperTitre`), filigrane qui dérive.
- Fiche : « Avec MA2M » devient un résumé chiffré (plus de liste) — les projets ne sont plus
  montrés deux fois au visiteur ; le détail reste dans « Parcours ». (Résumé retiré le 12/10/2026.)
- Espace mannequin : les lignes qui répètent un projet de l'agence sont masquées, avec un bouton
  « Supprimer ces doublons » (action de la mannequin, avec confirmation).

## SonarQube : programmes d'essai déclarés comme essais (12/10/2026)
`.sonarcloud.properties` : `scripts/tests-visiteur/**` exclu du code du site et déclaré en
`sonar.tests`. Leurs alertes (port tiré au hasard, démarrage du serveur local) faisaient
descendre les notes de fiabilité et de sécurité à C alors qu'ils ne sont jamais envoyés aux
visiteurs. `js/tableau-v2.js` : `ouvrirFicheSure()` signale au journal une panne d'ouverture
de fiche au lieu de la laisser passer inaperçue.

**20/10/2026 (audit général)** : `scripts/base-essai/**` déclaré de la même façon (ses `update`
sans `where` visent exprès une table de la base d'essai jetable). `void` ajouté devant
`entrer()`, `paye()`, `chargerLien()` (js/inscription-simplifiee.js) et `lancer()`
(js/mode-administration.js) : ces fonctions gèrent déjà leurs erreurs elles-mêmes (règle S9383).
Alerte « Browser Storage Poisoning » sur `ma2m_retour_administration` (mode-administration.js) :
fausse alerte, l'adresse relue est filtrée par une liste stricte (js/portail/noyau.js) avant
tout `location.replace`.

## Code recopié → 0 % (12/10/2026)
Regroupements faits pour supprimer les derniers blocs recopiés signalés par SonarQube :
- Boutique : `js/gabarit-boutique.js` (haut de page, menu, barre, panier, bas de page des 6
  pages ; emplacements `data-gabarit-boutique`), polices chargées par `css/marketplace.css`.
- Accueil FR/EN : script de démarrage dans `js/accueil-debut.js` (chargé sans async en haut
  du `<body>`). Candidature / Intégrer l'agence : `css/candidature.css`, visionneuse créée par
  `js/formulaire-candidature.js`. Contact : icônes des réseaux via `data-gabarit="reseaux"`.
- Actualités / Événements : `afficherMediasPublication`, `brancherRedaction`,
  `envoyerPhotosPublication`, `enregistrerPhotosPublication`, `supprimerPublication`
  (`js/publications-lecture.js`, constante `PUBLICATION` dans chaque page). Depuis le 20/10/2026 (code
  recopié signalé par jscpd) aussi : `ouvrirRedactionPublication`, `enregistrerPublication`,
  `messageRedaction`, `montrerFichePublication`, `brancherFicheLecture` et l'état `redaction`
  ({ id, images }) ; chaque page ne garde que ses champs propres (catégorie et vidéo ; date et
  lieu). Essai : `test-publications.js` (publier, titre obligatoire d'un événement, modifier,
  supprimer, se déconnecter). Le bloc d'administration de ces pages (dont « Voir le tableau de
  bord ») ne s'affiche qu'avec une session admin, donc sur l'adresse de l'Administration.
- Verrou du défilement (porte d'entrée, menu, fenêtres) : `js/verrou-defilement.js`, chargé sans
  defer juste avant `js/app.js` sur chaque page (tout en haut du body sur l'accueil).
- CV de la mannequin : `css/cv-mannequin.css` (Espace + tableau de bord, rendu identique au pixel ;
  règles jamais utilisées retirées).
- `js/app.js` : `reduireEnJpeg` (sur `redessinerPhoto`), `messageAccesRefuse`,
  `remplirTailleMinimale` ; `js/messages-candidats.js` : `entreeMessage` (textes identiques).
- `api/_commun.js` : `debutRequete`, `compteurTentatives` (blocage / échec / réussite).
  `api/_r2.js` (à part, pour que les fonctions de connexion n'embarquent pas les modules du
  stockage) : `debutR2`, `repondreR2`, `TYPES_IMAGES`. Comparaison ancien / nouveau sur 41 cas simulés :
  mêmes réponses et mêmes appels à la base. Seul changement : le message d'erreur 500 de
  creer-admin / supprimer-mannequin ne cite plus le nom de la variable secrète.

## Vidéo de la page d'accueil : entière et jamais d'espace noir (12/10/2026)
Demande de la propriétaire (« toute la vidéo en entier » ; sur sa tablette Android, la vidéo
apparaissait puis disparaissait en laissant un espace noir).
- `css/style.css` : écran en hauteur, vidéo verticale **entière** (`object-fit: contain`, plus
  de rognage haut/bas) dans un espace 9:16 limité à la hauteur visible (`100svh`) ; le fond
  flouté remplit les côtés si l'écran est moins haut.
- `js/video-accueil.js` : la vidéo apparaît dès sa première image (`loadeddata`), pas seulement
  quand elle joue. Si la lecture automatique est refusée (économie de données ou de batterie),
  la première image reste visible et le bouton devient « Lire le film » / « Play the film ».
  En cas d'erreur de chargement, le fichier est relancé une fois ; si l'erreur revient,
  l'espace est retiré et le code d'erreur part dans le journal des erreurs du tableau de bord
  (`signalerErreur('video', …)`), pour connaître la cause exacte sur l'appareil concerné.
- Essai visiteur `scripts/tests-visiteur/test-video-accueil.js` : téléphone, tablette,
  ordinateur, lecture refusée, erreur passagère, fichier illisible, anglais.

## Diagnostic de nuit du 12/10/2026 (outils extérieurs)
Contrôles : SonarQube Cloud, Lighthouse (le moteur de Google PageSpeed, lancé en local car le
quota gratuit de l'API PageSpeed était épuisé), validateur W3C (`vnu.jar`, en local : le site
validator.w3.org bloque les envois en série), Mozilla Observatory, SSL Labs.
- **W3C** : plus aucune erreur sur les 48 pages (seul `google5acb001b6b29c80f.html`, fichier de
  vérification Google, doit rester tel quel). Images sans adresse → GIF transparent `data:` ;
  titres de structure invisibles `.u-lecteur-ecran` (css/style.css) pour l'ordre h1 → h2 → h3 ;
  tableau de bord : `meta charset` en tête, blocs `<style>` du `<body>` déplacés dans le `<head>`,
  cartes d'accueil sans h3/p dans les boutons (`.tdb-landing-titre` / `.tdb-landing-texte`).
- **Accessibilité** : titre invisible en tête du bas de page commun (js/gabarit.js) ; bouton
  « sélection » ≥ 32 px sur téléphone ; jours estompés de l'agenda lisibles (css/agenda.css) ;
  panier de la boutique `inert` quand il est fermé, focus géré à l'ouverture/fermeture
  (js/marketplace-commun.js, testé dans test-boutique.js) ; liens de la bulle Quill avec `href`.
- **SonarQube** : remarques bloquantes S3516 (fonctions qui renvoyaient toujours `true` dans
  js/espace-mannequin.js → `enregistrerComplementsIdentite` / `enregistrerComplementsPhysique`,
  jamais bloquantes) et critiques S3504/S3735 corrigées. Essai visiteur
  `test-espace-enregistrement.js` (étapes identité d'une mineure puis mensurations).
- **Vitesse** : le canvas du reflet de l'intro (js/faisceau.js) n'est plus réalloué à chaque
  image ; première photo de l'accueil chargée en priorité (`fetchPriority`).
- **Restent, hors de notre main** : Observatory A+ (110) — l'intégrité SRI est impossible pour les
  scripts Google Analytics et Sentry (leur contenu change) ; SSL Labs A+ sur une adresse de
  Vercel et A sur l'autre (réglage de Vercel) ; pages volontairement non indexées (noindex).

## Photos légères en WebP (12/10/2026)
- `js/app.js` : `envoyerVersionPhoto()` fabrique chaque version réduite (miniature 800 px,
  moyenne 1400 px) en JPEG et, si le navigateur sait écrire le WebP (pas Safari), en WebP.
  Convention sans colonne en base : le JPEG se termine alors par `-w.jpg` (`-n800-w.jpg` pour la
  miniature) et la copie WebP porte le même nom en `.webp`. `urlLegere(url)` donne l'adresse
  WebP à afficher (accueil, The Book, fiche, Qui sommes-nous, Parcours) ; un écouteur global
  d'erreur d'image revient au JPEG si la copie manque ou n'est pas lisible. `supprimerDeR2`
  et `api/supprimer-mannequin.js` suppriment aussi la copie WebP.
- `js/tableau-de-bord.js` : le rattrapage automatique (8 s après l'ouverture) refait les
  versions des anciennes photos avec leur copie WebP — 40 photos au plus par ouverture,
  seulement sur ordinateur (écran ≥ 900 px) hors connexion mobile signalée, et seulement si la
  photo n'a pas été remplacée entre-temps. Les anciennes versions JPEG restent dans le stockage
  (non référencées : liens déjà en cache chez des visiteurs, e-mails…). La marque `-w.jpg` ne
  compte que dans les dossiers `miniatures/` et `moyennes/` (jamais pour une photo d'origine).
- Essai visiteur `scripts/tests-visiteur/test-photos-webp.js`.

## Tableau de bord protégé côté serveur (13/10/2026)
Avant, n'importe qui pouvait télécharger la page du tableau de bord et ses scripts (sans accès
aux données, protégées par la base). Désormais :
- `js/connexion-tableau.js` (sorti de `js/tableau-de-bord.js`) : connexion, code de validation,
  mot de passe / code oubliés, déconnexion, verrouillage d'inactivité. Après une connexion admin
  complète, il demande la **clé d'accès** au serveur, puis recharge la page si elle était réduite.
- Clé d'accès = cookie `ma2m_admin` (HttpOnly, Secure, SameSite=Lax, 12 h) signé HMAC-SHA256 avec
  `SUPABASE_SERVICE_ROLE_KEY` (`cookieAccesTableau` / `cleAccesTableauValide` dans `api/_commun.js`).
  Posée par `api/code-validation-protege.js` quand le code est bon, ou par `api/acces-tableau.js`
  (POST : compte admin sans code, ou prolongation d'une clé valide ; DELETE : déconnexion).
- `middleware.js` : sur `/tableau-de-bord(.html)` et les scripts réservés (liste `SCRIPTS_ADMIN`
  = celle de `config.matcher`), sans clé valide → la page arrive **sans les zones**
  `<!-- ZONE-ADMIN … -->` … `<!-- /ZONE-ADMIN -->` de `tableau-de-bord.html` (lue par une demande
  interne signée et datée de 60 s) et les scripts réservés répondent 404. Clé serveur absente ou
  panne : on laisse passer (comportement d'avant) pour ne jamais enfermer la propriétaire dehors.
- ⚠ Tout nouveau script réservé au tableau de bord : le placer dans une ZONE-ADMIN **et** l'ajouter
  à `config.matcher` et à `SCRIPTS_ADMIN` (le test le vérifie).
- Essai visiteur `scripts/tests-visiteur/test-tableau-protege.js`.
- Copie de test Vercel (« Preview ») : la variable `SUPABASE_SERVICE_ROLE_KEY` doit aussi être
  cochée pour *Preview* dans Vercel (Settings → Environment Variables), sinon la connexion y
  répond « Connexion refusée » (activé par la propriétaire le 13/10/2026).

## Journal du 14/10/2026 : corrections

- **Règles de sécurité gardées en mémoire (vidéo bloquée sur une tablette)** : quand une
  page n'a pas changé, Vercel répond « page inchangée » (304) **sans** les en-têtes de
  sécurité (CSP) de `vercel.json`. Le navigateur garde alors les anciennes règles : la
  tablette de la propriétaire bloquait encore la vidéo servie par Cloudflare (`media-src`
  ajouté le 13/10). **Règle** : quand on change les en-têtes de sécurité de `vercel.json`,
  modifier aussi le contenu des pages concernées (au moins `index.html` et `en/index.html`),
  pour que le navigateur les recharge en entier. Un commentaire le rappelle en tête de ces
  deux pages.
- **`js/surveillance.js`** : la branche « vidéo non chargée » n'interroge plus (HEAD) une
  adresse `photos.maitreakessemodelmanagement.com` (interdite par `connect-src`, d'où une
  fausse alerte « sécurité ») : elle interroge le même fichier par le relais `/book-photos/`
  (`urlParRelais`). Test : `test-video-accueil.js` (aucune demande HEAD vers Cloudflare).
- **Limite connue** : la règle du « 304 sans en-têtes » vaut pour **toutes** les pages. Seules
  les deux pages d'accueil portent le rappel ; si un futur changement d'en-tête concerne
  surtout une autre page, modifier aussi cette page.
- **Agenda sur petit téléphone** (`css/agenda.css`) : en français, la 1re ligne
  « 10 / 2026 » + « ‹ Aujourd'hui › » était plus large que l'écran (jusqu'à 390 px) et
  élargissait tout l'en-tête, boutons « Année Mois Semaine Jour » compris. Resserrée sous
  400 px et 340 px ; les longs titres (Semaine, Jour) passent à la ligne. Test :
  `test-pages-publiques.js` (les 4 vues du calendrier dans un écran de 320 px, sans texte coupé).
- **Journal des erreurs : « Télécharger le fichier pour Claude »** (demande de la propriétaire :
  la copie de 38 erreurs arrivait coupée dans la conversation). Bouton au-dessus de la liste
  (`#erreurs-telecharger-btn`) : crée `journal-ma2m-AAAA-MM-JJ-….md` avec **toutes** les erreurs
  affichées (filtres compris), rangées en 3 groupes (🔴 À corriger, 🟠 À surveiller, 🟢 Pas
  d'action). « Copier pour Claude » copie exactement le même texte (`journalPourClaude()` dans
  `js/tableau-de-bord.js`). Le fichier se joint à la conversation (trombone / « + »).
  Le téléchargement passe par `telechargerFichier()` (`js/app.js`), partagé avec les fiches et
  les CV en image. Test : `test-journal-fichier.js` (100 erreurs simulées, filtre, double appui).
- **Affichage qui saute au retour en arrière** (journal : scores 0,6 à 3,4 sur The Book et
  l'accueil, téléphone). Deux causes : 1) `content-visibility: auto` sur `.medaillon-carte`
  (hauteur provisoire 380 px, ≈ 240 px en vrai) : retiré ; 2) au retour, le navigateur replace
  le visiteur plus bas avant l'arrivée de la liste des mannequins. **Accueil** : 6 cartes
  d'attente (`.medaillon-attente`) dans `#medaillons-accueil`, à la taille des vraies, remplacées
  par `accueil.js`. **The Book** (nombre variable) : `#grille` porte `data-place-reservee` ;
  `js/gabarit.js` (2e chargement, juste après le bas de page) y réserve la hauteur retenue à la
  visite précédente (localStorage `ma2m_hauteur_…`, même clé avec ou sans « .html », par largeur
  d'écran) ; `mannequins.js` appelle `libererPlaceListe(grille, listeComplete())` (hauteur
  retenue seulement sans filtre). Test : `test-affichage-stable.js` (score
  ≤ 0,22 au lieu de 0,71 à 1,93). Le saut juste après « Entrer » est l'ouverture voulue de la porte.
- **Aperçus des liens partagés, VERTICAUX depuis le 01/12/2026** (choix de la propriétaire après un essai réel dans
  WhatsApp : l'image verticale s'y affiche en grand ; Facebook la recadre). `assets/apercus/{fr|en}-{page}.jpg`,
  1080 × 1350, faites par `node scripts/apercus/generer.js` à partir des NOUVELLES couvertures : la page elle-même si
  elle a une couverture (`#couverture`), sinon la couverture de sa rubrique (celle de sa photo de fond
  `assets/fonds/fond-*.webp`) avec le titre de la page ; l'accueil prend la couverture d'« Intégrer l'agence » (sa
  couverture change chaque jour avec les photos de la base : jamais de photo de mannequin au hasard). Après une
  nouvelle couverture : relancer le programme, puis augmenter `?v=` (pages + `middleware.js`, aujourd'hui `?v=3`).
  Les images « luxe » 1200 × 630 et `generer-luxe.js` sont retirés. Historique ci-dessous.
- **Aperçus des liens partagés, une image par page** (demande de la propriétaire : en partageant un
  lien sur WhatsApp, Facebook…, on doit voir de quelle page il s'agit). `assets/apercus/{fr|en}-{page}.jpg`
  (1200 × 630 : logo, surtitre, NOM DE LA PAGE, phrase, adresse), faites par
  `scripts/apercus/generer.js` (mode d'emploi en tête du fichier, polices du site). Balises
  `og:image` (+ `?v=1`, à augmenter après un changement d'image), `og:image:width/height/alt` sur
  31 pages ; ajoutées à `espace-mannequin.html` et `selection.html` (FR/EN). The Book n'utilise plus
  la photo du mannequin à la une (`middleware.js`) ; les fiches `/book/…` gardent la photo du
  mannequin. Test : `test-apercus.js`. WhatsApp garde un ancien aperçu en mémoire quelque temps.
- **Recherche du Book par mesures** (demande de la propriétaire : un recruteur ne connaît pas les
  noms). Catégorie et niveau sur une seule ligne (`.filtres-ligne`, deux rangées de 3 sur
  téléphone). Critères : taille min/max, tour de poitrine, de taille, de bassin, pointure, taille
  haut / bas / complète (calculées par `js/tailles.js`), puis « Plus de critères » : yeux, cheveux,
  carnation, ville, langue, disponibilité, nom. **Chaque critère s'utilise seul** (champ vide = pas
  de filtre ; critère rempli = fiches sans cette mesure écartées). Mesure exacte d'abord ; si aucun
  profil, profils à 2 cm près (1 pointure) avec un message. Compteur + « Effacer les filtres ».
  `js/mannequins.js` (`CHAMPS_FILTRES`, `correspond`). Test : `test-recherche-book.js`.

## Rapidité du site (14/10/2026)

Mesures avant correction (page d'accueil, 2e visite) : chaque page redemandait au serveur ses
~30 scripts et styles (`no-cache, must-revalidate`), un aller-retour par fichier — très lent
depuis Abidjan (une vérification a bloqué l'accueil 10 s) ; le tableau de bord en a 23.

- **Fichiers numérotés** : toutes les pages appellent `js/…` et `css/…` avec `?v=<empreinte>`
  (8 caractères du SHA-1 du fichier). `vercel.json` garde ces adresses **un an** dans le
  navigateur (`immutable`) ; scripts réservés du tableau de bord en `private`. Sans `?v=`, la
  règle d'avant reste (`no-cache`). **Après TOUTE modification d'un fichier js/ ou css/ :
  `python3 scripts/versionner.py`** (sinon les visiteurs gardent l'ancienne version). La série
  de tests le vérifie (`versionner.py --verifier`). Fichiers chargés par un script (jsPDF, QR,
  outil vidéo) : pas de numéro, revérifiés à chaque fois.
- **Plus de `@import` en chaîne** : `css/menu.css` et `css/champs-telephone.css` sont appelés
  par un `<link>` dans chaque page, juste avant le fichier qui les importait (`style.css`,
  `entete-site.css`, `espace-mannequin-correctifs.css`).
- **Copies WebP des anciennes photos** (jusqu'à 420 Ko sans elles, sur l'accueil) : le rattrapage
  automatique du tableau de bord se fait aussi sur tablette (écran ≥ 700 × 600 px, pas un
  téléphone tenu en largeur, hors données mobiles signalées), plus seulement sur ordinateur.
- **Boutique** : la police Google n'est plus importée par `css/marketplace.css` mais appelée par
  un `<link>` dans chaque page `marketplace/`.
- **Scripts réservés du tableau de bord** : jamais gardés en mémoire longue (`private, no-cache`,
  règle à part dans `vercel.json`, même liste que `SCRIPTS_ADMIN` de `middleware.js` — vérifié par
  `test-tableau-protege.js`), pour ne jamais garder une réponse « Introuvable ».
- **Non modifié** : la protection d'accès du tableau de bord (`middleware.js`) demande la page
  deux fois quand la clé de 12 h a expiré (≈ 1,7 s) ; à revoir avec un essai réel (règle 3 de
  CLAUDE.md). La base Supabase répond en 0,3 à 0,8 s par demande (formule gratuite).

## Test visuel : lisibilité et captures (18/10/2026, chantier D du cahier « Architecture »)

`scripts/tests-visiteur/test-visuel.js` (lancé par `lancer.sh`, environ 2 min 30) ouvre les
42 pages publiques FR et EN sur téléphone (390 px) et ordinateur (1280 px), avec la base simulée.

- **Lisibilité — bloquant.** `scripts/tests-visiteur/lisibilite.js` mesure, pour chaque texte
  visible, le contraste entre sa couleur et ce qui est réellement peint dessous (norme WCAG AA :
  4,5 pour 1, ou 3 pour 1 pour un grand texte). Un dégradé est mesuré à l'endroit du texte ; un
  texte posé sur une photo ou une vidéo n'est pas jugé ; un texte caché sous le menu non plus.
  La page est parcourue de haut en bas, puis vérifiée menu ouvert, bandeau cookies affiché et
  formulaires (contact, intégrer l'agence, connexion) envoyés vides.
- **Contrôle du contrôle.** Au début, un texte sombre est posé exprès sur le menu sombre : s'il
  n'est pas signalé, le test échoue (le vérificateur serait cassé).
- **Captures — non bloquant.** Rangées dans `scripts/tests-visiteur/captures/actuelles` (dossier
  non publié). `node test-visuel.js --reference` les enregistre comme référence ; aux passages
  suivants, `comparer-captures.py` écrit `captures/rapport.html` avec la part de chaque capture
  qui a changé et une image où les changements sont en rouge (utile pour repérer une page
  déformée par erreur).
- Premières corrections trouvées par ce test : lien « Intégrer l'agence » du bas de page sur
  fond clair (nouvelle charte, `css/charte-ma2m.css`) et phrase « Accédez à votre espace
  mannequin. » (`css/espace-mannequin-correctifs.css`).
- `lancer.sh` installe aussi les paquets des fonctions serveur (`npm install --no-save`) s'ils
  manquent, car `test-note-integration.js` en a besoin.
- Suite (18/10/2026, soir) : inscription simplifiée (`js/inscription-nouveau.js`) — les trois
  appels à la base passent par `appeler()` : si la connexion coupe, le bouton n'est plus bloqué
  sur « en cours » et un message invite à réessayer (3 défauts SonarQube). Les moyens de paiement
  « bientôt » sont en gris lisible (`css/inscription-nouveau.css`). `test-inscription-simplifiee.js`
  utilise maintenant le contrôle commun `lisibilite.js` (sa copie est supprimée ; la page est lue
  de haut en bas par `lirePageEntiere`, partagée avec `test-visuel.js`) et essaie la connexion
  coupée aux trois étapes (code, « Corriger » — ce qui a été tapé est gardé —, « J'ai payé »).
  Les boutons grisés (désactivés) ne sont pas jugés, comme le prévoit la norme.

### Suivi des 6 points du 20/10/2026
- Registre : filtre « Sans nom » (comptes site sans nom rempli, e-mail affiché, rien n'est supprimé).
- Sorties et suspensions : liste « Formation terminée (24 mois) » avec bouton « Proposer la sortie » (RPC `sortie_proposer`, motif prérempli). Un mannequin « sorti » n'est plus appelé ni relancé (les relances ciblent `statut='actif'`).
- Codes de l'espace mannequin : bouton « Enregistrer son paiement » (fiche) quand l'inscription n'est pas payée, puis « Générer le code ».
- Suppression définitive d'un mannequin d'essai : fonction `mannequin_supprimer` (fichier `supabase-suppression-mannequin.sql`, à exécuter une fois). Principal seulement, code récent exigé, refusée si compte existant, paiement validé ou reçu. Bouton sur la fiche.
- « Tableau du mois » : démarre vide ; liste déroulante pour ajouter des mannequins au suivi (ou « Tous les mannequins actifs »), bouton « Retirer ». La sélection est gardée dans le navigateur de l'appareil (clé `ma2m_suivi_tableau`), rien n'est modifié en base. Les relances automatiques par e-mail (serveur) ne dépendent pas de cette liste.
- Rappel : après toute modification d'un fichier JS/CSS, lancer `python3 scripts/versionner.py` AVANT la mise en ligne (oubli le 20/10/2026 : l'ancien tableau est resté affiché chez la propriétaire).
- Compta : menu dans l'ordre du plan (Portail_Admin_MA2M.html), carte « Mode actuel / Activer le mode légal et la FNE » sur le tableau de bord. Espace 1 : le cadre reste caché (« Chargement… ») tant que le tableau de bord vérifie la session (9 s max).
- Compta : bouton « Envoyer » sur devis/proformas/factures/avoirs (partage du PDF par l'appareil, sinon téléchargement + liens WhatsApp / e-mail avec message prêt) ; page « Accès du comptable » (principal seul : liste, couper/rétablir, lien vers l'invitation).

## Suivi des mannequins (colonne `suivi`) — 20/10/2026
- Le suivi des paiements repose sur la colonne `suivi` de la table des mannequins (remplie automatiquement par le déclencheur `suivi_auto` dès qu'un paiement est validé). Récapitulatif, matrice, mensualités, messages groupés et tableau du mois utilisent tous la même liste (`mannequinsSuivis` dans `js/portail/espace-paiements.js`).
- À exécuter une fois dans Supabase : `supabase-suivi-et-suppression.sql` (colonne `suivi` + fonction `mannequin_supprimer`). Tant que ce n'est pas fait, les tableaux affichent tous les actifs avec un bandeau, et le bouton Supprimer indique que la fonction n'est pas activée.
- Suppression d'un mannequin : réservée au responsable principal, seulement sans compte ni paiement validé.

## Chantier A — couleurs centralisées (20/10/2026)
- `python3 scripts/centraliser-couleurs.py` remplace les couleurs écrites en dur dans `css/*.css` par des variables `--c-…`, définies une seule fois dans `css/jetons.css` (bloc « Palette centralisée »). Rejouable, option `--essai`. Rendu identique (captures comparées : 0 différence).

## Audit général, suite (20/10/2026)
- **Sécurité (SonarCloud « Browser Storage Poisoning »)** : `js/mode-administration.js` ne recopie
  plus l'adresse telle quelle dans `ma2m_retour_administration`. `adresseRetour()` la reconstruit :
  page prise dans une liste fixe (`PAGES_RETOUR`), fiche `?actu=|evenement=|partenaire=` et rubrique
  `#…` gardées seulement si elles n'ont que `[\w-]` (64 caractères au plus). `js/portail/noyau.js`
  refiltre toujours avant d'y retourner. Essai : test-administration.js (adresse piégée sur partenaires).
- **Descriptions Google** (`<meta name="description">`) ramenées entre 130 et 155 caractères :
  inscription-mannequin, qui-sommes-nous, services, actualites (FR et EN).
- **Couverture du book (mannequin.html)** : nom, étiquette et ligne d'infos en blanc sur l'ombre
  de la photo (`css/charte-ma2m.css`, comme « Mannequin à la une ») — ils étaient restés en encre
  foncée depuis le passage du site en clair. Essai : test-pages-publiques.js vérifie leur couleur.
- **Plus d'administration sur le site public** (demande de la propriétaire, 20/10/2026 :
  « l'administration se fait par les applications ») : bouton « Admin » de la barre du haut
  retiré pour tout le monde (js/menu.js ; repère `ma2m_appareil_admin` plus posé par
  js/tableau-v2.js). vercel.json : sur www, `/admin/`, `/tableau-de-bord` et
  `/tableau-de-bord.html` renvoient vers admin.maitreakessemodelmanagement.com (le tableau
  de bord reste l'espace 1 DANS l'Administration). Les notifications du téléphone
  (`/tableau-de-bord.html?notif=…&id=…`) suivent le renvoi : `adresseRetour()` garde aussi
  `notif` et `id`. Essais : test-pages-publiques.js (aucun bouton « Admin », même sur un
  ancien appareil admin), test-administration.js (notification → fiche).

## Refonte « Magazine » (20/10/2026) — tout le site et l'Administration
Choix de la propriétaire : « Magazine 3 » (maquette `maquettes/accueil-magazine.html`, plan et journal
détaillés dans `PLAN-REFONTE-MAGAZINE.md`). Le style s'applique à TOUT (site public, boutique,
Administration, tableau de bord) ; aucune donnée n'a été modifiée.
- **Jetons** (`css/jetons.css`) : bloc « Édition Magazine » (`--mag-scene`, `--mag-papier`, `--mag-encre`,
  `--mag-gris`, `--mag-carte`, `--mag-lignes`, voiles `--mag-voile-*`, polices `--mag-titre` = Big Shoulders
  Display et `--mag-texte` = Work Sans), puis bloc « Édition Magazine partout » qui rebranche les couleurs
  de base (`--fond`, `--surface`, `--encre`, `--sombre`, `--police`…) pour le site ET l'Administration.
  Le mode sombre de l'Administration (`:root.theme-auto`) et les couleurs d'état ne changent pas.
- **Accueil** (`index.html`, `en/index.html`, `css/magazine.css`, `js/accueil.js`) : pages de magazine
  les unes sous les autres, bord à bord, qu'on fait défiler (d'abord « collées » et superposées ; changé le
  20/10/2026 à la demande de la propriétaire : pas de superposition, pas d'espace entre les pages).
  Chaque page prend TOUT l'écran (largeur, et hauteur sous la barre du haut) ; tailles en `cqmin`
  (plus petit côté de la page) ; sur un écran en largeur, « doubles pages » (`@container (orientation:
  landscape)` pour l'intérieur des pages, `@media (orientation: landscape)` pour la page elle-même).
  Couverture : les photos de tous les mannequins défilent en fondu toutes les 5 s (`defilerCouverture`,
  deux images `#couv-img` / `#couv-img-2`), arrêt hors écran, immobile si « moins d'animations ».
  Essai : `test-couverture-accueil.js`.
  Sommaire : la photo est un « tirage de galerie » (`figure.vignette` : marge claire, ombre
  `--mag-ombre-tirage`, légère inclinaison, nom du mannequin en légende `#sommaire-legende`), flottante à
  droite ; titre et lignes en `display: flow-root` pour s'arrêter avant elle. Pages « L'agence » et
  « Nous rejoindre » en hauteur : la photo prend toute la place libre et reste calée sur le visage
  (`object-position: 50% 12%`). Les deux sont contrôlés par `test-couverture-accueil.js`.
- **Polices partout** : `html { font-synthesis-style: none; }` (jetons) — pas de faux italique (nos polices
  n'ont pas de version italique) ; « Qui sommes-nous » alignée sur le reste du site.
- **Actualités / Événements** : titre et catégorie de l'article « à la une » en blanc sur la photo
  (`css/charte-ma2m.css`) ; contrôlés par `test-lisibilite-photos.js` (photos d'essai très claires). Ordinateur et tablette : format 3:4 ;
  téléphone : hauteur de l'écran moins la place des boutons flottants, textes ≥ 12 px. Pages remplies
  depuis l'Administration ; pages en option (agenda, film, partenaires, Instagram) réservées d'une visite
  à l'autre (`localStorage ma2m_magazine_pages`) pour que la page ne saute pas au retour en arrière.
  Sommaire et numéros de page recalculés (MutationObserver). Dos rouge : « Casting ouvert » seulement si
  `casting_projets.actif`. Couverture et « À la une » : version moyenne de la photo (`url_moyenne`).
- **Site public** : fin de `css/charte-ma2m.css` (titres h1 en Big Shoulders capitales, h2 en Big Shoulders sans capitales, en-tête et pied
  de page sur le papier avec filet d'encre, boutons presque carrés via `--bouton-rayon` lu par
  `css/bouton-ma2m.css`). Polices ajoutées dans les 43 pages publiques, `admin/index.html` et
  `tableau-de-bord.html` (autorisées par le CSP : fonts.googleapis.com / fonts.gstatic.com).
- **Administration** : `css/portail.css` (h1 en Big Shoulders, sans capitales : outil de travail), `css/tableau-v2.css` (`--v2-*` rebranchés
  sur les jetons magazine, titre « Tableau de bord » en Big Shoulders, sans capitales).
- **Retirés** : intro animée, porte « Entrer », carrousel, médaillons de l'accueil (`js/accueil-debut.js`,
  `js/intro-faisceau.js`, `js/faisceau.js`, `css/splash.css`). `js/verrou-defilement.js` reste chargé sur
  l'accueil (menu).
- **Tests** : `test-affichage-stable.js` (pages Femmes/Hommes, pas de saut), `test-lisibilite-photos.js`
  (ajouté à `lancer.sh` ; photos d'essai générées ; une photo cachée sous une page opaque ne compte plus).

## Journal du 20/10/2026 : analyse et corrections (zooms de la propriétaire)
La propriétaire zoome souvent elle-même (doigts, clavier, menu du navigateur) ; le journal le
comptait en erreur. `js/surveillance.js` :
- plus de « Zoom inattendu » (zoom sans geste repéré) ; le « Zoom automatique » sur un champ au
  texte de moins de 16 px reste signalé ;
- « Page dézoomée » seulement si le contenu dépasse vraiment de l'écran (`scrollWidth`) ;
- « Page plus large que l'écran » pas mesurée pendant un zoom (`visualViewport.scale` ≠ 1) ;
- « Page figée » : le temps passé dans la fenêtre d'impression (`beforeprint` / `afterprint`)
  est excusé, comme les fenêtres de confirmation.
Essai : `test-surveillance-zoom.js` (zoom simulé en remplaçant `window.visualViewport`).
Autres corrections tirées du même journal :
- tableau de bord (adresse admin.…) : le rattrapage des versions légères des photos télécharge
  l'original par le relais de la même adresse (`/book-photos/…`), et non plus par l'adresse www
  enregistrée en base, refusée par le CSP (`connect-src`) ;
- bloc « Inscriptions mannequins » qui dépassait sur tablette (800 px) : `min-width: 0` sur les
  blocs des grilles et coupure des longs textes (`css/tableau-v2.css`). Essai :
  `test-tableau-largeur.js` ;
- inscription simplifiée : plus de `style="…"` écrit par le script (refusé par le CSP),
  classes `.inn-question` et `.inn-surtitre--serre` ; `test-inscription.js` relève désormais
  les refus du CSP ;
- formulaire de candidature : le message (erreur ou envoi) est ramené à l'écran, pour que le
  visiteur sache pourquoi rien ne part (4 clics sur « Envoyer » relevés sur un petit téléphone).
Sans action : erreurs de traduction automatique ou d'extensions (« user-script », fonctions
« Hk/Fk »), pages lentes et réseau injoignable (connexion du visiteur), vidéo illisible sur
certains vieux téléphones (la page la masque déjà).

## Aperçus des liens au style « Magazine » (20/10/2026)
Demande de la propriétaire : « chaque élément du site a son bel aperçu, conforme au nouveau design ».
- `scripts/apercus/generer.js` refait les 31 images de pages (`assets/apercus/`, FR + EN) et
  l'image de la boutique (`fr-boutique.jpg`, liste `AUTRES`) : papier beige, rubrique rouge, grand
  titre Big Shoulders Display (réduit tout seul pour tenir), texte Work Sans, bandeau rouge « MA2M ».
  Polices : paquets `@fontsource/big-shoulders-display` et `@fontsource/work-sans` (mode d'emploi en
  tête du fichier). Numéro des images passé à `?v=2` (pages et `middleware.js`).
- `middleware.js` : nouvel aperçu d'UN partenaire (`/partenaires?partenaire=ID` : nom, texte, logo ;
  sans logo, l'image de la page). Fiches des mannequins, actualités et événements : inchangés (leur
  photo).
- Boutique (`marketplace/index.html`, `produit.html`) : balises og: ajoutées (image commune).
- Essais : `test-apercus.js` (pages + boutique), `test-middleware-apercus.mjs` (partenaires).

## Visites « comme un humain » du 20/10/2026 (Android, iPhone, tablette, ordinateur) : corrections
- **Bouton « retour » du téléphone** : il referme la fenêtre ouverte (article, album, photo en
  grand, fiche d'un partenaire) au lieu de quitter la page — `window.fenetreOuverte(fermer)` /
  `window.fenetreFermee(fermer)` dans `js/verrou-defilement.js` (une étape d'historique par
  fenêtre ; le menu n'est pas concerné). Essai : `test-retour-fenetres.js`.
- **Pastille WhatsApp** discrète : effacée quand on descend dans la page ou qu'on remplit un champ,
  de retour en remontant (`js/app.js`, `css/charte-ma2m.css`). Essai : `test-whatsapp-discret.js`.
- **Articles** : lignes vides retirées, police de lecture (`--texte`), adresses web et numéros de
  téléphone cliquables (`retirerParagraphesVides`, `rendreLiensCliquables` dans `js/app.js`).
  Essai : `test-texte-articles.js`.
- **The Book** : sur téléphone, mesures repliées (règle CSS, donc sans saut ; bouton
  `.filtres-mesures-bouton`) ; coche dans le coin du filtre choisi (`css/bouton-ma2m.css`) ; bouton
  « + » expliqué. Essai : `test-recherche-book.js`.
- **Menu au clavier** : focus gardé dans le menu ouvert, retour au bouton « Menu » à la fermeture
  (`js/menu.js`). Essai : `test-menu-clavier.js`.
- **Fiche d'un mannequin** : silhouette (photo + lignes) pendant le chargement ; sur téléphone, les
  mensurations passent sous la photo ronde.
- **Âge** : candidatures à partir de 14 ans (`AGE_MINIMUM`, `js/formulaire-candidature.js`), plus
  d'âge maximum ; critères mis à jour (Intégrer l'agence, Qui sommes-nous, FR/EN). Essai :
  `test-visiteur.js` (12 ans refusés).
- **Accueil** : bouton « Activer le son » centré (il sortait de l'écran) ; sommaire « Les
  visages : femmes / hommes » ; l'annonce du bandeau (écrite en français) n'est plus affichée sur
  la version anglaise, qui garde son bandeau des services ; étiquette « Infos du jour » centrée.
- Étoiles sur « Nom complet » et « E-mail » du formulaire de candidature.

## Niveau supérieur après le contrôle extérieur du 26/10/2026
Contrôle : Mozilla Observatory A+ (110), SSL Labs A+, W3C sans erreur sur les 29 pages en ligne,
axe (accessibilité) sur les 28 pages publiques, SonarCloud. Chantiers menés :
- **Éditeur de texte à la demande** (⚠ 16/11/2026, audit B-P12 : `editeurRicheDiffere`, `preparerEditeursDifferes` et
  `chargerQuill` ont été retirés de js/app.js, plus appelés depuis la nouvelle Administration ; le paragraphe qui suit
  décrit l'ancien fonctionnement) : Quill (≈ 200 Ko) n'est plus chargé par les pages Actualités,
  Événements et Partenaires. `editeurRicheDiffere()` (js/app.js) rendait une poignée ; Quill se charge
  quand l'agence est reconnue (`verifierAdmin` → `preparerEditeursDifferes`) ou à l'ouverture d'un
  formulaire. Toujours `await poignee.preparer()` avant `lireContenuEditeur` /
  `chargerContenuDansEditeur` (sinon erreur volontaire : un texte vide serait enregistré). Essais :
  test-publications.js (agence : éditeur présent, texte repris et gardé ; partenaires ; visiteur :
  aucun fichier Quill téléchargé).
- **SonarCloud S8786** (expressions qui peuvent devenir très lentes) : `rognerBlancs` (empreinte des
  traductions, js/app.js et middleware.js — deux environnements différents, même règle),
  `sansDernierMot` (middleware.js), montants FCFA par `toLocaleString('fr-FR')`, règle d'e-mail
  unique `EMAIL_VALIDE` (api/_commun.js côté serveur, js/app.js côté navigateur), lignes de texte
  collé (titres, puces) lues d'une seule façon. **S3516** : `versAnglais` modifie les lignes sur
  place et ne rend plus rien.
- **Google** : fiche d'identité unique de l'agence sur l'accueil (`"@id": ".../#agence"`), à laquelle
  renvoient Qui sommes-nous (AboutPage), Services (prestations), Contact (ContactPage, téléphones,
  e-mail) ; fiche « Person » sur chaque fiche mannequin (js/fiche-mannequin.js, une seule balise).
  Ces blocs ont leur empreinte dans le CSP de chaque page (scripts/verifier-csp.py).
- **Accessibilité** : contenu des pages rangé dans `<main>` (20 pages) ; pastille WhatsApp dans un
  `<aside>` (css/style.css : `body:has(.whatsapp-flottant)`). Essai `test-accessibilite-axe.js`
  (axe, WCAG 2.2 AA + bonnes pratiques, 28 pages, téléphone).
- Reste à faire par la propriétaire : inscription sur hstspreload.org (l'en-tête est déjà prêt).
- **Inscription hstspreload.org (26/10/2026)** : l'adresse sans « www » doit répondre avec
  `includeSubDomains; preload`. La redirection « domaine nu → www » de Vercel (réglage Domains)
  n'envoie que `max-age` : elle est remplacée par la première règle de `redirects` de vercel.json
  (hôte `maitreakessemodelmanagement.com` → `https://www.…/:chemin*`, permanente), qui reçoit
  l'en-tête HSTS complet. Dans Vercel › Settings › Domains, le domaine nu doit être relié à
  Production **sans** redirection. Le middleware passe avant ces redirections : il renvoie lui-même
  le domaine nu vers www (`versWww`, middleware.js), sinon l'accueil était servi sans www et ses styles
  bloqués (incident du 26/10/2026, 19 h 50, réglage Vercel remis aussitôt).

## Grand test du 26/10/2026 (20h) — dernière mise en ligne avant le gel

Visites du site en ligne sur iPhone 13, Pixel 7 (Android), iPad et MacBook (Chromium avec profils
d'appareil ; WebKit n'est pas installé dans l'environnement de test), FR et EN, toutes les pages
du plan du site + fiche Book + confirmer/places + page 404 + entrée de l'Administration : aucune
erreur de script, aucun blocage CSP, aucune ressource manquante, aucune page plus large que l'écran.
Le script de visite est rangé hors du dépôt (mesure des décalages « layout-shift » par page).
Corrections :
- **Ancienne application sur www** (journal : manifeste bloqué par le CSP) : `app/sw.js` se retire
  lui-même quand il tourne sur www (vide sa copie, se désinscrit) ; `vercel.json` laisse
  `www/app/sw.js` sans renvoi pour que les téléphones concernés le récupèrent, tout le reste de
  `www/app/*` renvoie vers mannequin.
- **Pages qui sautaient** : /parcours (place du mois réservée avant les données, `css/parcours.css`),
  /en/partenaires (le message « aucun partenaire » était masqué avant la traduction, ce qui
  libérait la place réservée : `js/partenaires.js`), /confirmer et /places (bloc recentré quand le
  projet arrivait : départ du haut + hauteur du logo, `css/style.css`), écran d'entrée
  (`font-display: block` pour Allison, préchargée).
- Programmation défilé : jours du projet jusqu'à 60, comme l'Agenda.
Expliqués sans correction : jauges d'envoi de /integrer-agence (elles apparaissent sous le bouton
après le clic, c'est voulu) ; « délai dépassé » des fiches le 21/10 (connexion lente du visiteur,
second essai automatique déjà en place) ; envoi de photo coupé (3 essais automatiques dans
`uploaderVersR2`, message clair sinon) ; alerte CSP « style en ligne » sur l'accueil (extension du
navigateur du visiteur, la page n'a aucun style en ligne).

## Menu de l'Administration plus lisible (27/10/2026, demande de la propriétaire)
Mots du menu agrandis (17 px sur ordinateur, 18 px sur téléphone et tablette ; menu latéral élargi à
300 px) et blocs (compartiments) bien détachés : carte claire, contour net, ombre légère, titre rouge
séparé de ses lignes par un trait (`css/admin-vivante.css`, `.compartiment` et `.nav`).

## Couleurs : rouge mat et blanc partout (27-28/10/2026, choix de la propriétaire)
Le site public, l'écran d'entrée, l'Administration et l'application des mannequins ont **une seule
définition des couleurs**, dans `css/jetons.css` (plus de couche posée par-dessus : l'ancien
`css/applis-rouge-mat.css` a été supprimé le 28/10/2026, ses règles reportées à la source).
- **Fond** : rouge très mat `--rouge-mat` #7C2128 ; ce qui doit ressortir (anciennes zones noires,
  étiquettes sur les photos, pied de page, carte du prochain rendez-vous) : rouge profond
  `--rouge-profond` #5A141B. **Blocs, menus, cartes, formulaires** : blancs.
- **Boutons** (`css/bouton-ma2m.css`, `.btn` de l'Administration, `.ap-btn` de l'application) :
  blancs à écriture rouge mat sur le rouge ; rouge mat à écriture blanche dans un bloc blanc
  (variables `--bouton-fond`, `--bouton-texte`, `--bouton-survol`). Exception voulue : la « grande
  barre rouge » Télécharger l'application (`css/installation.css`) reste rouge (rouge profond cerné
  de blanc), parce que la vidéo d'installation la montre ainsi.
- **Exception** : le grand titre « MA2M » de la couverture garde son rouge vif d'origine
  (`--rouge-logo` #C8102E, demande de la propriétaire du 28/10/2026).
- **Deux contextes** : par défaut on est « sur le rouge » (écriture blanche) ; dans un bloc blanc
  (liste « BLOCS BLANCS » de `css/jetons.css`), les mêmes variables valent « écriture foncée » ; dans
  ce qui ressort (liste « CE QUI RESSORT »), « écriture blanche sur rouge profond ». Les noms dérivés
  (`--texte-corps`, `--mag-…`, `--av-…`, `--ap-…`, anciens noms de l'espace mannequin) sont déclarés
  sur `*, ::before, ::after` : ils se recalculent dans chaque élément et suivent donc le contexte.
  **Tout nouveau bloc à fond blanc doit être ajouté à la liste BLOCS BLANCS**, sinon son texte
  devient blanc sur blanc (les tests de lisibilité le signalent).
- **Transparences** (voiles sur les photos, ombres, survols) : jetons `--rouge-profond-aNN`,
  `--rouge-mat-aNN`, `--blanc-aNN`, `--ombre-aNN` (NN = opacité en %). Les anciens noirs, beiges et
  rouges vifs de toutes les feuilles ont été convertis le 28/10/2026 ; la palette `--c-…` ne garde que
  les couleurs encore utilisées.
- **Gardien des couleurs** (`scripts/tests-visiteur/couleurs-autorisees.js`, promis à la propriétaire) :
  appelé par `test-visuel.js` (34 pages du site), `test-contraste-applis.js` (toutes les pages de
  l'Administration, avec un contrôle du contrôle : un fond noir posé exprès doit être vu) et
  `test-app-mannequin.js` (chaque écran de l'application). Il échoue si un fond visible n'est ni rouge
  ni blanc (photos, vidéos, couleurs d'état vert/orange/bleu, logos des réseaux et graphiques exceptés).
- **Mur de photos derrière le titre des pages** (28/10/2026, choix de la propriétaire) : `murDeTitre` dans
  `js/app.js` pose huit visages des mannequins publiés (petites versions, lues une fois par visite dans
  `sessionStorage`), très atténués sous un voile rouge mat (`.mur-titre`, `css/charte-ma2m.css`), derrière la
  première section titrée des pages publiques ; pas sur l'accueil, « Qui sommes-nous » ni la fiche d'un mannequin.
  Test : `scripts/tests-visiteur/test-mur-titre.js`. (Un essai « verre dépoli » sur tout le site a été refusé :
  trop lourd pour les téléphones.)
- Le logo est passé en blanc par un filtre (`brightness(0) invert(1)`) dans l'en-tête du site, de
  l'Administration, de l'application et sur l'écran d'entrée.
Sources de la vidéo d'installation : `outils/video-installation/` (non publiées ; version 5 du
28/10/2026 validée par la propriétaire : rouge, noir et blanc, repère de toucher, voix Kokoro).

## Retours des essais réels du 28/10/2026 (après-midi)

- **Fiche d'un mannequin plus rapide** (`js/fiche-mannequin.js`) : photos, expériences, mesures et
  adresse sont demandées en même temps que le profil (avant : cinq attentes l'une après l'autre).
  Une demande Supabase part à chaque `then` : elles sont enveloppées dans `Promise.resolve` pour ne
  partir qu'une fois. Essai : `test-fiche-rapide.js` (profil volontairement lent).
- **The Book en planche contact** (`css/style.css`, `#grille`) : 5 photos par ligne sur ordinateur,
  4 sur tablette (≤ 1100 px), 3 sur téléphone (≤ 640 px, nom seul sur la photo).
- **Application des mannequins sur toute la largeur** (`css/mannequin-app.css`, `--ap-largeur`,
  1100 px sur ordinateur). `test-app-mannequin.js` passe aussi sur tablette.
- **Bande « Télécharger l'application » rouge foncé partout**, comme dans la vidéo : ses deux
  boutons portent `data-bouton-libre` (sinon la règle des boutons blancs du site la rendait blanche).
  Vérifié dans `test-installation.js`.
- **Page grise à l'ouverture de l'application installée** : ancienne couleur d'ouverture (#F1ECE5)
  gardée par Android ; le manifeste dit #7C2128 depuis le 28/10 ; Android la met à jour seul (ou
  désinstaller / réinstaller).
- **SonarCloud** : `document.fonts.ready.then(couperEdito, couperEdito)` (`js/accueil.js`).

## Fiche mannequin : la grande photo part tout de suite (31/10/2026)
Mesure en ligne avant correction (téléphone, ouverture directe de /book/…) : la grande photo
(107 Ko) n'était demandée qu'au bout de ≈ 5,3 s, après deux demandes posées l'une après l'autre
(nom d'adresse, âge) et une demande d'identité faite deux fois (fiche et compteur de visites).
Corrections : `js/fiche-mannequin.js` lance la photo (`new Image()`, `fetchpriority="high"`) dès que
la liste des photos arrive, et demande l'âge (`ages_mannequins`) en même temps que le reste ;
`js/adresse-fiche.js` ne pose la demande d'identité qu'une fois par page (id et nom d'adresse lus
ensemble). Essai : `test-fiche-rapide.js` (âge et photo avant la réponse du profil, une seule demande
d'identité par l'adresse /book/…) — il échoue sur l'ancienne version.

## Actualités et événements : brouillon et photos ajoutées en plusieurs fois (31/10/2026)
- **Photos en plusieurs fois** (`js/admin/site-contenu.js`) : un nouveau choix s'ajoute aux photos déjà
  choisies (un même fichier une seule fois), chacune a son « ✕ », au plus 30 à la fois (`MAX_PHOTOS`).
- **Brouillon** (`js/admin/brouillons.js`, partagé : `P.brouillon.lire/ecrire/effacer`) : titre, champs,
  texte et photos choisies (pas encore envoyées) sont gardés dans CE navigateur (IndexedDB), clé
  `publication:<type>:<id ou nouvelle>`, retrouvés en revenant sur la page (même après l'avoir fermée),
  effacés à la publication, à la suppression ou au bout de 30 jours. Rien n'est envoyé tant qu'on
  n'a pas appuyé sur « Publier ».
- Essai : `scripts/tests-visiteur/test-brouillon-photos.js`.

## Modifier les photos d'un article déjà publié (31/10/2026, chantier 9)

Avant, en modifiant une actualité ou un événement, on ne pouvait qu'AJOUTER des photos. Désormais,
sous chaque photo déjà en ligne (`#pub-en-ligne`, `js/admin/site-contenu.js`) : flèches (ordre),
étoile (couverture), croix (retirer), « Remplacer » (une autre photo à la même place : la nouvelle est
envoyée, la même ligne pointe vers elle, la couverture la suit, l'ancien fichier est effacé après la base ;
si la base refuse, le nouveau fichier est effacé), et « Annuler » pour tout remettre.
- Rien n'est écrit avant « Enregistrer » ; ces choix (numéros des photos, pas les fichiers) font partie
  du brouillon (`js/admin/brouillons.js`).
- Il faut garder au moins une photo (ou, pour une actualité, un lien vidéo), seulement si on a touché
  aux photos (un ancien article sans photo reste modifiable).
- Enregistrement : `sauverPublication` (texte, photos ajoutées) puis, seulement si les photos ont changé,
  `appliquerPhotosEnLigne` (`js/publications-ecriture.js`) : base d'abord (lignes retirées — avec vérification si
  la base en efface moins que prévu —, ordre, couverture), PUIS les fichiers retirés sont effacés du
  stockage (`supprimerCheminsImagesSite`). Les tables de photos n'ont pas de colonne d'ordre : l'ordre
  des pages publiques suit `created_at`, donc les photos gardées sont renumérotées (1 seconde d'écart)
  à partir de la plus ancienne, avant les photos ajoutées. Aucune modification de la base n'a été
  nécessaire (droits RLS de l'Administration déjà en place pour modifier et supprimer).
- Couverture : celle choisie si elle reste (ou une ancienne image hors de la liste), sinon la première
  photo restante — même règle à l'écran (`couvertureEffective`) et à l'enregistrement.
- Icônes dessinées (`P.icone`, `js/admin/coque.js`) : le nettoyage des émojis en tête des boutons
  (`harmoniserEcransPartages`) effaçait ◀ ▶ ★.
- Essai : `scripts/tests-visiteur/test-photos-article-publie.js` (dans `lancer.sh`).

## Candidatures : plus d'ajout de photos par l'agence (31/10/2026, chantier 11)

Dans la fiche d'une candidature (`js/admin/site-dossiers.js`), l'agence ne peut plus ajouter ni remplacer
de photo (envoi vers Google Drive retiré) : seule la candidate envoie ses photos, par le formulaire public
(`js/formulaire-candidature.js`, qui garde `envoyerPhotosVersDrive` de `js/app.js`). L'agence voit toujours
les photos, les agrandit et peut en supprimer une (confirmation, base d'abord puis fichier). Les mannequins
déjà inscrites ne sont pas concernées. Essai : `test-nouvelle-admin-castings.js` (étape 4).

## Un seul mécanisme pour choisir des photos dans l'Administration (31/10/2026, chantier 10)

Inventaire des envois d'images de l'Administration :
| Endroit | Fichier | Avant | Maintenant |
|---|---|---|---|
| Actualités, événements | `js/admin/site-contenu.js` | plusieurs photos, en plusieurs fois (chantier 8) | mécanisme partagé |
| Photos du Book d'une mannequin | `js/admin/site-mannequins.js` | envoyées dès le choix, sans aperçu | mécanisme partagé : aperçu, « ✕ », bouton « Envoyer les N photos choisies » ; une photo qui n'a pas pu partir reste choisie |
| Remplacer une photo du Book, logo partenaire, photo du fondateur, photo des informations agence | `site-mannequins.js`, `site-contenu.js`, `site-vitrine.js`, `site-infos.js` | une seule image | inchangé (une image), photos d'iPhone (HEIC) acceptées partout |
| Candidatures | `js/admin/site-dossiers.js` | ajout et remplacement par l'agence | retirés (chantier 11) |
| Vidéo d'accueil, justificatifs de comptabilité | `site-video.js`, `js/portail/espace-compta*.js` | vidéo, PDF | hors périmètre (pas des photos de galerie) |

Mécanisme partagé : `js/admin/photos-choisies.js` (`P.photosChoisies(cle, { max, quandChange })`, chargé dans
`PIECES` de `js/admin/site.js`) : les choix s'ajoutent, un même fichier une seule fois, « ✕ » pour retirer,
au plus `max` (30), rien n'est envoyé avant le bouton de la page. Actions génériques
`photos-choisies-ajouter` / `photos-choisies-retirer` (attribut `data-panier`). Aucune suppression de photo
de mannequin sans le clic de l'agence (seule la croix d'une photo déjà en ligne supprime, avec confirmation).
Au passage : l'étiquette « Compcard » des photos du Book était blanc sur blanc (`--av-rouge` est devenu
blanc avec le thème rouge et blanc) ; d'autres règles de `css/admin-vivante.css` utilisent encore
`--av-rouge` comme fond : à revoir avec le nettoyage des couleurs à la source.
Essais : `test-brouillon-photos.js`, `test-photos-article-publie.js`, `test-nouvelle-admin-contenu.js`,
`test-nouvelle-admin-mannequins.js`.

## Compcard : grande photo en entier (31/10/2026, demande de la propriétaire)

`construireCanvasCompcard` (`js/app.js`) : la grande photo (case 92 × 130 mm) remplissait la case en
coupant le reste ; une photo en pied perdait la tête et les pieds. `dessinerEntiere` : si remplir la case
couperait plus de 6 % de la photo, elle est posée entière et centrée, et les bandes qui restent montrent la
même photo floutée (réduite à 24 px puis agrandie, ce qui marche sur tous les navigateurs) et assombrie ;
sinon, remplissage comme avant. Les 4 petites cases ne changent pas. Essai : `test-compcard-entiere.js`.

### Suites de la relecture du 31/10/2026 (lot C)
- Brouillon : aucun brouillon n'est écrit tant que rien n'a changé par rapport à la page ouverte (état de
  départ pris 300 ms après le chargement de l'éditeur, qui retouche le texte chargé) ; revenir à l'identique
  efface le brouillon. Le brouillon garde la version de la publication sur laquelle il a été fait (`base`) :
  si elle a changé depuis (modifiée ailleurs), on demande « Reprendre mon brouillon » / « L'ignorer » au
  lieu d'écraser en silence ; « Ignorer ce brouillon » est toujours proposé.
- Photos d'un article : règle de couverture partagée `choisirCouverture` (`js/publications-ecriture.js`), utilisée par
  l'aperçu et par l'enregistrement ; un enregistrement interrompu en cours de route garde ce qui est fait
  (`ancienneUrl`, `aEffacer`) pour qu'un nouvel essai termine ; mises à jour de l'ordre envoyées ensemble ;
  « Annuler » remet tout (ordre et couverture compris).
- `ma2mIdFiche` (`js/adresse-fiche.js`) ne garde qu'une réponse réussie (après un échec ou 15 s sans
  réponse, le 2e essai de la fiche refait une demande).
- Book : les photos ajoutées pendant un envoi restent choisies.
- Ordre des photos par `created_at` (pas de colonne d'ordre) : choix assumé pour ne pas toucher la base ;
  une colonne `ordre` serait plus propre (fichier SQL à prévoir avec la propriétaire).

## Site dynamique, étape 1 : fiche d'un mannequin préparée par le serveur (01/11/2026)

Décision de la propriétaire (31/10/2026, `PLAN-SERVEUR.md`, chemin A). `middleware.js` (`ficheRemplie`) :
pour `/book/nom` et `/en/book/nom`, un visiteur reçoit la page `mannequin` déjà complétée :
- bloc `<script type="application/json" id="fiche-donnees">` : `{ id, slug, profil, photos, age }`, mêmes
  colonnes que celles lues par `js/fiche-mannequin.js` (jamais la date de naissance ni les coordonnées) ;
  posé juste après `<body>` (la page n'a pas de `<main>`) ; texte passé par `jsonSur` (rien d'injectable) ;
- `<title>`, `meta description` et `link rel="canonical"` de la mannequin (lus sans programme) ;
- `link rel="preload"` de la grande photo (même choix que `photosAffichees`, `couvertureFiche`) ;
- `Cache-Control: no-cache` : rien n'est gardé en mémoire, une fiche modifiée se voit tout de suite.
La base est lue en même temps que la page, 1,2 s au plus (`ATTENTE_FICHE`) ; base lente ou en panne,
profil non publié, requête autre que GET : la fiche part comme avant (réécriture vers `/mannequin?id=…`,
la page se remplit elle-même). Outil commun `pageRemplie` (sa propre demande de la page porte l'en-tête `x-ma2m-remplie` : pas de boucle).
Côté navigateur : `js/adresse-fiche.js` lit le bloc (`window.ma2mFicheServeur`, identifiant et nom
d'adresse sans demande), `js/fiche-mannequin.js` y prend profil, photos et âge (expériences et mesures
supplémentaires restent demandées par la page). Aucune nouvelle fonction serveur.
Essai : `scripts/tests-visiteur/test-fiche-serveur.js`.

## Site dynamique, étape 2 : The Book préparé par le serveur (01/11/2026)

`middleware.js` (`bookRempli`) : pour `/mannequins` et `/en/mannequins` (avec ou sans `.html`), un visiteur
reçoit la page avec le bloc `<script type="application/json" id="book-donnees">` : `{ profils, photos }`
(mêmes colonnes et mêmes fonctions que `js/mannequins.js` : liste publiée, puis
`photos_couverture_petites` ou l'ancienne `photos_couverture_mannequins`), 1,2 s au plus pour les deux
lectures ; sinon (base lente ou en panne, robot d'aperçu, requête autre que GET) la page part comme avant.
`Cache-Control: no-cache`. Outil commun `pageRemplie`.
`js/mannequins.js` (`lireBook`) et le mur de photos du haut de page (`murDeTitre`, `js/app.js`) utilisent
le bloc s'il est là. Essai : `test-book-serveur.js` ; `test-middleware-apercus.mjs` vérifie qu'un robot
reçoit toujours la page habituelle du Book.

## Site dynamique, étape 2 (suite) : actualités et événements préparés par le serveur (01/11/2026)

`middleware.js` (`publicationsRemplies`) : `/actualites`, `/evenements` (et `/en/…`, avec ou sans `.html`,
avec ou sans `?actu=` / `?evenement=`) : bloc `<script type="application/json" id="publications-donnees">`
`{ liste, photos }` (mêmes lectures que `js/actualites.js` / `js/evenements.js` : liste triée, puis les
identifiants des photos pour leur nombre) et la photo « À la une » annoncée en tête (`preload`). Lu par
`publicationsServeur()` (`js/publications-lecture.js`, partagé par les deux pages). 1,2 s au plus ; sinon (base
lente ou en panne, robot d'aperçu — qui garde son aperçu d'article —, autre que GET) comme avant.
Outil commun `pageRemplie`. Essai : `test-publications-serveur.js`.

## Site dynamique, étape 2 (fin) : partenaires, agenda, parcours, qui sommes-nous (01/11/2026)

Toutes les pages publiques qui affichent des données de la base partent déjà remplies par le serveur
(`middleware.js`, outil commun `pageRemplie` / `reponseHtml`), lues côté page par `donneesServeur(id)`
(`js/app.js`) ; sans bloc (base lente plus de 1,2 s, en panne, robot d'aperçu, autre que GET), chaque page lit
la base elle-même comme avant :
| Page | Fonction serveur | Bloc | Lu par |
|---|---|---|---|
| Accueil | `accueilRempli` (5 min en mémoire) | `accueil-donnees` | `js/accueil.js` |
| Fiche `/book/nom` | `ficheRemplie` | `fiche-donnees` | `js/adresse-fiche.js`, `js/fiche-mannequin.js` |
| The Book | `bookRempli` | `book-donnees` | `js/mannequins.js`, mur de photos (`js/app.js`) |
| Actualités, événements | `publicationsRemplies` | `publications-donnees` | `publicationsServeur` (`js/publications-lecture.js`) |
| Partenaires | `partenairesRemplis` | `partenaires-donnees` | `js/partenaires.js` |
| Agenda | `agendaRempli` | `agenda-donnees` | `js/agenda.js` (pas l'encart de l'accueil) |
| Parcours | `parcoursRempli` (période vérifiée par la page) | `parcours-donnees` | `js/parcours.js` (`projetsAvecNoms`, `js/app.js`) |
| Qui sommes-nous | `quiSommesNousRempli` (une photo au hasard par mannequin) | `qsn-donnees` | `js/qui-sommes-nous.js` |
Pages au texte fixe (services, mentions légales, confidentialité, 404, réinitialisation) : servies telles
quelles. Formulaires : étape 3 de `PLAN-SERVEUR.md`. Essais : `test-fiche-serveur.js`, `test-book-serveur.js`,
`test-publications-serveur.js`, `test-pages-serveur.js` (partenaires, parcours, qui sommes-nous, agenda).

## Liste de présence des cours du dimanche (01/11/2026, chantier 14, partie 1)

Décisions de la propriétaire (31/10/2026, `SUIVI-CHANTIERS.md`). **Base** : `supabase-presences.sql`
(Extension 142, rejouable ; essais `scripts/base-essai/essais-presences.sql`) : tables `presences`
(mannequin du registre, dimanche, `present` ou `excuse`) et `presences_seances_annulees` ; RLS sans aucune
lecture ni écriture directe : tout passe par les fonctions `presences_mois`, `presences_periode`,
`presence_marquer`, `presences_seance_annuler` (équipe connectée à l'Administration : `portail_role()`) et
`mes_presences` (la mannequin connectée, SES présences, lecture seule). Refusé : un autre jour qu'un
dimanche, un dimanche à venir, une séance annulée (l'annuler efface ses cases).
**Calcul partagé** `js/presences-calcul.js` (`window.Presences`) : dimanches du mois, état d'un dimanche
(présente, excusée, absente = dimanche passé non coché, annulée, avant l'entrée, à venir), bilan et mention
(toutes = assidu ; ≥ 75 % bien ; ≥ 50 % passable ; moins = insuffisant, « À améliorer » côté mannequin ;
aucune = absent ; les excusées et annulées ne comptent pas), synthèse sur une période. Essai
`test-presences-calcul.js`.
**Administration** `js/admin/site-presences.js` (rubrique « Liste de présence », groupe Mannequins) :
tableau du mois (toucher : vide → vert → orange → vide, enregistré aussitôt, mention recalculée sans
recharger), annuler / rétablir une séance, recherche, mois précédent / suivant, « Synthèse » (période,
détail par mois, impression). Essai `test-presences-admin.js`. **Application** (`js/mannequin-app.js`) :
onglet Profil, « Mes cours du dimanche » (le mois en couleurs, mention, « Bravo » pour un mois parfait,
historique) ; carte sur l'Accueil ; `js/presences-calcul.js` dans le cache hors ligne (`app/sw.js`, v8).
Essai : `test-app-mannequin.js`. Couleurs d'état vert #1E7A45 / orange #9A5800 / rouge mat (contraste ≥ 5).

## Anniversaires automatiques (01/11/2026, chantier 14, partie 3)

Idée gardée par la propriétaire (31/10/2026). **Base** : `supabase-anniversaires.sql` (Extension 143 ;
essais `scripts/base-essai/essais-anniversaires.sql`) : `anniversaires_du_jour()` (mannequins actives du
registre nées ce jour-là ; un 29 février → le 28 les années non bissextiles ; pas encore souhaitées cette
année) et `anniversaire_noter()` (une fois par an : table `anniversaires_envoyes`, puis le message dans
l'application par `app_message_auto`, d'où la notification du téléphone). Clé serveur seulement.
**Serveur** : la tâche planifiée de Vercel passe désormais **tous les jours à 8 h** (`vercel.json`, avant
seulement le 3 et le 5) ; `api/portail.js` souhaite les anniversaires chaque jour (une panne n'empêche
jamais les relances des mensualités du 3 et du 5) : noté d'abord, puis l'e-mail (à la mannequin, au parent
pour une mineure), puis un récapitulatif à l'agence avec les messages WhatsApp déjà écrits (pas d'envoi
WhatsApp automatique). **Textes** : `js/messages-anniversaire.js` (partagé). Essai : `test-anniversaires.js`.

## Mannequin du mois (01/11/2026, chantier 14, partie 3)

**Base** : `supabase-mannequin-du-mois.sql` (Extension 144 ; essais `essais-mannequin-du-mois.sql`) : table
`mannequin_du_mois` (un mois → une mannequin active, un petit mot), fermée ; `mannequin_du_mois_choisir`
(équipe, mois en cours ou à venir ; dépose le message de félicitations dans l'application, une fois),
`mannequins_du_mois_historique` (équipe, 12 mois), `mannequin_du_mois_actuelle` (public : seulement si sa
fiche est publiée au Book — sinon son nom n'est jamais montré). **Administration** : carte en haut de la
« Liste de présence » du mois en cours (proposées : les assidues de tous les cours du mois précédent ; ou
une autre au choix). **Site** : bandeau en haut du Book (`js/mannequins.js`, vers sa fiche). **Application** :
carte « Vous êtes la mannequin du mois ! » sur l'Accueil. Essais : `test-presences-admin.js`,
`test-book-serveur.js`, `test-app-mannequin.js`. (Le bulletin trimestriel, à venir, servira aussi à départager.)
- Signe « à payer » / « retard » à côté du nom dans la Liste de présence (01/11/2026) : `presences_mois`
  renvoie `mensualite` (état du mois affiché, `mensualite_etat`) seulement à qui a accès aux Paiements ;
  rien avant l'entrée de la mannequin ni pour un mois à venir. **Le fichier `supabase-presences.sql` est à
  recoller** (rejouable) pour l'activer.

## Bulletins trimestriels (01/11/2026, chantier 14, partie 3)

**Base** : `supabase-bulletins.sql` (Extension 145 ; essais `essais-bulletins.sql`) : table `bulletins`
(mannequin, trimestre = 1er jour du trimestre, `notes` jsonb : marche, posture, photo, expression, attitude,
chacune de 1 à 5 — `bulletin_notes_valides`, appréciation, `publie`), fermée ; `bulletins_trimestre` et
`bulletin_enregistrer` (équipe ; jamais un trimestre à venir ; publier dépose UN message dans l'application),
`mes_bulletins` (la mannequin : ses bulletins publiés, lecture seule). **Calcul partagé** :
`Presences.COMPETENCES`, `trimestre`, `trimestreVoisin`, `moyenne` (`js/presences-calcul.js`).
**Administration** `js/admin/site-bulletins.js` (rubrique « Bulletins trimestriels », groupe Mannequins) :
une fiche par mannequin (présences du trimestre d'après la liste de présence, 5 notes, appréciation,
« Enregistrer », « Enregistrer et publier » après confirmation, « Imprimer » ce seul bulletin pour le
parent). **Application** : « Mes bulletins » dans l'onglet Profil (moyenne, étoiles, appréciation).
Essais : `test-bulletins-admin.js`, `test-app-mannequin.js`.

## Mensurations suivies dans le temps (01/11/2026, chantier 14, partie 3)

**Base** : `supabase-mensurations.sql` (Extension 146 ; essais `essais-mensurations.sql`) : table
`mensurations_historique` (relevé daté des 7 mensurations, fermée) ; déclencheur `trg_mensurations_suivre`
(après chaque modification de `model_profiles` qui change une mensuration, par l'agence ou par la mannequin ;
**ne peut jamais bloquer** l'enregistrement de la fiche : toute erreur est seulement signalée) ; un relevé de
départ pour chaque fiche existante ; `mensurations_historique_lire` (équipe). ⚠ Déclencheur sur les fiches :
à essayer pour de vrai avec le compte de test (règle 3 de `CLAUDE.md`). **Administration** : fiche d'une
mannequin, « Mensurations dans le temps » (12 derniers relevés, changements en gras, « À revoir » au-delà de
3 mois). Essai : `test-nouvelle-admin-mannequins.js`.

## Documents des mannequins qui expirent (01/11/2026, chantier 14, partie 3)

**Base** : `supabase-documents.sql` (Extension 147 ; essais `essais-documents.sql`) : table
`documents_mannequins` (mannequin du registre, sorte : autorisation parentale / pièce d'identité / contrat /
autre, précision, date de fin, note ; fermée) ; `documents_liste`, `document_enregistrer` (une nouvelle date de
fin relance les alertes), `document_supprimer` (équipe : `presences_equipe`) ; `documents_alertes_du_jour`
(serveur seulement) choisit ET note les alertes du jour : « bientot » 30 jours avant la fin, « expire » le jour
de la fin, une seule fois chacune. **Serveur** : `documentsDuJour` dans la tâche du matin de `api/portail.js`
(tous les jours) : un seul e-mail récapitulatif à l'agence ; panne → journal ; ne bloque jamais les
anniversaires ni les relances. **Administration** : rubrique « Documents des mannequins » (`b2-documents`,
`js/admin/site-documents.js`) : triés par urgence (rouge expiré, orange moins de 30 jours, vert valable),
ajouter / modifier / supprimer. Essai : `test-documents.js` (serveur + Administration).

## Formation de 18 mois de cours, congés sans mensualité (01/11/2026, chantier 14, partie 2)

Décisions de la propriétaire : 2 ans = 2 × 9 mois de cours ; décembre, janvier, février = congés chaque année
(pas de cours, PAS de mensualité, ni appel ni relance) ; 18 mensualités en tout ; un mois de congé déjà payé
compte pour le prochain mois de cours non payé. **Base** : `supabase-formation.sql` (Extension 148 ; essais
`essais-formation.sql`) : `mois_conge`, `formation_mois` (les 18 mois de cours), `formation_debut` /
`formation_fin`, `mensualite_credit` (report du congé payé), et nouvelles versions de `mensualite_etat` (nouveaux
états `conge` et `termine`), `mes_mensualites` (du départ au 18e mois, champ `conge`, `total` = 18),
`mensualite_declarer` (refuse un congé, au plus 3 mois de COURS d'avance), `mensualites_payer_avance` (les 3
prochains mois de cours), `mensualites_appeler` (aucun appel en congé ni après la formation) ; nouvelle
`mensualites_etats(debut, fin)` (Paiements, 12 mois au plus) = la seule règle pour les écrans de l'Administration
(`P.etatsMensualites` dans `js/portail/espace-paiements.js` ; base pas encore à jour → calcul d'avant).
Les relances (`mensualites_relances`) et le signe « à payer » de la liste de présence suivent `mensualite_etat`.
**Écrans** : Mes paiements et l'application (`bilanFormation` et `moisPayablesAvance` dans `js/app.js`) :
« x / 18 », congés en gris sans numéro ; Administration : appel du mois (rien en congé, « Formation terminée »
non cochable), tableau du mois, paiements mois par mois (○ congés, ◇ formation terminée, ✓ reporté),
récapitulatif (congés sautés dans les impayés d'affilée, 12 derniers mois), sorties (« Formation terminée
(18 mois de cours) »). Essai : `test-formation.js`. ⚠ Touche les paiements : à essayer pour de vrai avec le
compte de test. Coller `supabase-formation.sql` AVANT la mise en ligne du code.
### Relecture du site dynamique (01/11/2026)
- Tout texte venu de la base est posé dans la page par un remplacement **par fonction**
  (`html.replace(x, () => …)`) : un « $' » ou « $& » dans un nom ou un article n'est jamais lu comme motif
  de remplacement (le défaut touchait aussi l'accueil). Essai : `test-fiche-serveur.js`.
- `pageRemplie` : données absentes → la page déjà demandée part telle quelle (plus de seconde demande).
- Aiguillage par table `PAGES_REMPLIES` (adresse propre → fonction(url, anglais)) ; les adresses en `.html`
  ne sont jamais préparées : elles gardent le renvoi vers l'adresse propre (`cleanUrls`).
- Fiche : l'identifiant d'après le nom d'adresse est attendu 1,2 s au plus pour un visiteur (2,5 s pour un
  robot d'aperçu). `lireCouvertures(ids, délai)` partagé (Book, parcours, accueil).
- Deux règles existent des deux côtés (serveur en module, page en script classique, sans fichier commun
  possible) : le choix de la grande photo (`couvertureFiche` = `photosAffichees`) et le titre / la
  description de la fiche ; `test-fiche-serveur.js` vérifie qu'ils donnent le même résultat.
- « Qui sommes-nous » : une photo au hasard par mannequin, chaque photo avec la même chance.

## Couleurs à la source et garde-fou (01/11/2026, lot 2)

Dernières couleurs hors charte retirées des feuilles de style : agenda (une nuance de rouge par type de projet,
variables `--agenda-*` dans `css/jetons.css`, choix de la propriétaire ; le nom du type reste écrit), « or »
de `css/style.css` (rose), dégradé brun du CV, jauge d'erreur grise, pastille orange brunâtre de l'application,
barre « en attente » des convocations, bouton actif de l'agenda, bande photo du magazine.
**Garde-fou** `scripts/tests-visiteur/test-couleurs-source.js` (sans navigateur) : lit TOUTES les règles
`background` de `css/*.css`, avec TOUTES les valeurs possibles de chaque variable (sur le rouge ou dans un bloc
blanc), et refuse tout fond noir, gris foncé, beige, ivoire, brun ou doré. Permis : rouges, roses, blanc et gris
très clairs, couleurs d'état (liste `ETATS`), voiles posés sur les photos (`--voile-photo-*`, `--mag-voile-*`,
`--rouge-logo`). Complète le gardien des pages affichées (`couleurs-autorisees.js`).
SonarCloud : les 7 remarques du site dynamique corrigées (`middleware.js`, `js/parcours.js`).

### Relecture du lot 2 (01/11/2026)
- Droits : `presences_equipe()` = `portail_peut('site')` (la propriétaire et l'espace « Administration du site ») :
  le comptable et l'encaissement n'ont plus accès, même directement par la base, aux présences, documents,
  bulletins, mensurations ni à la mannequin du mois (la base suit les rubriques de l'écran).
- Récapitulatif : une mannequin en fin de formation garde ses impayés d'avant la fin ; les impayés sont lus
  sur 36 mois (`mensualites_etats` : 36 mois au plus, mannequins sorties exclues, fin de formation et congés
  payés calculés une fois par mannequin ; règle unique `mensualite_etat_regle`).
- Bulletin : un « publier » qui échoue ne fait jamais publier le « Enregistrer » suivant.
- Liste de présence : une case décochée avant l'arrivée de la mannequin reste neutre.
- Mannequin du mois : en cas de changement, le message de félicitations de la précédente est retiré.
- Anniversaires : panne au moment de noter → journal ; l'e-mail parti ou non est noté (`email_ok`).
- Code partagé `js/documents-communs.js` (noms des documents, date en français) : serveur et Administration.
- Reste volontairement : les écrans de paiement gardent leur calcul d'avant quand la base n'est pas encore à
  jour (repli), et le corrigent par la règle de la base quand elle l'est.

## Site dynamique, étape A : pages écrites par le serveur (01/11/2026, décision de la propriétaire)

Avant, le serveur (`middleware.js`) posait seulement les DONNÉES dans les 9 pages (bloc JSON) et le navigateur
dessinait le contenu. Désormais le serveur écrit aussi le CONTENU visible dans le HTML (lisible sans programme,
par Google et les aperçus) ; la page le reprend ou le redessine ensuite.
- **The Book** et **l'accueil** (visages, À la une, nombre) : dessin partagé `js/rendu-book.js` (script classique
  ET importé par `middleware.js`, pose `RenduBook`). The Book garde les cartes du serveur au premier affichage
  (`data-serveur="1"`), seul l'état « dans ma sélection » est mis à jour ; un seul écouteur pour la grille.
- **Actualités, événements, partenaires** : dessin partagé `js/rendu-publications.js` (`RenduPublications`,
  avec `extrait` désormais commun à `js/publications-lecture.js`).
- **Fiche d'un mannequin** (`contenuFiche`), **Qui sommes-nous** (cartes des événements, reprises par la page
  grâce à `data-evenement`), **parcours** (mois et projets), **agenda** (projets à venir) : contenu principal
  écrit par le serveur, la page le complète (photos, animations, calendrier).
- Pages anglaises : textes traduits côté serveur (`versAnglaisServeur`, même table `traductions_en` que la page).
- **Mémoire de 3 minutes** (`enMemoire`, demande de la propriétaire) : une lecture réussie de la base est gardée
  3 minutes par serveur ; une modification se voit au plus 3 minutes après ; une lecture ratée n'est jamais gardée.
- Essais : les copies de `middleware.js` des essais sont faites à la racine (`/mw-*.mjs`, ignorés par git) pour
  que les imports relatifs marchent ; `globalThis.MA2M_SANS_MEMOIRE` coupe la mémoire dans les essais.
  Preuves dans `test-book-serveur.js`, `test-publications-serveur.js`, `test-pages-serveur.js`,
  `test-fiche-serveur.js`, `test-accueil-serveur.js` (contenu présent dans le HTML sans programme).

## Site dynamique, étape B : pages d'un lien personnel écrites par le serveur (01/11/2026)

`/recu?r=jeton` (reçu d'un cachet) et `/places?c=jeton` (places limitées) arrivent écrites par `middleware.js`
(`recuRempli`, `placesRempli`) : numéro, date, montant du reçu ; titre, phrase d'accueil et places restantes.
Mêmes outils que les pages : `js/cachets-communs.js` (`CachetsMa2m`) et `js/lien-public.js` (`LienPublic`,
avec désormais `placesRestantes`, `placesDetails`, `placesEtat`, partagés avec `js/places.js`), qui posent
leur objet sur `window` ou `globalThis`. JAMAIS gardées en mémoire (données personnelles ; les places changent
sans arrêt). Lien non valable ou base lente : la page part comme avant. `pageRemplie` accepte désormais
`<body class=…>`. La page « Ma sélection » (`selection.html`) n'est pas concernée : la sélection est gardée
dans le navigateur du visiteur, le serveur ne la connaît pas. Essai : `test-liens-serveur.js`.

## « Créer mon compte » pour l'équipe (01/11/2026, décision de la propriétaire)

L'invitation par e-mail ne partait pas (service d'e-mails gratuit de Supabase : très peu d'envois, adresses
hors de l'équipe Supabase refusées) et créait des comptes sans mot de passe. Remplacée par : écran de
connexion → « Créer mon compte » (nom, e-mail, téléphone, mot de passe de 12 caractères au moins) ;
`api/portail.js`, action `demande_acces` (sans connexion) : compte créé confirmé (aucun e-mail à recevoir),
demande notée dans `staff_demandes` (`supabase-demandes-acces.sql`, Extension 150), la propriétaire prévenue
par e-mail (EmailJS du serveur) ; 10 demandes au plus par heure ; adresse déjà connue refusée. AUCUN accès tant
que la propriétaire n'a pas accepté dans Sécurité › Comptes et rôles (`portail_demande_accepter` avec le
rôle choisi, code récent exigé ; `portail_demande_refuser`) : sans ligne `staff_profiles`, la base refuse tout.
Double authentification obligatoire à la première connexion (inchangé). La connexion d'une personne en
attente affiche « l'agence doit encore l'accepter ». Essais : `essais-demandes-acces.sql`, `test-demandes-acces.js`.


## Site dynamique, étape C : textes des pages modifiables depuis l'Administration (01/11/2026)

Pages : Services, Qui sommes-nous, Intégrer l'agence, Mentions légales, Politique de confidentialité (choix de
la propriétaire). Chaque texte simple (titre, paragraphe, élément de liste, sans lien ni mise en forme) porte un
repère `data-texte="page-N"`, le même sur la page française et la page anglaise : `python3 scripts/textes-pages.py
--marquer` les pose, `--verifier` contrôle FR/EN (à relancer après toute modification de ces pages ; un texte
ajouté au milieu décale les numéros suivants : vérifier alors la table). Les parties remplies par la page
(cartes d'événements, formulaires, éléments avec id) n'en ont pas.
- Base : `textes_pages` (`supabase-textes-pages.sql`, Extension 151), lecture publique, écriture par
  `textes_pages_enregistrer` (équipe du site) ; texte vide = texte d'origine. Essais : `essais-textes-pages.sql`.
- Serveur : `middleware.js` (`poserTextes`, `textesRemplis`, et dans `quiSommesNousRempli`) remplace le texte
  d'un repère, échappé (un retour à la ligne devient `<br>`), mémoire 3 minutes ; table absente : page telle quelle.
- Administration › Contenu du site › Textes des pages (`js/admin/site-textes.js`) : lit le texte d'origine dans
  la page elle-même (en-tête `x-ma2m-remplie`), n'envoie que les textes changés.
- Essais : `test-textes-pages.js` (serveur), `test-textes-admin.js` (écran, téléphone et ordinateur).

## Fiche d'un mannequin sans temps mort (01/11/2026, plainte de la propriétaire)

Mesuré sur le site en ligne : la fiche ouverte depuis une carte du Book montrait sa photo après ≈ 3,6 s. Deux causes :
1. les cartes menaient à `mannequin.html?id=` (page non préparée, puis renvoi vers `/book/nom`) : elles mènent
   maintenant à `/book/nom` (`RenduBook.lienFiche`, `js/rendu-book.js`) ; la fiche est demandée dès que le doigt
   touche une carte (`<link rel="prefetch">`), et Chrome/Android la préparent entière (`regles-fiches.json`,
   annoncé par l'en-tête `Speculation-Rules` de `vercel.json` sur l'accueil et le Book) ;
2. la fiche redessinée par `js/fiche-mannequin.js` repartait d'un bloc `reveal` invisible (fondu ≈ 1 s) qui
   effaçait la photo posée par le serveur : bloc visible d'emblée, et même image gardée. `test-fiche-serveur.js`
   mesure l'opacité de la photo du début à la fin (elle tombait à 0).

## Liste de présence : cases visibles, « Ne vient plus » (01/11/2026)

Cases vides et à venir avec un contour rouge (avant : invisibles hors survol). Bouton « Ne vient plus »
(administratrice principale) : `sortie_proposer` puis `sortie_decider` (même chemin que Paiements › Sorties et
suspensions, `supabase-bloc2-complements.sql`) ; la mannequin passe « suspendu », hors présence et paiements ;
réactivation dans Sorties et suspensions. Essai : `test-presences-admin.js`.

## 100 % dynamique (01/11/2026, décision de la propriétaire)

Mesure : chaque page publique ouverte comme un visiteur ne doit plus rien demander elle-même à la base pour s'afficher
(seul reste le compteur de visites `page_views`, qui enregistre et n'affiche rien). Le serveur (`middleware.js`) pose :
- le mur de photos derrière les titres (`murDuSite`, bloc `mur-donnees`, dans `pageRemplie`) ;
- le bandeau « Mannequin du mois » du Book (`RenduBook.bandeauMdm`, dessin partagé) ;
- la liste des castings ouverts (Candidature, `formulairesRemplis`, bloc `page-donnees`) ;
- l'accueil : partenaires, Instagram, 3 prochains projets de l'agenda, vidéo, versions moyennes des photos
  (`lireDonneesAccueil`) ; la vérification « mannequin retirée » par le navigateur est supprimée : mémoire du
  serveur de 3 minutes (`DUREE_ACCUEIL`), comme The Book ;
- la fiche : expériences, parcours avec l'agence (10 ans), mesures de l'Extension 121 ;
- les pages anglaises : toutes les traductions (`toutesTraductions`, bloc `traductions-donnees`, lu par
  `traductionsDe`, js/app.js) — 26 Ko le 01/11/2026 ; si la table grossit beaucoup, ne poser que les textes de la page.
Chaque donnée manquante (base lente ou en panne) : la page la lit elle-même comme avant.
Essais : `test-dynamique.js`, `test-accueil-serveur.js`, `test-fiche-serveur.js`, `test-book-serveur.js`.

## Anti-robots des formulaires publics (01/11/2026, Extension 152)

Candidature, Contact et Demande d'un recruteur : `insererAvecPatience` (js/app.js) obtient un jeton Cloudflare
Turnstile (clé du site, publique, dans `CLE_SITE_TURNSTILE` ; contrôle invisible, une case n'apparaît en bas de l'écran
que si Cloudflare doute) puis envoie à `api/portail.js` (action `formulaire`), qui vérifie le jeton avec
`TURNSTILE_SECRET_KEY` (variable Vercel de la propriétaire) et enregistre par `formulaire_public_enregistrer`
(`supabase-anti-robots.sql` : mêmes limites qu'avant par minute et par adresse, casting ouvert, statut ;
plus d'écriture directe des visiteurs ; liste des mannequins d'une demande seulement pour une demande de moins de
15 minutes). SQL pas encore collé : le serveur enregistre quand même (repli). Retour en arrière :
`supabase-anti-robots-retour.sql`. CSP : `https://challenges.cloudflare.com` (script-src, frame-src).
Essais : `essais-anti-robots.sql`, `test-anti-robots.js` ; la base simulée des tests (faux-serveur.js) imite Turnstile.
**17/11/2026 (décision de la propriétaire)** : le mode strict (`ANTI_ROBOTS_STRICT`, L-7) refusait aussi un envoi SANS
jeton ; une vraie candidate dont le téléphone ne chargeait pas Turnstile a été refusée (journal, 8 h 19). Désormais
« pas de jeton » est traité comme une panne : accepté et noté au journal (« accepté quand même »). Un jeton refusé par
Cloudflare (ou trop long) reste refusé ; les limites par minute et par adresse restent.
**Étiquette « À vérifier » (17/11/2026, décision de la propriétaire)** : un envoi accepté sans vérification est noté
par le serveur dans `envois_a_verifier` (`noterAVerifier`, api/portail.js ; table `supabase-a-verifier.sql` : lecture et
retrait par l'équipe du site, ajout par le serveur seulement, étiquette retirée avec la candidature supprimée). Les
Candidatures et Demandes recruteurs (js/admin/site-dossiers.js) affichent « ⚠ À vérifier » sur la carte et un encart
dans la fiche avec « ✓ C'est une vraie personne » (retire l'étiquette). Table absente : rien ne s'affiche, l'envoi
passe quand même. Essais : `essais-a-verifier.sql`, `test-anti-robots.js`, `test-a-verifier.js`.
**Vidéo en grand (17/11/2026, demande de la propriétaire)** : `P.lecteurVideo` (js/admin/coque.js) affiche le lecteur sur
toute la largeur (520 px au plus), dans son propre bloc « Vidéo de présentation » sous les photos de la fiche
(`blocVideo`, js/admin/site-dossiers.js ; plus dans la grille des informations). « ⛶ Plein écran » (et « 🎬 Voir la
vidéo » du mode Étudier) ouvre un calque `#video-plein-calque` posé sur `body` (hors des cartes animées : un
`position: fixed` dans une carte avec `transform` resterait coincé, iPhone), plus le plein écran du navigateur quand il
est permis ; « ✕ Fermer », Échap, la sortie du plein écran ou un changement de page (`hashchange`) le retirent
(`P.fermerVideo`). Seul un petit lien de secours « La vidéo ne se lit pas ? Ouvrir l'original » reste (vidéo privée).
Les étiquettes « À vérifier » ne concernent que `casting_applications` et `recruiter_requests` (`TABLES_A_VERIFIER`),
aussi notées sur un envoi recommencé (23505), et s'affichent aussi dans le mode Étudier. Les vidéos restent
rangées dans Google Drive (décision de la propriétaire : pas de passage chez Cloudflare). Essai :
`test-nouvelle-admin-castings.js` (taille, plein écran, sortie).
**Mission sécurité complète (17/11/2026, demande de la propriétaire)** : rapport `docs/audit/rapport-securite-17-11.md`.
Corrections : bibliothèque inutilisée `@anthropic-ai/sdk` retirée ; `supabase-securite-17-11.sql` (search_path fixé sur
`compta_type_du_mode`, `cours_talons_prix_mois`, `cours_talons_module`, aussi dans leurs fichiers d'origine ; vieux journal
manuel `debug_journal_validation_publication` supprimé avec l'accord de la propriétaire). Restent à faire par la
propriétaire : retirer `ANTHROPIC_API_KEY` de Vercel (inutilisée) et activer « Leaked password protection » dans
Supabase › Authentication si son offre le permet.
**Plus aucun effacement automatique, sauf la règle des 2 ans (17/11/2026, décisions de la propriétaire)** :
`supabase-sans-effacement-auto.sql` vide `nettoyer_photos_traitees_anciennes` (retirait chaque nuit, et par le bouton
« Lancer le nettoyage maintenant », les photos des candidatures Retenue/Refusée depuis 5 jours et des inscriptions
payées/annulées : elle renvoie 0, plus de tâche de nuit). `effacer_anciennes_candidatures` (dossiers refusés après
30 jours, les autres après 6 mois) devient la SEULE règle automatique, conforme à la politique de confidentialité :
candidature refusée ou inscription annulée effacée 2 ans après la réponse (tâche `effacement-candidatures-2-ans`, 3 h 30).
Les définitions d'origine de `supabase-extension.sql` sont neutralisées (recoller ce fichier ne les ramène plus). C'était la vraie cause des « photos qui ne s'affichent pas » des
anciennes candidatures. La rubrique « Nettoyage des photos » et l'outil `js/nettoyage-supabase.js` (ponctuel, 30/09)
sont retirés de l'Administration. Un dossier ne part plus que par « Supprimer ce dossier ». Essais :
`essais-sans-effacement-auto.sql`, `test-nouvelle-admin-outils.js`.
**Fiche d'une candidature façon « Étudier » (17/11/2026, maquette n° 1 choisie par la propriétaire)** : `ficheCandidature`
(js/admin/site-dossiers.js) reprend l'en-tête du mode Étudier (`hautCandidature`, `P.etude.haut` : grande photo qui
défile, nom et « âge · casting · reçue le » sur la photo), puis statut, petites étiquettes, mot de la candidate en
italique (`.fiche-luxe-mot`), et le dossier en dessous (statut, WhatsApp, code, messages envoyés, informations, vidéo,
toutes les photos, suppression). Sur ordinateur (≥ 1000 px) la photo reste à gauche (sticky) et le dossier à droite.
Le bouton « Étudier les candidatures » n'est plus affiché (l'écran reste joignable par `#/site/b2-candidatures/etude`) ;
il reste pour les demandes recruteurs. `valeurChamp` donne l'affichage d'un champ (partagé par `blocChamps`).
`rafraichirCode` place le code d'inscription juste après le statut. Essais : `test-nouvelle-admin-castings.js`.

## Reprise du 1er mars 2027 (07/11/2026, décision de la propriétaire ; Extension 154)
Plan et décisions : `PLAN-REPRISE-MARS.md` (branche `plan-reprise-mars`). Septembre à novembre 2026 = **période de
rodage** : rien n'est effacé, rien n'est réclamé (état `rodage`, gris). Décembre à février = congés (Extension 148).
Reprise le 1er mars 2027 : 10 000 FCFA par mois, 15 000 FCFA d'inscription, pour toutes.
- **Base** : `supabase-reprise-mars.sql` (essais : `scripts/base-essai/essais-reprise-mars.sql`, dans `lancer.sh`).
  `reglages_reprise` (date de reprise, bornes du rodage), `reprise_date()`, `mois_rodage()` ; colonnes
  `agence_mannequins.formation_niveaux` (1 ou 2 niveaux de 9 mois), `formation_mois_faits` (mois déjà faits avant la
  reprise ; null = pas encore revue), `reprise_vue_le`. La règle unique `mensualite_etat_regle` renvoie `rodage` pour
  tout mois non payé d'avant la reprise ; `mensualites_appeler` refuse ces mois ; `mes_mensualites` donne en plus
  `niveau`, `mois_niveau`, `reste`, `faits_avant`, `fermee_jusqu_au`, `prochaine`. Assistant : `reprise_etat`,
  `reprise_mannequin_enregistrer`, `reprise_inscription` (encaissée avant le système = paiement `avant_systeme` sans
  recette ; à recevoir = créance « Ce qu'on nous doit » ; abandonnée = journal seulement). Comptages :
  `compta_comptages` (lecture seule), `compta_ouverture` (une fois, à partir de la date de reprise) et
  `compta_cloturer_complet` (rien en suspens, chaque compte actif compté, écart = UNE écriture `regularisation` avec
  motif, puis `compta_cloturer`). Déclencheurs : `compta_mois_verrouille` (plus aucune écriture dans un mois clôturé,
  sauf serveur et recettes automatiques) et `compta_regularisation_permise`. `archives_rodage()` : espace Paiements
  seulement (le comptable ne voit aucun nom de mannequin ; `reprise_etat` lui renvoie une liste vide).
- **Écrans** : `js/portail/espace-reprise.js` (chargé après `espace-compta-dossier.js`) : Paiements › « Reprise du
  1er mars » et « Archives – période de rodage » (copie Excel `P.xlsx` et PDF `P.comptaPdf`) ; Comptabilité ›
  « Clôture guidée » (le bilan du mois = le « Dossier du mois »). État `rodage` dans `espace-paiements.js`
  (`RIEN_DU`, notes `NOTE_RODAGE`), `espace-paiements-suivi.js`, `mes-paiements.js`. Application et « Mes paiements » :
  `situationFormation()` dans `js/app.js` (« Niveau 1 sur 2 · mois 7 sur 9 · il reste 11 mois », « Agence fermée
  jusqu'au 1er mars 2027 »), sans ces champs (fichier pas collé) : affichage d'avant.
- **Ordre de mise en ligne** : le code d'abord (il marche sans le fichier SQL), PUIS coller `supabase-reprise-mars.sql`
  (l'ancien code ne connaît pas l'état `rodage`). Contrôle final du fichier : « ✅ Reprise de mars installée (Extension 154) ».
  Retour en arrière d'urgence : `update reglages_reprise set rodage_debut = '2000-01-01', rodage_fin = '2000-01-01', date_reprise = '2000-02-01'`
  rend tous les mois « normaux » (rien n'est effacé).
- **Essais** : `scripts/tests-visiteur/test-reprise-mars.js` (assistant, inscriptions, bilan d'ouverture, rodage
  jamais réclamé, archives Excel/PDF relues, clôture guidée, comptable sans noms, application).

## Vitesse : styles du haut de l'écran dans la page (07/11/2026, W7, choix B de la propriétaire)
- `scripts/css-critique.mjs` (avec `scripts/serveur-local.mjs` lancé) : pour chaque page publique (liste `PAGES`, FR et
  EN, sauf l'accueil), ouvre la page sur téléphone (390 × 844) et ordinateur (1366 × 900), garde les règles des feuilles
  qui touchent le haut de l'écran (1,3 écran) ET celles des éléments cachés (menu fermé… sinon la page « saute »),
  les variables `--…` utiles, les `@keyframes` utilisés, et les écrit dans `<style data-critique>` avec leur
  empreinte dans le CSP de la page (`style-src`). Polices : gardées seulement si le plus grand élément du haut est un
  texte ; sur une page à grande photo, elles arrivent après la photo.
- Les feuilles complètes sont listées dans `<noscript id="css-complet">` ; `js/css-differe.js` les ajoute après la
  grande photo annoncée (au plus tard 1,5 s, ou à `load`). Sans JavaScript, `<noscript>` les lit normalement.
- **À relancer après toute modification d'un fichier `css/` ou de la structure d'une page publique**, puis
  `python3 scripts/versionner.py` et `python3 scripts/verifier-csp.py`. Sinon : styles du haut périmés jusqu'à
  l'arrivée de la feuille complète (pas de panne, un « saut »).
- Accueil laissé de côté (écran d'entrée animé, couverture au hasard : 4,6 s avant, 5,1 s après), ainsi que
  Actualités, Événements, Qui sommes-nous et Parcours (aucun gain, ou page qui « saute » un peu). Mesuré le 07/11/2026
  (Lighthouse mobile, 5 essais, médiane, serveur local) : The Book 4,8 → 2,6 s ; Agenda 4,4 → 2,4 s ; fiche 4,4 → 3,8 s ;
  Contact 2,7 → 2,4 s ; Services 2,7 → 2,3 s ; décalage (CLS) sous 0,07.
- `js/rendu-publications.js` : la photo « à la une » des actualités et événements n'est plus « lazy ».

## Sécurité de la base (07/11/2026, W6f)
- Extension 153 appliquée : chemin de recherche fixé sur les 45 fonctions qui n'en avaient pas.
- Extension 155 appliquée : `boutique_emettre_billets` et `boutique_prochain_numero` fermées aux visiteurs et aux
  comptes connectés (un visiteur pouvait créer les billets d'une commande non payée), `boutique_annuler_expirees` et
  `nettoyer_photos_traitees_anciennes` réservées aux comptes connectés. Rappel : Supabase donne d'office le droit
  d'appel à `anon` et `authenticated` ; un `revoke … from public` ne suffit jamais, il faut nommer ces deux rôles.
- Restent signalés par Supabase (revus) : fonctions publiques voulues (agenda, fiche, formulaires, liens personnels),
  « protection des mots de passe divulgués » (réglage de la propriétaire, Auth).
- Comptabilité remise à zéro le 07/11/2026 à la demande de la propriétaire (16 écritures fictives, 170 000 FCFA,
  et un cachet d'essai effacés ; copie Excel/PDF dans evidence/, hors dépôt). L'historique des paiements de l'espace
  Paiements est gardé.

## Site vivant : l'accueil change à chaque visite (08/11/2026, phase 3 V4 ; Extension 157)

- **Qui peut paraître** (couverture, « À la une », visages) : fonction `vitrine_eligibles()` de
  `supabase-site-vivant.sql` — publiée, pas en sourdine, pas exclue par l'agence (`exclue_vitrine`), et
  MAJEURE ou MINEURE dont un parent a donné lui-même son accord (`accords_parents`, lien personnel
  `/accord-parent?j=…`, page `accord-parent.html` + `js/accord-parent.js`, accord retirable). Le Book et les
  fiches ne changent pas. Tant que le fichier SQL n'est pas collé, l'accueil reste celui d'avant.
- **Rotation** (`middleware.js`, `tirageVisiteur`, `vitrineAccueil`, `tourner`) : témoin `ma2m_v=groupe.visite`
  (6 groupes, 30 jours, SameSite=Lax, aucune donnée personnelle, déclaré dans la page « confidentialité »).
  Couverture = groupe × visite, jamais deux fois de suite la même ; « À la une » épinglée par l'agence passe
  avant tout. Robots (Google, aperçus WhatsApp/Facebook, curl, sans nom) : toujours la même page (groupe 0),
  pas de témoin. En-têtes : `x-ma2m-variant`, `Vary: Cookie`.
- **Administration** (fiche d'une mannequin, bloc « Accueil du site », `js/admin/site-mannequins.js`) :
  « Exclure de l'accueil » / « Remettre », et pour une mineure « Envoyer le lien d'accord au parent »
  (`accord_parent_demander`, réservé aux administrateurs ; lien partagé par WhatsApp).
- **Essais** : `test-site-vivant.mjs` (600 visites : chaque mannequin 120 fois en couverture, mineure sans
  accord jamais montrée, robots identiques), `test-accord-parent.js`, `test-nouvelle-admin-mannequins.js`,
  base : `scripts/base-essai/essais-site-vivant.sql`.

## Site en relief : échantillon sur The Book (08/11/2026, phase 3 V3)

- `js/relief.js` (chargé seulement par `mannequins.html` et `en/mannequins.html`) + `css/relief.css` (chargé
  par le script, sans `?v=`). Photos qui penchent au défilement, se tournent vers la souris avec un reflet
  (ordinateur), « respirent » (zoom très lent, seulement à l'écran), cartes qui se redressent en apparaissant,
  titre qui s'éloigne. Jamais de mannequins en 3D.
- Démarre APRÈS l'affichage complet (`load` + moment libre) ; seulement des transformations (aucun saut) ;
  tout est sous `html.relief`. Coupé si « moins d'animations », économie de données, connexion 2G, mémoire
  ≤ 2 Go. Sans JavaScript : la page écrite par le serveur, inchangée.
- Essai : `test-relief.js` (téléphone, ordinateur, EN ; fluidité processeur ralenti ×4 ; cas coupés).
- À étendre au reste du site seulement après validation de la propriétaire.

### Remise à zéro des paiements (08/11/2026)
Le fichier `supabase-paiements-zero.sql` (effacement complet de l'espace Paiements, collé une fois par la
propriétaire le 08/11/2026) a été retiré du dépôt après usage, pour qu'il ne soit jamais recollé par erreur ; il
reste dans l'historique git (commit du 08/11/2026). Copie des données d'avant : Excel et PDF du 07/11 (hors dépôt).

## Verrous des téléphones partout dans l'Administration (08/11/2026, Extension 158)

- Constat (examen demandé par la propriétaire) : les espaces récents (Paiements, Compta, Équipe) suivaient déjà les
  verrous de l'appareil (révoqué, session de 8 heures / 30 jours, code à 4 chiffres après 15 minutes, mot de passe
  après 24 heures) ; les parties anciennes (règles fondées sur la table `admins`, fonctions qui lisent `admins`) et
  les actions du serveur (`api/` : photos, images du site, suppression d'une mannequin, accès bloqués, création de
  compte) ne vérifiaient que les deux facteurs.
- Base (`supabase-securite-appareils.sql`) : `portail_admin_ok()` = deux facteurs ET `portail_appareil_ok()` ; mis à la
  place de `portail_mfa_ok()` dans la règle de lecture de `admins` (dont dépendent toutes les règles anciennes), dans
  les règles des cartes et des défilés, dans les fonctions qui lisent `admins`, et dans `accord_parent_demander`.
  L'écran de verrouillage (`portail_code_appareil_*`) et `portail_role` ne changent pas.
- Serveur : `adminVerifie(jeton, utilisateur, appareil)` interroge `rpc/portail_admin_ok` avec le jeton de la personne
  et l'en-tête `x-appareil` (fichier SQL pas encore collé : 404 → comme avant ; base injoignable → refusé).
- Navigateur : `enTeteAppareil()` (`js/supabase-config.js`) ajoute `x-appareil` aux appels `api/` depuis
  l'Administration seulement.
- Essais : `scripts/base-essai/essais-securite-appareils.sql`, `test-admin-appareil-serveur.js`,
  `test-nouvelle-admin-mannequins.js` (identifiant de l'appareil sur chaque action envoyée au serveur).


**Incident du 08/11/2026 (soir), corrigé :** la première version du fichier retirait aux visiteurs (anon) le droit d'appeler
`portail_admin_ok()`. Or la règle de lecture de `admins` l'appelle, et les règles publiques (fiches, photos publiées)
lisent `admins` : la base refusait tout aux visiteurs, le site n'affichait plus aucune mannequin ni photo (de la pose
du fichier jusqu'à la ligne `grant execute on function public.portail_admin_ok() to anon;`, collée le soir même).
Corrigé dans le fichier (droit donné à anon ; la fonction répond toujours « non » pour un visiteur), vérifié par son
contrôle final et par un essai « visiteur » de `scripts/base-essai/essais-securite-appareils.sql`. **Règle : toute
fonction appelée dans une règle (politique) lue par les visiteurs doit rester appelable par anon.**

## Cours de talons : Atelier Talons & Élégance (08/11/2026, Extension 160 ; décisions de la propriétaire)

Une page publique pour les personnes qui veulent seulement **apprendre à marcher en talons** (concours de Miss ou
de beauté, élégance, prestance), **sans intégrer l'agence** (c'est écrit en haut de la page, avec un lien vers
« Intégrer l'agence »). Menu : « Cours de talons » avec la petite étiquette « Ouvert à toutes » (7e case de la ligne
dans `PAGES`, `js/gabarit.js` ; style `.menu-etiquette`, `css/menu.css`).

- **Prix** : en groupe, chaque dimanche de 15 h à 18 h, **30 000 FCFA les 4 séances** (forfait) ; en privé, **à la
  séance de 2 h** : 25 000 FCFA dans la salle de la Riviera Faya, 30 000 à 35 000 FCFA chez la personne ou au lieu de
  son choix (la personne choisit son nombre de séances ; 10 séances en salle = 250 000). Seule la base décide du
  montant enregistré (`cours_talons_montant`) ; la page n'affiche qu'un total indicatif.
- **Pages** : `cours-talons.html`, `en/cours-talons.html`, `css/cours-talons.css`, `js/cours-talons.js` ; vidéo
  `assets/cours-talons/atelier-talons-elegance.mp4` (vertical 720 × 1280) et `atelier-talons-elegance-large.mp4`
  (horizontal 1280 × 720), ~7,4 Mo chacune, chargées seulement au clic (`preload="none"`), avec leurs affiches
  `affiche.jpg` / `affiche-large.jpg` (le `?v=` des pages change à chaque nouvelle version : fichiers en cache 1 an).
  **Version du 11/11/2026** (validée par la propriétaire) : même construction que la vidéo « Intégrer l'agence » —
  scènes illustrées, rouge mat du site uni (thème `body.mat`, sans voile clair), boutons du site, musique de défilé
  ElevenLabs, voix à -14 LUFS ; fabriquée par `outils/video-talons/` (jamais publié) :
  voix « Nicolas – Narrator » enregistrée par la propriétaire sur ElevenLabs et calée mot à mot par
  `aligner-voix.py` (reconnaissance locale faster-whisper : la clé de la session n'a pas les droits speech_to_text ni
  forced_alignment ; l'ancienne voix générée reste possible avec `voix-eleven.py`), texte `voix-talons.json`, musique originale
  (`musique-talons.py`), film `film-talons.html` rendu image par image (`fabrique-talons.js`, chaque élément calé
  sur le mot de la voix ; moteur d'animation commun à tous les films : `moteur-film.css` / `moteur-film.js`), médaillons et vignettes = photos du book du site recadrées (`medaillons/`, `vignettes/`).
  **Jamais de photos de KAPO Ainhoa ni d'AKASSOU** (consigne de la propriétaire), jamais d'homme dans cette vidéo.
  Rendu final allégé : `ffmpeg … -crf 27 -preset veryslow -movflags +faststart` depuis les images du film.
- **Inscription en 4 étapes** : formule (et nombre de séances, lieu pour le privé à l'extérieur) → la personne
  (moins de 18 ans : nom et téléphone d'un parent obligatoires, aussi contrôlé par la base) → 2 à 5 photos et une
  vidéo de sa marche (3 minutes maximum depuis le 10/11/2026, allégée sur l'appareil par `js/video-allegee.js`) →
  Wave maintenant (lien marchand des mensualités, avec le montant) ou plus tard. Au clic sur « Envoyer », sous les
  yeux de la personne (une jauge par photo et une pour la vidéo, vertes une fois arrivées), photos et vidéo partent vers Google Drive (sous-dossier « Cours de talons », même
  programme que les candidatures, type `projet`), puis la ligne passe par le serveur
  (`api/portail.js`, action `formulaire`, anti-robots) → `formulaire_public_enregistrer`, qui retire tout ce que le
  visiteur ne doit pas choisir (statut, montant, notes…) et impose le statut (`paiement_envoye` ou `plus_tard`).
- **Envoi allégé (10/11/2026, l'envoi prenait plusieurs minutes et décourageait les élèves)** : photos réduites à
  1600 px (JPEG 0,82, environ 4 fois plus légères qu'avant) ; vidéo réduite à 480p, 0,7 Mbit/s et son 64 kbit/s
  (option `ALLEGEMENT` passée à `allegerVideo`, environ 6 Mo la minute au lieu de 14). Les photos partent en un
  seul envoi (le programme Google crée un dossier par envoi) : leurs jauges avancent d'après une estimation, puis
  passent au vert à la réponse ; la jauge de la vidéo suit les morceaux de 4 Mo ; la vidéo finale doit peser 60 Mo au
  plus (limite du programme Google Drive). Ce qui est déjà arrivé sur Drive (`dejaEnvoye`) n'est jamais renvoyé lors
  d'un nouvel essai. Le message de remerciement confirme « vos photos et votre vidéo sont bien arrivées ».
- **SQL pas encore collé** : le serveur répond `pasPret` (503) et la page propose d'envoyer l'inscription sur
  WhatsApp (message déjà rempli) ; rien n'est perdu.
- **Administration** : « Administration du site » › Castings et demandes › **Cours de talons**
  (`js/admin/site-cours-talons.js`) : liste « À traiter / Inscrites / Terminées / Annulées », photos et vidéo,
  WhatsApp (et parent), « Envoyer le lien Wave » (message prêt avec le montant), date de séance, montant ajusté,
  notes, « Paiement reçu (Wave) » ou « Payé en espèces » → `cours_talons_valider` (statut « inscrite » et UNE recette
  « Cours de talons » en Comptabilité, catégorie `cours_talons`), « Cours terminés », « Annuler » (rien n'est
  effacé ; « Rouvrir »). Droits : l'équipe du site (`portail_peut('site')`), lecture et suivi seulement.
- **Base** : `supabase-cours-talons.sql` (à coller par la propriétaire ; rejouable) ; essais
  `scripts/base-essai/essais-cours-talons.sql`.
- **Tests** : `scripts/tests-visiteur/test-cours-talons.js` (page, FR/EN, téléphone/ordinateur, SQL pas collé) et
  `test-admin-cours-talons.js` (Administration).
- Outils partagés déplacés dans `js/app.js` à cette occasion (avant, seulement dans la candidature) : `afficherMsg`,
  `majJauge`, `jaugeEnErreur`, `cacherJauge`, `enMo`, `dureeVideo`.

## Intégrer l'agence réorganisée (08/11/2026, décisions de la propriétaire)

La page garde son formulaire de candidature (js/formulaire-candidature-champs.js, js/formulaire-candidature.js), mais
le haut est réorganisé en style « motion design » :
- **vidéo** `assets/integrer-agence/integrer-agence.mp4` (vertical 720 × 1280) et `integrer-agence-large.mp4`
  (horizontal 1280 × 720), ~6 Mo chacune, affiches `affiche.jpg` / `affiche-large.jpg` ; **version du 11/11/2026**
  validée par la propriétaire : voix « Nicolas » enregistrée par elle (ElevenLabs), musique de défilé ElevenLabs Music,
  rouge mat du site uni, boutons au modèle du site ; fabriquée par `outils/video-talons/film-agence.html` (même moteur
  que la vidéo du cours de talons : `moteur-film.css/js`, `fabrique-talons.js` avec FILM=film-agence.html
  NOM=integrer-agence, `aligner-voix.py` avec voix-agence.json) ; **aucun prix** ; ne jamais y mettre de photo de
  mannequin mineure (décision du 08/11/2026) ni de KAPO Ainhoa ou d'AKASSOU ;
- **étapes** (casting en ligne → casting en présentiel → bienvenue), **critères** (1,75 m, 1,85 m, 14 ans et plus,
  accord parental de 14 à 17 ans), **deux parcours** à toucher, **avantages** (formation, recommandation auprès des
  partenaires, castings privés et professionnels, espace gratuit sur le site) ;
- les parcours (`js/integrer-agence.js`) règlent tout seuls la liste « Avez-vous déjà été mannequin ? » du formulaire :
  débutant·e = Académie 9 mois puis agence 9 mois ; déjà mannequin = agence directement si le casting en présentiel le
  confirme, avec 9 mois de perfectionnement. Les frais (inscription) ne sont annoncés qu'aux personnes retenues
  (note d'intégration protégée par le code) ;
- « déjà mannequin » : champ facultatif **lien vers son travail** (`#ca-lien-travail`), mis en tête du message de la
  candidature (`messageAvecLien`, js/formulaire-candidature.js) : aucune colonne nouvelle dans la base ;
- styles : `css/integrer-agence.css` ; styles du haut de l'écran régénérés pour cette page seulement
  (`scripts/css-critique.mjs`) ; test : `scripts/tests-visiteur/test-integrer-parcours.js`.

## Présentation « luxe » de 3 pages, envoi rapide et aperçus de partage (10/11/2026, demandes de la propriétaire)

Pages : **Cours de talons**, **Intégrer l'agence**, **Postuler à un casting** (FR/EN). Demande : « trop plat, trop
carré » → « très luxe », qu'une femme de 40 à 60 ans se dise que c'est sérieux ; séduire et impressionner.
- **Styles communs : `css/luxe.css`** (chargé par les 3 pages) : couverture photo (`.lx-hero`, photo + voile rouge + cadre
  fin + lieu à la verticale) ou couverture avec le **mur de visages dynamique** (`.lx-hero--mur`, candidature : le mur
  est posé par le serveur, `js/gabarit.js` poserMur — la section garde « section > div.container > h1 ») ; titres en
  Cormorant Garamond (`.lx-titre-section`, `.lx-grand-titre`, `.lx-surtitre`, `.lx-ornement`) ; trois points en chiffres
  romains (`.lx-promesse`, `.lx-piliers`) ; galerie de mannequins (`.lx-galerie`, défilement au doigt sur téléphone) ;
  bande « défilé » (`.lx-defile`, `.lx-citation`) ; cartes de verre (`.lx-verre`) ; écrin du formulaire (`.lx-ecrin`, ou
  `.lx-formulaire #form-casting` : la balise `<form>` de la candidature reste telle quelle car le serveur la retouche,
  middleware.js formulairesRemplis). **Rouges et blanc seulement** (règle du 28/10/2026, pas de doré).
- **Boutons** : couleurs du bouton unique (css/bouton-ma2m.css, inchangé) ; dans ces pages seulement, arrondis
  (`--bouton-rayon: 999px`) avec un reflet (accord de la propriétaire, 10/11/2026).
- **Photos** (adultes, accord de la propriétaire) : `assets/cours-talons/mannequin-podium.jpg`, `mannequin-defile.jpg`,
  `galerie-tailleur.jpg`, `galerie-blanc.jpg`, `galerie-drapeau.jpg` (tirées de assets/reseaux/ma2m-book-*.jpg ; petit
  code QR et marque « 1/2 » effacés, petites marques en coin recadrées). Pas de garçon sur la page des talons.
- **Pages propres** : `css/cours-talons.css`, `css/integrer-agence.css` ; les styles du haut de l'écran d'Intégrer
  l'agence et de la candidature sont régénérés par `scripts/css-critique.mjs` (à relancer après tout changement).
- **Textes modifiables (site dynamique)** : tous les textes simples d'Intégrer l'agence portent un repère data-texte
  (31 au lieu de 3) : `python3 scripts/textes-pages.py --completer integrer-agence` ajoute les repères manquants à la
  suite des anciens. Cours de talons et candidature ne sont pas (encore) dans « Textes des pages » : il faudrait
  ajouter ces pages à la liste de la base (supabase-textes-pages.sql), de l'Administration et de middleware.js.
- **Envoi rapide** (cours de talons ET candidatures, même système) : une jauge PAR PHOTO et une pour la vidéo, vertes
  à l'arrivée (`creerJauge`, `avancerDoucement`, `envoyerVideoAvecJauge` dans js/app.js) ; vidéo de **3 minutes au plus**
  (`VIDEO_DUREE_MAX_SECONDES`), allégée en 480p (`VIDEO_ALLEGEMENT_RAPIDE` : 0,7 Mbit/s, son 64 kbit/s, ~6 Mo la minute ;
  option `audioDebit` de js/video-allegee.js) ; photos 1600 px (`PHOTO_COTE_ENVOI`). Tout passe toujours par le
  programme Google Drive (60 Mo au plus par vidéo ; un dossier par envoi de photos, d'où un seul envoi pour toutes).
  Cours de talons : 2 à 5 photos ; candidatures : inchangé (3 à 12 selon le parcours).
- **Aperçus de partage** (WhatsApp, Facebook) : `assets/apercus/<fr|en>-<page>-luxe.jpg` (1200 × 630), faits par
  `node scripts/apercus/generer-luxe.js` ; og:description et og:image:alt réécrits ; test-apercus.js les vérifie.

## Comptes des mannequins : e-mail perdu, mot de passe provisoire ; étapes du profil sur une ligne (10/11/2026)

Demande de la propriétaire : des mannequins n'ont plus accès à l'e-mail de leur compte, ou ont oublié leur mot de passe.
- **Administration › Mannequins › fiche › « Compte de connexion »** (js/admin/site-mannequins.js, `blocCompte`) : visible
  pour l'**administratrice principale seule**. Montre l'e-mail de connexion ; « Changer l'e-mail de connexion » ;
  « Créer un mot de passe provisoire » (affiché une fois, message WhatsApp prêt : mot de passe, e-mail, adresse de
  l'application). Code de double authentification récent demandé (`P.sensible`).
- **Serveur (api/portail.js)** : `mannequin_compte` (lecture), `mannequin_email`, `mannequin_mdp_provisoire` — garde
  commune `principaleVerifiee` (rôle principal, appareil en règle, code récent) ; jamais sur un compte de l'équipe
  (staff_profiles, admins) ni sur soi ; e-mail déjà utilisé refusé ; enregistré confirmé. Provisoire : `MA2M-XXXX-XXXX`
  (8 signes parmi 31, sans biais, ~40 bits), marque `app_metadata.mdp_provisoire` (le navigateur ne peut pas l'écrire),
  **toutes les sessions du compte fermées** (`deconnecterPartout`). Chaque action au journal des actions (`audit_log`,
  `noterAction` : qui, sur quel compte ; jamais le mot de passe).
- **La mannequin** (js/supabase-config.js : `mdpProvisoireEnCours`, `allerChoisirMdpSiProvisoire`,
  `remplacerMdpProvisoire`) : avec un provisoire, l'Espace mannequin n'ouvre que « Choisissez votre mot de passe »
  (sans onglets, avec « Se déconnecter ») ; l'accueil de l'application et Mes paiements y renvoient. Le nouveau mot de
  passe passe par le serveur (`mdp_provisoire_changer`), qui seul retire la marque ; le format du provisoire est refusé.
  La page « Mot de passe oublié » retire aussi la marque.
- **Étapes du profil (application)** : les 6 étapes sur UNE ligne, en pastilles numérotées reliées, collées en haut
  de l'écran (css/mannequin-app.css ; blocs de 1/6 sans grille ni flex, noms courts sous 420 px) ; app/sw.js v11.
- Essais : test-compte-mannequin-serveur.js, test-mdp-provisoire.js, test-etapes-profil.js, test-nouvelle-admin-mannequins.js.

## Offre Entreprises du cours de talons : plaquette et prospection par e-mail (11/11/2026)

- **Plaquette** (validée par la propriétaire) : `outils/plaquette-talons-entreprises/plaquette.html`, 15 pages A4,
  rouge mat #7C2128 + blanc, structure « pourquoi → comment → combien » (sommaire, besoin, 6 raisons, situations,
  gains, programme samedi par samedi théorie/pratique, format, tarifs 10→50 participantes, 3 cas pratiques
  inventés et présentés comme exemples, proforma type, agence, contact + QR codes). PDF : `node faire-pdf.js`.
- **Prospection** : `outils/prospection/` (modèles d'e-mails, plaquette allégée, règles d'envoi dans LISEZMOI.md).
  Liste des destinataires hors dépôt (dépôt public) ; adresses générales publiques uniquement.

## Application des mannequins façon réseau social, compcard premium (11/11/2026, maquettes validées par la propriétaire)

- **Mon profil** (js/mannequin-app.js `ecranProfil`, css/mannequin-app.css `.ap-vitrine-*`) : couverture et photo ronde
  touchées → galerie du téléphone → la photo rejoint le Book et reçoit son rôle (js/app.js `insererPhotoBook`,
  `definirRolePhoto`, partagés avec l'Espace mannequin) ; chiffres, phrase, état, « Partager mon book »
  (feuille de partage du téléphone), raccourcis Compcard / Mon CV / Mes photos, grille de 3 photos.
- **Ma compcard** (js/espace-mannequin.js `viewStudioCompcard`, adresse `/app/espace-mannequin.html#compcard`) : 5 cases
  en grand, case touchée → galerie → photo dans le Book et dans la case ; aperçu, PDF, image, envoi WhatsApp.
- **Accueil en « fil »** (js/mannequin-app.js `ecranAccueil`, css `.ap-stories`, `.ap-post`) : ronds façon stories (Moi, Ma carte, Compcard, Mon CV, Messages), prochain rendez-vous, fil de l’agence (castings ouverts, messages de l’agence avec leur photo, sans les paiements).
- **Paiements « style application bancaire »** (js/mannequin-app.js `ecranPaiements`, `carteMembre`, css `.ap-cb`, `.ap-tuile`, `.ap-prochain`, `.ap-grille-mois`, `.ap-releve`) : carte de membre façon carte bancaire (nom, formation, date d’entrée de `mes_presences`, mensualité), mois payés et cachets reçus, prochain paiement avec « Payer avec Wave » (ou « Rien à payer » / « Payer à l’avance »), grille des mois (✓ payé, 🌴 congés, ⏳ vérification, mois en cours entouré), relevé « Mes opérations » (cachets + paiements validés lus par `mes_recus`).
- **Événements façon billets** (js/mannequin-app.js `ecranEvenements`, `billetUne`, `billetMini`, `blocPassages` partagé avec l’Accueil, `carteAcces` en billet à bord prédécoupé ; css `.ap-seg`, `.ap-ev-*`, `.ap-acces`) : le prochain événement en grand (date en carré blanc, « dans N jours », convocation, lieu, réponse), « Mes passages », la carte d’accès, puis « Ensuite » en lignes qu’on touche pour les ouvrir (elles restent ouvertes après une réponse).
- **Messages façon messagerie** (js/mannequin-app.js `ecranAlertes`, `bulleMessage` ; css `.ap-afaire`, `.ap-fil*`, `.ap-bulle*`, `.ap-wa`) : « À faire » en cartes qui défilent, conversation avec l’agence (bulles par jour, des 30 derniers messages, du plus ancien au plus récent ; nouveaux entourés, paiements en vert ; l’écran descend jusqu’au premier nouveau message), bouton « Écrire à l’agence sur WhatsApp » (`MA2M_WHATSAPP`, js/app.js).
- **CV premium** (js/app.js `construireCanvasCv`, même style que la compcard, langues ajoutées) et écran **Mon CV** (js/espace-mannequin.js `viewStudioCv`, adresse `#cv`) : photo du CV depuis la galerie, liste Complet / À compléter, aperçu = image du CV, PDF, image, WhatsApp.
- **Compcard premium** (js/app.js `construireCanvasCompcard`) : fond blanc, nom en Cormorant, photos sur deux tiers
  de la page (grande case : photo plus large que la case → seuls les côtés sont rognés), mesures sur deux lignes
  fines, pied rouge (infos.ma2m@gmail.com). L'aperçu affiche l'image même de la compcard (identique aux fichiers).
- **6 étapes en cartes à dessins** (modèle « B ») ; **Extension 161** (supabase-premiere-publication.sql, lancée le
  11/11) : profils jamais publiés marqués « déjà validés » par le rattrapage de l'Extension 43 remis dans les 6 étapes.
- Essais : test-app-mannequin.js, test-studio-compcard.js, test-profil-jamais-publie.js, test-compcard-entiere.js.

## Administration apaisée : accueil en 8 tuiles (11/11/2026, maquette validée par la propriétaire)

- « Trop touffu, trop surchargé » : l'accueil (js/admin/coque.js `P.vuePortail`) montre bonjour + date, une
  **recherche** (rubriques du rôle, mannequins publiées par leur nom), « À faire aujourd'hui », le prochain
  événement en une ligne, puis **8 tuiles** : Castings, Mannequins, Événements, Messages, Paiements,
  Comptabilité, Le site, Réglages (selon les droits du rôle).
- Les tuiles du bloc 1 sont définies dans js/admin/site.js (`TUILES` : rubriques utiles `pages`, outils rares
  `plus` repliés dans « Plus d'outils » ; `INFOS` : icône et explication de chaque rubrique). Chaque rubrique du
  MENU est dans une seule tuile (contrôlé par test-nouvelle-admin.js). Page d'une tuile : `#/site/tuile-<clé>`.
- Dans une rubrique, le menu de gauche (ou le tiroir sur téléphone) ne montre plus que les rubriques de SA tuile
  (`P.menuTuile`, `P.tuileDe`). Les adresses des rubriques n'ont pas changé.
- css/admin-vivante.css : `.accueil-apaise`, `.av-recherche`, `.tuiles-accueil`, `.tu`, `.tu-page`, `.tu-ligne`, `.tu-plus`.

## « Ajouter une image » aux messages (11/11/2026, maquette validée par la propriétaire)

- Outil partagé js/image-jointe.js (`ImageJointe.brancher(zone, { valeur, surChange })`) : « ＋ Ajouter une image
  depuis la galerie », aperçu, « Changer », « Retirer » ; envoi sur R2 (dossier « infos », `envoyerImageSite`,
  js/images-site-ecriture.js). Chargé avant les Convocations dans js/admin/site.js (PIECES).
- Lien dans les messages : `avecAffiche(texte, url)` (js/messages-convocations.js, partagé navigateur et serveur) ajoute
  « 🖼️ Voir l'affiche : … » à la fin (WhatsApp et e-mail ne savent pas joindre une image à un message préparé).
- **Convocations** : case « Affiche ou photo (facultatif) », gardée avec le projet dans `agenda_projets.affiche`
  (**Extension 162**, supabase-affiche-projet.sql, une colonne, aucun droit changé). Tous les messages du projet (y
  compris les e-mails programmés envoyés par api/portail.js) portent le lien ; envoyée « maintenant », la sélection
  ou la convocation part aussi dans l'application (`envoyerDansApplication`, clés m:/c:), l'affiche en grand.
  Sans l'Extension 162, le projet s'enregistre quand même et un avertissement le dit.
- **Messages groupés** : case « Image (facultatif) » ; lien dans l'e-mail et le WhatsApp, image dans l'application.
- (Informations agence avait déjà sa « Photo (affiche, visuel…) ».)
- Essais : test-nouvelle-admin-convocations.js, test-nouvelle-admin-castings.js.

## Convocations en billets et en 4 étapes (11/11/2026, maquette validée par la propriétaire)

- js/convocations-gabarit.js : l'écran est rangé en deux vues. **Liste** (`#cv-liste`) : « ＋ Nouveau projet », les
  projets à venir en billets (`#cv-billets` : date, visages, jauge des réponses), « Réponses d'un projet passé ».
  **Parcours** (`#cv-parcours`) : onglets « Convoquer » / « Réponses · 8/12 », barre des étapes 1 · Projet
  (l'essentiel ; « Plus de détails » et l'affiche repliés), 2 · Mannequins (mur de visages, « Enregistrer · suivant »),
  3 · Message (participants, aperçu), 4 · Envoi (résumé, moyens, quand, suivi). Tous les identifiants sont gardés :
  js/convocations-page.js et js/convocations-admin.js n'ont presque pas changé.
- js/admin/site-convocations.js : le parcours (`data-vue`, `data-etape`, `data-onglet` sur `#ecran-convocations`, la
  CSS montre l'étape en cours) ; après un enregistrement, l'étape 3 s'ouvre ; un projet demandé (Agenda, Places,
  affiche du jour sur l'accueil : `convocationDemandee`) s'ouvre directement. js/convocations-page.js expose
  `window.ConvocationsPage` (pret, projets, choisi, choisir). Les réponses ont trois chiffres en tuiles (`.convoc-tuiles`).
- Essais : test-nouvelle-admin-convocations.js (billets, étapes, envoi, onglet Réponses), test-convocations.js,
  test-visages-partout.js (étape du mur de visages), test-defile.js.

## Candidatures : « Étudier les nouvelles » une à une (11/11/2026, maquette validée par la propriétaire)

- js/admin/site-dossiers.js : bouton « ▶ Étudier les N nouvelles » en haut de la liste (`etude-demarrer`, la liste des
  nouvelles est fixée au départ dans `P.etat.etude`), page `#/site/b2-candidatures/etude` (`pageEtude`) : photos en
  grand qui défilent (points), nom, âge, casting, date, l'essentiel (taille, ville, expérience, mineure → message au
  parent, vidéo), la phrase de la candidate, trois décisions (`etude-decider` : Refuser, À revoir, Retenir) ; après la
  décision, le message prêt (e-mail parti tout seul, WhatsApp en un appui) puis « Candidature suivante ».
- Le changement de statut est partagé par la fiche et ce mode : `enregistrerStatut`, `notifier` (plus de recopie).
- css/admin-vivante.css : `.etude-*`. Essai : test-nouvelle-admin-castings.js (section 5bis).

## Soir du 11/11/2026 : messages, anciennes mannequins, Paiements et Comptabilité rangés

- **« Que voulez-vous envoyer ? »** (js/admin/site.js, tuile Messages, `ENVOIS`) : une question, cinq réponses qui ouvrent
  directement le bon écran (Convoquer, Annoncer une sélection, Rappeler, Information, Candidates) ; raccourci
  « ✉️ Envoyer un message » sur l'accueil (js/admin/coque.js).
- **Anciennes mannequins sans espace** (js/portail/espace-paiements.js, Codes de l'espace) : bouton « Inscrite avant
  l'application : créer son code » = `reprise_inscription(encaissee)` (aucune recette en compta) puis `code_espace_creer`.
  La création du compte ne change pas.
- **« Reprise du 1er mars » renommée « Dossiers de formation »** (js/portail/espace-reprise.js ; les adresses ne changent pas).
- **Paiements et Comptabilité rangés** (js/admin/blocs-index.js, chargé en dernier dans admin/index.html) : page d'entrée
  `#/paiements/accueil`, `#/compta/accueil` (rubriques groupées avec icône et explication, outils rares repliés),
  menu de côté limité au groupe de la rubrique (`P.groupeBloc`, js/admin/coque.js). Une rubrique sans groupe va dans « Autres ».
- **Messages groupés en 3 étapes** (« Écrire à des candidates » ; js/messages-groupes-gabarit.js, étapes menées par
  js/admin/site-messages-groupes.js, `data-etape` sur `#ecran-mg`) : 1 · À qui ?, 2 · Le message, 3 · Envoyer (résumé,
  e-mail, WhatsApp une personne après l'autre). La logique (js/messages-groupes.js) est inchangée.
- **Informations agence en 3 étapes** (js/admin/site-infos.js : `brouillon.etape`, `data-etape` sur le formulaire
  `.if-form`, les champs gardent ce qui est tapé) : 1 · L'information, 2 · À qui ?, 3 · Message et envoi.

## Application des mannequins : étape « Photos » allégée et paiement dans un volet (11/11/2026, captures de la propriétaire)

- **Étape « Photos » du profil** (`stepPhotos`, js/espace-mannequin.js) : seulement les compétences et la
  galerie « Photos du Book ». Les cases « photo du CV / de profil / plein pied / de couverture » et le bloc
  « Les 5 photos de votre compcard » sont retirés : ces choix se font dans leurs pages (« Mon profil »,
  « Ma compcard », « Mon CV »), pour ne plus mélanger les mannequins. Les données (rôles des photos,
  ordre de la compcard) ne changent pas. Essai : test-etapes-profil.
- **Payer sans changer de page** : « Payer avec Wave », « Payer à l'avance », « Mes reçus » et « Tous mes
  reçus » de l'écran Paiements (js/mannequin-app.js, `ouvrirVolet`) ouvrent un volet par-dessus la page,
  posé hors de l'écran redessiné (il reste ouvert au retour de Wave). Le contenu vient de
  js/mes-paiements.js, devenu réutilisable : `window.PaiementMa2m.monter(zone, { mode: 'page' | 'payer' |
  'recus', surDeclare })` (pas de recopie du paiement). app/mes-paiements.html reste en place (mode
  « page ») pour les liens des rappels de mensualité. Essai : test-app-mannequin (volet, « J'ai payé » avec
  le numéro, reçus, fermeture par ✕ et Échap).

## Badges d'événement, modèle « Couverture » (11/11/2026, modèle validé par la propriétaire)

js/cartes-acces.js : badge 105 × 148,5 mm (quart de A4), 4 par feuille A4 portrait avec traits de coupe, ou un
badge seul. Photo pleine page, « MODEL » en grand en haut, nom de l'événement en grand, date, lieu, N°.
Le voile qui monte du bas prend la couleur de l'affiche du projet (`couleurAffiche`, Extension 162), noir
sans affiche ; modifiable (champ couleur). Logo au choix : aucun (par défaut), agence, ou logo du
partenaire téléversé (ImageJointe). Plus de ligne « Organisé par » ni de QR code. Essai : test-cartes-acces.

## Profil déjà en ligne : les mêmes 6 étapes (11/11/2026, capture de la propriétaire)

« Modifier mon profil » d'une mannequin déjà publiée ouvrait encore l'ancien tableau de bord à blocs. Désormais
`render()` (js/espace-mannequin.js) montre à tout le monde les 6 étapes (`viewWizard`) ; pour un profil déjà en
ligne : l'état du profil en haut (`bandeauStatut`), un texte d'accueil adapté, et un récapitulatif sans « Rendre
visible » ni « Soumettre » (bouton « Terminé » vers /app/#profil). Même enregistrement (Store.saveBlock) et même
revalidation par l'agence qu'avant. Retirés : viewDashboard, l'éditeur de blocs (viewBlockEditor, bindBlockPage),
BLOCKS, reopenDashboardBlock et l'ancien aperçu du CV en superposition (« Mon CV » a sa page). Le petit message
« Enregistré » (toast) s'écrivait blanc sur blanc : texte foncé (css/espace-mannequin-correctifs.css). Essai :
test-etapes-profil (parcours « déjà en ligne »).

## Fiche publique « premium » des mannequins (11/11/2026, maquette validée par la propriétaire)

`js/rendu-fiche.js` (partagé par la page et par le serveur `middleware.js`) dessine la fiche `.fiche-v2` :
- arrivée : grande photo ; sur ordinateur (≥ 1000 px), panneau rouge à droite (nom, ville, âge, langues,
  disponibilité, mensurations, boutons) ; sur téléphone, le nom sur la photo puis le panneau rouge dessous ;
- 6 mensurations essentielles (taille, poitrine, tour de taille, hanches, pointure, yeux ; mesures « à reprendre »
  cachées comme avant) ; le détail complet (et les équivalences) dans « Toutes les mensurations » (`<details>`,
  toujours écrit dans la page, donc lu par Google) ;
- chapitres collés en haut : Sélection · À propos · Parcours · Book · Contact. « Sélection » = les photos de la COMPCARD
  (`compcard_ordre`, choisies par la mannequin et l'agence) ; jamais de tri automatique (il confondait défilés et
  digitals, retiré le 24/10/2026) ; affichée à partir de 3 photos ;
- parcours en frise, trié par année (les plus récents d’abord) : 3 projets puis « Voir tous les projets » ; pour un homme,
  l’entrejambe remplace les hanches dans les 6 mensurations (comme la compcard) ;
- Book (`js/fiche-mannequin.js`) : 12 photos, puis « Voir les N photos » (`.book-reduit`, `#btn-voir-book`) ;
- téléphone : barre « Réserver » (→ contact) / « Compcard » (PDF) collée en bas, posée avec le contact
  (`dessin.contact`), HORS de `.reveal` : un `transform` ou un `clip-path` sur un parent « coince » une barre
  fixe au milieu de la page. Le fond blanc d'un bord à l'autre utilise `border-image` pour la même raison.
Styles : fin de `css/style.css` (seulement rouge MA2M et blanc). Après tout changement : `scripts/css-critique.mjs`
(avec `scripts/serveur-local.mjs`), `versionner.py`, `verifier-csp.py`. Essais : `test-fiche-premium.js` (nouveau),
`test-fiche-serveur.js`, `test-pages-publiques.js` (ouvre « Toutes les mensurations » et « Voir tous les projets »).

## 12/11/2026 (nuit) : retour à l'ancien CV, photo de profil sur la fiche

- **CV** : à la demande de la propriétaire, retour à l'ancien modèle (colonne sombre à gauche, celui d'avant le « CV
  premium » du 11/11) : `construireCanvasCv`, `dessinerIconeMcvCanvas`, `dessinerQrCanvas` de `js/app.js` remis
  tels qu'avant le commit 5abd0d0. L'écran « Mon CV » de l'application reste (il montre l'ancien modèle).
- **Fiche publique** : la photo de profil (`principale`) est toujours visible, en rond (`.fiche-avatar`,
  `#compsheet-photo-clic`, s'ouvre en grand) : sur téléphone à droite, à cheval sur la grande photo ; sur
  ordinateur au-dessus du nom. Le bandeau « Appli MA2M » passe au-dessus de la barre « Réserver / Compcard ».
- **Sélection et Book** : « Sélection » = les photos de la compcard (choisies par la mannequin dans « Ma compcard »,
  ou par l'agence) ; « Book » = toutes les photos (la Sélection y est aussi). Aucun tri automatique.

## Grande revue du 12/11/2026 (2 h GMT)

Comptes d'essai (accord de la propriétaire, secrets dans `/root/.ma2m-essai/` sur la machine, jamais dans le dépôt) :
`connexion-admin.js` (ESSAI ADMIN MA2M : mot de passe, code à 6 chiffres, code d'appareil) et `compte-mannequin.js`
(ESSAI MA2M, fiche du registre « compte d'essai » sans téléphone, profil jamais publié). Visites en LECTURE SEULE.
- Administration : le compte d'essai a le rôle « Responsable des encaissements » (Paiements seulement) : les 16
  rubriques de Paiements visitées sur ordinateur et téléphone, sans erreur ni débordement (2,5 à 5 s par page).
- Application : 5 onglets, volet Paiements, 6 étapes du profil, Ma compcard, Mon CV (ancien modèle) : sans erreur.
- Site public et 5 fiches (homme / femme, avec et sans compcard, 10 à 48 photos), FR / EN, téléphone / ordinateur :
  sans erreur ni débordement ni image cassée ; photo de profil, 6 mensurations, barre du bas collée, « Voir les N photos ».
- Observatory : A+ (130). SonarCloud : 4 petits défauts apparus le 11/11 corrigés (propriété `font-style` écrasée par
  `font` dans css/admin-vivante.css et css/mannequin-app.css ; condition inutile dans la compcard de js/app.js ;
  `openCompcard()` sans `void`) — en ligne avec la prochaine mise en ligne.
- Suite de la revue (12/11 matin, compte d'essai passé « Administrateur du site » par la propriétaire ; un compte n'a
  qu'un rôle à la fois) : 42 rubriques de l'Administration du site visitées sur ordinateur et téléphone, sans erreur ni
  débordement. Corrigé : « Traductions anglaises » lisait `model_profiles` avec `*` (refusé : colonnes privées
  protégées), les présentations des mannequins manquaient ; désormais `id, full_name, bio` (essai `test-traductions.js`).
  Journal des erreurs : la demande du code à 6 chiffres avant une action sensible (`AUTH_RECENTE`, suivie de la demande
  de code et d'un nouvel essai par `P.sensible`) n'est plus comptée comme une erreur (`js/surveillance.js` ; essai
  `test-surveillance-auth-recente.js`).
- 12/11 (capture de la propriétaire) : menu « Compcard » de la fiche (PDF / JPEG) blanc sur blanc et caché sous la
  rangée des chapitres : fond blanc, boutons rouges, au-dessus (`.fiche-v2 .fiche-telecharger-menu`, z-index 40).
  `test-fiche-premium.js` appuie maintenant sur « Compcard » et vérifie PDF et JPEG (visibles, lisibles, rien par-dessus).
- 12/11 (capture de la propriétaire) : recherche de l'accueil de l'Administration, résultats cachés sous « Envoyer un
  message » : `.av-recherche` passe au-dessus (z-index 30) ; liste des résultats limitée en hauteur et défilante
  (au-dessus du menu du bas sur téléphone). `test-nouvelle-admin.js` vérifie que chaque résultat visible n'est
  recouvert par rien.
- 12/11 : `P.dateHeure` et `P.mois` (js/portail/noyau.js) donnent « — » pour une date vide ou illisible (avant :
  « Invalid time value » cassait « Archives – période de rodage », « NaN undefined » dans « Dossiers de formation ») ;
  `moisDe` des archives protégé. Essai `test-paiements-compta-robustes.js` : les 34 rubriques de Paiements et
  Comptabilité, téléphone et ordinateur, sans page cassée, « NaN » / « undefined », débordement ni erreur. Outil
  `photos-paiements-compta.js` (CAPTURES=dossier, SEULES=rubriques) pour photographier ces rubriques.
- 12/11, nouvelle présentation de toute l'administration (demande de la propriétaire : « change l'interface de toute
  l'administration, paiement comme comptabilité ») : choix du mois de la Comptabilité « ‹ novembre 2026 › » (barre
  `.pr-barre` des Bulletins, `P.actions['compta-mois']`, pas de mois futur) au lieu du champ calendrier en anglais +
  « Afficher » ; encadrés `.note` (info, alerte, ok, erreur) en cartes blanches à trait de couleur à gauche
  (css/admin-vivante.css) au lieu des fonds bleu / jaune.
- 12/11 (remarque de la propriétaire : « ça affiche une ancienne version ») : sans nouvelle candidature, la liste des
  Candidatures n'affichait plus le grand bouton « Étudier les nouvelles » et ressemblait à l'ancienne page ; la place
  reste désormais visible : « ✓ Aucune nouvelle candidature à étudier » (`.etude-a-jour`, js/admin/site-dossiers.js).

## Candidatures : étudier une à une avec CHAQUE filtre (12/11/2026, « Les 2 » de la propriétaire)

`js/admin/site-dossiers.js` : le bouton « ▶ Étudier … » suit le filtre choisi (Nouvelles, Retenues, Refusées, À revoir,
En attente, Toutes ; « Toutes » = comme la liste, sans les dossiers « à part »). `chargerEtude()` lit le filtre de la liste
(`etat('casting').filtre`) et le garde dans `P.etat.etude.filtre` ; textes par groupe dans `GROUPES_ETUDE` / `groupeEtude()`.
En haut de l'étude : « Retenues · 1 / 4 ». Pour un dossier déjà décidé, « Aujourd'hui : Retenue » et le choix déjà pris
devient « Garder » (`.etude-choix.actuel`) : rien n'est écrit, aucun message ne part (« rien ne change »).
Test : `test-nouvelle-admin-castings.js` (filtre « Retenue », « Garder » sans écriture, « Quitter » revient au filtre).

## Demandes recruteurs : étudier une à une, en grand (12/11/2026)

L'étude de `js/admin/site-dossiers.js` est commune aux deux rubriques : `ETUDE[source]` (textes, décisions),
`boutonEtude()`, `chargerEtude(source)`, `pageEtude(source)` (adresse `#/site/<page>/etude`), et le haut propre à chaque
rubrique (`hautCandidature`, `hautRecruteur`). Recruteur : les mannequins choisis défilent en grand avec leur nom
(`.etude-choisi`), projet / date / ville, « 💬 Répondre sur WhatsApp » (modèle « Remerciement de la demande »), deux
décisions (`.etude-decision.deux`) : « Plus tard » (= Vue) et « Traitée » ; aucun message automatique.
Test : `test-nouvelle-admin-castings.js` (partie 6).

## Paiements à valider : vérifier un à un, en grand (12/11/2026)

`js/portail/espace-paiements.js` : `paiementsDeclares()` (groupes inscription + 1er mois) sert la liste et l'étude ;
`aValider(args)` montre « ▶ Vérifier les N paiements un à un » (ou « Aucun paiement à vérifier ») et l'adresse
`#/paiements/a-valider/etude` ouvre `etudePaiements()` : le plus ancien en grand (photo du registre via
`data-visage-nom`, montant, objet, date, Wave, téléphone), puis Refuser / Plus tard / Valider. Refuser et Valider sont
les actions habituelles (`paiement-refuser`, `paiement-valider` : confirmation, motif, message prêt) ; la page se
redessine et montre le suivant. « Plus tard » (`paiement-plus-tard`) met de côté pour cette étude
(`P.etat.paiementsDeCote`, vidé en revenant à la liste) sans rien écrire. Styles `.etude-somme*` (css/admin-vivante.css).
Test : `test-administration.js` (« Vérifier le paiement un à un », « Plus tard » sans écriture).

## Validations en attente : vérifier les fiches une à une, en grand (12/11/2026)

`js/admin/site-mannequins.js` : `validations(args)` montre « ▶ Vérifier les N fiches une à une » (ou « Aucune fiche à
vérifier ») ; `#/site/b2-validations/etude` ouvre `etudeValidations()` : la plus ancienne en grand (toutes ses photos
qui défilent, âge, ville, mineure signalée, bio), puis Refuser (raison, geste habituel) / Plus tard / Publier
(`validation-publier`). « Plus tard » (`validation-plus-tard`, `P.etat.validationsDeCote`) n'écrit rien. Les points
sous les photos : `P.suivrePointsEtude` (partagé par js/admin/site-dossiers.js).
Test : `test-nouvelle-admin-mannequins.js` (partie 6).

## Étudier une à une : morceaux communs `P.etude` (12/11/2026, relecture)

`js/admin/coque.js` : `P.etude` fabrique l'écran d'étude pour les quatre rubriques (Candidatures, Demandes
recruteurs, Validations en attente, Paiements à valider) : `lancer` / `aJour` (bouton de la liste), `page`,
`quitter`, `haut` (photos qui défilent avec leurs points, ou un « centre » comme le montant), `diapo` (photo qui
s'agrandit d'un appui, adresses dans `P.etude.galerie`, action `etude-photo-voir`), `infos`, `decision`, `fin`,
`taille`, `suivrePoints`, et « Plus tard » (`plusTard`, `deCote`, `vider`, action `etude-plus-tard`). Une file
s'étudie par paquets de `P.etude.LIMITE` (500). Candidatures / recruteurs : la file suit le filtre de la liste
même en revenant en arrière ; les dossiers supprimés entre-temps ne sont pas comptés. Paiement en espèces :
« Vérifiez d'abord que cet argent a bien été reçu en espèces » (et non Wave Business).

## Bulletins trimestriels : page robuste (12/11/2026)

`js/admin/site-bulletins.js` : une réponse de `presences_periode` sans `presences` ne casse plus la page. L'essai
`test-paiements-compta-robustes.js` ouvre désormais les 81 rubriques (Site, Paiements, Comptabilité, Sécurité).

## « Premium partout » : cartes de personnes au lieu des tableaux (12/11/2026)

`js/admin/coque.js` : `P.cartesPersonnes(items, vide)` (une carte par personne : photo + nom via `P.lienFiche`,
sous-titres, montant, pastille d'état, boutons, liseré de couleur `ton-ok/alerte/erreur`) et `P.barreParts(parts,
total)` (barre en couleurs). Styles `.pers-*`, `.barre-parts`, `.tm-hero`, `.volet-ajout` (css/admin-vivante.css) ;
`.pers-carte` est un bloc blanc (css/jetons.css : boutons rouges à écriture blanche).
Premier écran : Tableau du mois (`tableauDuMois`, js/portail/espace-paiements.js) : taux en grand + barre, chiffres,
« ＋ Ajouter un mannequin au tableau » dans un volet (ouvert d'office si le tableau est vide), une carte par mannequin.
Suite (12/11/2026) : Registre des mannequins, Paiements à valider (liste), Codes de l'espace mannequin et Récapitulatif
de fin de mois (sections `.pers-section` « Preuve reçue, à valider » / « Non payé » / « Payé ») passent aussi en
`P.cartesPersonnes`. « Message à : … » n'apparaît que lorsque le message part vers un parent.
Suite : Mensualités du mois (case « Appeler » : `coche` de `P.cartesPersonnes`), Messages et relances (case « Écrire »),
Rapprochement Wave (alertes en rouge : `alertes` de `P.cartesPersonnes`, `.pers-alerte`).
Comptabilité (12/11/2026) : écritures (`lignes(liste, noms, vide)` d'espace-compta.js, partagé via `P.compta.lignes` :
recettes, dépenses, virements, paiements du personnel), devis/factures, impôts, créances et dettes, matériel, carnet,
comptes de trésorerie, accès du comptable et « Trésorerie aujourd'hui » (liste `.soldes`) passent en cartes.
Restent en tableaux, exprès : grilles de chiffres (Paiements mois par mois, Paramètres, Archives, Rapport des cachets).
Sécurité (12/11/2026) : demandes d'accès, comptes et rôles, délégations et appareils en cartes (js/portail/securite.js). Le Journal d'audit reste un tableau (lecture ligne à ligne).
Traductions anglaises (12/11/2026) : une carte par texte (à traduire d'abord).

## Expériences de la mannequin : pas de limite, bouton aussi en bas (12/11/2026)

`js/espace-mannequin.js` (étape 4) : sous la liste, « N expériences ajoutées · ajoutez-en autant que vous voulez » et
« + Ajouter une autre expérience » (`#addExpBas`), comme le bouton du haut (`ajouterExperience`) ; la nouvelle ligne
s'ouvre au milieu de l'écran, le curseur dans « Nom ». Il n'y a jamais eu de limite : avec 3 expériences, le bouton du haut
sortait de l'écran. Essai : `test-espace-experiences.js`.
Relecture (12/11/2026) : retards en rouge pâle sur les cartes, téléphone du mannequin dans le Rapprochement, volet « Ajouter » qui reste ouvert après un ajout (`P.etat.voletAjout`), case « Appeler » seulement quand on peut appeler (sinon « Appel envoyé ✓ »), `messageA` commun, liseré « info » réglé une fois dans `P.cartesPersonnes`, classe `avec-coche` (sans :has), rôle en texte (Sécurité), montant d'une dette annulée.

## Photos des formulaires lues dès le choix (12/11/2026)

Deux candidates d'Intégrer l'agence ont eu « Photo 1 : illisible » à l'envoi (Android, photos de la galerie / du nuage
relues 8 minutes après le choix) : les vidéos sont arrivées, pas les photos. `preparerPhotoEnvoi` /
`preparerPhotosEnvoi` / `textePhotosIllisibles` (js/app.js) : chaque photo est convertie (HEIC), réduite (1600 px) et
COPIÉE EN MÉMOIRE dès qu'elle est choisie ; une photo déjà illisible est signalée tout de suite. Utilisé par
js/formulaire-candidature.js (Intégrer l'agence, castings : `preparerPuis`, l'envoi attend `photosEnPreparation`) et
js/cours-talons.js (étape 3 : « un instant » tant que la préparation n'est pas finie). Essai : test-photos-pretes.js.

## Date ET heure de réception (12/11/2026)

`P.dateEtHeure` (js/portail/noyau.js) : « 12/11/2026 à 14 h 49 », heure d’Abidjan ; Candidatures et Demandes recruteurs
(liste, fiche, étude une à une). Cours de talons : déjà « Inscrite le … » avec l’heure. Drive : `nomDossierPersonne`
(scripts/apps-script-photos-drive.gs) nomme le dossier « Awa Koné — 12/11/2026 à 14h49 » (heure d’Abidjan) ; À REDÉPLOYER
par la propriétaire dans script.google.com (voir l’en-tête du fichier).

## Envois fiables : reprise automatique et notification (12/11/2026)

`EnvoiFiable` (js/app.js) : pendant l'envoi, le dossier (photos prêtes, vidéo, étapes déjà franchies) est gardé dans le
téléphone (IndexedDB « ma2m-envois », 7 jours au plus). Formulaire de candidature (`envoyerMedias(etat)`, clé
« candidature ») et cours de talons (`terminerInscription(etat)`, clé « cours-talons ») : à chaque étape franchie
(photos arrivées, vidéo arrivée, agence prévenue) l'état est réenregistré ; à l'ouverture de la page, un envoi coupé
reprend tout seul (`window.MA2M_REPRISE_ICI`) ; sur les autres pages, bandeau `.envoi-a-finir` « Terminer l'envoi ».
Notification « Candidature envoyée ✓ » / « Inscription envoyée ✓ » par le service de fond si la personne est sur une
autre application (autorisation demandée à l'appui sur « Envoyer »). Limites : un site ne peut pas envoyer de
WhatsApp tout seul, ni continuer une fois la page fermée (la reprise termine le travail au retour).
Administration : `P.connexionEnDoute` / `P.noteConnexionExpiree` (js/portail/noyau.js) : « Votre connexion a expiré »
au lieu de faux « 0 » (Candidatures, Demandes recruteurs). Essais : test-envoi-reprise.js, test-connexion-expiree.js.

## Candidatures regroupées par jour d’arrivée (12/11/2026)

`P.parJour(elements, dateDe)` et `P.titreJour(cle)` (js/portail/noyau.js) : sections « Aujourd’hui », « Hier », « Lundi 10 novembre »
(heure d’Abidjan), les plus récentes en haut, dans chaque filtre (js/admin/site-dossiers.js, `.jour-groupe`, `.jour-titre`).
Essai : test-nouvelle-admin-castings.js.

## Messages déjà envoyés aux candidates (12/11/2026)

`supabase-messages-candidats.sql` (À COLLER par la propriétaire) : table `messages_candidats` (sorte information /
convocation / relance / contact / libre, canal, modèle, date ; lecture et ajout par les administrateurs, ni modification ni
effacement). `sorteMessageCandidat` / `noterMessageCandidat` (js/messages-candidats.js) : notés quand un e-mail part
(décision, fiche, Messages groupés) ou quand WhatsApp s’ouvre (fiche, étude, cartes, Messages groupés).
js/admin/site-dossiers.js : `suiviMessages`, `resumeSuivi` (sur chaque carte : « ✓ Prévenue le … · 📨 Convoquée le … ·
🔁 Relancée le … » ou « Aucun message envoyé »), `blocMessagesEnvoyes` (historique sur la fiche). Tant que le fichier n’est
pas collé : rien ne s’affiche (pas de faux « aucun message »). Essai : test-nouvelle-admin-castings.js.

## The Book premium : couvertures et recherche intelligente (12/11/2026)

Maquette validée par la propriétaire. `mannequins.html` / `en/mannequins.html` (`<main class="book-v2">`) : titre sobre
(`.book-ouverture`), UNE barre collée sous l'en-tête (`.book-barre` : Tous / Femmes / Hommes + `#f-recherche`), puis deux
chapitres **Main Board** (niveau « Professionnel ») et **New Faces**.
- Dessin partagé page + serveur : `js/rendu-book.js` → `carte()` (couverture : photo, voile noir laqué, niveau, nom en
  Big Shoulders, « 1,75 m · Ville », petit « + » qui devient ✓), `chapitres()`, `repartir()`, `dansLOrdre()`, `niveauDe()`.
  `middleware.js` écrit les mêmes chapitres d'avance.
- Recherche : `comprendreRecherche(texte)` (js/mannequins.js) comprend la taille (« 1m75 », « 1,75 », « 175 », « ms75 »
  → à 2 cm près ; « plus de 1m80 », « moins de 1m70 »), les mensurations (« bassin 97 », « poitrine 88 », « 86-62-90 »),
  la pointure, la taille de vêtement (« S », « taille M »), yeux, cheveux, catégorie, niveau, « disponible » ; les autres
  mots cherchent dans le nom, la ville, le teint, les langues (FR/EN, sans accents). Suggestions (`#book-suggestions`)
  au toucher de la barre vide, refermées dès qu'on tape ou qu'on choisit. Plus de panneau de mesures ni de boutons de niveau.
- Sélection : `js/selection.js`, barre blanche en bas « N profils sélectionnés · Demander un casting › » (`.panier-barre`).
- Relief (`js/relief.js`) : sur les couvertures, pas de « mur courbé » au défilement (cartes droites) ; elles se tournent
  seulement vers la souris ou suivent l'inclinaison du téléphone (`html.relief .book-v2` dans css/style.css).
- Essais : test-recherche-book.js (réécrit), test-book-serveur.js, test-relief.js.

## Chiffre d'affaires et TVA à part (Comptabilité, 12/11/2026)

Demande de la propriétaire : voir l'argent encaissé, le chiffre d'affaires et la TVA séparément. `js/portail/espace-compta.js` :
`separerTva(ttc, taux)` (hors taxes = encaissé × 100 / (100 + taux), arrondi ; TVA = le reste), `chiffreAffaires(liste, taux)`
(recettes non annulées du mois par catégorie, sans les régularisations), `carteTva` sur le Tableau de bord et l'écran Recettes
(chiffres + tableau par catégorie ; sur téléphone, une ligne par catégorie). Taux : `compta_reglages.tva_taux` (Identité de
l'agence, 18 % par défaut). Avant le mode légal : « TVA prévue » (prévision) ; après : « TVA à reverser », à valider par le
comptable. Aucun changement de la base. Exposés dans `P.compta` (separerTva, chiffreAffaires, reglageTva) pour les étapes
suivantes (moyens de paiement, reçus de cachet, paiements des clients). Essai : test-comptabilite.js.

## Moyens de paiement des mannequins (12/11/2026)

Demande de la propriétaire : Wave, Orange Money, MTN Money, Moov Money, carte bancaire (Visa) et virement, préparés dès
maintenant. Base : **`supabase-moyens-paiement.sql`** (À COLLER par la propriétaire) : table `moyens_paiement` (allumé,
numéro, lien, RIB, titulaire, phrase ; garde-fous : un moyen allumé doit dire où payer), `moyens_paiement_publics()`
(moyens allumés, aussi sans compte), `paiements_mannequins.mode` élargi, `mensualite_declarer_avec_numero(mois, numéro,
moyen)` et `mensualites_payer_avance(nb, numéro, moyen)` (les fonctions d'avant déclarent, puis `paiements_noter_moyen`
pose le moyen sur les paiements créés par CET appel : même `declare_le` = now()), `compta_type_du_mode` (espèces → caisse,
Wave → Wave, Orange/MTN/Moov → « Autre mobile money », carte/virement → banque ; sans compte actif de ce type : Wave,
noté au journal) utilisé par `compta_depuis_espace2` (même version dans supabase-administration.sql). Garde-fous : administrateur principal, code récent, journal d'audit.
Partagé : `js/moyens-paiement.js` (`window.MoyensPaiement` : noms, `charger`, `choix`, `consigne`), chargé par
app/mes-paiements.html, app/index.html et admin/index.html. « Mes paiements » (js/mes-paiements.js, site et application) :
choix en pastilles, Wave et carte par leur lien, Orange/MTN/Moov et virement par le numéro ou le RIB affiché. Administration
> Paiements > Paramètres : « Moyens de paiement des mannequins » (Modifier : administrateur principal, code récent).
Paiements à valider : le moyen déclaré est affiché. Sans le fichier collé : Wave seul, comme avant.
Prochaines étapes : la page d'inscription et les cours de marche avec le même choix. Essai : test-moyens-paiement.js.

## Payer les mannequins : reçu officiel détaillé (13/11/2026)

Demande de la propriétaire : un reçu qui sert de preuve. Base : **`supabase-paiements-officiels.sql`** (À COLLER) :
colonnes `date_prestation`, `heure_debut`, `heure_fin`, `lieu`, `partenaire`, `impots`, `frais` (jsonb, 5 lignes au plus),
`frais_total`, `moyen` (wave, orange_money, mtn_money, moov_money, cheque, virement, carte, especes), `impot_id` ;
`cachet_commission` (net versé = total - commission - impôts - frais ; même version dans supabase-cachets-commission.sql) ;
`cachet_payer_moyen(id, compte, référence, moyen)` (cachet_payer, puis le moyen, et les impôts retenus entrent dans
« Impôts et taxes », date limite le 15 du mois suivant) ; `cachet_recu_lire` rend tout le détail (commission comprise).
Administration (js/portail/espace-compta-cachets.js) : bloc « Pour le reçu » dans « Nouveau cachet », calcul en direct du
net, « Payé par » (8 moyens) au paiement. Reçu (recu.html, js/recu.js, css/recu.css) : La prestation (mannequin, parent,
prestation, date, horaires, lieu, partenaire, pour le compte de l'agence), Le détail, Net versé, Le paiement. Message
WhatsApp : lieu et moyen en plus. Essais : test-cachets.js, test-recu.js.

## Paiements des clients : moyen et TVA (13/11/2026)

Proforma → « accepté » → facture → « Ce qu'on nous doit » → « Encaisser » : le moyen du client (Wave, Orange Money, MTN
Money, Moov Money, carte bancaire (Visa), virement, chèque, espèces) est choisi et enregistré (`compta_ecritures.moyen`,
supabase-paiements-officiels.sql) ; il place le bon compte (espèces → caisse, Wave → Wave, Orange/MTN/Moov → autre mobile
money, carte/virement/chèque → banque). La part de TVA de la somme s'affiche (« Dont chiffre d'affaires hors taxes … et TVA
… »). Même choix dans « Nouvelle recette » et « Nouvelle dépense » ; le moyen apparaît sur chaque carte. Outils :
`P.compta.champMoyen`, `P.compta.noteTva` (js/portail/espace-compta.js). Essai : test-comptabilite.js.

## Paiements premium partout (13/11/2026, maquette validée : « applique-la partout »)

Style de « Mes paiements » de l'application, UNE fois : **`css/paiements-premium.css`** (classes `pp-*` : `pp-cb` carte façon
carte bancaire, `pp-tuiles`/`pp-tuile`, `pp-releve`/`pp-op`, `pp-blanc`, `pp-choix`/`pp-moyen` tuiles avec ✓, `pp-consigne`
+ `pp-num` « Copier », `pp-tva`, `pp-gros` grand bouton rouge). Chargé par admin/index.html, app/index.html,
app/mes-paiements.html, app/inscription-mannequin.html, cours-talons.html (FR/EN).
`js/moyens-paiement.js` : `choix(moyens, choisi, clé)` (tuiles des moyens allumés + « bientôt » estompés), `tuiles(nom,
choisi, attributs, codes)` (formulaires de l'agence : champ caché qui prévient par « change »), `consigne` (numéro, lien
ou RIB + « Copier », FR/EN), `LOGOS` (30/11/2026 : vrais logos dans les tuiles, `assets/paiement/*.png` 96 px affichés
en 30 px — Wave, Orange Money, MTN MoMo, Visa, Mastercard repris des logos affichés par GeniusPay, Moov Money de Wikimedia
Commons « Moov Money Flooz.png », CC BY-SA 4.0, Moov Africa Togo ; `visa.png` pour la tuile carte (lien Visa de l’agence), `carte.png` = Visa + Mastercard prêt pour GeniusPay ; virement : petite
banque dessinée en SVG), `ABR` (initiales restantes : chèque, espèces), `TOUS` (8 moyens), `carte` (la carte façon carte bancaire), `grandF`, `parLien`, `nomCourt`, noms anglais (pages EN).
Écrans : Comptabilité (carte « hors taxes », tuiles TVA prévue ou à reverser / encaissé, relevé par catégorie), Paramètres des
Paiements (carte « n / 6 allumés », relevés allumés / prêts), « Mes paiements », Encaisser, Payer un cachet, inscription
des nouveaux mannequins (étape 3 : choix du moyen, `infos.moyen` envoyé au serveur), cours de talons (« Payer
maintenant » : choix du moyen, colonne `cours_talons.moyen`). Base : **`supabase-moyens-inscriptions.sql`** (À COLLER) :
`inscription_payer_avec_numero` note le moyen, `cours_talons.moyen`, `cours_talons_valider` range la recette sur le compte
du moyen. Essais : test-comptabilite, test-moyens-paiement, test-mensualites, test-inscription, test-cours-talons, test-cachets.
Reçu officiel écrit d'avance par le serveur (middleware.js, `recuRempli`) avec les MÊMES lignes que la page :
`CachetsMa2m.lignesRecu(c)` (js/cachets-communs.js) ; `js/moyens-paiement.js` est aussi importé par middleware.js (noms des
moyens, sans document). Essai : test-liens-serveur.js.

## Revue du 13/11/2026 : espace mannequin plus rapide, boutons du bas au-dessus du bandeau des cookies

- **Espace mannequin** (`Store.load`, js/espace-mannequin.js) : les lectures du profil partent toutes ensemble (`Promise.all`),
  chacune facultative sauf `completerProfilsPrives` (si elle échoue, la page ne s'ouvre pas : jamais de cases vides qu'un
  enregistrement effacerait). 7,5 s → environ 2 s en vrai ; essai : test-espace-rapide.js (base lente simulée, 400 ms par réponse).
- **Bandeau des cookies** (js/analytics-config.js) : tant qu'il est affiché, `--hauteur-cookies` (sur `<html>`) vaut sa hauteur
  + 12 px ; sur téléphone et tablette (≤ 860 px), `.retour-haut`, `.whatsapp-flottant`, `.fiche-barre`, `.panier-widget` et
  `.envoi-a-finir` montent d'autant (`translate`, sans saut d'affichage). **Tout nouveau bouton collé en bas doit être ajouté à
  cette liste** (css/style.css). Essai : test-cookies-boutons.js.

## Vidéo et carrousel « Alicia Kouadio — La juste mesure » (13/11/2026, demande de la propriétaire)

**Méthode complète et modèle à suivre pour toute nouvelle vidéo : `outils/video-talons/GUIDE-VIDEOS.md`**
(outils : `apercu.js` pour les images d'essai, `assembler.sh` pour le MP4 final ; âge retiré des vidéos à la demande
de la propriétaire).

Communication de la semaine du 16/11/2026 (à la place d'André Dominique, programmée par la propriétaire dans
Metricool, auquel le site n'a pas accès) : mettre en lumière une mannequin de 1,69 m, en racontant son histoire.
- **Film** `outils/video-talons/film-alicia.html` : moteur PROPRE à ce film (indépendant de `moteur-film.css/js`,
  dont les classes `.abs`, `.carte`, `.trait`… entraient en conflit) ; il fournit `window.rendre(t)`,
  `window.EFFETS` (sons `sons/a-*.mp3` avec leur volume `vol`), `window.MANQUES` et `window.PRET` (toutes les images
  chargées et décodées, attendu par `fabrique-talons.js` avant la première image). 23 scènes calées au mot près sur
  la voix « Victoria » fournie par la propriétaire (texte `voix-alicia.json`, `aligner-voix.py`) ; musique
  `alicia/musique.mp3` (ElevenLabs Music), photos de son book `alicia/p00…p13.jpg`, détourages rembg
  `alicia/d-*.png`, compcard officielle téléchargée de sa fiche `alicia/compcard.jpg`.
  Rendu : `FILM=film-alicia.html NOM=alicia-kouadio SONS=1 HD=1 VOIX=<dossier aligner-voix> MUSIQUE=alicia/musique.mp3
  IMAGES=<dossier vide> node fabrique-talons.js [vertical|large]` (vertical 1080 × 1920 pour TikTok / Reels,
  horizontal 1920 × 1080 pour YouTube).
- **Carrousel** Instagram / Facebook : `outils/video-talons/carrousel-alicia.html?n=1…8` (1080 × 1350), rendu par
  Chromium en 8 images (couverture, 5 photos avec une phrase, compcard, carte « Réservez Alicia »).
- **Teaser** (bande-annonce, scénario de la propriétaire) : `outils/video-talons/film-teaser-alicia.html`, voix
  `voix-teaser.json`, musique `alicia/musique-teaser.wav` (ElevenLabs Music composée par sections, puis creusée en
  silence juste avant le nom ; source `musique-teaser-source.mp3`), bandes de cinéma en horizontal.
  `FILM=film-teaser-alicia.html NOM=alicia-teaser SONS=1 HD=1 VOLUME_MUSIQUE=0.32 MUSIQUE=alicia/musique-teaser.wav …`
- `fabrique-talons.js` (13/11/2026) : le son finit exactement à la durée du film (`apad` + `atrim`) ; avant, la
  normalisation et le mélange des effets coupaient les 3 dernières secondes de musique.
- Les fichiers finaux (vidéos, images, textes des publications) sont remis à la propriétaire, pas mis sur le site.

## Fiche publique sans âge, menu sans son (13/11/2026, décisions de la propriétaire)

- **Âge retiré de la fiche publique** (cadre professionnel : l'âge peut écarter une mannequin sans raison, c'est une
  donnée personnelle ; l'agence le donne au client qui le demande). `js/rendu-fiche.js` ne l'affiche plus (ni sous le
  nom, ni dans les mesures), `js/fiche-mannequin.js` et `middleware.js` ne le demandent plus. La fonction `ages_mannequins` n'est plus appelée
  par le site ; son accès public (anon) est à retirer dans la base (`supabase-age-prive.sql`, à coller par la propriétaire). Tests : `test-fiche-serveur.js`, `test-fiche-premium.js`,
  `test-fiche-rapide.js` vérifient qu'il n'apparaît plus et n'est plus demandé.
- **Plus de son à l'ouverture du menu** (`js/menu.js` ; le son « menu » de `window.jouerSon`, js/app.js, est supprimé ;
  restent « entrée », « cœur » et « envoi »). Test : `test-menu-clavier.js` vérifie qu'aucun son n'est joué.

## Accueil : fond noir en attendant la photo ; photos qui défilent sur les pages « luxe » (13/11/2026, demandes de la propriétaire)

- **Accueil** : au rechargement, la couverture montrait un fond rouge (`--mag-attente`) avant la photo. La couverture
  (`.p-couv` et son cadre, css/magazine.css) a maintenant un fond **noir** (`--voile-photo-a100`, permis par le gardien
  des couleurs : il est posé sous une photo).
- **Intégrer l'agence et Atelier talons (FR/EN)** : la grande photo du haut, les 3 photos de la galerie et la photo du
  défilé **défilent en boucle en fondu** (`js/diaporama-luxe.js`, une copie pour les 4 pages ; liste `PHOTOS` = les
  photos de l'agence déjà choisies pour ces pages, jamais de mineure). La nouvelle photo vient au-dessus puis
  l'ancienne disparaît (pas de trou) ; seulement quand la section est à l'écran ; rien ne bouge si le visiteur demande
  moins d'animations. Test : `test-diaporama-luxe.js` (aussi le fond noir de l'accueil).

## Cours de talons : photos affichées et notification sur le téléphone (13/11/2026, signalement de la propriétaire)

- **Photos** : la fiche d'une inscription (Administration › Cours de talons, `js/admin/site-cours-talons.js`) AFFICHE
  désormais ses photos (Google Drive), comme les candidatures casting, et chacune s'agrandit d'un appui
  (`ouvrirGalerieLightbox`). Outil commun `P.visageDistant` (js/admin/coque.js), aussi utilisé par les dossiers de
  candidature (js/admin/site-dossiers.js). La vidéo de la marche reste un bouton vers Google Drive.
- **Notification** : les inscriptions au cours de talons n'avaient jamais été branchées sur les notifications du
  téléphone (seul l'e-mail partait). `api/notifications-webhook.js` gère maintenant la table `cours_talons`
  (« 👠 Nouvelle inscription au cours de talons », nom et formule, ouvre la page Cours de talons) ; le déclencheur est
  dans `supabase-notif-cours-talons.sql` (à coller par la propriétaire ; réutilise `notifier_push_notification`, aucun
  secret à remplir). Tests : `test-notifications-app.js`, `test-admin-cours-talons.js`.
- (13/11/2026, suite) **Atelier talons : que des femmes** — la photo du défilé homme (`ma2m-book-4.jpg`) n'y est plus ;
  ajout de 5 photos d'Alicia Kouadio (majeure, choisie par la propriétaire) : `assets/cours-talons/alicia-1…5.jpg`.
  **La bande du milieu (galerie) défile toute seule comme un tapis roulant** (`.lx-tapis`, css/luxe.css) : toutes les
  photos, deux fois de suite pour une boucle sans à-coup ; s'arrête sous le doigt, hors de l'écran ou onglet caché.

## « Mon programme » de l'Atelier talons, étape 1 (14/11/2026, maquette validée par la propriétaire)

Décision et suite prévue : `maquettes/DECISION-programme-talons.md` (maquette : `maquettes/programme-talons.html`).
- **Page de l'élève** `programme-talons.html` (+ `css/programme-talons.css`, `js/programme-talons.js`, carte d'élève
  reprise de `css/paiements-premium.css`) : ouverte par le lien personnel `/programme-talons?c=<jeton>` envoyé sur
  WhatsApp, sans compte (même principe que « Confirmer ma présence » : `js/lien-public.js`). Vouvoiement partout
  (« Bienvenue, Madame … », « Mademoiselle » pour une mineure : demande de la propriétaire). Carte d'élève (dates,
  séances faites, horaire), prochaine séance, calendrier (flèches entre les mois des séances), séances en frise, lieu et
  itinéraire Google Maps, « À prévoir », **« Ajouter à mon calendrier »** (fichier .ics fabriqué dans le téléphone :
  toutes les séances à venir, rappel la veille ; iPhone et Android), WhatsApp de l'agence prérempli.
  Abidjan = UTC toute l'année : les heures sont lues et écrites en UTC.
- **Base** : **`supabase-programme-talons.sql`** (À COLLER par la propriétaire, après supabase-cours-talons.sql ;
  rejouable) : `cours_talons.jeton` (36 caractères), table `cours_talons_seances` (équipe du site seulement),
  déclencheur `cours_talons_remplir_groupe` (groupe passé « inscrite » → 4 dimanches 15 h – 18 h à partir de la date
  de première séance si elle est à venir, sinon du prochain dimanche ; jamais de doublon), `programme_talons_lire(jeton)`
  (visiteur : rien sans le bon jeton ni avant le paiement validé ; ni téléphone ni photos).
  Essais : `scripts/base-essai/essais-programme-talons.sql`.
- **Administration** (`js/admin/site-cours-talons.js`, fiche d'une élève payée) : « Son programme » en relevé
  (`pp-releve`), « Faite ? » / ✕ par séance, « ＋ Ajouter une séance » (date, heure, durée, lieu, thème),
  et « Voir sa page ». Fichier pas encore collé :
  la fiche le dit, le reste marche. Styles : `.ct-programme`, `.ct-seance`, `.ct-mini` (css/admin-vivante.css).
- **Messages prêts à envoyer** (14/11/2026, `messagesPrets` dans js/admin/site-cours-talons.js, styles `.ct-msg*`) :
  dans chaque fiche, une tuile par message utile maintenant, avec « À elle » et (mineure) « Au parent » ; un appui ouvre
  WhatsApp avec le message écrit (vouvoiement). Pas encore payée : « Inscription reçue » (`messageInscription`) et
  « Lien de paiement » (`messagePaiement`, montant Wave). Payée : « Son programme » (`messageProgramme`) et « Rappel de
  la prochaine séance » (`messageRappel` : « demain » si c'est demain, heures, lieu, thème, « À prévoir »
  = `TalonsCommun.A_PREVOIR`, partagé avec le calendrier de la page de l'élève, et son lien). La prochaine séance
  (`prochaineSeance`) : pas faite, pas passée et, en groupe, d'un mois déjà payé. Rien n'est envoyé tout seul.
- **Créneaux des cours privés** (14/11/2026, maquette validée : `maquettes/creneaux-prives.html` ; base :
  `supabase-creneaux-prives.sql`, À COLLER par la propriétaire, essais `scripts/base-essai/essais-creneaux-prives.sql`).
  Règles de la propriétaire : du **lundi au samedi, 10 h – 20 h**, séance de **2 h** commençant à une heure pile (10 h à
  18 h), **1 h 30 de pause** au moins entre deux cours, créneaux **gardés 48 h** le temps du paiement, ou « **dates à
  convenir ensemble** ». Le formulaire (cours-talons.html FR/EN, js/cours-talons.js, styles `.ct-jour`, `.ct-heure`,
  `.ct-choisis`… dans css/cours-talons.css) lit les heures libres (`cours_talons_creneaux_libres(p_du, p_jours)`,
  ouverte aux visiteurs, ne rend QUE des heures : ni nom ni séance), 6 semaines affichées, 26 lues ; « Même jour, même
  heure chaque semaine » remplit toutes les séances d'un coup (une semaine prise est sautée). La ligne envoyée porte
  `creneaux` (timestamptz[]) et, pour l'agence, « Créneaux choisis : … » dans `disponibilites`. La base revérifie tout
  (`cours_talons_creneaux_avant`, puis `cours_talons_creneaux_reserver` après l'enregistrement, sous un verrou) et crée
  les séances (2 h, salle ou adresse, thème suivant de son programme). Un créneau pris entre-temps : rien n'est
  enregistré (`CRENEAU_PRIS` → api/portail.js répond 409 `creneauPris`), la page la ramène au choix des créneaux (photos
  et vidéo gardées) ; à la reprise d'un envoi coupé, l'inscription part sans créneau (« à convenir », ses souhaits
  écrits). **Une seule règle « occupé »** : la fonction `occupe(cours_talons_seances)` (aussi colonne calculée lue par
  l'Administration) — jamais une inscription annulée ; une séance **réservée par l'élève** (`reservee`) d'une
  inscription « paiera plus tard » / « nouvelle » pas validée ne compte que 48 h ; « paiement envoyé » et les séances
  ajoutées à la main comptent toujours. Les réservations expirées sont retirées à la réservation suivante (si l'élève
  paie plus tard, l'agence refixe ses dates ; ses souhaits restent écrits). Les heures sont celles d'Abidjan (UTC),
  dit sur la page. SQL pas encore collé : la page propose seulement « à convenir » (champ libre). À l'accueil de
  l'Administration (« Cette semaine », js/admin/coque.js, `seancesSemaine`), une séance réservée non payée apparaît
  « à confirmer (paiement) » tant que `occupe` est vrai.
- **Créneaux v2** (15/11/2026, maquette validée : `maquettes/creneaux-prives-v2.html` ; même fichier
  `supabase-creneaux-prives.sql`, contrôle « 10 éléments sur 10 ») :
  - **Trois façons** à l'inscription (`cours_talons.choix_creneaux`) : « Je choisis maintenant » (créneaux gardés 48 h),
    « Je choisirai après mon paiement » (rien de réservé ; une fois payée elle choisit sur son lien), « Dates à convenir
    ensemble » (l'agence appelle ; la page ne propose pas de choisir et la base refuse).
  - **Le choix des créneaux est écrit une fois** : `js/talons-creneaux.js` (`TalonsCreneaux.creer`, `pourAgence`,
    `dateLongue`) + `css/talons-creneaux.css` (couleurs par variables `--cr-*` : blanc sur rouge dans le formulaire,
    rouge sur blanc sur la page de l'élève), utilisés par js/cours-talons.js et js/programme-talons.js.
  - **Page de l'élève** (programme-talons.html, `#pt-bloc-choisir`) : séances payées pas encore placées « À choisir »
    → `programme_talons_choisir(jeton, créneaux)` ; « Déplacer » sur chaque séance à plus de 24 h →
    `programme_talons_deplacer(jeton, séance, début)` (`cours_talons_creneaux_libres(…, p_jeton, p_seance)` laisse de
    côté la séance qu'elle déplace). Seulement une inscription « inscrite » (pas terminée). `programme_talons_lire`
    rend aussi `choix_creneaux` (même texte dans supabase-programme-talons.sql). `LienPublic.rpc` joint maintenant le
    message de la base à l'erreur (« CRENEAU_PRIS »…).
  - **Indisponibilités de l'agence** (table `cours_talons_indispo`, équipe du site ; Administration → Cours de talons →
    « Mes indisponibilités ») : un jour entier, plusieurs jours, ou des heures (sur plusieurs jours : ces heures CHAQUE
    jour, une ligne par jour) ; jamais proposées, refusées par la base. Une séance déjà prévue (et encore `occupe`)
    pendant une indisponibilité est signalée avec un message WhatsApp (bouton « Déplacer » de sa page si la séance est
    à plus de 24 h, sinon « nous vous proposons une autre date »).
  - Fiche de l'élève : ligne « Créneaux » (sa façon, « N à placer ») ; le message « Son programme » l'invite à choisir
    ses créneaux sur son lien quand il en reste à placer (jamais pour « à convenir »).
  - Tests : `test-cours-talons.js` (trois façons), `test-programme-talons.js` (choisir, créneau pris, déplacer, à
    convenir, terminée), `test-admin-cours-talons.js` (indisponibilités, séance touchée, « 3 à placer »), essais SQL.
- **Planning et notification de la veille** (15/11/2026, maquette validée : `maquettes/planning-talons.html`) :
  - **Planning** (Administration → Cours de talons → onglet « Planning », js/admin/site-cours-talons.js, `coursPrevus`
    / `planning`, styles `.pl-*` + `.se-*` de l'accueil) : les 4 prochaines semaines jour par jour, le groupe d'une même
    heure en un cours (« Voir les élèves », un rappel WhatsApp par élève et au parent), chaque cours privé (« à
    confirmer (paiement) » s'il n'est pas payé, « Rappel », « Sa fiche »), les indisponibilités. Ne montre que les
    séances qui comptent (`occupe`, pas faites, pas annulées, pas un mois du groupe encore à régler).
    `…/b2-cours-talons/planning` ouvre le planning (l'adresse redevient normale).
  - **Notification la veille** (`supabase-rappels-talons.sql`, À COLLER, contrôle « 4 éléments sur 4 » ; essais
    `scripts/base-essai/essais-rappels-talons.sql`) : `cours_talons_rappels_preparer()` toutes les heures (pg_cron
    `talons-rappels-veille`) note dans `cours_talons_rappels` les cours qui commencent dans 23 à 24 h (groupe : une
    ligne, `nb` élèves ; privé : une ligne par séance), jamais deux fois (clé). Chaque ligne passe par
    `notifier_push_notification` (même chemin et même secret que les inscriptions), api/notifications-webhook.js écrit
    « 👠 Demain 15 h : cours en groupe · 6 élèves · lieu · « thème » » et ouvre le planning ; réglage
    `evenement_rappel_talons`. Rien n'est envoyé aux élèves (elles ont le rappel de la veille dans leur calendrier).
    Test : `test-notifications-app.js`. Tests : `test-cours-talons.js` (choix, 1 h 30, chaque semaine, retrait, limite,
  à convenir, créneau pris entre-temps), `test-nouvelle-admin.js` (cette semaine).
- **Tests** : `test-programme-talons.js` (page de l'élève, .ics lu et vérifié, téléphone et ordinateur, mauvais lien,
  paiement pas validé) et `test-admin-cours-talons.js` (programme, ajout, faite, retrait, fichier pas collé).
- **Civilité et plusieurs mois** (14/11/2026, demandes de la propriétaire) : le formulaire (cours-talons.html FR/EN,
  js/cours-talons.js) demande **Madame ou Mademoiselle** (obligatoire, `cours_talons.civilite`) ; tous les messages et la
  page l'utilisent (`TalonsCommun.civilite`, js/talons-commun.js ; inscription plus ancienne : « Mademoiselle » si
  mineure, sinon « Madame »). Le **groupe** se prend sur **1 à 12 mois** (`nb_mois`), 30 000 FCFA le mois, payé **en une
  fois** ou **mois par mois** (`paiement` = tout / mensuel, au choix de l'élève) : la base décide du montant à payer
  maintenant (déclencheur `cours_talons_avant_inscription`, qui tire aussi le jeton). À la validation, tous les dimanches
  sont prévus (thèmes « Mois 3 · Le défilé final ») et `mois_payes` vaut 1 (mois par mois) ou tous les mois. Chaque mois
  suivant : « 💳 Lien du mois 2 » (WhatsApp, et « Au parent » pour une mineure) puis « ✓ Mois 2 payé » dans la fiche →
  `cours_talons_mois_payer(id, mois, espèces)` (recette de 30 000 en Compta ; le numéro du mois empêche un double
  encaissement ; un dimanche non payé n'est jamais compté « fait ») ; quand tout est payé, le même bouton devient « ＋ Un mois de plus » (renouvellement : 4 dimanches
  ajoutés à la suite). Page de l'élève : séances rangées par mois, mois pas encore réglés « à régler » et estompés,
  absents du fichier .ics. Commun aux trois pages : js/talons-commun.js (numéro de l'agence, salle, prix du mois, heures,
  civilité, montants en FCFA). Chaque dimanche prévu a son numéro de mois (colonne `cours_talons_seances.mois`) ; un
  rattrapage ajouté à la main n’en a pas (jamais « à régler »). `cours_talons_valider` (version à jour dans ce fichier)
  et `cours_talons_mois_payer` partagent `cours_talons_compte` (compte du moyen, sinon Wave + note au journal).
- **Programme qui progresse** (validé par la propriétaire le 14/11/2026) : table `cours_talons_programme` (lisible par
  tous ; seule source) : mois 1 Les bases, 2 L'assurance, 3 La prestance, 4 Le podium, 5 Les tenues, 6 Miss et
  concours, à partir du 7e Perfectionnement (séances adaptées, dernier dimanche = défilé). `cours_talons_ajouter_dimanches`
  y prend les thèmes ; un renouvellement continue au mois suivant. La page affiche « Mois 2 · L'assurance »
  (`titres_mois` renvoyé par `programme_talons_lire`).
- **Page publique** (cours-talons.html FR/EN, css/cours-talons.css `.ct-prog-*`) : section « Le programme, mois après
  mois » (6 mois + Perfectionnement, cartes en verre, 1 / 2 / 3 colonnes) et carte du groupe « le mois : 4 dimanches,
  de 1 à 12 mois ». Texte écrit dans la page (traduit) : **à changer aussi dans cours_talons_programme** si le programme
  change.
- **Parcours, en groupe comme en privé** (décision de la propriétaire, 14/11/2026) : étape 1 du formulaire, « Je débute »
  (tout le programme dans l'ordre : durée en mois pour le groupe, nombre de séances pour le privé) ou « J'ai déjà la
  base » (elle coche ses thèmes, 1 ou 2 mois chacun ; durée et prix calculés : groupe 1 mois par mois de thème, privé
  4 séances par mois de thème). Thèmes lus dans la section #programme de la page (`data-module`, FR/EN). « Votre
  programme » résume ce qu'elle suivra. Base : `cours_talons.parcours` (debut / base) et `modules` (int[], répétés
  selon la durée : {3,3,4}) ; `cours_talons_module` / `cours_talons_theme` donnent le module et le thème de chaque
  séance (2e mois d'un même thème : « (approfondissement) ») ; colonne `cours_talons_seances.module` ; en privé, une
  séance ajoutée sans thème prend le suivant de son programme (déclencheur `cours_talons_seance_theme`). Programme
  corrigé par la propriétaire : ni « s'asseoir », ni escaliers, ni prise de parole (l'agence ne les enseigne pas).
- Étapes suivantes (non faites) : messages WhatsApp tout prêts, cours privés (créneaux libres, 1 h 30 d'écart),
  planning jour par jour et notification 24 h avant.

## Programme de formation des mannequins (14/11/2026, programme validé par la propriétaire)

Même idée que « Mon programme » des cours de talons, pour les mannequins de l'agence (elles ne choisissent pas : toutes
suivent le programme de leur niveau).
- **Base** : **`supabase-programme-mannequins.sql`** (À COLLER, après supabase-formation.sql et supabase-reprise-mars.sql ;
  rejouable ; essais `scripts/base-essai/essais-programme-mannequins.sql`) : table `formation_programme` (18 thèmes :
  niveau 1 « Les fondations », niveau 2 « La professionnelle », 9 mois chacun), `formation_programme_calcul(id)` (rang,
  niveau, mois du niveau, thème, mois du calendrier, état fait / en_cours / a_venir), calée EXACTEMENT sur les mois des
  mensualités (`formation_debut`, `formation_mois_n`, `formation_reste_total` ; mois faits avant la reprise sans date ;
  congés sautés). `mon_programme_formation()` (la mannequin connectée) et `programme_formation_de(id)` (espace Paiements).
- **Application** (js/mannequin-app.js, css/mannequin-app.css `.ap-prog-*`) : carte « Ce mois-ci : … » sur l'accueil,
  rond « Programme », écran `#programme` (carte façon carte bancaire, puis les mois de chaque niveau en relevé).
  Commun avec l'Administration (js/app.js) : `MA2M_NIVEAUX_FORMATION`, `resumeProgrammeFormation`.
- **Administration** : fiche du mannequin (espace Paiements, js/portail/espace-paiements.js `carteProgramme`) : thème du
  mois, mois faits / total, les 18 mois dépliables (`.pf-*`, css/admin-vivante.css). Fichier pas collé : pas de carte.
- **Mois en colonnes** (demande de la propriétaire) : une carte par mois, 2 colonnes sur téléphone, 3 sur grand écran.
- **Révision** (validée par la propriétaire le 14/11/2026) : formation finie (2 ans, ou le niveau 1 seul ; aussi quand tous
  les mois étaient faits avant la reprise) → `termine` et `revision` (niveau 3 de `formation_programme` : 9 thèmes, mars
  = mois 1 … novembre = mois 9, chaque année ; pendant les congés, la saison suivante). Application : carte « Révision ·
  ce mois-ci » sur l'accueil, écran « Formation terminée ✓ » + la Révision + sa formation ; fiche de l'Administration :
  « Formation terminée ✓ · Révision, ce mois-ci : … ». Mannequins déjà en cours (3, 6, 9 mois faits…) : le programme
  reprend au bon thème (mois faits notés dans l'assistant de reprise ; sinon, il commence au mois 1).
- **Tests** : test-app-mannequin.js (accueil, écran Mon programme, couleurs et lisibilité), test-correction-paiement.js (fiche).

## « Intégrer l'agence » : la formation mois après mois (14/11/2026, demande de la propriétaire)

Section « Votre formation, mois après mois » (integrer-agence.html FR/EN, après « Choisissez votre parcours ») : niveau 1
« Les fondations » et niveau 2 « La professionnelle » (9 cartes chacun), puis la carte blanche « Révision ». Même style que
le programme des cours de talons, désormais commun : **`.lx-prog*` dans css/luxe.css** (renommé depuis `.ct-prog*` ;
`.lx-prog--compact` = un thème par carte). Texte écrit dans la page : à changer aussi dans `formation_programme`
(supabase-programme-mannequins.sql) si le programme change.

## Candidatures en étapes : « Postuler à un casting » et « Intégrer l'agence » (14/11/2026, maquette validée)

Maquette et décision : `maquettes/postuler-casting.html`, `maquettes/DECISION-postuler-casting.md`.
- **`js/candidature-etapes.js`** (chargé APRÈS js/formulaire-candidature.js sur les 4 pages FR/EN) RANGE les champs
  existants (mêmes identifiants et écouteurs, l'envoi ne change pas) : barre `.lx-progression`, étapes 1 Le casting /
  Votre parcours, 2 Vous (identité, études, parent, genre, civilité, message), 3 Mensurations, 4 Photos & vidéo (+ accord),
  puis le résumé « Votre candidature » (`.lx-recap`, « Changer » par ligne) avec « Envoyer ». Chaque « Suivant » vérifie son
  étape (âge minimum et photos / vidéo d'abord, puis les champs obligatoires visibles). Après l'envoi (formulaire vidé) :
  le message reste, « Envoyer une autre candidature ». Reprise d'un envoi coupé : le résumé s'ouvre sur le message.
  Aucun casting ouvert : la barre est cachée avec le formulaire. `window.CandidatureEtapes` (montrer, etape) pour les essais.
- **Castings en cartes** (`.lx-casting`, `data-bouton-libre` : hors du style des boutons du site) : nom, description, date
  et lieu (`window.CASTINGS_INFOS`, rempli par `chargerProjetsActifs` ; middleware.js lit aussi `date_casting, lieu`),
  photo de l'agence ; la liste déroulante reste (cachée à l'écran) ; « Mon casting n'est pas dans la liste » = « Autre ».
- Styles : css/candidature.css (cartes, résumé, boutons) ; barre et titres d'étape communs avec les cours de talons
  (`.ct-*` / `.lx-*` : css/luxe.css).
- Tests : test-visiteur.js (4 pages : étapes, refus des moins de 14 ans à l'étape 2, photos manquantes, cartes, résumé,
  « Changer », envoi), test-integrer-parcours.js, test-whatsapp-discret.js.

## Inscription des nouveaux mannequins, version premium (14/11/2026, maquette validée)

Maquette et décision : `maquettes/inscription-mannequin.html`, `maquettes/DECISION-inscription-mannequin.md`. Même
déroulé et même serveur qu'avant (js/inscription-simplifiee.js) ; seule la présentation change : barre des étapes nommées
(`.lx-progression`, css/luxe.css désormais chargé par app/inscription-mannequin.html), accueil « Bienvenue chez MA2M »
avec photo (`.inn-une`), « Bonjour …, félicitations ! » + carte « Future mannequin MA2M » (`.inn-cb`) + informations en
relevé (`.inn-releve`), boutons blanc / contour (`data-bouton-libre`), merci avec la suite en 3 points (`.inn-suite`) et les
3 premiers mois du programme (`formation_programme`, niveau 1, lisible sans compte : supabase-programme-mannequins.sql ;
fichier d'appoint supabase-programme-lecture-publique.sql, collé le 14/11/2026). Test : test-inscription.js.

## Accueil de l'Administration : « L'agence ce mois-ci » et « Cette semaine » (14/11/2026, maquette validée)

Maquette : `maquettes/accueil-administration.html`. js/admin/coque.js (`donneesAgence`, `carteAgence`, `semaine`), sous la
recherche et « Envoyer un message » (leurs résultats doivent rester visibles sur téléphone) : carte façon carte bancaire
(`.ag-*`) avec l'encaissé du mois (recettes de `compta_ecritures` non annulées : rôle Comptabilité seulement), les
mannequins actives (Paiements), les élèves des cours de talons (Site) ; « Cette semaine » (`.se-*`, Site) : aujourd'hui et
les jours qui ont quelque chose — projets de l'agenda, cours de talons (le groupe en une ligne avec le nombre d'élèves,
chaque cours privé avec l'élève et son thème). Chaque lecture est facultative. Styles : css/admin-vivante.css.
Test : test-nouvelle-admin.js. « Cours des mannequins » chaque dimanche, 15 h – 18 h (15/11/2026 ; sans thème : il dépend
de chaque mannequin), jamais pendant les congés
(`Presences.enVacances`), mène à la liste de présence.

## « Mon profil » premium (application des mannequins, 15/11/2026)
Maquette validée : `maquettes/app-profil.html`. `ecranProfil` (js/mannequin-app.js) : grande couverture (on la touche
pour la changer) avec le nom, photo ronde (on la touche pour la changer), état « en ligne », carte de mannequin
façon carte bancaire (`carteMA2M`, la même fonction que la carte membre des Paiements : formation d'après son programme,
date d'entrée), trois chiffres en cartes blanches, « profil complet » en anneau (`.ap-pr-anneau`), mensurations,
« Mes documents » en relevé (Compcard, CV, photos, programme), puis le book en grille. Styles `.ap-pr*` dans
css/mannequin-app.css (seulement des fonds rouges ou blancs). Test : `test-app-mannequin.js`.

## Carte « MANNEQUIN MA2M » et catégorie New Face / Professionnelle (15/11/2026)
Maquette validée : `maquettes/carte-identite-mannequin-v2.html` (décisions : titre « MANNEQUIN MA2M », validité = durée
du contrat, 3/4/5 ans renouvelable ; verso épuré ; l'agence active la carte). Base : `supabase-carte-mannequin.sql`
(À COLLER, contrôle « 8 éléments sur 8 » ; essais `scripts/base-essai/essais-carte-mannequin.sql`).
- **Catégorie** (`categorie_mannequin_calculee`) : Professionnelle si 2 ans ou plus à l'agence (date d'entrée), ou
  `years_experience` ≥ 2, ou une expérience (`model_projects.periode`) d'il y a 2 ans ou plus ; sinon New Face ; le choix
  de l'agence (`model_profiles.niveau_manuel`, via `mannequin_categorie_choisir`) passe avant. `categories_mannequins_
  mettre_a_jour()` range `niveau_mannequin` de toutes les fiches tous les jours à 4 h (pg_cron `categories-mannequins`)
  et une première fois à l'installation. La fiche publique garde « New Face » / « Main Board » (décision du 15/11/2026).
- **Carte** : `agence_mannequins.carte_active`, `carte_validite_ans`, `carte_formation` (texte imposé, vide = programme),
  `carte_numero` (donné à la première activation, jamais changé : « MA2M · année d'entrée · 0142 »).
  `ma_carte_mannequin()` (la mannequin, seulement activée), `carte_mannequin_de(id)` (Paiements).
- **Dessin** : `js/carte-mannequin.js` (canvas 1012 × 638, guillochis, sceau, photo fantôme, QR vers son book, ligne
  machine) : la même image à l'écran (« Mon profil » de l'application, à la place de la petite carte quand elle est
  activée, « Voir le verso »), en téléchargement (recto + verso en une image PNG) et en PDF au format carte (85,6 × 54 mm).
  « Formation » : le texte de l'agence, sinon « Niveau 1 · mois 4 », « Recyclage · mois 2 sur 9 » (professionnelle sur
  1 niveau), « Formation terminée ».
- **Administration** : encart « Sa carte de mannequin » dans la fiche (espace Paiements, `encartCarte`) : activée,
  catégorie (Calcul / New Face / Professionnelle), validité, formation affichée, numéro.
- **Aperçu dans l'Administration** (15/11/2026) : l'encart montre SA carte (recto/verso), « Télécharger » et « Imprimer
  (PDF) » (pour l'imprimer à l'agence). Le calcul des données et de « Formation » est partagé :
  `CarteMannequin.donnees` / `CarteMannequin.formation` (js/carte-mannequin.js), chargé aussi par admin/index.html.
- Tests : `test-app-mannequin.js` (carte dessinée, verso, image, PDF), `test-correction-paiement.js` (encart, aperçu, PDF).

### Carte : réglée depuis « Mannequins » (15/11/2026, retours de la propriétaire)
L'encart « Sa carte de mannequin » est dans la fiche de la mannequin de « Mannequins » (`js/admin/carte-encart.js`,
`P.carteEncart`, chargé par admin/index.html ; `site-mannequins.js` l'insère et le dessine dans son `apres`). Dans les
Paiements, seulement un lien (`lienCarte`). Quatre réglages qu'on TOUCHE (puces `.ce-puce`, le choix en rouge plein
avec ✓, enregistré tout de suite, l'encart se redessine sur place) : carte activée ; catégorie (Automatique = règle des
2 ans, New Face, Professionnelle) ; validité (3/4/5 ans, renouveler) ; formation écrite sur la carte (Automatique avec
ce qu'elle donne aujourd'hui, Recyclage, Révision, Formation terminée, ou un niveau et un mois en grilles 3 × 3).
Base : `carte_mannequin_par_fiche(fiche)` et `carte_mannequin_regler(agence, réglages)` (équipe du site OU des
paiements). Le programme de formation des Paiements montre ses mois en colonnes (un niveau par colonne).
Tests : `test-nouvelle-admin-mannequins.js` (encart), `test-correction-paiement.js` (lien).
- **Programme de formation rangé dans « Mannequins »** (15/11/2026) : `blocProgramme` (js/admin/carte-encart.js) dans la
  fiche de la mannequin, au-dessus de sa carte ; plus rien dans les Paiements (décision de la propriétaire :
  l'équipe des paiements n'a pas à voir la fiche des mannequins). Le code de l'espace
  et les informations du registre restent dans les Paiements (ils existent avant son espace).

### Carte : cohérence (15/11/2026, retours de la propriétaire)
Plus de catégorie ni de formation choisies à la main (elles se contredisaient : « Niveau 2 · mois 6 » avec « membre
depuis octobre 2026 », « New Face » pour une mannequin expérimentée). UNE source : `agence_mannequins.parcours_arrivee`
(débutante / formée) et la position dans la formation (`formation_mois_faits`, les mêmes que l'assistant de reprise,
recalculés par `carte_mannequin_regler(…, {position})` pour que le mois en cours soit celui touché). Calculé :
`formation_debut_reel` (on remonte les mois de cours déjà faits, sans les congés), `mannequin_depuis` (le plus ancien
de l'entrée au registre et du début réel), catégorie (formée à l'arrivée, ou 2 ans depuis le début réel, ou
expérience de sa fiche), validité (à partir du début réel). L'installation retire les anciens choix à la main.

### Fiche publique rangée tout de suite (16/11/2026)
`supabase-categorie-immediate.sql` (À COLLER après supabase-carte-mannequin.sql, contrôle « 2 éléments sur 2 » ; essais
`scripts/base-essai/essais-categorie-immediate.sql`) : deux déclencheurs AFTER appellent `categories_mannequins_mettre_a_
jour(compte)` dès que change ce qui décide de la catégorie : `categorie_suivre_registre` (agence_mannequins :
parcours_arrivee, formation_mois_faits, formation_niveaux, date_entree, user_id) et `categorie_suivre_experiences`
(model_projects : ajout, période, retrait). La fiche publique (« New Face » / « Main Board ») suit donc la carte sans
attendre 4 h ; le rangement de la nuit reste pour le temps qui passe (2 ans).
Le même fichier contient désormais `carte_mannequin_regler` (déplacée, corrigée à la relecture du 16/11/2026) : choisir
le parcours garde vides des `formation_mois_faits` jamais réglés (sinon `formation_debut`, donc les mensualités,
basculaient au calcul de la reprise) ; une position en deçà des mois déjà comptés depuis l'arrivée est refusée avec un
message clair. Contrôle « 3 éléments sur 3 ». À savoir : parcours et position restent réservés à l'équipe des paiements
(ou au principal) alors que l'encart est dans « Mannequins » (espace du site) : en pratique, le principal les règle.

## Premium : Messages, Réglages et Comptabilité (16/11/2026)
La carte façon carte bancaire (`P.carteHero`, js/admin/coque.js ; montants sans « FCFA » : `P.sansFcfa`) est aussi en
tête des tuiles **Messages** (messages de contact des 7 derniers jours, informations envoyées ce mois) et **Réglages**
(erreurs du site sur 7 jours, codes d'accès pas encore utilisés) : champ `hero` des TUILES (js/admin/site.js), un
chiffre illisible est omis. Dans la Comptabilité, elle remplace les cases blanches de **Dépenses**, **Trésorerie** (total
et un compte par tuile), **Ce qu'on nous doit / Ce qu'on doit** (reste et nombre en retard) et **Impôts et taxes**.
Parcours et position : équipe des paiements ou principal (ils comptent pour les mensualités). Nom trop long sur la
carte : sur deux lignes. Contrôle « 13 éléments sur 13 » (12 depuis le 16/11/2026 : `carte_mannequin_regler` est passée dans supabase-categorie-immediate.sql).

### Photos et vidéos vers Google Drive : enregistrées par le serveur (15/11/2026, solution définitive)
Problème : le programme Google rangeait les photos dans Drive puis renvoyait leurs liens AU TÉLÉPHONE, qui les
enregistrait ; réponse perdue = photos dans Drive mais absentes de l'Administration (18 candidatures sur 20, du 19/10
au 12/11/2026 ; les vidéos, elles, arrivaient). Voir `maquettes/URGENT-photos-candidatures.md`.
- **Chaque envoi porte un numéro** : `source` (`candidature` ou `cours_talons`) et `ref` (id de la candidature, ou de
  l'inscription au cours de talons, tiré par la page ; nouvelles photos = nouveau numéro, `mediasChanges`).
- **Programme Google** (`scripts/apps-script-photos-drive.gs`) : enregistre LUI-MÊME dans la base, par
  `media_drive_recu(secret, source, ref, dossier, photos[], video)`, d'abord le DOSSIER (avant de ranger les photos :
  l'Administration a toujours au moins le dossier), puis les photos, puis la vidéo. Un envoi recommencé (même ref)
  réutilise le même dossier (`dossierDeLEnvoi` : verrou + cache 6 h + dossier connu de la base) et les mêmes fichiers
  (`photo-N.jpg`). Action `retrouver` : retrouve le dossier d'une personne (connu de la base, sinon dossier à son nom
  créé à moins de 3 h de son envoi, celui qui a le plus de photos) et enregistre ses photos. Mot secret : propriété
  `SECRET_SITE` des Propriétés du script (jamais dans le dépôt) ; son empreinte SHA-256 est dans
  `medias_drive_reglage`. Sans le mot secret, le programme marche comme avant.
- **Base** (`supabase-medias-drive.sql`) : journal `medias_drive` (ref, genre photo/vidéo/dossier, lien) ;
  `medias_drive_appliquer` range dans `casting_photos` / `casting_applications.video_url` ou `cours_talons.photos` /
  `video` ; l'inscription au cours de talons, enregistrée APRÈS ses photos, reprend ce qui l'attend (déclencheur
  `cours_talons_z_medias_drive`). Index unique `casting_photos_une_fois` (jamais deux fois la même photo).
- **Page** : outil unique `envoyerPhotosAvecJauges` (js/app.js), utilisé par les candidatures (castings, Intégrer
  l'agence) et les cours de talons. Si Google répond `enregistre: true`, la page n'écrit plus les photos ; sinon (ancien
  programme) elle les écrit comme avant.
- **Surveillance** : pg_cron `medias-drive-surveillance` (toutes les 15 min, `medias_drive_surveiller(3)`) : dossier de
  moins de 3 jours sans photo → la base demande `retrouver` au programme Google (pg_net, 4 fois au plus, toutes les
  25 min) ; toujours rien → `medias_drive_alertes` (notification « 📷 Photos manquantes », api/notifications-webhook.js)
  + ligne au journal des erreurs. Ne tourne qu'une fois le nouveau programme Google en place (`script_a_jour`). Photos
  supprimées par l'agence : jamais remises par la surveillance. Rattrapage des anciens dossiers :
  `select medias_drive_surveiller(60);`.
- **Administration** : `P.drive` (js/admin/coque.js) : un dossier sans photo affiche « Photos dans Drive », le lien du
  dossier et « Récupérer les photos depuis Drive » (`medias_drive_relancer`, réservé aux administrateurs).
- Test : `test-photos-drive.js` (Google lent ou coupé, ancien programme, cours de talons, Administration).
- **Contrôle de santé quotidien** (`supabase-medias-drive-controle.sql`, à coller APRÈS le nouveau programme Google) :
  à 7 h 13, la base demande l'action `controle` au programme Google (une image d'essai écrite dans Drive, dossier
  « Contrôle automatique », partagée, annoncée à la base par `media_drive_controle_ok` avec le mot secret, puis mise à
  la corbeille) ; à 7 h 43, `medias_drive_controle_verifier` vérifie ce contrôle et que la surveillance des 15 min
  tourne (cron.job_run_details) ; sinon alerte « 🩺 Circuit des photos en panne » (medias_drive_alertes, source
  `controle`) + journal des erreurs. Historique : `medias_drive_controles` (60 jours).
- Hors de ce circuit : les photos du Book des mannequins (application, Cloudflare R2, js/espace-mannequin.js).

## Audit du 16/11/2026 — corrections de l'agent C
- **L-10, règle de sécurité stricte partout** : `accord-parent.html`, `confirmer.html`, `places.html`,
  `programme-talons.html`, `recu.html` et `404.html` (pages ouvertes avec un jeton personnel) ont maintenant la même
  balise `Content-Security-Policy` que les autres pages : aucun script ni style en ligne permis (ils n'en ont pas).
  Vérifié : `scripts/verifier-csp.py`, aucune violation à l'ouverture des 6 pages, tests `test-accord-parent.js`,
  `test-places.js`, `test-programme-talons.js`, `test-recu.js`, `test-convocations.js`.
- **L-2, une mannequin ne se publie plus seule** : `supabase-publication-protegee.sql` (À COLLER, contrôle « 1 élément
  sur 1 » ; essais `scripts/base-essai/essais-publication-protegee.sql`). Le gardien `gerer_validation_publication`
  garde, hors agence, les valeurs de `premiere_publication_faite`, `raison_refus`, `en_attente_validation`,
  `desactive` (+ date, auteur) et `exclue_vitrine`, et calcule la minorité sur l'ancienne ET la nouvelle date de
  naissance. Avant : écrire soi-même `premiere_publication_faite = true` puis `published = true` publiait au Book
  sans validation, même une mineure (constaté dans la vraie base par l'agent D). « Agence » = présente dans `admins`
  OU `portail_peut('site')` (équipe du site, principal) : reste juste si L-1 retire le rôle « site » de `admins`.
- **L-6 (= R-01), « Créer mon compte » de l'équipe, partie sans risque** : `api/portail.js`, action `inviter` : si
  l'adresse invitée appartient déjà à un compte créé par « Créer mon compte » (ligne dans `staff_demandes`), le rôle
  n'est plus donné en silence à ce compte (créé par quelqu'un qui n'a jamais prouvé posséder l'adresse) : la
  propriétaire traite la demande dans Sécurité › Comptes et rôles, après avoir appelé la personne. Test :
  `test-demandes-acces.js` (fonction `invitation`). **Reste à décider** (propriétaire) : preuve de l'adresse par
  e-mail (risque : les e-mails de l'invitation ne partaient pas, d'où « Créer mon compte » le 01/11) ou vérification
  par téléphone avant d'accepter. Toute modification de la création de compte s'essaie aussi pour de vrai, avec
  l'accord de la propriétaire (règle de CLAUDE.md).
- **L-6, suite (décision de la propriétaire du 16/11 : on confirme l'adresse ; refait par A le 16/11)** :
  `demande_acces` (api/portail.js) crée le compte NON confirmé par l'inscription standard de Supabase
  (`/auth/v1/signup`), qui envoie elle-même le lien de confirmation : plus besoin de `EMAILJS_PRIVATE_KEY` (absente de
  Vercel, B-V5). Si Supabase refuse l'adresse (réglages par défaut : il n'écrit qu'aux membres de l'équipe du projet,
  d'où les invitations « qui ne partaient pas »), le lien part par l'e-mail du serveur (EmailJS, `admin/generate_link`)
  si sa clé est posée ; sinon rien n'est gardé, le message le dit et le journal indique quoi régler (SMTP de Supabase
  ou clé EmailJS). Trop d'e-mails Supabase : « réessayez dans une heure ». Supabase réglé sans « Confirm email » :
  compte retiré (jamais confirmé sans preuve). `supabase-demandes-confirmees.sql` (À COLLER, contrôle « 2 éléments sur
  2 » ; essais `essais-demandes-confirmees.sql`) : la demande n'apparaît et ne s'accepte qu'adresse confirmée.
  Connexion avant confirmation : « Adresse e-mail pas encore confirmée » (api/connexion-protegee.js). **À essayer pour
  de vrai** avant la mise en ligne (règle 3 de CLAUDE.md), avec une adresse de test et l'accord de la propriétaire.
- **Supprimer les vieux messages d'essai (demande de la propriétaire, 16/11/2026)** : administratrice principale
  seulement, avec confirmation, aucune suppression automatique. « 🗑 » sur chaque message de contact
  (js/admin/site-pilotage.js, `contact-supprimer`) ; « Supprimer ce dossier » des candidatures et demandes recruteurs
  réservé au principal (js/admin/site-dossiers.js). La base l'impose : `supabase-suppression-messages.sql` (À COLLER,
  contrôle « 3 éléments sur 3, 0 autre règle de suppression » : toutes les anciennes règles de suppression de ces 3
  tables sont retirées quel que soit leur nom ; essais `essais-suppression-messages.sql`). Test : `test-suppression-messages.js`.
- **Relecture du superviseur avant la mise en ligne (16/11/2026)**, trois corrections :
  - *Booking, mannequin supprimée depuis* : la sélection vient du téléphone du recruteur (`ma2m_selection`) et n'est pas
    revérifiée. Si la liste refuse une mannequin qui n'existe plus (clé étrangère vers `model_profiles`), `finirDemande`
    (api/portail.js) retire la demande, cherche lesquelles n'existent plus (`mannequinsExistants`) et répond 409
    `{ retires: [...] }` ; la page (js/demande-recruteur.js) les retire de la sélection et demande de renvoyer. Les
    identifiants sont mis en minuscules (`modelesDeLaDemande`). Test : `test-booking-liste.js`.
  - *Photos au type « application/octet-stream »* (HEIC d'iPhone, JPG depuis Windows / certains Android) : acceptées si
    leur extension est celle d'une photo (`estFichierImage`, `typeImageDuNom`, js/app.js), puis reçoivent le bon type
    (sinon le script Drive les écarte). Un fichier dont le type dit autre chose (PDF, vidéo) reste « pas une photo ».
    Test : `test-candidature-fichiers.js`.
  - *Bande de photos qui défile* (js/diaporama-luxe.js, `tapis`) : la seconde moitié est une copie exacte de la
    première, sinon la boucle sautait à chaque tour. Test : `test-diaporama-luxe.js`.
  - Reporté avec L-17 (décision de la propriétaire) : la caisse ne peut ni lire ni valider les cours de talons (la base
    ne lui donne pas `cours_talons` et la page n'est que dans l'espace « site ») ; en attendant, seul le principal valide.
- **Chantier L-18, part du superviseur (17/11/2026, demandes de la propriétaire)** :
  - *Vidéos lues dans la fiche* (toutes les vidéos envoyées) : vidéo de candidature (`video_url`) et de cours de talons
    (`video`) lue par un lecteur intégré : Google Drive (`/file/d/<id>/view|preview`, `open?id=`, `uc?id=` → `…/preview`),
    YouTube et Vimeo (`urlVideoIntegree`) ; autre adresse : lien seul. `P.adresseLecteur`, `P.lecteurVideo`,
    `P.estVideoDrive` (js/admin/coque.js), utilisés par js/admin/site-dossiers.js et js/admin/site-cours-talons.js.
    `frame-src` de l'Administration (`/(admin|app)/`, vercel.json) : + `https://drive.google.com`. Les vidéos restent
    dans le Drive ; lien « Ouvrir dans Drive » gardé. Tests : `test-nouvelle-admin-castings.js`, `test-admin-cours-talons.js`.
  - *Rattrapage des anciennes photos Drive → Cloudflare* : Administration › Réglages › Drive, bouton « Rapatrier les
    anciennes photos » (principale seulement). La page appelle `/api/r2-presigner` action `rattrapage_drive` dossier par
    dossier (`api/_rattrapage.js`) : télécharge les photos Drive (adresse au format exact `thumbnail?id=…&sz=w2000`
    seulement), vérifie que ce sont des images, les dépose sous `candidatures/<id>/` ou `cours-talons/<id>/` avec un
    nom FIXE (empreinte de l'identifiant Drive : jamais de doublon), puis TOUT OU RIEN : candidatures → lignes
    `r2:` ajoutées dans `casting_photos` (les lignes Drive restent, cachées par la règle M ≤ N) ; talons → liens Drive
    de `photos` remplacés par leurs copies si l'inscription n'a pas changé. Échec → copies retirées, rien noté, dossier
    laissé sur Drive et signalé au journal. `maxDuration` 30 s pour `api/r2-presigner.js` (vercel.json).
    Test : `test-rattrapage-photos.js`.

## Pages en écrans (22/11/2026 — RETIRÉES le 29/11/2026, remplacées par le parcours des rubriques ci-dessus)

Une page dont le `<main>` porte `data-ecrans` s'affiche comme une suite d'écrans : `js/pages-ecrans.js` (partagé)
et `css/pages-ecrans.css`. Pages : **Intégrer l'agence**, **Postuler à un casting** et **Cours de talons** (FR/EN ;
« continue pour tout », propriétaire, 22/11/2026). Cours de talons : une formule par écran, le programme en deux
écrans, et les **questions fréquentes en écran juste avant le formulaire** (section déplacée avant `#inscription`,
demande de la propriétaire) ; son formulaire, dont les choix s'allongent, se fait défiler. **Inscription** : laissée
telle quelle, elle est déjà en 4 écrans (`js/inscription-simplifiee.js`) ; une barre de plus n'ajouterait qu'un clic.

- Chaque `<section>` directe du `<main>` = un écran (accueil, vidéo, étapes, critères, parcours, programme…,
  le formulaire en dernier). Rien n'est caché dans le HTML : sans JavaScript, la page reste entière.
- En bas, une barre fixe : flèche ronde ← · « N / total » · flèche ronde → (maquette validée par la propriétaire le
  22/11/2026 : « plus premium » que des mots). Boutons du site (blancs, arrondis avec reflet : classe `lx-boutons`,
  css/luxe.css) ; chaque flèche garde un nom pour la lecture vocale (aria-label « Commencer », « Suivant »,
  « Remplir le formulaire », « Retour »). En haut, une fine barre de progression.
- Adresse `#ecran-N` : le bouton Retour du téléphone revient à l'écran d'avant ; « ← Retour » remonte l'historique
  quand c'est possible (quitter la page ne demande pas un appui par écran visité). Un lien `#id` (ex. `#candidature`,
  `#parcours`) ouvre l'écran qui contient l'élément.
- Une section trop longue porte `data-ecran-coupe="sélecteur"` : elle est coupée à chaque élément trouvé
  (ex. le programme : `h3.lx-prog-niveau`, un écran par niveau).
- Écran du formulaire : la barre ne montre « ← Retour » que tant que le formulaire est à sa 1re étape (ensuite ses
  propres boutons prennent le relais ; étapes `.lx-etape[hidden]` ou `.ct-etape.u-hidden`) ; le bas de page (mentions
  légales, confidentialité) et le bandeau « Vous êtes mannequin ? » y sont affichés.
- Autres scripts : `window.PagesEcrans.montrer(élément)` affiche l'écran qui le contient
  (ex. « Je choisis ce parcours » dans `js/integrer-agence.js`).
- La barre du bas fait partie des boutons qui montent au-dessus du bandeau des cookies (`.ecrans-barre`, css/style.css).
- Les vidéos s'arrêtent quand on quitte leur écran. `css/pages-ecrans.css` est chargé **normalement dans le
  `<head>`** (pas en différé) : un seul écran visible dès l'affichage, sans style ajouté par le script (la protection CSP
  des pages le refuserait). Ses règles commencent par `body.ecrans-actif` pour passer devant les styles des pages chargés
  après (css/luxe.css…).
- Découpage (`data-ecran-coupe`) : l'élément et tout ce qui le suit passent dans le nouvel écran, à chaque niveau de
  conteneur (ex. la phrase de fin du programme suit le dernier mois) ; conteneurs recopiés vides, sans id.
- Sur téléphone (390 × 844), chaque écran tient sans faire défiler (textes et cartes resserrés en mode écrans
  seulement). Sur un petit téléphone (360 × 740), quelques écrans (parcours, programme, formulaire) demandent encore
  un léger défilement.
- Tests : `scripts/tests-visiteur/test-pages-ecrans.js` (téléphone et ordinateur, FR/EN, sans JavaScript, adresse
  abîmée, historique) ; `test-integrer-parcours.js` et `test-diaporama-luxe.js` avancent par « Suivant ».

### Retours de la propriétaire sur les écrans (23/11/2026) et nouvelle police

- **Plus de raccourcis sur le premier écran** (la visiteuse parcourt tous les écrans pour comprendre l'agence) : retirés
  « Je débute / J'ai déjà été mannequin » et le lien « Postuler à un casting » (Intégrer l'agence), « Je postule » et le lien
  « Intégrer l'agence » (Postuler à un casting), « Je m'inscris / Voir les formules » (Cours de talons). Les choix de parcours
  restent sur leur écran. `test-lien-marche.js` supprimé (les liens n'existent plus) ; le contrôle est dans `test-pages-ecrans.js`.
  Le petit bouton rond « marche » (`.lien-marche`, css/charte-ma2m.css, js/bouton-appui.js) est gardé exprès comme modèle
  réutilisable, même s'il n'est plus sur ces pages.
- **Plus de grand bas de page** sur ces pages, même sur le formulaire : une petite ligne « Mentions légales · Confidentialité »
  (`.ecrans-legal`) dans la barre du bas, sur chaque écran (choix de la propriétaire). Après la 1re étape du formulaire, la barre
  ne garde que cette ligne (`.ecrans-barre--legal`).
- **Hauteur mesurée** : `js/pages-ecrans.js` calcule la place libre (`--ecran-dispo`) et la hauteur de la barre (`--ecran-barre`) ;
  chaque écran les remplit exactement ; le contenu est centré en hauteur (sauf l'accueil et le formulaire).
- **Accueil** : la photo remplit l'écran, le texte est posé en bas sur le voile rouge.
- **Tablette debout** (700–1199 px, portrait) : tout agrandi (`font-size: 135 %` sur `html`), cartes l'une sous l'autre, photo
  d'accueil plein écran.
- **Vidéo** : écran debout → version verticale, couché → horizontale ; au milieu de l'écran, entière.
- **Photos qui défilent** : grands rectangles debout (3/4) sur presque toute la hauteur de l'écran.
- **Police** (maquette validée) : titres et grands chiffres en **Big Shoulders Display** (`var(--police-titre)`, css/jetons.css),
  textes en **Work Sans** (`var(--police)`). Plus de Cormorant Garamond sur le site public (pages luxe, Inscription, programme
  des talons, fiche, Book, paiements premium) ; elle reste dans l'application des mannequins et l'Administration
  (`mannequin-app.css`, `admin-vivante.css`), à convertir plus tard si la propriétaire le souhaite. Styles du haut des pages
  régénérés (`scripts/css-critique.mjs`).
- **Application des mannequins et Administration** (accord de la propriétaire, 23/11/2026) : même police des titres.
  `css/mannequin-app.css` utilise `var(--police-titre)` (css/jetons.css) ; `css/admin-vivante.css` garde son jeton
  `--av-titre`, qui vaut maintenant `var(--police-titre)`. Phrases (ex. la phrase de la vitrine) en Work Sans.
  **Non changés exprès** : les documents dessinés (compcard, CV imprimable, carte « Mannequin MA2M » : js/carte-mannequin.js
  et la partie dessin de js/app.js), dont le modèle a été validé à part ; à changer seulement si la propriétaire le demande.
- **Documents dessinés** (accord de la propriétaire, 23/11/2026) : compcard, CV et carte « Mannequin MA2M » passent aussi aux
  polices du site : noms, mensurations et titres en Big Shoulders Display (`TITRE`), textes en Work Sans (le CV était en Jost).
  Essais : test-studio-compcard.js, test-studio-cv.js, test-app-mannequin.js (avec CAPTURES=dossier, les documents téléchargés
  y sont enregistrés pour les regarder).

### Formulaire des Cours de talons : une question par écran (23/11/2026, demande de la propriétaire)

Chaque étape tient dans l'écran du téléphone. Les 4 anciennes étapes deviennent 12 petits écrans (`<fieldset class="ct-etape"
data-etape="N" data-nom="…">`, cours-talons.html FR/EN) : formule · parcours · thèmes (`data-si="base"`) · détails (durée,
paiement mois par mois / nombre de séances, lieu, programme, total) · créneaux (`data-si="prive"`) · calendrier
(`data-si="maintenant"`) · vous · parent (`data-si="mineure"`) · objectif et niveau · photos et vidéo · paiement (maintenant
ou plus tard) · dernière étape (moyens de paiement si « maintenant », case de confidentialité et « Envoyer », toujours
ensemble). js/cours-talons.js : `utiles()` ne garde que les écrans qui concernent la personne (`CONDITIONS`), « Suivant » et
« Retour » sautent les autres, `rafraichir()` met à jour le compteur « Étape 3 sur 8 » (à la place des 4 ronds), le numéro du
titre et les boutons dès qu'un choix change ; la vérification de chaque écran se fait par son nom (`etapeValide`). En mode
écrans, le formulaire est resserré (css/cours-talons.css, fin) : thèmes sur deux colonnes, heures du calendrier sur deux
rangées, liste des séances choisies dans un petit cadre qui défile. Essai : `test-cours-talons.js` parcourt tous les écrans
et vérifie qu'aucun ne dépasse sur téléphone.
Relecture du 23/11/2026 : la reprise d'un envoi coupé ouvre la dernière étape (`numeroDe('envoi')`) ; « Entrée » dans un
champ d'un écran du milieu = « Suivant » (plus d'envoi ni de saut d'écran) ; le compteur suit aussi les changements faits par
le programme (`ecransPrets`) ; la légende pour les lecteurs d'écran reprend « Étape X sur Y » ; un message d'erreur disparaît
dès qu'on corrige un choix ; les listes longues (thèmes, séances choisies) défilent dans leur cadre au lieu d'être coupées ;
zones à toucher d'au moins 40 px et listes en 16 px (pas de zoom de l'iPhone).

## MA2M Payment System : paiement en ligne par GeniusPay (30/11/2026, plan validé par la propriétaire)

Plan, audit du prestataire et décisions : **`PLAN-PAIEMENTS-GENIUSPAY.md`**. Prestataire : GeniusPay (geniuspay.ci, GENIUS GROUPS
SAS / GeniusPay, Inc. ; **geniuspay.me est une autre société**). Compte « Startup » approuvé le 30/11/2026 (dossier GP-2026-06173),
mode test (« Sandbox ») ; contrat (CGU) pas encore signé : il ne sert qu'aux paiements réels.

**Règle d'or : le navigateur ne valide jamais un paiement.** Le prix vient de la base ; seule la base (`pay_confirmer`) passe un
paiement à « réussi », sur la réponse que le SERVEUR obtient lui-même de GeniusPay (GET /payments/{réf}) avec la clé secrète. Un avis
(webhook) authentique ne fait que déclencher cette vérification : même un faux avis parfaitement imité ne valide rien.

- **Retour au paiement à la main** (01/12/2026, décision de la propriétaire : page GeniusPay mal affichée sur téléphone) : tous
  les moyens sont repassés « à la main » (Wave, Orange Money, MTN allumés ; Moov, Carte, Virement éteints). Cours de talons,
  « Je paie maintenant » à la main (`js/cours-talons.js`) : 2 étapes écrites (1. payer, 2. revenir), bouton « J'ai payé,
  envoyer mon dossier » grisé (`aria-disabled`) tant que le numéro de téléphone qui a payé n'est pas écrit (carte / virement :
  la référence) ; ce numéro part dans `reference_wave` et l'Administration affiche « Payé par … depuis le 07… , à vérifier ».
  Juste avant l'envoi, la page revérifie les moyens (`MoyensPaiement.chargerOuNull`) : si l'agence a changé entre-temps le
  mode (en ligne / à la main), la page se met à jour et redemande de toucher le bouton, sauf si la personne a déjà payé à la
  main (numéro écrit) : son dossier part alors à la main (jamais de second paiement). Numéro accepté : `MoyensPaiement.numeroValide`.
  Dans la fenêtre d'un moyen, le numéro et le lien de carte sont cachés quand « En ligne » est coché (règle CSS `.si-manuel`).
- **Administration** (01/12/2026) : Paiements → Paramètres → carte « Encaissements » → toucher un moyen → case « En ligne
  (GeniusPay) » (Wave, Orange Money, MTN Money, Moov Money, Carte ; pas virement, chèque ni espèces). Réservée à
  l'administratrice principale avec un code récent (garde-fou de la base). Effet sur tout le site : dès qu'UN moyen allumé est en
  ligne, les cours de talons et l'inscription se paient seulement en ligne, pour tout le monde (texte d'avertissement affiché sous
  la case). Pastille « Allumé · en ligne » dans la liste ; Wave en ligne garde ses liens Wave Business pour le paiement à l'avance.
- **Base** : `supabase-paiements-en-ligne.sql` (à coller une fois). `moyens_paiement.en_ligne` (interrupteur par moyen : allumé
  « en ligne » = GeniusPay, sans numéro ni lien de l'agence) ; `pay_transactions` (référence `MA2M-AAMM-XXXXXXXXXX`, référence
  GeniusPay, montant, frais, net, statut, `a_verifier`) ; `pay_evenements` (journal de chaque création, avis, vérification ; un
  avis authentique rejoué n'est traité qu'une fois). Fonctions `pay_*` réservées au serveur (service_role) : `pay_mensualite_preparer`
  (contrôle commun `mensualite_controle`, aussi utilisé par `mensualite_declarer` ; une seule tentative ouverte par mois, reprise du
  même lien, 10 tentatives/heure au plus), `pay_lien_enregistrer`, `pay_creation_echouee`, `pay_confirmer` (montant, devise XOF,
  environnement test/réel et référence GeniusPay doivent correspondre ; jamais de retour en arrière ; payé deux fois → `a_verifier`
  « à rembourser », mensualité comptée une fois), `pay_etat`, `pay_a_verifier`. Un paiement réussi suit le chemin habituel :
  ligne `paiements_mannequins` déclarée puis validée → reçu numéroté, comptabilité et message de l'application par les déclencheurs
  existants. RLS : lecture pour les rôles Paiements et Compta, aucune écriture hors des fonctions.
- **Serveur** : `api/_paiement.js`, appelé par `api/portail.js` (01/12/2026 : une fonction à part était la 13e, refusée par l'offre gratuite Vercel ; `vercel.json` renvoie `/api/paiement` vers `/api/portail?service=paiement`) : `{action:'creer', mois, moyen}`,
  `{action:'etat', reference}` (revérifie auprès de GeniusPay un paiement « en attente »), `?avis=geniuspay` (webhook : signature
  HMAC-SHA256 de « horodatage.contenu », brut ou réécrit comme PHP json_encode, moins de 5 min). **`api/_geniuspay.js`** = le
  SEUL fichier propre à GeniusPay (`creerPaiement`, `lirePaiement`, `avisAuthentique`) : changer de prestataire = un autre fichier
  de même forme. `lireCorpsBrut` est désormais dans `api/_commun.js` (partagé avec `whatsapp-webhook.js`).
- **Variables Vercel** (jamais dans le code) : `GENIUSPAY_API_KEY` (clé publique), `GENIUSPAY_API_SECRET` (clé secrète),
  `GENIUSPAY_WEBHOOK_SECRET` (secret `whsec_…` donné à la création du webhook), `GENIUSPAY_ENV` (`sandbox` ou `live`). Clés de test
  sur les aperçus (Preview), clés réelles seulement en Production après accord de la propriétaire. Sans clés : « pas encore ouvert ».
- **Écran** : `js/mes-paiements.js` : moyen « en ligne » → tuile + un seul bouton « Payer 10 000 FCFA » → page GeniusPay ; retour
  `…/app/mes-paiements.html?paiement=MA2M-…` → « Nous vérifions… » puis « Paiement reçu, reçu n° … » ou « n'a pas abouti ».
  « Payer à l'avance » reste à la main (seuls les moyens non « en ligne » y sont proposés).
- **Essais** : `scripts/essais-sql/lancer.sh` (le fichier SQL sur une vraie base PostgreSQL locale jetable, avec les vrais
  garde-fous et reçus : 47 cas), `test-paiement-serveur.js` (36 cas, GeniusPay et base simulés), `test-paiement-en-ligne.js`
  (parcours de la mannequin, téléphone et ordinateur). Retour en arrière : éteindre « en ligne » sur un moyen (Paramètres) suffit.
- **À faire** : webhook à créer dans le tableau de bord GeniusPay (`https://mannequin.maitreakessemodelmanagement.com/api/paiement?avis=geniuspay`),
  rubrique « Finances & Paiements », inscription et cours de talons, revérification quotidienne (`pay_a_verifier`), compte de
  comptabilité « GeniusPay » (aujourd'hui la recette va sur le compte du moyen), réponse de GeniusPay sur les retraits sans RCCM.

### Étape B : paiement en ligne des COURS DE TALONS (01/12/2026, décision de la propriétaire, « choix A »)
- **Besoin** : avec « Je paie maintenant », la personne pouvait envoyer son dossier sans payer. Désormais (paiement en ligne
  ouvert = au moins un moyen allumé « en ligne »), le dernier écran montre le récapitulatif, les logos du paiement sécurisé et
  un bouton « Payer 30 000 FCFA en ligne » ; plus de tuiles Wave ni de référence à recopier.
- **Choix A** : au toucher de « Payer », le dossier est enregistré (photos, vidéo) avec le statut **`paiement_en_cours`**
  (déclencheur `cours_talons_paiement_en_ligne`), INVISIBLE dans l'Administration (`.neq('statut','paiement_en_cours')`) et
  non annoncé (api/notifications-webhook.js) ; puis la page de paiement GeniusPay s'ouvre (`action: 'talons_payer'`, sans
  moyen imposé : la personne choisit Wave, Orange Money, MTN, Moov ou la carte chez GeniusPay). Payé : `pay_confirmer` passe
  par **`cours_talons_paiement_enregistrer`** (LE chemin unique, aussi utilisé par `cours_talons_valider` de l'agence) :
  statut « inscrite », recette « Cours de talons … — payé en ligne (GeniusPay MTX-…) » sur le compte Wave en attendant un
  compte « GeniusPay », référence notée. Jamais d'argent reçu sans dossier.
- **Non abouti** (refusé, annulé, expiré, GeniusPay en panne, page fermée) : le dossier passe « Paiera plus tard » avec une
  note (`cours_talons_paiement_abandonne`) : l'agence le voit dans « À traiter » et la notification le dit.
- **Retour** : `…/cours-talons.html?paiement=MA2M-…` → « Vérification de votre paiement… » (le serveur revérifie lui-même
  auprès de GeniusPay, `action: 'talons_etat'`) → « Paiement reçu : … » puis « Félicitations ! » ; non abouti → « Réessayer le
  paiement » (par la référence).
- **« Paiera plus tard »** : la tuile « Lien de paiement » de l'Administration envoie son lien personnel du site
  `https://www.maitreakessemodelmanagement.com/cours-talons?payer=<jeton>` (paiement en ligne ouvert ; sinon le lien Wave).
- **Le matin** (`/api/portail`, cron) : `verifierLeMatin` (api/_paiement.js) revérifie les paiements « en attente »
  (`pay_a_verifier`) et rend visibles les dossiers abandonnés (`pay_talons_nettoyer`).
- **Fonction serveur** : le code du paiement est `api/_paiement.js`, appelé par `api/portail.js` ; `vercel.json` renvoie
  `/api/paiement` vers `/api/portail?service=paiement` (une fonction séparée était la 13e : l'offre gratuite en accepte 12,
  `middleware.js` compris ; aperçus refusés le 30/11).
- **SQL** : `supabase-paiement-talons.sql` (après supabase-paiements-en-ligne.sql), à coller par la propriétaire. Essais :
  `scripts/base-essai/essais-paiement-talons.sql` (36 cas sur la base locale), `test-paiement-serveur.js` (talons compris),
  `test-paiement-talons.js` (parcours de l'élève, téléphone FR et ordinateur EN), `test-admin-cours-talons.js` (dossier caché,
  lien du site).
- **Vidéo de la marche** : reste FACULTATIVE (sauf concours de Miss ou de beauté), décision de la propriétaire.

### Étape C : paiement en ligne de l'INSCRIPTION des nouvelles mannequins (01/12/2026, demande de la propriétaire)
- Paiement en ligne ouvert : à l'étape « Paiement de l'inscription » (js/inscription-simplifiee.js : site FR/EN et
  application), un seul bouton « Payer 25 000 FCFA en ligne » (plus de tuiles, de numéro ni de « J'ai payé »).
- **Rien n'est enregistré ni consommé avant le paiement** : `api/code-protege.js` (type `inscription-payer-en-ligne`,
  mêmes protections contre les essais de codes) appelle `inscriptionPreparer` (api/_paiement.js) ; la base vérifie tout
  par un **essai à blanc** du chemin habituel (`inscription_simplifiee_payer`, aussitôt annulé : aucune règle recopiée,
  montant donné par ce chemin) et garde les informations dans `pay_inscriptions_attente` (serveur seulement, 4 jours au plus).
- **Payé** : `pay_confirmer` → `pay_inscription_enregistrer` : fiche au registre + inscription (15 000) et 1er mois
  (10 000) créés par le chemin habituel puis **validés** (reçus, Comptabilité, message de l'application par les
  déclencheurs en place). Code alors utilisé, informations en attente effacées. Paiement refusé : rien n'est créé, le code
  reste valable (« Réessayer avec mon code »).
- Retour : `…/inscription-mannequin.html?paiement=MA2M-…` (site, anglais ou application) → vérification
  (`action: 'inscription_etat'`, le serveur revérifie auprès de GeniusPay) → « Merci ! Votre inscription est confirmée ».
- SQL : même fichier `supabase-paiement-talons.sql` (étape C à la fin). Essais : `essais-paiement-talons.sql` (section 12),
  `test-paiement-serveur.js`, `test-paiement-inscription.js` (site FR, site EN, application).
- Reste : les **cachets versés aux mannequins** (argent qui sort) par les « Payouts » de GeniusPay, chantier suivant.

### Pilote de l’assistant WhatsApp (04/12/2026)

Le filtre du pilote compare les numéros ivoiriens en tolérant uniquement l’omission
du zéro pour les préfixes mobiles 01, 05 et 07. La comparaison conserve le chiffre
de l’opérateur et tous les autres chiffres. Le serveur utilise le numéro reçu de
Meta pour l’envoi et le format complet pour l’historique du pilote.

Pour un pilote dont Graph a confirmé un identifiant WhatsApp différent du numéro
international, la colonne privée `identifiant_meta` conserve l’identifiant exact.
Le serveur compare cet identifiant à l’expéditeur et au destinataire des réponses
humaines. Le numéro international reste la référence de l’historique. Changer ou
arrêter le pilote révoque l’association. Aucun préfixe d’opérateur n’est supprimé
par le serveur.

### Contexte de la recherche dans le Book

Le moteur commun à la messagerie du site et à WhatsApp transmet le contexte
à Gemini avant toute recherche de profils. Le Book est consulté lorsque la réponse structurée de Gemini contient une
recherche de profils à consulter ou recruter. Les
profils affichés viennent uniquement du Book public.

### Messages de contact dans l’administration

La rubrique « Messages de contact » affiche 20 entrées par page, par date de réception
décroissante (heure d’Abidjan), avec un filtre sur les catégories du formulaire.
La fiche charge le texte et les coordonnées enregistrés à l’ouverture. Le formulaire
public ne comporte pas de champ Objet distinct. Les éventuels objets saisis dans le
texte du message apparaissent avec celui-ci. Les droits de lecture et de suppression
restent contrôlés par les règles Supabase existantes.

### Publications photo rattachées à l’Agenda

Appliquer `supabase-evenements-agenda.sql` avant d’utiliser le champ « Rattacher à
l’Agenda » dans Site → Événements. Ouvrir une publication existante pour la rattacher
si le projet Agenda a été créé plus tard. Choisir le projet sans recréer la publication.
La relation conserve la couverture et le lien de la publication sur la carte Agenda.
L’Agenda reste la source des participations. Aucun rapprochement approché ne modifie
les données sans sélection explicite dans l’administration.

La grille des projets réalisés affiche 12 cartes à la fois. Le rendu serveur et
le navigateur partagent la même fusion et le même affichage.

Le formulaire Agenda accepte un visuel public facultatif, réutilisé dans le médaillon.
Quand une publication est rattachée, le médaillon ouvre cette publication. Le visuel
de l’Agenda est prioritaire et la couverture de la publication sert de repli.
La sélection d’un projet préremplit les champs publics encore vides de l’événement.

Le champ « Rattacher à un événement publié » permet aussi de créer le lien depuis
l’Agenda. Événements lit les mannequins et intervenants du projet rattaché et ouvre
le formulaire Agenda correspondant pour les modifier. Une publication seule peut
ouvrir un nouveau projet prérempli. Le rattachement est enregistré après le projet
et peut être réessayé sur ce même projet si la publication n’a pas pu être liée.

### Notifications WhatsApp de l’administration — essai privé

La rubrique **Messages → Plus d’outils → Notifications WhatsApp** permet au
compte principal de lire et de soumettre les quatre modèles transactionnels,
puis de tester un modèle français approuvé par Meta en catégorie Utility.
Le module serveur réutilise les variables Meta existantes. Il ne fait aucun
appel au fournisseur IA. Le chemin de production reste à raccorder aux
actions administratives après validation du pilote.

Pour un déploiement d’essai, appliquer `supabase-notifications-whatsapp.sql`
sur la base de test, puis poser `WHATSAPP_NOTIFICATIONS_NUMERO_TEST` au format
international et `WHATSAPP_NOTIFICATIONS_CONSENTEMENT_TEST=oui` après accord
du destinataire de test. Ne pas saisir le jeton Meta dans l’interface.
L’accès au compte WhatsApp Business avec `whatsapp_business_management`
est nécessaire pour les modèles, et `whatsapp_business_messaging` pour l’envoi.
La réservation est durable, une par modèle pour ce pilote. Un résultat
incertain ne provoque aucun renvoi. Le bilan lit les états que le webhook
existant a enregistrés, dans les limites de ses filtres et de sa rétention.

#### Activation par preuve de livraison

La migration `supabase-notifications-whatsapp-automatiques.sql` prépare une
file indépendante et un registre des accords réservé à l’administration
principale. Le traitement s’éveille toutes les cinq minutes. Un accusé
`delivered` ou `read` du pilote rend le modèle éligible. Le traitement ne
prend que les modèles français toujours approuvés et utilitaires chez Meta.
Il vérifie l’accord du destinataire au moment de l’envoi. Le retrait annule
les entrées en attente. Les décisions anciennes ne sont pas rattrapées.

Les déclencheurs couvrent les nouveaux passages aux statuts candidature
retenue ou refusée, les nouvelles confirmations et les convocations e-mail
marquées envoyées. Une convocation avec un envoi WhatsApp manuel déjà
programmé garde ce circuit. La file prend un événement par passage et un
résultat incertain reste à examiner. Le journal de livraison réutilise le
webhook existant. Ses filtres et sa rétention déterminent les confirmations
visibles. Aucune modification n’est apportée au traitement des e-mails.

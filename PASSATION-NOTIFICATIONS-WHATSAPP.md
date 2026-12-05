# Passation — notifications WhatsApp de l’administration MA2M

État au 5 décembre 2026. Lire `AGENTS.md`, `CLAUDE.md`, `SECURITY.md` et
`README-TECHNIQUE.md` avant toute modification. Repartir de la branche principale
à jour du dépôt `MA2M2026/site-maitre-akesse`, sur une branche de travail.
La version du pilote en production est arrivée par `549fdb0`. Vercel a confirmé
le redéploiement `5dc399b`. Ces identifiants permettent de retrouver le travail,
même dans une nouvelle session.

## Objectif et historique

Depuis l’administration, envoyer des notifications transactionnelles sur
WhatsApp pour les candidatures retenues, les refus, les convocations et les
confirmations. Réutiliser le numéro officiel et sa configuration Meta. Le
circuit est indépendant de l’assistant conversationnel. Les textes sont
prédéfinis et ne consomment aucun quota IA. Garder les e-mails actuels en
service. L’accord de mise en ligne couvrait le pilote privé. L’activation des
envois aux candidats attend la réussite de l’essai réel et une validation
explicite de la propriétaire.

Le pilote a été testé en simulation sur téléphone et ordinateur, puis
déployé. La migration `supabase-notifications-whatsapp.sql` a été appliquée
à la base de production. Le contrôle SQL a confirmé la protection par RLS,
l’absence de lecture par le rôle utilisateur authentifié et l’écriture par
le rôle serveur. Le test concurrent a confirmé un seul appel d’envoi.
Une réponse incertaine conserve la réservation et ne déclenche aucun renvoi.

L’administratrice principale a exécuté les lectures Meta en production.
Le numéro a répondu `CLOUD_API` et le plafond affiché était `TIER_250`
(250 destinataires distincts hors fenêtre de service sur 24 heures glissantes
selon le niveau observé). La lecture du financement a renvoyé le code Meta
10. L’état du financement reste à vérifier dans WhatsApp Manager si
nécessaire. Les quatre modèles ont été soumis avec succès dans
l’administration, puis contrôlés à nouveau. Ils étaient tous **en attente**
au dernier retour de la propriétaire. Aucun envoi réel ni livraison du
pilote n’a été confirmé à cette date.

Le projet Vercel est `site-maitre-akesse-kiw2` dans l’équipe `ma-2-m`.
La propriétaire a confirmé la saisie des variables
`WHATSAPP_NOTIFICATIONS_NUMERO_TEST` et
`WHATSAPP_NOTIFICATIONS_CONSENTEMENT_TEST=oui` dans Production. Le numéro
choisi se termine par **1859**. Le commit de redéploiement a suivi cette
saisie. Les valeurs n’ont pas été lues depuis cette session. Le connecteur
Vercel ne voyait pas le projet, tandis que le déploiement par GitHub a
fonctionné. Laisser le jeton Meta existant dans Vercel et garder toutes les
valeurs sensibles hors du chat et des journaux.

## Reprise exacte du pilote

1. Ouvrir [Notifications WhatsApp](https://admin.maitreakessemodelmanagement.com/admin/#/site/b2-notifications-whatsapp)
   avec le compte principal et cliquer sur **Vérifier les modèles**. Si leur
   statut reste en attente, attendre la décision de Meta. Une nouvelle
   soumission est inutile pour les modèles déjà enregistrés.
2. Vérifier le statut et la catégorie. L’envoi exige un modèle français
   `APPROVED` et `UTILITY`. En cas de refus ou de reclassement, relever
   le motif dans WhatsApp Manager et corriger le texte avant de reprendre.
   Les noms déposés sont `ma2m_candidature_retenue`,
   `ma2m_candidature_refusee`, `ma2m_convocation` et `ma2m_confirmation`.
3. Dès qu’un modèle correspond, le choisir dans **Notification à tester**
   et cliquer une seule fois sur **Envoyer un essai**. L’accès principal
   et une authentification récente sont requis. Baser l’essai sur le numéro
   pilote autorisé. `accepte` signifie que Meta a accepté la demande.
4. Confirmer la réception sur le téléphone de test puis appuyer sur
   **Vérifier la livraison**. Relever la date, le modèle et le statut
   `delivered` ou `read`, en masquant les données personnelles. Si un
   message arrive et que le statut tarde, vérifier les filtres et la
   rétention du webhook existant. Si l’envoi est refusé ou incertain,
   diagnostiquer la configuration et le code Meta avant toute nouvelle
   tentative. La référence par modèle bloque les doublons, même après une
   interruption. Conserver le journal pour analyser les cas ambigus.

## Architecture et fichiers

```text
Compte principal → Écran Notifications WhatsApp → API portail
    → contrôle du numéro pilote, du consentement et du modèle approuvé
    → réservation unique dans Supabase → envoi WhatsApp Cloud API
    → identifiant du message Meta → rapprochement avec le journal de livraison
```

- `js/admin/site.js` contient la page et les actions de l’interface.
- `api/portail.js` expose l’action `notifications_whatsapp`. Ses opérations
  sont `compte`, `modeles`, `soumettre`, `essai` et `bilan`.
- `api/_notifications-whatsapp.js` contient les modèles français, la lecture
  et la soumission Meta, l’envoi pilote et le rapprochement de livraison.
  Les variables Meta partagées portent les noms
  `WHATSAPP_ASSISTANT_ACCESS_TOKEN`, `WHATSAPP_ASSISTANT_PHONE_NUMBER_ID`,
  `WHATSAPP_ASSISTANT_WABA_ID` et `WHATSAPP_ASSISTANT_GRAPH_VERSION`.
- `notifications_whatsapp_envois` conserve la réservation
  `pilote:<modèle>` et l’identifiant Meta. Le bilan consulte
  `assistant_whatsapp_livraison` par cet identifiant. Le webhook actuel
  alimente ce journal selon son filtrage et sa rétention.
- Les tests ciblés sont `scripts/tests-visiteur/test-notifications-whatsapp.js`
  (Node) et `scripts/tests-visiteur/test-admin-notifications-whatsapp.js`
  (Playwright, base et Meta simulés).

## Travail restant après l’essai réel

- Cartographier les actions administratives avec e-mail automatique et
  rapprocher chacune des quatre notifications concernées avec son événement
  métier. Pour les décisions, partir du changement de statut et de
  `notifier` dans `js/admin/site-dossiers.js`. Pour les convocations,
  partir du circuit `envoisConvocations` dans `api/portail.js` et
  `js/messages-convocations.js`. Identifier le point de confirmation
  réellement enregistré avant de raccorder son modèle.
- Enregistrer un consentement WhatsApp vérifiable et révocable pour le
  bon destinataire. Prendre le numéro depuis le dossier autorisé. Respecter
  les règles de contact du parent pour les dossiers mineurs. Une adresse
  e-mail ou un numéro saisi seul ne constitue pas un consentement. Contrôler
  le consentement au moment de l’envoi.
- Préparer une file durable et une référence unique par événement métier et
  destinataire. Éviter de dépendre du succès d’un e-mail ou d’un clic de
  renvoi pour inscrire l’événement. Traiter les résultats ambigus sans
  renvoi aveugle. Suivre séparément l’acceptation, la livraison et l’échec.
  Verrouiller la mise en service derrière un réglage désactivé par défaut.
- Préserver les circuits actuels de l’assistant, du webhook et des e-mails.
  Vérifier d’abord que le journal existant couvre les statuts des envois
  administratifs. Si un filtre empêche la preuve de livraison, documenter
  le point et demander un accord avant toute modification du webhook.
- Tester la concurrence, les erreurs Meta, le retrait du consentement,
  les coordonnées invalides et la continuité des e-mails. Tester les
  parcours métier sur le numéro autorisé avant toute ouverture. Vérifier
  les modèles approuvés, le plafond, le financement et le tarif applicable
  aux destinations. Un modèle Utility livré hors fenêtre de service peut
  être facturé. L’ouverture générale demeure soumise à la validation de la
  propriétaire. Les changements de production suivent les règles du dépôt.

## Instruction à donner à Claude Code ou Codex

> Reprends les notifications WhatsApp de MA2M à partir de
> `PASSATION-NOTIFICATIONS-WHATSAPP.md`. Vérifie le statut réel des modèles et
> termine l’essai privé avec preuve de livraison. Prépare ensuite le
> raccordement aux actions administratives avec consentement,
> prévention des doublons et suivi. Préserve l’assistant, le webhook et les
> e-mails. Garde l’envoi général désactivé jusqu’à ma validation.

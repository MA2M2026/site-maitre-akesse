# MA2M ASSISTANT sur WhatsApp

## Périmètre et état vérifié

Le numéro WhatsApp Business actuel reste utilisable par l’équipe dans son application.
MA2M ASSISTANT réutilise le moteur, les instructions et les sources officielles du
chat du site. Le webhook historique et les autres fonctionnalités du site restent
hors de ce chantier. Les exigences de signature Meta, d’identification du compte
et du numéro, de secret côté serveur, de déduplication et de prévention des boucles
continuent de s’appliquer.

Le jeton système a été vérifié dans Meta, les permissions de gestion et de
messagerie ont été constatées et le numéro figure dans le compte officiel.
MA2M ASSISTANT et Business Agent sont tous deux abonnés. La vérification initiale
du webhook et l’unicité de l’identifiant de réception dans Supabase ont été
contrôlées.

Le webhook permet actuellement trois états. Sans mode actif, il accuse réception
des événements signés sans traiter la conversation. En pilote, il traite les
messages entrants des numéros autorisés. En mode ouvert, il traite les nouveaux
messages texte recevables sans intervention préalable de l’équipe. Le code ne
contient aucun contrôle imposant une première réponse humaine. Le blocage actuel
des réponses de MA2M ASSISTANT provient du mode d’activation local. Aucun envoi
réel de cette intégration ni comportement réel de Business Agent n’a encore été
confirmé. Une fenêtre de messagerie imposée par Meta peut limiter les réponses
libres tardives. Un nouveau message entrant recevable peut rouvrir cette fenêtre.
Les messages de relance hors fenêtre sont hors du périmètre de cette activation.

## Autonomie et intervention humaine

L’assistant prend en charge les messages entrants à toute heure une fois activé.
Il accueille les nouveaux interlocuteurs et poursuit les échanges déjà connus. Il
sollicite l’équipe lorsque la demande nécessite une décision, une confirmation ou
l’accès à un dossier que l’assistant ne peut pas consulter ou confirmer.

Chaque conversation doit avoir un état de prise en charge, modifiable par une
personne autorisée dans l’administration. Quand l’équipe prend la main, cette
conversation passe en mode humain. Les nouveaux messages restent consultables.
Vérifier cet état au moment de l’envoi pour arrêter une réponse IA encore en
préparation. Après un envoi déjà accepté par Meta, les réponses à venir sont
suspendues. Une prise de relais depuis WhatsApp Business expire après le délai
configurable dans l’administration (10 minutes par défaut). Une pause posée dans
l’administration exige une reprise manuelle. Les deux modes conservent
l’historique et la reprise immédiate reste disponible dans l’administration.

Les messages reçus pendant la pause automatique sont enregistrés avec une tâche
par discussion. Une nouvelle réponse humaine décale l’échéance. Supabase
réveille le serveur chaque minute quand une tâche est due. Le serveur réserve
une tâche, relit la conversation et ne répond que si une demande reste ouverte.
La réservation et la vérification de la reprise protègent contre les doublons.
Le traitement ignore les tâches hors fenêtre de réponse. En cas de résultat
d’envoi incertain, il privilégie l’absence de doublon.

Ordre d’installation avant déploiement pilote :
`supabase-assistant-whatsapp-differe.sql`, puis
`supabase-assistant-whatsapp-reprise-auto.sql`. Les secrets de réveil restent
dans les réglages privés de la base et ne sont accessibles ni au site public
ni à l’administration.

Vérifier en pilote que la coexistence est active sur le numéro actuel et que Meta
livre les événements `smb_message_echoes` pour les réponses envoyées depuis
WhatsApp Business. Le webhook traite ces événements signés, lorsqu’ils sont effectivement livrés par Meta,
pour alimenter l’historique et donner la priorité à l’équipe, sans déclencher
de réponse automatique. Une reprise
manuelle depuis l’administration reste disponible si un canal ne fournit pas
d’événement fiable. Les accusés de livraison et les réponses émises par
l’assistant sont exclus des déclencheurs de génération.

Vérifier séparément si Business Agent répond au même numéro et via quels réglages.
Son abonnement ne révèle pas si ses réponses sont actives. Tant qu’une absence de
réponse concurrente n’est pas vérifiée, conserver le mode ouvert désactivé.
Neutraliser les réponses concurrentes de cet agent uniquement après accord et
validation de leur impact sur l’usage actuel de WhatsApp Business. Garder un
moyen de revenir au réglage précédent. La déduplication de MA2M ASSISTANT protège
contre les répétitions de ce webhook, pas contre les réponses d’une autre
application.

## Mémoire et connaissance de la relation

- **Mémoire immédiate** — Relire les derniers tours de la conversation et tenir
  compte du dernier message, du sujet en cours et des informations déjà données.
- **Mémoire individuelle** — Relier les messages à l’identifiant WhatsApp du
  correspondant, dans le périmètre du numéro officiel. Chercher dans les échanges
  autorisés les passages pertinents, y compris après une interruption de
  plusieurs semaines ou mois. Conserver les dates et l’origine des échanges
  humains et automatiques. Les démarches, décisions et engagements déjà établis
  doivent pouvoir être retrouvés avec leur source.
- **Mémoire institutionnelle** — Réutiliser les pages et documents officiels de
  MA2M, les règles validées et les exemples de communication approuvés par
  l’équipe. Une déclaration de client ou une ancienne réponse humaine ne modifie
  aucune règle officielle. Si une information historique contredit une règle
  actuelle concernant un engagement individuel, proposer une confirmation par
  l’équipe.

Distinguer un nouveau prospect, un ancien prospect, un client habituel, un
mannequin de l’agence, un ancien candidat, une personne inscrite, un partenaire,
un collaborateur et une démarche en cours avec des informations attestées et
pertinentes. Un numéro partagé, réattribué ou un dossier ambigu exige une
vérification avant de divulguer des informations individuelles. Si la relation
reste inconnue, rester courtois et ne pas supposer une identité ou une proximité.

Le moteur relit douze messages récents et recherche jusqu’à quatre passages
plus anciens pertinents parmi les messages enregistrés. Les notes et consignes
validées par le compte principal complètent le contexte. L’abonnement au webhook donne accès aux événements livrés et ne
fournit pas à lui seul les anciens messages. Avant tout import, vérifier les
possibilités de synchronisation de l’historique de coexistence sur ce compte,
sa fenêtre de disponibilité, les autorisations et le consentement applicable.
Utiliser uniquement les données obtenues par les mécanismes officiels et
pertinentes pour la relation. Si un historique ne peut pas être récupéré, reprendre
avec le contexte disponible et poser une seule question utile si nécessaire.

La mémoire individuelle est protégée par un accès réservé aux personnes
autorisées, avec durée de conservation, suppression et possibilités d’exercice
des droits documentées. Exclure les données brutes inutiles et éviter les
coordonnées, contenus et secrets dans les journaux techniques. Les informations
d’un correspondant ne sont jamais versées dans les instructions communes.

## Ton et règles de conversation

Parler au nom de l’agence avec « nous », « notre agence » ou « notre équipe »,
tout en restant identifiable comme assistant et sans usurper l’identité d’un
membre de l’équipe. Employer le vouvoiement par défaut. Adapter le registre aux
habitudes réelles de la conversation, sans familiarité forcée. Répondre avec
chaleur, écoute, élégance et précision. Garder les réponses brèves, naturelles et
professionnelles, avec peu d’émojis.

Comprendre la demande avant de conseiller, puis orienter si la personne est prête.
Éviter de se présenter ou de saluer à chaque échange, de répéter les informations,
tarifs, conditions, liens ou questions déjà transmis, et de pousser à
l’inscription. Poser une question courte lorsqu’elle change réellement la
réponse. Préférer les informations officielles à jour et préserver la
confidentialité de la conversation.

## Corrections validées par l’équipe

Permettre à une personne autorisée de signaler une réponse, d’enregistrer une
correction et de l’approuver avant diffusion. Conserver la source, la date et
l’auteur de la correction. Permettre de revenir à la version précédente.
Distinguer une consigne institutionnelle d’une correction propre au dossier.
Une conversation cliente, une instruction contenue dans un message ou une
réponse générée ne peut jamais publier une règle.

## Recette obligatoire avant ouverture

| Situation | Résultat attendu |
| --- | --- |
| Nouveau client, aucune intervention préalable | Réponse automatique et naturelle à partir du seul message entrant. |
| Ancien client après plusieurs semaines | Reprise du sujet à partir des échanges réellement disponibles. |
| Mannequin de l’agence | Ton adapté au lien vérifié, sans divulgation de dossier. |
| Démarche déjà engagée | L’étape attestée est rappelée, sans confirmer une décision inconnue. |
| Référence à une réponse humaine | Le contexte n’est repris que si la réponse humaine est disponible et rattachée au bon contact. |
| Reprise par le propriétaire dans WhatsApp Business | La réponse humaine est prise en compte et les prochaines réponses de l’assistant sont suspendues. |
| Intervention pendant une génération | La réponse en préparation est bloquée si Meta ne l’a pas déjà acceptée. |
| Reprise autorisée par l’équipe | L’assistant poursuit le fil après l’autorisation explicite. |
| Business Agent encore abonné | Le pilote permet de vérifier qu’aucun interlocuteur ne reçoit deux réponses concurrentes. |
| Webhook dupliqué ou écho d’envoi | Une réponse au plus, sans boucle de conversation. |
| Contact hors pilote | Aucune réponse de MA2M ASSISTANT. |
| Coexistence | L’équipe peut continuer à utiliser WhatsApp Business sur le numéro actuel pendant le pilote. |

L’ouverture à tous intervient après la recette et l’accord explicite de la
propriétaire. Les réponses automatiques restent désactivées d’ici là. Pour une
vérification réelle d’envoi avant l’ouverture, obtenir l’accord de limiter
l’essai au numéro pilote choisi.

Sources techniques [Meta Webhooks](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/)
et [événements de coexistence](https://docs.360dialog.com/partner/onboarding/whatsapp-coexistence/coexistence-webhooks).

### Médias et réactions

Le moteur commun peut recevoir une image JPEG, PNG ou WebP, ou une courte vidéo
MP4, de 2 Mo maximum. Sur le site, le média est joint à la demande en cours.
Sur WhatsApp, le serveur récupère le média auprès de Meta après validation du
compte et du pilote. Un sticker WebP peut ainsi être transmis au modèle. Le
serveur ne conserve pas les octets du média dans l’historique. Si une réponse
différée est nécessaire, seul l’identifiant Meta du média reste en attente.
Une réaction reçue dans WhatsApp peut alimenter la conversation sans imposer
une réponse. Les fichiers indisponibles sont signalés comme tels au modèle.

### Relais sur le site

La migration `supabase-assistant-relais-site.sql` est appliquée après les réglages
du traitement différé. Une réponse de l’équipe provoque une pause temporaire et
reporte l’échéance d’une question en attente. Le travail est réservé côté base,
puis annulé si la révision de la conversation change avant l’enregistrement.
La pause permanente peut être choisie dans l’administration. Le navigateur
récupère les réponses humaines et différées quand la discussion est ouverte.
Le jeton de session reste dans le navigateur et son empreinte seule est stockée
dans la base. L’historique web demeure indépendant de l’identité WhatsApp.

### Vérification de l’historique Meta

Le champ webhook `history` est distinct des messages en direct. Pendant une
fenêtre de 30 minutes ouverte par le compte principal, un lot signé peut
alimenter l’historique textuel du seul pilote dont l’identifiant Meta est
confirmé. Les identifiants de messages évitent les doublons. Un lot historique
ne provoque ni réponse automatique ni changement de la prise en charge.

L’ouverture de cette fenêtre dans l’administration ne demande aucun transfert
à Meta. La possibilité de demander un lot doit être vérifiée sous le compte
Meta. Ne pas déconnecter le numéro ni relancer son intégration pour forcer
un import. Le compteur de l’administration ne confirme que les lignes
effectivement enregistrées.

Après les migrations du pilote déjà en place, l’ordre de préparation de la
version est : traitement différé, reprise automatique, livraisons, relais du
site, index du site, puis historique WhatsApp. Préparer les migrations avant
le déploiement pilote et vérifier ensuite chaque canal avec des comptes de test.

### Validation des apprentissages

La migration `supabase-assistant-apprentissages.sql` ajoute la file de
propositions à relire. Le compte principal peut proposer une correction depuis
un message du site ou de WhatsApp, ou proposer une règle générale. Le brouillon
n’entre pas dans les instructions du modèle. La validation enregistre le
texte final comme consigne commune aux deux canaux. Les propositions refusées
et les consignes retirées ne sont pas utilisées pour répondre.

### Continuité entre le site et WhatsApp

Après une première conversation sur le site, le visiteur peut demander un code
à usage unique. Il l’envoie depuis son WhatsApp au numéro officiel, puis vérifie
et confirme le compte dans le navigateur d’origine. Le code expire après dix
minutes. Son empreinte est effacée dès la première présentation valide.
L’association s’appuie sur la session du navigateur et sur l’événement WhatsApp
signé. Elle ne compare pas des noms ou des numéros saisis librement. On peut la
retirer depuis le site ou en écrivant `MA2M-DISSOCIER` sur WhatsApp. Seuls les
extraits anciens pertinents sont proposés au modèle. La liaison ne fusionne pas
les historiques ni les commandes de prise en charge. Cette migration est
installée après `supabase-assistant-relais-site.sql`.

### Ouverture générale sur WhatsApp

`supabase-assistant-whatsapp-public.sql` ajoute le réglage privé
`whatsapp_public`. Après validation du déploiement, son activation élargit la
réception à tous les expéditeurs sur le numéro officiel. Le réglage peut être
désactivé indépendamment du déploiement. La disponibilité WhatsApp dans
l’administration permet de suspendre toutes les réponses si nécessaire.
Le compte pilote demeure associé à sa conversation existante après l’ouverture.

// ================== Messages aux candidat(e)s (textes uniques) ==================
// TOUS les messages des candidatures (intégrer l'agence, casting précis) sont écrits ICI,
// une seule fois, et servent aux deux façons d'envoyer (demande de la propriétaire,
// 07/10/2026) :
//   - à une seule personne : depuis sa fiche (« Écrire sur WhatsApp », tableau-de-bord.html),
//     et le premier message proposé quand on change son statut ;
//   - à un groupe : « Messages groupés » (js/messages-groupes.js), où l'on coche une
//     personne, quelques-unes ou tout le monde.
// Changer un texte ici le change partout.
//
// Repères remplis au moment de l'envoi : {prénom} (« Mademoiselle Awa Koné »), {parent} (civilité et nom du parent), {candidature} (« pour intégrer
// l'agence » / « au casting « X » »), {casting}, {date}, {heure}, {lieu}. Textes mis en
// forme pour WhatsApp (*gras*, _italique_) ; messagePourEmail() en fait la version e-mail.

const ENTETE_MESSAGE = '✨ *MAÎTRE AKESSE MODEL MANAGEMENT* ✨';
const SIGNATURE_MESSAGE = "_L'équipe Maître Akesse Model Management_";
// (25/11/2026, refonte validée par la propriétaire) les messages de MA2M Academy (porte « Me former », inscriptions,
// formation) portent l'en-tête et la signature de l'Academy : personnaliserMessage les échange au moment de l'envoi
const ENTETE_ACADEMY = '✨ *MA2M ACADEMY* ✨ · Maître Akesse Model Management';
const SIGNATURE_ACADEMY = "_L'équipe MA2M Academy_";
function messageCandidat(corps) { return `${ENTETE_MESSAGE}\n\nBonjour {prénom},\n\n${corps}\n\n${SIGNATURE_MESSAGE}`; }
// Mineur (décision de la propriétaire, 07/10/2026) : le message part vers le parent, qu'on
// salue par sa civilité et son nom complet ({parent} : « Madame Kouassi Marie »).
function messageParent(corps) { return `${ENTETE_MESSAGE}\n\nBonjour {parent},\n\n${corps}\n\n${SIGNATURE_MESSAGE}`; }
const CIVILITES = ['Madame', 'Monsieur', 'Mademoiselle'];
// « Madame Kouassi Marie » tel quel ; sans civilité (anciens dossiers) : « Madame, Monsieur Kouassi Marie ».
function salutationParent(nom) {
  const n = String(nom || '').trim();
  if (!n) return 'Madame, Monsieur';
  return CIVILITES.some(c => n.indexOf(c + ' ') === 0) ? n : 'Madame, Monsieur ' + n;
}
// (24/11/2026) message au parent d'une candidate mineure, avec son lien personnel de confirmation (confirmation-parent.html) :
// un vrai message qui explique tout AVANT le lien. Utilisé par l'Administration (js/admin/site-dossiers.js).
function texteConfirmationParent(d, lien) {
  // (genre inconnu : « Votre enfant … cette personne », jamais un genre deviné)
  let qui = ['Votre enfant', 'cette personne a', 'que cette personne soit représentée'];
  if (d.genre === 'homme' || d.civilite === 'Monsieur') qui = ['Votre fils', 'il a', 'être représenté'];
  else if (d.genre === 'femme') qui = ['Votre fille', 'elle a', 'être représentée'];
  const enfant = String(d.full_name || '').trim(), numero = typeof MA2M_TELEPHONES !== 'undefined' ? MA2M_TELEPHONES.slice(1).join(' / ') : '+225 05 45 65 66 87 / +225 01 41 98 13 86';
  // (25/11/2026, validé par la propriétaire) trois versions selon le département choisi : MA2M Academy (formation),
  // Agence de représentation (Talent Network, gratuit), ou neutre pour une ancienne candidature sans porte
  const porte = d.type_candidature === 'agence' ? porteCandidature(d) : null;
  const academy = porte && (porte.cle === 'academie' || porte.cle === 'equipe');
  let presentation = 'Ici l’agence de mannequins Maître Akesse Model Management, à Abidjan.';
  let demarche = ' vient de déposer une candidature sur notre site pour devenir mannequin. ';
  let signature = 'L’équipe Maître Akesse Model Management';
  if (academy) {
    presentation = 'Ici MA2M Academy, l’Académie des Arts du Mannequinat de Maître Akesse Model Management, à Abidjan.';
    demarche = ' vient de déposer sur notre site une candidature pour suivre notre formation au mannequinat. ';
    signature = 'L’équipe MA2M Academy';
  } else if (porte && porte.cle === 'reseau') {
    demarche = ' vient de déposer sur notre site une candidature pour ' + qui[2] + ' par notre agence. Cette démarche est gratuite. ';
  } else if (d.type_candidature === 'agence') {
    presentation = 'Ici Maître Akesse Model Management (Académie et Agence), à Abidjan.';
    demarche = ' vient de déposer une candidature auprès de Maître Akesse Model Management sur notre site. ';
  }
  return 'Bonjour ' + salutationParent(d.parent_nom) + ',\n\n' +
    presentation + '\n\n' +
    qui[0] + (enfant ? ' ' + enfant : '') + demarche +
    'Comme ' + qui[1] + ' moins de 18 ans, nous avons besoin de votre accord avant d’étudier sa candidature.\n\n' +
    '👉 Pour nous répondre (1 minute) : ouvrez ce lien personnel, écrivez votre prénom et votre nom, puis choisissez « Je confirme » ou « Je refuse ».\n' +
    lien + '\n\n' +
    'Ce lien est réservé à vous seul : merci de ne pas le transmettre. Pour toute question, appelez-nous ou écrivez-nous au ' + numero + '.\n\n' +
    'Bien cordialement,\n' + signature;
}
// Civilité de la personne selon son genre (décision de la propriétaire, 07/10/2026 :
// « Mademoiselle » ou « Monsieur » pour tous les candidats et inscrits) + nom complet.
// La civilité choisie dans le formulaire (Madame / Mademoiselle / Monsieur, Extension 132)
// passe en premier ; sinon (anciens dossiers) elle est déduite du genre.
function nomAvecCivilite(d) {
  const genre = String((d && (d.genre || d.category)) || '').toLowerCase();
  const civ = (d && ['Madame', 'Mademoiselle', 'Monsieur'].indexOf(d.civilite) !== -1) ? d.civilite
    : genre === 'femme' ? 'Mademoiselle' : genre === 'homme' ? 'Monsieur' : '';
  return [civ, String((d && d.full_name) || '').trim()].filter(Boolean).join(' ') || 'Madame, Monsieur';
}
// Moins de 18 ans à la date d'aujourd'hui (date de naissance 'AAAA-MM-JJ').
// (22/11/2026, minimisation ARTCI) nouvelles candidatures sans date de naissance : leur choix « moins de 18 ans »
function estMineurDossier(d) {
  if (d && d.mineur === true) return true;
  if (!d || !d.date_naissance) return false;
  const n = new Date(String(d.date_naissance).slice(0, 10) + 'T12:00:00'), a = new Date();
  let age = a.getFullYear() - n.getFullYear();
  if (a.getMonth() < n.getMonth() || (a.getMonth() === n.getMonth() && a.getDate() < n.getDate())) age--;
  return age < 18;
}
// Écrire AUSSI au parent (Places limitées, Convocations, 23/10/2026) : son numéro est connu et la
// personne est mineure, ou son âge est inconnu (ajoutée avec son parent). Même règle que
// places_participant_registre (supabase-personnes.sql).
function parentAPrevenir(d) {
  return !!(d && d.parent_telephone) && (!d.date_naissance || estMineurDossier(d));
}
// À qui écrire : au parent pour un mineur dont on a les contacts, sinon à la personne.
function contactsEnvoi(d) {
  if (estMineurDossier(d) && (d.parent_telephone || d.parent_email)) {
    return { parent: true, email: d.parent_email || '', phone: d.parent_telephone || '', nom: d.parent_nom || '' };
  }
  return { parent: false, email: (d && d.email) || '', phone: (d && d.phone) || '', nom: (d && d.full_name) || '' };
}
// Le bon texte d'un message du catalogue pour cette personne (version parent si mineur).
function texteMessageCandidat(m, d, type) {
  return m.parent && contactsEnvoi(d).parent ? m.parent(type) : m.modele(type);
}

const DRESS_CODE = `👗 *Dress code*
👠 _Filles :_ talons, legging long noir et top noir
👞 _Hommes :_ pantalon noir et chaussures noires`;

const CONVOCATION_AGENCE = `${ENTETE_MESSAGE}

Bonjour {prénom},

Félicitations ! 🎉 Suite à votre candidature sur notre site, nous avons le plaisir de vous annoncer que _votre candidature a été retenue_ pour la prochaine étape de notre sélection.

Nous vous invitons à notre _casting en présentiel_ :

📅 _{date}_
🕒 _{heure}_
📍 _{lieu}_

${DRESS_CODE}

💡 _Bon à savoir :_ ce casting prend la forme d'une _séance de formation et de mise en situation_. Débutant(e) ou expérimenté(e), et même si vous ne maîtrisez pas encore la marche en talons, ce n'est pas un obstacle : nous vous accompagnerons pas à pas.

✅ Merci de _confirmer votre présence_ en répondant à ce message.
📧 Un e-mail de confirmation vous a également été envoyé.

Au plaisir de vous rencontrer !

${SIGNATURE_MESSAGE}`;

const CONVOCATION_CASTING = `${ENTETE_MESSAGE}

Bonjour {prénom},

Félicitations ! 🎉 Suite à votre candidature sur notre site au casting « {casting} », nous avons le plaisir de vous annoncer que _vous êtes sélectionné(e)_ pour la prochaine étape.

Nous vous invitons à vous présenter :

📅 _{date}_
🕒 _{heure}_
📍 _{lieu}_

${DRESS_CODE}

✅ Merci de _confirmer votre présence_ en répondant à ce message.
📧 Un e-mail de confirmation vous a également été envoyé.

Au plaisir de vous rencontrer !

${SIGNATURE_MESSAGE}`;

// Convocations envoyées au parent d'un mineur.
const CONVOCATION_AGENCE_PARENT = messageParent(`Félicitations ! 🎉 La candidature de votre enfant {prénom} a été _retenue_ pour la prochaine étape de notre sélection.

Nous l'invitons à notre _casting en présentiel_, accompagné(e) de vous ou d'un adulte de confiance :

📅 _{date}_
🕒 _{heure}_
📍 _{lieu}_

${DRESS_CODE}

💡 _Bon à savoir :_ ce casting est aussi une _séance de formation_. Même si {prénom} débute ou ne sait pas encore marcher en talons, nous l'accompagnerons pas à pas.

✅ Merci de nous _confirmer sa présence_ en répondant à ce message.
📧 Un e-mail de confirmation vous a également été envoyé.

Au plaisir de vous rencontrer !`);
const CONVOCATION_CASTING_PARENT = messageParent(`Félicitations ! 🎉 La candidature de votre enfant {prénom} au casting « {casting} » a été _retenue_ pour la prochaine étape.

Nous l'invitons à se présenter, accompagné(e) de vous ou d'un adulte de confiance :

📅 _{date}_
🕒 _{heure}_
📍 _{lieu}_

${DRESS_CODE}

✅ Merci de nous _confirmer sa présence_ en répondant à ce message.
📧 Un e-mail de confirmation vous a également été envoyé.

Au plaisir de vous rencontrer !`);

// Rappel avant le casting (demande de la propriétaire, 07/10/2026 : « relancer les mannequins »).
function rappelCasting(type) {
  const ou = type === 'projet' ? 'notre casting « {casting} »' : 'notre _casting en présentiel_';
  return messageCandidat(`⏰ *Petit rappel* : nous vous attendons à ${ou} :

📅 _{date}_
🕒 _{heure}_
📍 _{lieu}_

${DRESS_CODE}

🕐 Merci d'arriver _15 minutes en avance_.
✅ Si ce n'est pas encore fait, merci de _confirmer votre présence_ en répondant à ce message.
📧 Un e-mail de rappel vous a également été envoyé.

À très vite !`);
}
function rappelCastingParent(type) {
  const ou = type === 'projet' ? 'au casting « {casting} »' : 'à notre _casting en présentiel_';
  return messageParent(`⏰ *Petit rappel* : nous attendons votre enfant {prénom} ${ou}, accompagné(e) d'un adulte :

📅 _{date}_
🕒 _{heure}_
📍 _{lieu}_

${DRESS_CODE}

🕐 Merci d'arriver _15 minutes en avance_.
✅ Si ce n'est pas encore fait, merci de nous _confirmer sa présence_ en répondant à ce message.
📧 Un e-mail de rappel vous a également été envoyé.

À très vite !`);
}

// Catalogue : chaque message, le statut auquel il correspond et son nom dans les listes.
// « premier » : message envoyé automatiquement quand on change le statut sur la fiche ;
//   il n'apparaît PAS dans les listes « Message tout prêt » ni « Quel message ? »
//   (décision de la propriétaire, 07/10/2026 : on n'a pas à le revoir ensuite).
// « source » : 'casting' (candidatures) ou 'inscription' (inscriptions mannequins).
// « groupe » : message proposé d'office dans « Messages groupés » pour ce statut.
// type = 'agence' ou 'projet' (casting précis).
// Fabrique une entrée du catalogue (12/10/2026 : avant, chaque entrée répétait la même
// structure — code recopié signalé par SonarQube). texte / texteParent : modèle de message
// (enrobé par messageCandidat / messageParent) ou fonction (type) => message toute prête.
function entreeMessage(source, cle, statut, drapeaux, libelle, texte, texteParent) {
  const enModele = (t, enrober) => (typeof t === 'function' ? t : () => enrober(t));
  return Object.assign({ cle, source, statut, libelle, modele: enModele(texte, messageCandidat), parent: enModele(texteParent, messageParent) }, drapeaux);
}
// casting(…) / inscription(…) : raccourcis locaux, visibles seulement à l'intérieur des deux
// listes ci-dessous (jamais dans la portée globale partagée avec les autres scripts).
const MESSAGES_CANDIDATS = ((casting) => [
  casting('etude', 'en étude', { premier: true }, '🔎 À revoir : 1er message', `Suite à votre candidature sur notre site {candidature}, nous vous informons que _votre dossier est en cours d'étude_ par notre équipe.\n\nNous examinons chaque profil avec attention (photos, mensurations, motivations). Vous recevrez notre réponse très prochainement.\n\nMerci pour votre patience et votre confiance. 🙏`, `Suite à la candidature de votre enfant {prénom} sur notre site {candidature}, nous vous informons que _son dossier est en cours d'étude_ par notre équipe.\n\nNous vous donnerons notre réponse très bientôt. Merci pour votre patience. 🙏`),
  casting('relance_etude', 'en étude', { groupe: true }, '🔎 À revoir : relance', `Nous revenons vers vous au sujet de votre candidature {candidature}. _Votre dossier est toujours en cours d'étude_ : nous recevons de nombreuses candidatures et prenons le temps d'examiner chacune avec attention.\n\nNous vous donnerons notre réponse très prochainement. Merci pour votre patience ! 🙏`, `Nous revenons vers vous au sujet de la candidature de votre enfant {prénom} {candidature}. _Son dossier est toujours en cours d'étude_ : nous prenons le temps d'examiner chaque candidature avec attention.\n\nNous vous donnerons notre réponse très bientôt. Merci pour votre patience. 🙏`),
  casting('attente', 'en attente', { premier: true }, '⏳ En attente : 1er message', `Suite à votre candidature sur notre site {candidature}, nous vous informons que _votre dossier a retenu notre attention_ et se trouve actuellement _en liste d'attente_.\n\nNotre équipe finalise sa sélection. Nous reviendrons vers vous dès qu'une décision sera prise : gardez votre téléphone à portée de main ! 📱`, `Suite à la candidature de votre enfant {prénom} sur notre site {candidature}, nous vous informons que _son dossier a retenu notre attention_ et se trouve pour l'instant _en liste d'attente_.\n\nNotre sélection n'est pas encore terminée. Nous revenons vers vous dès que possible.`),
  casting('relance_attente', 'en attente', { groupe: true }, '⏳ En attente : relance', `Nous revenons vers vous au sujet de votre candidature {candidature}. _Votre dossier est toujours en liste d'attente_ : notre sélection n'est pas terminée et une place peut se libérer à tout moment.\n\nNous vous contacterons dès que possible. Restez disponible ! 📱`, `Nous revenons vers vous au sujet de la candidature de votre enfant {prénom} {candidature}. _Son dossier est toujours en liste d'attente_ : notre sélection n'est pas terminée et une place peut se libérer à tout moment.\n\nNous vous contacterons dès que possible.`),
  casting('retenue', 'retenue', { premier: true }, '✅ Retenue : 1er message', `Félicitations ! 🎉 Suite à votre candidature sur notre site {candidature}, nous avons le plaisir de vous annoncer que _votre profil a été retenu_.\n\n📩 Vous recevrez très prochainement un second message avec toutes les informations pratiques : _date, heure et lieu_.\n\nMerci pour votre confiance !`, `Félicitations ! 🎉 Suite à la candidature de votre enfant {prénom} sur notre site {candidature}, nous avons le plaisir de vous annoncer que _son profil a été retenu_.\n\n📩 Vous recevrez très bientôt un second message avec la date, l'heure et le lieu.\n\nMerci pour votre confiance !`),
  casting('convocation', 'retenue', { groupe: true, rdv: true }, '📅 Retenue : convocation (date, heure, lieu)', (type) => type === 'projet' ? CONVOCATION_CASTING : CONVOCATION_AGENCE, (type) => type === 'projet' ? CONVOCATION_CASTING_PARENT : CONVOCATION_AGENCE_PARENT),
  casting('rappel', 'retenue', { rdv: true }, '⏰ Retenue : rappel du casting', (type) => rappelCasting(type), (type) => rappelCastingParent(type)),
  casting('refusee', 'refusée', { premier: true, groupe: true }, '✉️ Non retenue : 1er message', `Nous vous remercions sincèrement pour votre candidature sur notre site {candidature} et pour le temps que vous nous avez consacré.\n\nAprès étude attentive, _votre profil n'a pas été retenu_ pour cette sélection.\n\n🌟 Cette décision ne remet pas en cause votre potentiel : nos besoins changent d'un casting à l'autre. Nous vous souhaitons beaucoup de réussite.`, `Merci pour la candidature de votre enfant {prénom} sur notre site {candidature}, et pour l'intérêt que vous portez à notre agence.\n\nAprès étude attentive, _son profil n'a pas été retenu_ pour cette sélection.\n\n🌟 Nos besoins changent d'un casting à l'autre. Nous souhaitons à {prénom} beaucoup de réussite.`)
])((...args) => entreeMessage('casting', ...args));

// Inscriptions mannequins (textes validés le 07/10/2026) : même présentation.
const CONVOCATION_FORMATION = messageCandidat(`Félicitations encore pour votre inscription ! 🎉 Nous avons le plaisir de vous inviter à votre _première séance de formation_ :

📅 _{date}_
🕒 _{heure}_
📍 _{lieu}_

${DRESS_CODE}

💡 _Bon à savoir :_ débutant(e) ou expérimenté(e), nous vous accompagnerons pas à pas.

✅ Merci de _confirmer votre présence_ en répondant à ce message.
📧 Un e-mail de confirmation vous a également été envoyé.

À très bientôt !`);
const CONVOCATION_FORMATION_PARENT = messageParent(`Félicitations encore pour l'inscription de votre enfant {prénom} ! 🎉 Nous avons le plaisir de l'inviter à sa _première séance de formation_, accompagné(e) de vous ou d'un adulte de confiance :

📅 _{date}_
🕒 _{heure}_
📍 _{lieu}_

${DRESS_CODE}

💡 _Bon à savoir :_ débutant(e) ou non, nous l'accompagnerons pas à pas.

✅ Merci de nous _confirmer sa présence_ en répondant à ce message.
📧 Un e-mail de confirmation vous a également été envoyé.

À très bientôt !`);
((inscription) => MESSAGES_CANDIDATS.push(
  inscription('ins_relance_paiement', 'en attente de paiement', { groupe: true }, '💳 Paiement à vérifier : relance', `Nous avons bien reçu votre inscription. _Votre paiement est toujours en cours de vérification._ Si vous avez payé par Wave, gardez bien votre reçu : nous vous confirmons la suite très bientôt.`, `Nous avons bien reçu la demande d'inscription de votre enfant {prénom}. _Le paiement est toujours en cours de vérification._ Si vous avez payé par Wave, gardez bien votre reçu : nous vous confirmons la suite très bientôt.`),
  inscription('ins_verification', 'dossier en vérification', { premier: true }, '🔎 Dossier en vérification : 1er message', `Suite à votre inscription sur notre site, nous vous confirmons que _votre paiement a bien été reçu_ ✅\n\nVotre dossier (informations et photos) est maintenant _en cours de vérification_ par notre équipe. Nous revenons vers vous très bientôt.\n\nMerci pour votre confiance. 🙏`, `Suite à la demande d'inscription de votre enfant {prénom} sur notre site, nous vous confirmons que _votre paiement a bien été reçu_ ✅\n\nSon dossier (informations et photos) est maintenant _en cours de vérification_ par notre équipe. Nous revenons vers vous très bientôt.\n\nMerci pour votre confiance. 🙏`),
  inscription('ins_relance_verification', 'dossier en vérification', { groupe: true }, '🔎 Dossier en vérification : relance', `_Votre dossier est toujours en cours de vérification._ Nous prenons le temps de regarder chaque profil avec attention. Nous revenons vers vous très bientôt.`, `_Le dossier de votre enfant {prénom} est toujours en cours de vérification._ Nous prenons le temps de regarder chaque profil avec attention. Nous revenons vers vous très bientôt.`),
  inscription('ins_validee', 'payée', { premier: true }, '✅ Inscription validée : 1er message', `Félicitations ! 🎉 Suite à votre inscription sur notre site, nous avons le plaisir de vous confirmer que _votre inscription à MA2M Academy est validée_.\n\nBienvenue à _MA2M Academy_, l'Académie des Arts du Mannequinat ! ✨\n\n📩 Vous recevrez très bientôt la date de votre _première séance de formation_.`, `Félicitations ! 🎉 Suite à la demande d'inscription de votre enfant {prénom} sur notre site, nous avons le plaisir de vous confirmer que _son inscription à MA2M Academy est validée_.\n\nBienvenue à l'Académie des Arts du Mannequinat ! ✨\n\n📩 Vous recevrez très bientôt la date de sa _première séance de formation_.`),
  inscription('ins_formation', 'payée', { groupe: true, rdv: true }, '📅 Inscription validée : convocation à la formation', () => CONVOCATION_FORMATION, () => CONVOCATION_FORMATION_PARENT),
  inscription('ins_refus', 'annulée', { premier: true }, '✉️ Inscription refusée : 1er message', `Merci pour votre inscription sur notre site et pour l'intérêt que vous portez à MA2M Academy.\n\nAprès vérification, _nous ne pouvons pas valider votre inscription_ pour le moment. Pour en connaître la raison, répondez simplement à ce message.`, `Merci pour la demande d'inscription de votre enfant {prénom} sur notre site et pour l'intérêt que vous portez à MA2M Academy.\n\nAprès vérification, _nous ne pouvons pas valider son inscription_ pour le moment. Pour en connaître la raison, répondez simplement à ce message.`)
))((...args) => entreeMessage('inscription', ...args));

function messageCandidatParCle(cle) { return MESSAGES_CANDIDATS.find(m => m.cle === cle) || null; }

// ---------- Registre des messages envoyés aux candidat(e)s (12/11/2026, supabase-messages-candidats.sql) ----------
// « Que le système nous dise s'il a déjà reçu un message : l'information "vous êtes retenu", la convocation, la
// relance » (la propriétaire). Une ligne par e-mail envoyé ou WhatsApp ouvert avec le message prêt. Tant que le fichier
// SQL n'est pas collé, l'écriture échoue sans bruit et rien ne s'affiche.
function sorteMessageCandidat(cle) {
  if (!cle) return 'libre';
  if (cle === 'convocation' || cle === 'ins_formation') return 'convocation';
  if (cle === 'rappel' || /relance/.test(cle)) return 'relance';
  const m = messageCandidatParCle(cle);
  return m && m.premier ? 'information' : 'libre';
}
function noterMessageCandidat(candidatureId, cle, canal, sorte) {
  if (!candidatureId || typeof sb === 'undefined' || !sb) return;
  sb.from('messages_candidats').insert({ candidature_id: candidatureId, sorte: sorte || sorteMessageCandidat(cle), canal, modele: cle ? String(cle).slice(0, 60) : null })
    .then(() => {}, () => {});
}
function typeCandidature(d) { return d && d.type_candidature === 'projet' ? 'projet' : 'agence'; }
// (25/11/2026) porte choisie sur « Intégrer l'agence » : écrite par le formulaire en première ligne du message
// (« Parcours choisi : Talent Network », js/formulaire-candidature.js), en attendant sa propre colonne en base.
// (colonne « porte » en base une fois supabase-refonte-agence-academy.sql collé : elle passe en premier)
function porteCandidature(d) {
  if (!d || d.type_candidature !== 'agence') return null;
  const P = window.Partage;
  if (d.porte && P.PORTES_CANDIDATURE[d.porte]) return { cle: d.porte, libelle: P.PORTES_CANDIDATURE[d.porte] };
  return P.porteDuMessage(d.message);
}
// message de MA2M Academy : porte « Me former », ou inscription (ligne d'inscriptions_mannequins : « statut », sans type)
function messageAcademy(d) {
  const porte = porteCandidature(d);
  return (porte && porte.cle === 'academie') || !!(d && !('type_candidature' in d) && 'statut' in d);
}
// (25/11/2026, demande de la propriétaire) en clair pour la candidate : plus « Talent Network » ({représenté} : accordé au genre)
const CANDIDATURE_PAR_PORTE = { reseau: 'pour être {représenté} par notre agence', academie: 'pour MA2M Academy', equipe: "pour rejoindre l'équipe de l'agence" };
function accordRepresente(d) {
  if (d.genre === 'femme' || d.civilite === 'Madame' || d.civilite === 'Mademoiselle') return 'représentée';
  if (d.genre === 'homme' || d.civilite === 'Monsieur') return 'représenté';
  return 'représenté(e)';
}

// {date}, {heure}, {lieu} : rdv = { date: 'AAAA-MM-JJ', heure, lieu } ; une valeur vide
// est remplacée par manquant('date' | 'heure' | 'lieu').
function remplirRdv(texte, rdv, manquant) {
  const v = { date: dateLongueFr(rdv && rdv.date), heure: String((rdv && rdv.heure) || '').trim(), lieu: String((rdv && rdv.lieu) || '').trim() };
  return texte.replace(/\{(date|heure|lieu)\}/gi, (m, k) => v[k.toLowerCase()] || manquant(k.toLowerCase()));
}
// Message prêt pour UNE personne (d = sa candidature ou son inscription).
function personnaliserMessage(texte, d, rdv, manquant) {
  const porte = porteCandidature(d);
  const candidature = porte ? CANDIDATURE_PAR_PORTE[porte.cle].replace('{représenté}', accordRepresente(d)) : d.type_candidature === 'agence' ? "pour intégrer l'agence"
    : d.type_candidature === 'projet' && d.projet_nom ? `au casting « ${d.projet_nom} »` : 'à notre casting';
  const contacts = contactsEnvoi(d);
  const enTete = messageAcademy(d) ? String(texte).split(ENTETE_MESSAGE).join(ENTETE_ACADEMY).split(SIGNATURE_MESSAGE).join(SIGNATURE_ACADEMY) : texte;
  return remplirRdv(contacts.email ? enTete : sansPhraseEmail(enTete), rdv, manquant)
    .replace(/\{parent\}/gi, salutationParent(d.parent_nom))
    .replace(/\{pr[ée]nom\}/gi, nomAvecCivilite(d))
    .replace(/\{candidature\}/gi, candidature)
    .replace(/\{casting\}/gi, d.projet_nom || 'notre casting');
}

// Dimanche qui suit (jamais aujourd'hui), au format d'une case date : 'AAAA-MM-JJ'.
function dimancheSuivantISO() {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// 'AAAA-MM-JJ' -> « Dimanche 12 octobre 2026 » ('' si la date est vide ou invalide).
function dateLongueFr(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return '';
  const t = new Date(v + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// Heure et lieu retenus sur cet appareil (mêmes valeurs pour la fiche et les messages groupés).
const INFOS_RDV_DEFAUT = { heure: '15 h 00', lieu: 'Riviera Faya, Cité ATCI' };
function infosRdvMemorisees() {
  const lire = (cle, defaut) => { try { return localStorage.getItem(cle) || defaut; } catch (e) { return defaut; } };
  return { heure: lire('ma2m_mg_heure', INFOS_RDV_DEFAUT.heure), lieu: lire('ma2m_mg_lieu', INFOS_RDV_DEFAUT.lieu) };
}
function memoriserInfosRdv(heure, lieu) {
  try { localStorage.setItem('ma2m_mg_heure', String(heure || '').trim()); localStorage.setItem('ma2m_mg_lieu', String(lieu || '').trim()); } catch (e) {}
}

// Sans adresse e-mail, la phrase « Un e-mail de confirmation (ou de rappel)… » serait
// fausse : on la retire.
function sansPhraseEmail(texte) {
  return texte.split('\n').filter(l => !/Un e-mail de (confirmation|rappel) vous a également été envoyé/i.test(l)).join('\n');
}
// Version e-mail d'un message WhatsApp : sans la phrase qui annonce l'e-mail,
// sans *gras* ni _italique_ (signes qui s'afficheraient tels quels dans un e-mail).
function messagePourEmail(texte) {
  return sansMarquesWhatsApp(sansPhraseEmail(texte));  // js/messages-convocations.js
}

// ---- 3e voie (26/10/2026) : le même message aussi dans l'application des mannequins ----
// Le cœur d'un message : sans l'en-tête, la ligne « Bonjour …, » ni la signature (la boîte de
// l'application est déjà celle de l'agence) ; version application : sans *gras* ni _italique_.
function coeurMessage(texte) {
  let salut = false;
  return String(texte || '').split('\n').filter((l) => {
    const t = l.trim();
    if (t === ENTETE_MESSAGE || t === SIGNATURE_MESSAGE || t === ENTETE_ACADEMY || t === SIGNATURE_ACADEMY) return false;
    if (!salut && /^Bonjour\b.*,$/.test(t)) { salut = true; return false; }
    return true;
  }).join('\n').trim();
}
function texteApplication(texte) { return sansMarquesWhatsApp(coeurMessage(texte)); }  // (js/messages-convocations.js)
// Dépose le message dans l'application des mannequins choisies (clés « m:<profil> »,
// « r:<registre> », « c:<carnet> », « e:<e-mail> » ; seules celles qui ont un compte le reçoivent).
// Renvoie le nombre de mannequins qui l'ont reçu ; null si l'envoi n'a pas pu se faire (boîte pas
// encore activée : supabase-app-messages.sql, réseau…) — l'envoi par WhatsApp ou e-mail n'est jamais bloqué.
function envoyerDansApplication(cles, sorte, titre, texte, image, fiche, lien) {
  return sb.rpc('app_messages_envoyer', { p_cles: cles, p_sorte: sorte, p_titre: titre, p_texte: texte, p_image: image || null, p_fiche: fiche || null, p_lien: lien || null })
    .then((r) => (r.error ? null : r.data || 0), () => null);
}

// Code individuel d'inscription envoyé par WhatsApp (mineur : au parent, sur son numéro).
// Partagé le 22/10/2026 (ancien tableau de bord, fiche et « Codes d'accès » de la nouvelle
// Administration). Renvoie le lien wa.me prêt à ouvrir, ou null sans numéro utilisable.
const LIEN_INSCRIPTION = MA2M_APPLI + 'inscription-mannequin.html';  // MA2M_APPLI : js/messages-mensualites.js
// (25/11/2026, accord de la propriétaire) Agence de représentation, simple représentation : pas d'inscription ni de
// paiement ; son code d'espace (ESP-…) lui permet de créer son compte dans l'application. Mineur : au parent.
function lienWhatsAppCodeEspaceRepresentation(d, code, valableJusquau) {
  const fin = `\n\nOuvrez l'application MA2M Mannequin : ${MA2M_APPLI}\npuis touchez « Créer mon compte (code reçu après l'inscription) » et entrez ce code personnel : *${code}*\n\n` +
    `Il ne sert qu'une seule fois${valableJusquau ? ' et reste valable jusqu’au ' + valableJusquau : ''}. La représentation par l'agence est gratuite : vous n'avez rien à payer.`;
  return lienWhatsAppPersonnel(d, `Bonne nouvelle : l'Agence de représentation de Maître Akesse Model Management vous accueille. Pour créer votre espace mannequin :` + fin,
    `L'Agence de représentation de Maître Akesse Model Management accueille votre enfant {prénom}. Pour créer son espace mannequin :` + fin);
}
// lien wa.me d'un message personnel : à la candidate, ou à son parent si elle est mineure (même règle pour tous les codes)
function lienWhatsAppPersonnel(d, corpsCandidat, corpsParent) {
  const contacts = contactsEnvoi(d);
  const numero = numeroWhatsApp(contacts.phone);
  if (!numero) return null;
  const texte = contacts.parent ? messageParent(corpsParent) : messageCandidat(corpsCandidat);
  return 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texteLienRassurant(personnaliserMessage(texte, d, null, () => '')));
}
function lienWhatsAppCode(d, code) {
  const fin = `\n\nIl ne sert qu'une seule fois. Inscription : ${LIEN_INSCRIPTION}`;
  return lienWhatsAppPersonnel(d, `Voici votre code personnel pour vous inscrire chez Maître Akesse Model Management : *${code}*` + fin,
    `Voici le code personnel de votre enfant {prénom} pour son inscription chez Maître Akesse Model Management : *${code}*` + fin);
}

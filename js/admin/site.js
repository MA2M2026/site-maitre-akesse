// Nouvelle Administration — bloc 1 « Administration du site », reconstruit à neuf, rubrique par
// rubrique (PLAN-NOUVELLE-ADMINISTRATION.md). Plus de cadre vers l'ancien tableau de bord :
// chaque rubrique est une page du portail, dans un fichier js/admin/site-*.js qui l'ajoute à
// P.espaces.site.pages.
(function () {
  'use strict';
  const P = window.Portail;
  if (!P) return;
  // [clé, libellé] ; une entrée sans clé est un titre de groupe
  const MENU = [
    [null, 'Pilotage'],
    ['v2-ensemble', 'Vue d’ensemble'], ['b1-a-traiter', 'À traiter'], ['v2-top3', 'Top 3 et classement'],
    ['b1-repartition', 'Répartition des profils'], ['b1-evolution', 'Évolution des candidatures'],
    // (24/10/2026, demande de la propriétaire : un compartiment par sujet — tout ce qui sert à un
    // projet, de l'agenda aux convocations, est au même endroit)
    [null, 'Castings et demandes'],
    ['b2-candidatures', 'Candidatures casting'], ['b2-projets', 'Projets et castings'], ['b2-recruteurs', 'Demandes recruteurs'], ['b2-contacts', 'Messages de contact'], ['b2-assistant', 'Assistant MA2M'], ['b2-cours-talons', 'Cours de talons'],
    [null, 'Projets et convocations'],
    ['b3c-agenda', 'Agenda des projets'], ['b2-selection', 'Annoncer la sélection'], ['b2-convocations', 'Convocations'], ['b2-rappel', 'Rappeler l’information'], ['b2-notifications-whatsapp', 'Notifications WhatsApp', () => P.moi?.role === 'principal'],
    ['b2-places', 'Places limitées'], ['b2-defiles', 'Programmation défilé'], ['b2-cartes', 'Cartes d’événement'], ['b2-infos', 'Informations agence'], ['b2-messages-groupes', 'Messages groupés'], ['b2-fiches-evenement', 'Fiches événement'],
    [null, 'Mannequins'],
    ['b2-mannequins-publies', 'Mannequins'], ['b2-presences', 'Liste de présence'], ['b2-bulletins', 'Bulletins trimestriels'], ['b2-documents', 'Documents des mannequins'], ['b2-exterieures', 'Mannequins extérieures'], ['b2-validations', 'Validations en attente'], ['b3c-vedette-admin', 'Mannequin à la une'],
    ['b2-tri-photos', 'Photos mises de côté'], ['b2-rapport-profils', 'Rapport des profils'],
    [null, 'Contenu du site'],
    ['actualites', 'Actualités'], ['evenements', 'Événements'], ['partenaires', 'Partenaires'],
    ['b3c-mot-fondateur', 'Mot du fondateur'], ['b3d-video-accueil', 'Vidéo de la page d’accueil'], ['b3c-instagram', 'Flux Instagram'],
    ['b3c-textes-pages', 'Textes des pages'], ['b3c-traductions', 'Traductions anglaises'],
    [null, 'Accès et outils'],
    ['b3b-codes-inscription', 'Codes d’accès'], ['b3b-acces-bloques', 'Accès bloqués'], ['b3a-drive', 'Drive et transferts'],
    ['b3a-erreurs', 'Erreurs du site']
  ];
  // (16/11/2026, « premium partout ») en tête des tuiles Messages et Réglages, la carte façon carte bancaire
  // (P.carteHero, js/admin/coque.js) avec leurs chiffres utiles ; un chiffre illisible (droits, réseau) est omis.
  const compter = (requete) => P.essai(P.nombre(requete));
  const tete = (table) => sb.from(table).select('id', { count: 'exact', head: true });
  const ilYa = (jours) => new Date(Date.now() - jours * 864e5).toISOString();
  const debutMois = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString(); };
  async function heroMessages() {
    const [contacts, infos] = await Promise.all([compter(tete('messages_contact').gte('created_at', ilYa(7))),
      compter(tete('infos_agence').gte('cree_le', debutMois()))]);
    if (contacts === null && infos === null) return null;
    return { titre: 'MESSAGES', grand: contacts === null ? null : String(contacts), unite: contacts === 1 ? 'message reçu' : 'messages reçus', legende: contacts === null ? '' : 'depuis le site, ces 7 derniers jours',
      tuiles: [[infos, infos === 1 ? 'information envoyée ce mois' : 'informations envoyées ce mois']] };
  }
  async function heroReglages() {
    const [codes, erreurs] = await Promise.all([compter(tete('codes_inscription').eq('utilise', false)),
      compter(tete('journal_erreurs').gte('created_at', ilYa(7)))]);
    if (codes === null && erreurs === null) return null;
    return { titre: 'RÉGLAGES', grand: erreurs === null ? null : String(erreurs), unite: erreurs === 1 ? 'erreur' : 'erreurs', legende: erreurs === null ? '' : (erreurs ? 'sur le site ces 7 derniers jours · à regarder' : 'sur le site ces 7 derniers jours · tout va bien'),
      tuiles: [[codes, codes === 1 ? 'code d’accès pas encore utilisé' : 'codes d’accès pas encore utilisés']] };
  }
  // Les TUILES (11/11/2026, maquette validée par la propriétaire : « trop touffu, trop surchargé ») : l'accueil
  // montre 8 grandes tuiles au lieu des rubriques ; chaque tuile garde ses rubriques utiles (pages) et range
  // les outils rares dans « Plus d'outils » (plus). Chaque rubrique du MENU est dans UNE tuile (vérifié par
  // test-nouvelle-admin.js) ; les adresses des rubriques ne changent pas (#/site/<rubrique>).
  const TUILES = [
    { cle: 'castings', ic: '✨', titre: 'Castings', sous: 'Candidatures, projets, recruteurs',
      pages: ['b2-candidatures', 'b2-projets', 'b2-recruteurs', 'b2-cours-talons'],
      plus: ['b1-a-traiter', 'v2-ensemble', 'v2-top3', 'b1-repartition', 'b1-evolution'] },
    { cle: 'mannequins', ic: '💃', titre: 'Mannequins', sous: 'Fiches, présences, bulletins', visages: true,
      pages: ['b2-mannequins-publies', 'b2-validations', 'b2-presences', 'b2-bulletins', 'b2-documents'],
      plus: ['b2-exterieures', 'b3c-vedette-admin', 'b2-tri-photos', 'b2-rapport-profils'] },
    { cle: 'evenements', ic: '👠', titre: 'Événements', sous: 'Convocations, défilés, cartes',
      pages: ['b3c-agenda', 'b2-convocations', 'b2-defiles', 'b2-cartes'],
      plus: ['b2-selection', 'b2-rappel', 'b2-places', 'b2-fiches-evenement'] },
    { cle: 'messages', ic: '💌', titre: 'Messages', sous: 'Convoquer, annoncer, informer', envoi: true, hero: heroMessages,
      pages: ['b2-messages-groupes', 'b2-infos', 'b2-contacts', 'b2-assistant'], plus: ['b2-notifications-whatsapp'] },
    { cle: 'site', ic: '🌐', titre: 'Le site', sous: 'Actualités, textes, vidéo', discret: true,
      pages: ['actualites', 'evenements', 'b3c-textes-pages', 'b3d-video-accueil'],
      plus: ['partenaires', 'b3c-mot-fondateur', 'b3c-instagram', 'b3c-traductions'] },
    { cle: 'reglages', ic: '⚙️', titre: 'Réglages', sous: 'Accès, outils, erreurs', discret: true, hero: heroReglages,
      pages: ['b3b-codes-inscription', 'b3b-acces-bloques', 'b3a-erreurs'],
      plus: ['b3a-drive'] }
  ];
  // [icône, explication courte] de chaque rubrique, affichées dans sa tuile
  const INFOS = {
    'b2-candidatures': ['📥', 'Les nouvelles candidatures à étudier'], 'b2-projets': ['🎬', 'Castings ouverts et projets du site'],
    'b2-recruteurs': ['🤝', 'Marques et organisateurs qui cherchent des mannequins'], 'b2-cours-talons': ['👠', 'Inscriptions au cours de talons'],
    'b1-a-traiter': ['📌', 'Tout ce qui attend une action'], 'v2-ensemble': ['📊', 'Les chiffres du site'], 'v2-top3': ['🏆', 'Profils les plus vus'],
    'b1-repartition': ['🧭', 'Profils par catégorie et par ville'], 'b1-evolution': ['📈', 'Candidatures mois par mois'],
    'b2-mannequins-publies': ['💃', 'Chercher, ouvrir une fiche'], 'b2-validations': ['✅', 'Profils envoyés par les mannequins'],
    'b2-presences': ['📋', 'Cocher les présentes du dimanche'], 'b2-bulletins': ['📝', 'Notes et appréciations'], 'b2-documents': ['📄', 'Contrats, pièces d’identité'],
    'b2-exterieures': ['🌍', 'Mannequins hors agence'], 'b3c-vedette-admin': ['⭐', 'La mannequin mise en avant sur le site'],
    'b2-tri-photos': ['🗂️', 'Photos écartées du Book'], 'b2-rapport-profils': ['🧾', 'Profils incomplets'],
    'b3c-agenda': ['🗓️', 'Tous les projets à venir'], 'b2-convocations': ['📨', 'Convoquer et suivre les réponses'],
    'b2-defiles': ['💃', 'Passages et salles des défilés'], 'b2-cartes': ['🎫', 'Cartes d’accès à imprimer'],
    'b2-selection': ['🎉', 'Annoncer les mannequins retenues'], 'b2-rappel': ['⏰', 'Rappeler l’information avant le jour J'],
    'b2-places': ['🎟️', 'Événements à places limitées'], 'b2-fiches-evenement': ['🗒️', 'Fiches pratiques des événements'],
    'b2-messages-groupes': ['💌', 'WhatsApp, e-mail et application, à plusieurs'], 'b2-infos': ['📢', 'Une information de l’agence à toutes'],
    'b2-assistant': ['💬', 'Discussions de l’assistant et demandes de rappel'],
    'b2-notifications-whatsapp': ['📲', 'Vérifier le compte Meta et tester les notifications'],
    'b2-contacts': ['✉️', 'Messages reçus depuis le site'],
    'actualites': ['📰', 'Les actualités du site'], 'evenements': ['🎆', 'Les événements affichés sur le site'],
    'b3c-textes-pages': ['✍️', 'Modifier les textes des pages'], 'b3d-video-accueil': ['🎞️', 'La vidéo de la page d’accueil'],
    'partenaires': ['🤝', 'Logos des partenaires'], 'b3c-mot-fondateur': ['🖋️', 'Le mot du fondateur'], 'b3c-instagram': ['📸', 'Le flux Instagram du site'],
    'b3c-traductions': ['🇬🇧', 'Les textes en anglais'],
    'b3b-codes-inscription': ['🔑', 'Codes pour créer un compte'], 'b3b-acces-bloques': ['🚫', 'Comptes bloqués à débloquer'],
    'b3a-erreurs': ['🩺', 'Le journal des erreurs du site'], 'b3a-drive': ['☁️', 'Drive et transferts de photos']
  };
  const libelle = (cle) => (MENU.find((m) => m[0] === cle) || [])[1] || cle;
  const tuileDe = (page) => TUILES.find((t) => 'tuile-' + t.cle === page || t.pages.includes(page) || t.plus.includes(page)) || null;
  P.TUILES_SITE = TUILES;
  P.tuileDe = tuileDe;
  P.libelleRubrique = libelle;
  // menu de gauche d'une rubrique : seulement les rubriques de SA tuile (js/admin/coque.js)
  P.menuTuile = (t) => [[null, t.ic + ' ' + t.titre], ['tuile-' + t.cle, 'Toute la tuile']].concat(t.pages.map((k) => [k, libelle(k)]))
    .concat(t.plus.length ? [[null, 'Plus d’outils']].concat(t.plus.map((k) => [k, libelle(k)])) : []);
  // (11/11/2026, demande de la propriétaire : « l'envoi des messages est trop procédurier ») la tuile Messages
  // commence par UNE question, « Que voulez-vous envoyer ? » : chaque réponse ouvre directement le bon écran,
  // avec le bon message déjà choisi (convocation, sélection, rappel, information, candidats).
  const ENVOIS = [
    ['b2-convocations', '📨', 'Convoquer à un événement', 'Date, heure, lieu, programme et lien « Je confirme »'],
    ['b2-selection', '🎉', 'Annoncer une sélection', 'Félicitations aux mannequins retenues pour un projet'],
    ['b2-rappel', '🔔', 'Rappeler un événement', 'La date, l’heure et le lieu, à celles déjà prévenues'],
    ['b2-infos', '📢', 'Donner une information', 'Casting, défilé, remerciement… à toutes ou à quelques-unes'],
    ['b2-messages-groupes', '✨', 'Écrire à des candidates', 'Candidatures du site, retenues, inscriptions']
  ];
  const blocEnvoi = () => '<h2 class="tu-question">Que voulez-vous envoyer ?</h2><div class="tu-envois">' + ENVOIS.map((e) =>
    '<a class="tu-envoi" href="#/site/' + e[0] + '"><em aria-hidden="true">' + e[1] + '</em><span><b>' + P.esc(e[2]) + '</b><small>' + P.esc(e[3]) + '</small></span><i aria-hidden="true">›</i></a>').join('') + '</div>' +
    '<p class="tu-astuce">Chaque message part par WhatsApp, e-mail et dans l’application des mannequins.</p>';
  // la page d'une tuile : (visages,) rubriques utiles, puis « Plus d'outils » repliés
  async function pageTuile(t) {
    if (P.rafraichirCompteursSite) await P.essai(P.rafraichirCompteursSite());
    const compte = (P.espaces.site && P.espaces.site.compteur) || {};
    const ligne = (k) => '<a class="tu-ligne" href="#/site/' + k + '"><em aria-hidden="true">' + ((INFOS[k] || [])[0] || '•') + '</em><span>' + P.esc(libelle(k)) +
      '<small>' + P.esc((INFOS[k] || [])[1] || '') + '</small></span>' + (compte[k] ? '<b>' + compte[k] + '</b>' : '<i aria-hidden="true">›</i>') + '</a>';
    const hero = t.hero && P.carteHero ? P.essai(t.hero()) : null;   // (en même temps que les visages)
    let visages = '';
    if (t.visages) {
      const l = await P.essai(P.bd(sb.from('model_profiles').select('id, full_name').eq('published', true).order('created_at', { ascending: false }).limit(12))) || [];
      const photos = await P.essai(P.photosCouverture(l.map((m) => m.id))) || {};
      visages = l.filter((m) => photos[m.id]).slice(0, 8).map((m) => '<a class="tu-visage" href="#/site/b2-mannequins-publies/' + P.esc(encodeURIComponent(m.id)) + '">' +
        P.visage(photos[m.id], m.full_name) + '<span>' + P.esc(String(m.full_name).split(' ').slice(-1)[0]) + '</span></a>').join('');
    }
    return '<div class="tu-page"><div class="tu-tete"><a class="tu-retour" href="#/" aria-label="Retour à l’accueil">‹</a><h1>' + P.esc(t.titre) + '</h1></div>' +
      (await hero ? P.carteHero(await hero) : '') + (visages ? '<div class="tu-visages">' + visages + '</div>' : '') +
      (t.envoi ? blocEnvoi() + '<h2 class="tu-question">Aussi dans Messages</h2>' : '') +
      '<div class="tu-liste">' + t.pages.map(ligne).join('') + '</div>' +
      (t.plus.length ? '<details class="tu-plus"><summary>Plus d’outils (' + t.plus.length + ')</summary><div class="tu-liste">' + t.plus.map(ligne).join('') + '</div></details>' : '') + '</div>';
  }
  // Chaque rubrique est remplie par sa pièce js/admin/site-*.js (toutes reconstruites le 22/10/2026).
  // La page de secours ci-dessous doit exister dès le départ : le portail vérifie la rubrique
  // demandée AVANT de charger les pièces ; elle ne s'affiche que si une pièce n'a pas pu arriver.
  const pages = {};
  TUILES.forEach((t) => { pages['tuile-' + t.cle] = () => pageTuile(t); });
  MENU.forEach((m) => {
    if (m[0]) pages[m[0]] = async () => P.entete(m[1]) + '<div class="carte vide">Cette rubrique n’a pas pu être chargée. Vérifiez la connexion puis rechargez la page.</div>';
  });
  pages['b2-notifications-whatsapp'] = () => P.entete('Notifications WhatsApp') + (
    P.moi?.role !== 'principal' ? '<p>Réservé au compte principal.</p>' :
    '<section class="carte"><h2>Essai privé</h2><p>Les essais partent uniquement vers le numéro de test autorisé.</p>' +
    '<label for="notification-wa-modele">Notification à tester</label><select id="notification-wa-modele">' +
    '<option value="ma2m_candidature_retenue">Candidature retenue</option>' +
    '<option value="ma2m_candidature_refusee">Candidature refusée</option>' +
    '<option value="ma2m_convocation">Convocation</option>' +
    '<option value="ma2m_confirmation">Confirmation</option></select><div class="ligne">' +
    [['compte', 'Vérifier le compte Meta'], ['modeles', 'Vérifier les modèles'], ['soumettre', 'Soumettre les modèles à Meta'],
      ['essai', 'Envoyer un essai'], ['bilan', 'Vérifier la livraison']].map(([operation, libelle]) =>
      '<button class="btn" type="button" data-action="notification-wa-pilote" data-operation="' + operation + '">' + libelle + '</button>'
    ).join('') + '</div><p role="status" id="notification-wa-resultat"></p></section>' +
    '<section class="carte" id="notifications-wa-automatiques"><h2>Envois automatiques</h2>' +
    '<p>Chaque notification démarre après la livraison de son essai par Meta, pour les nouveaux dossiers et destinataires ayant donné leur accord.</p>' +
    '<button class="btn" type="button" data-action="notification-wa-automatique" data-operation="automatique">Vérifier les envois automatiques</button>' +
    '<h3>Consentement WhatsApp</h3><label for="notification-wa-numero">Numéro international</label>' +
    '<input id="notification-wa-numero" type="tel" maxlength="40">' +
    '<label for="notification-wa-preuve">Trace de l’accord ou du retrait</label>' +
    '<input id="notification-wa-preuve" maxlength="500" placeholder="Ex. accord confirmé par écrit le 5 décembre">' +
    '<div class="ligne"><button class="btn" type="button" data-action="notification-wa-automatique" data-operation="accord">Enregistrer l’accord</button>' +
    '<button class="btn" type="button" data-action="notification-wa-automatique" data-operation="retrait">Retirer l’accord</button></div>' +
    '<p role="status" id="notification-wa-etat"></p></section>');
  P.actions['notification-wa-automatique'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    const panneau = el.closest('.carte');
    const sortie = panneau.querySelector('#notification-wa-etat');
    const operation = el.dataset.operation;
    el.disabled = true;
    try {
      if (operation === 'automatique') {
        const etat = await P.serveur('notifications_whatsapp', { operation });
        sortie.textContent = (etat.modeles.length ? 'Essais validés · ' + etat.modeles.join(', ') : 'En attente du premier essai livré') +
          ' · En file ' + etat.attente + ' · Acceptés par Meta ' + etat.acceptes + ' · Livrés (suivi récent) ' + etat.livres + ' · À vérifier ' + etat.anomalies;
      } else {
        const numero = panneau.querySelector('#notification-wa-numero');
        const preuve = panneau.querySelector('#notification-wa-preuve');
        const actif = operation === 'accord';
        await P.sensible(() => P.serveur('notifications_whatsapp', {
          operation: 'consentement', numero: numero.value, preuve: preuve.value, actif
        }));
        numero.value = '';
        preuve.value = '';
        sortie.textContent = actif ? 'Accord enregistré.' : 'Accord retiré.';
      }
    } catch (erreur) {
      sortie.textContent = P.erreurTexte(erreur);
    } finally {
      el.disabled = false;
    }
  };
  P.actions['notification-wa-pilote'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    const panneau = el.closest('.carte');
    const sortie = panneau.querySelector('#notification-wa-resultat');
    const modele = panneau.querySelector('select').value;
    const operation = el.dataset.operation;
    el.disabled = true;
    sortie.textContent = 'Vérification en cours…';
    try {
      const appeler = () => P.serveur('notifications_whatsapp', { operation, modele });
      const resultat = await (['soumettre', 'essai'].includes(operation) ? P.sensible(appeler) : appeler());
      if (operation === 'compte') {
        const financement = !resultat.financement_lisible ? 'à vérifier' : resultat.financement ? 'référencé par Meta' : 'non renseigné';
        sortie.textContent = 'Plafond Meta ' + (resultat.plafond || 'indisponible') + ' · Financement ' + financement + ' · Numéro ' + (resultat.numero || 'non vérifié') +
          ((resultat.erreurs || []).length ? ' · Codes Meta ' + resultat.erreurs.map((e) => e.code || e.http).join(', ') : '');
      } else if (Array.isArray(resultat)) {
        const statuts = { APPROVED: 'approuvé', PENDING: 'en attente', REJECTED: 'refusé' };
        sortie.textContent = resultat.map((m) => m.name + ' — ' + (statuts[m.status] || (m.code ? 'code Meta ' + m.code : 'statut à vérifier'))).join(' · ') ||
          'Aucun des modèles MA2M n’a été trouvé.';
      } else {
        const etats = { absent: 'Aucun essai enregistré.', en_cours: 'Envoi réservé, résultat à vérifier.',
          incertain: 'Résultat incertain. Vérifiez sur le téléphone de test.',
          refuse: 'Envoi refusé par Meta.', accepte: 'Envoi accepté par Meta. Livraison à confirmer.' };
        const livraison = resultat.livraison || [];
        sortie.textContent = livraison.some((e) => e.statut === 'read' || e.statut === 'delivered')
          ? 'Livraison confirmée par Meta.'
          : livraison.some((e) => e.statut === 'failed') ? 'Échec de livraison signalé par Meta.'
            : etats[resultat.etat] || 'Résultat indisponible.';
      }
    } catch (erreur) {
      sortie.textContent = P.erreurTexte(erreur);
    } finally {
      el.disabled = false;
    }
  };

  // Pièces réservées (middleware.js) : la clé d'accès est posée par le serveur après la double
  // authentification (api/acces-tableau.js), puis les pièces sont chargées une seule fois, dans
  // l'ordre. Sans clé (compte sans droit), elles restent introuvables : la page le dit.
  const PIECES = ['/js/images-site-ecriture.js', '/js/messages-convocations.js', '/js/messages-candidats.js', '/js/agenda-outils.js',
    '/js/image-jointe.js', '/js/convocations-gabarit.js', '/js/convocations-page.js', '/js/convocations-admin.js',
    '/js/messages-groupes-gabarit.js', '/js/messages-groupes.js',
    '/js/admin/photos-choisies.js', '/js/presences-calcul.js', '/js/admin/site-presences.js', '/js/admin/site-bulletins.js', '/js/documents-communs.js', '/js/admin/site-documents.js', '/js/admin/site-dossiers.js', '/js/admin/site-assistant.js', '/js/admin/site-convocations.js', '/js/admin/site-places.js', '/js/defile-repartition.js', '/js/admin/site-defiles.js', '/js/cartes-acces.js', '/js/admin/site-exterieures.js', '/js/talons-commun.js', '/js/admin/site-cours-talons.js', '/js/admin/site-messages-groupes.js', '/js/admin/site-infos.js', '/js/admin/site-projets.js', '/js/admin/site-mannequins.js',
    '/js/photos-mises-de-cote-gabarit.js', '/js/photos-mises-de-cote.js', '/js/rapport-profils-gabarit.js', '/js/rapport-profils-admin.js',
    '/js/fiches-evenement-gabarit.js', '/js/fiches-evenement-admin.js', '/js/admin/site-outils-mannequins.js', '/js/admin/site-pilotage.js',
    '/js/rendu-publications.js', '/js/publications-lecture.js', '/js/publications-ecriture.js', '/js/partenaires-communs.js', '/js/admin/brouillons.js', '/js/admin/site-contenu.js', '/js/admin/site-vitrine.js', '/js/admin/site-traductions.js', '/js/admin/site-textes.js',
    '/js/agenda-gabarit.js', '/js/agenda-admin.js', '/js/admin/site-agenda.js',
    '/js/video-accueil-gabarit.js', '/js/couverture-admin.js', '/js/admin/site-video.js',
    '/js/note-integration.js', '/js/admin/site-acces.js',
    '/js/erreurs-corrigees.js', '/js/erreurs-gabarit.js', '/js/erreurs-site.js', '/js/admin/site-erreurs.js'];
  const charges = new Set();  // une pièce déjà chargée ne l'est jamais deux fois
  const charger = (src) => charges.has(src) ? Promise.resolve() : new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = () => { charges.add(src); ok(); };
    s.onerror = () => { s.remove(); ko(new Error('Accès refusé à cette partie de l’Administration (reconnectez-vous).')); };
    document.body.appendChild(s);
  });
  P.chargerScript = charger;  // aussi pour les outils lourds chargés à la demande (éditeur de texte…)
  let pret = null;
  async function preparer() {
    const session = (await sb.auth.getSession()).data.session;
    if (session) await fetch('/api/acces-tableau', { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, 'x-appareil': identifiantAppareilPortail() }, credentials: 'same-origin' }).catch(() => { /* hors ligne : les pièces déjà en mémoire suffisent */ });
    // toutes les pièces TÉLÉCHARGÉES en même temps (« preload », 23/10/2026 : une par une, un
    // rafraîchissement prenait ~7 s avec une connexion d'Abidjan), puis exécutées une par une dans
    // l'ordre, comme avant : la première qui manque arrête tout (jamais une pièce sans celles dont
    // elle dépend, jamais une pièce exécutée deux fois)
    PIECES.forEach((src) => {
      if (charges.has(src) || document.querySelector('link[rel="preload"][href="' + src + '"]')) return;
      const l = document.createElement('link');
      l.rel = 'preload'; l.as = 'script'; l.href = src;
      document.head.appendChild(l);
    });
    for (const src of PIECES) await charger(src);
  }
  // pastilles « à traiter » du menu : rafraîchies sans faire attendre la page, au plus une fois par minute
  let pastillesLe = 0;
  function pastilles() {
    if (!P.rafraichirCompteursSite || Date.now() - pastillesLe < 60000) return;
    pastillesLe = Date.now();
    P.rafraichirCompteursSite().catch(() => { pastillesLe = 0; });
  }
  P.espaces.site = { nav: MENU, pages, apres: {}, avant: () => (pret || (pret = preparer().catch((e) => { pret = null; throw e; }))).then(pastilles) };
})();

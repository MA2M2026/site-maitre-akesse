// Formulaire de candidature PARTAGÉ (nettoyage du code recopié, 11/10/2026) : une seule
// copie pour candidature.html, integrer-agence.html et leurs versions anglaises (avant,
// quatre copies de ~650 lignes à corriger quatre fois). Le parcours vient de la page :
// <form id="form-casting" data-parcours="projet"> (casting précis) ou "agence" (intégrer
// l'agence, parcours débutant allégé). La langue vient de <html lang="en">.
const PARCOURS = document.getElementById('form-casting').dataset.parcours === 'agence' ? 'agence' : 'projet';

// --- Mensurations en listes déroulantes plutôt qu'en saisie libre : évite les
// fautes de frappe (ex. "17O" au lieu de "170") et les valeurs invraisemblables.
// remplirSelectNombres, remplirSelectListe, configurerSelectAvecAutre, valeurSelectOuAutre : js/app.js. ---
remplirSelectNombres('ca-poids', 35, 130, 1, ' kg');
remplirSelectNombres('ca-poitrine', 70, 130, 1, ' cm');
remplirSelectNombres('ca-tourtaille', 55, 110, 1, ' cm');
remplirSelectNombres('ca-hanches', 70, 130, 1, ' cm');
remplirSelectNombres('ca-pointure', 34, 46, 1, '');

// --- Ville en liste déroulante (avec "Autre" en secours) plutôt qu'en saisie
// libre : évite les fautes/variantes d'orthographe (Man/Mann, Yakro/Yamoussoukro...). ---
// VILLES_CI vient de js/app.js (depuis le 20/10/2026 ; partagé avec
// espace-mannequin.html et espace-mannequin-MA2M-premium-20.html).
remplirSelectListe('ca-ville', VILLES_CI);
configurerSelectAvecAutre('ca-ville', 'ca-ville-autre');
brancherCascadeAbidjan('ca-ville', 'ca-commune-wrap', 'ca-commune', 'ca-commune-autre');
configurerSelectAvecAutre('ca-commune', 'ca-commune-autre');
if (EN) [...document.getElementById('ca-commune').options].forEach(o => {
  if (o.value === 'Abidjan') o.text = 'Abidjan (no specific district)';
  if (o.value === 'Autre') o.text = 'Other';
});

// redimensionnerImage, fichierEnBase64, URL_SCRIPT_PHOTOS_CASTING, afficherMsg, majJauge, jaugeEnErreur, cacherJauge,
// enMo et dureeVideo : js/app.js (partagés avec les cours de talons, 08/11/2026).

// --- Projet/casting concerné : liste des castings actifs. S'il n'y en a aucun,
// la page reste accessible (C-8/C-9 du cahier des charges) mais le formulaire
// est remplacé par un message — impossible de postuler tant qu'aucun casting
// n'est ouvert. Le blocage réel (si quelqu'un contourne l'interface) est fait
// côté serveur par la policy RLS sur casting_applications. ---
let DESCRIPTIONS_PROJETS = {};
async function chargerProjetsActifs() {
  const selectProjet = document.getElementById('ca-projet');
  // Le formulaire reste caché le temps de savoir s'il y a des castings ouverts : avant,
  // il s'affichait puis disparaissait d'un coup au profit du message « Aucun casting… »,
  // faisant sauter la page (journal du 04/10). Le bloc garde une hauteur minimale.
  const finChargement = () => { const c = document.getElementById('ca-chargement'); if (c) c.remove(); };
  if (!sb) { finChargement(); document.getElementById('form-casting').classList.remove('u-hidden'); return; }
  // (liste posée par le serveur dans la page : middleware.js, page-donnees, 01/11/2026 ; sinon lue ici)
  const serveur = typeof donneesServeur === 'function' ? donneesServeur('page-donnees') : null;
  const { data: projets } = serveur && Array.isArray(serveur.projets) ? { data: serveur.projets }
    : await sb.from('casting_projets').select('id, nom, description, date_casting, lieu').eq('actif', true).order('ordre_affichage', { ascending: true }).order('nom');
  const liste = projets || [];
  DESCRIPTIONS_PROJETS = {};
  liste.forEach(p => { if (p.description) DESCRIPTIONS_PROJETS[p.nom] = p.description; });
  // (14/11/2026) castings en cartes (js/candidature-etapes.js) : description, date et lieu de chaque casting
  window.CASTINGS_INFOS = {};
  liste.forEach(p => {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(p.date_casting || '') ? new Date(p.date_casting + 'T12:00:00Z').toLocaleDateString(T('fr-FR', 'en-GB'), { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '';
    window.CASTINGS_INFOS[p.nom] = { description: p.description || '', date: d ? T('Casting le ', 'Casting on ') + d : '', lieu: p.lieu || '' };
  });
  selectProjet.innerHTML = `<option value="">${T('Sélectionner', 'Select')}</option>`
    + liste.map(p => `<option value="${echapperHtml(p.nom)}">${echapperHtml(p.nom)}</option>`).join('')
    + `<option value="__autre__">${T('Autre (précisez)', 'Other (specify)')}</option>`;

  const aucunCasting = liste.length === 0;
  document.getElementById('ca-aucun-casting').classList.toggle('u-hidden', !aucunCasting);
  document.getElementById('form-casting').classList.toggle('u-hidden', aucunCasting);
  // (30/11/2026, visite : on apprenait seulement au formulaire qu'aucun casting n'était ouvert, sans bouton pour repartir)
  // annoncé dès la fiche, et de vrais boutons vers Intégrer l'agence et l'Agenda
  const fiche = document.querySelector('#fiche .pc-dedans');
  if (aucunCasting && fiche && !document.getElementById('ca-ferme-avis')) {
    const avis = document.createElement('p'); avis.id = 'ca-ferme-avis'; avis.className = 'pc-ferme-avis'; avis.setAttribute('role', 'status');
    avis.textContent = T('Aucun casting n’est ouvert en ce moment : vous pouvez déjà intégrer l’agence, ou suivre l’Agenda pour le prochain.', 'No casting is open right now: you can already join the agency, or follow the Agenda for the next one.');
    const h = fiche.querySelector('h2'); if (h) h.after(avis); else fiche.prepend(avis);
  }
  finChargement();
  document.dispatchEvent(new Event('ma2m:castings'));
}
if (PARCOURS === 'projet') {
  // En cas de panne réseau, le formulaire s'affiche quand même (il ne doit jamais rester caché).
  chargerProjetsActifs().catch(() => {
    const c = document.getElementById('ca-chargement'); if (c) c.remove();
    document.getElementById('form-casting').classList.remove('u-hidden');
  });
  document.getElementById('ca-projet').addEventListener('change', (e) => {
    const estAutre = e.target.value === '__autre__';
    document.getElementById('ca-bloc-projet-autre').style.display = estAutre ? 'block' : 'none';
    document.getElementById('ca-projet-autre').required = estAutre;

    const descriptionEl = document.getElementById('ca-projet-description');
    const description = DESCRIPTIONS_PROJETS[e.target.value];
    if (description) { descriptionEl.textContent = description; descriptionEl.style.display = 'block'; }
    else { descriptionEl.style.display = 'none'; }
  });
}

// --- Parcours (validé par la propriétaire le 30/09) ---------------------------
// Candidature casting : formulaire complet, tout obligatoire, 4 photos minimum.
// Intégrer l'agence : jamais mannequin = DÉBUTANT·E, formulaire allégé (pas de
// pointure/poitrine/tour de taille/hanches, 3 photos minimum) ; déjà mannequin =
// formulaire COMPLET, 4 photos. Pour tous : résidence complète, niveau d'études,
// poids, taille de vêtements, vidéo.
function estDebutant() {
  return PARCOURS === 'agence' && document.getElementById('ca-experience').value === 'non';
}
// le lien facultatif vers son travail (déjà mannequin) passe en tête du message lu par l'agence
function messageAvecLien() {
  const texte = document.getElementById('ca-message').value.trim();
  const champ = document.getElementById('ca-lien-travail');
  const lien = champ && !document.getElementById('ca-lien-bloc').classList.contains('u-hidden') ? champ.value.trim() : '';
  const corps = lien ? T('Lien vers mon travail : ', 'Link to my work: ') + lien + (texte ? '\n\n' + texte : '') : texte;
  // (25/11/2026, refonte Agence + MA2M Academy) la porte choisie passe en toute première ligne du message lu par
  // l'agence (Administration : js/messages-candidats.js, porteCandidature) en attendant sa propre colonne en base
  const porte = porteChoisie();
  return porte ? 'Parcours choisi : ' + porte.libelle + '\n\n' + corps : corps;
}
// les 3 portes de la page « Intégrer l'agence » (js/partage.js ; libellé en français : c'est l'agence qui le lit)
function porteChoisie() {
  const champ = PARCOURS === 'agence' && document.getElementById('ca-porte');
  const libelle = champ && window.Partage.PORTES_CANDIDATURE[champ.value];
  return libelle ? { cle: champ.value, libelle } : null;
}
// e-mail à l'agence (25/11/2026, demande de la propriétaire) : le département en clair, plus « candidature casting »
// pour une candidature de MA2M Academy ou de l'Agence de représentation
function libelleEmailPorte(candidature) {
  const porte = window.Partage.porteDuMessage(candidature.message);
  return porte ? window.Partage.libellePorte(porte.cle) : '';
}
function titreEmailCandidature(candidature) {
  if (PARCOURS === 'projet') return 'Nouvelle candidature casting';
  const libelle = libelleEmailPorte(candidature);
  return 'Nouvelle candidature — ' + (libelle ? libelle + (candidature.experience_mannequin === 'non' ? ' · Débutant(e)' : ' · Déjà mannequin') : "Intégrer l'agence");
}
function photosMin() { return estDebutant() ? 3 : 4; }
function majParcours() {
  if (PARCOURS !== 'agence') return;
  const debutant = estDebutant();
  // lien facultatif vers son travail, pour « déjà mannequin » (page Intégrer l'agence, 08/11/2026)
  const lienBloc = document.getElementById('ca-lien-bloc');
  if (lienBloc) lienBloc.classList.toggle('u-hidden', document.getElementById('ca-experience').value !== 'oui');
  document.querySelectorAll('.ca-mensuration-complete').forEach(bloc => {
    bloc.style.display = debutant ? 'none' : '';
    const champ = bloc.querySelector('select, input');
    champ.required = !debutant;
    if (debutant) champ.value = '';
  });
  // (pages des rubriques : les cases photos nomment déjà chaque photo, js/cases-photos.js ; rien à réécrire ici)
  if (window.CasesCandidature) return;
  document.getElementById('ca-photos-label').textContent = debutant
    ? T('Photos (3 minimum : un portrait, une photo en pied, une autre au choix) *', 'Photos (3 minimum: a portrait, a full-body photo, another of your choice) *')
    : T('Photos (4 minimum : portrait, plein pied, sans maquillage, autre...) *', 'Photos (4 minimum: portrait, full body, no makeup, other...) *');
  if (photosSelectionnees.length) rafraichirApercuPhotos();
}
if (PARCOURS === 'agence') document.getElementById('ca-experience').addEventListener('change', majParcours);

// --- Vidéo de présentation : obligatoire, 1 minute maximum (décision de la propriétaire, 10/11/2026 ; 1 minute avant).
// Allégée en 480p pour un envoi rapide (VIDEO_ALLEGEMENT_RAPIDE, js/app.js). Une vidéo lourde
// (4K, 60 images/s…) est d'abord ALLÉGÉE par l'appareil du candidat (js/video-allegee.js,
// 30/09) ; si l'appareil ne sait pas le faire, la vidéo d'origine part telle quelle,
// à condition de ne pas dépasser 60 Mo (au-delà, l'envoi échoue sur mobile). ---
const VIDEO_MAX_OCTETS = VIDEO_ENVOI_MAX_OCTETS;          // (js/app.js : limite du programme Google Drive)
const VIDEO_MAX_ORIGINAL = VIDEO_ORIGINALE_MAX_OCTETS;    // avant allègement (js/app.js)
const VIDEO_MAX_SECONDES = VIDEO_DUREE_MAX_SECONDES; // 1 minute annoncée (js/app.js), petite marge
let videoChoisie = null;
let videoEnPreparation = null; // promesse tant que l'allègement n'est pas fini
let numeroVideo = 0;           // pour ignorer une ancienne vidéo remplacée entre-temps
function montrerApercuVideo(adresseImage, texte) {
  const bloc = document.getElementById('ca-video-apercu');
  const img = bloc.querySelector('img');
  if (adresseImage) { img.src = adresseImage; img.classList.remove('u-hidden'); } else { img.removeAttribute('src'); img.classList.add('u-hidden'); }
  bloc.querySelector('.video-apercu-texte').textContent = texte || '';
  bloc.classList.toggle('u-hidden', !adresseImage && !texte);
}
// (16/11/2026, audit R-07) vidéo que l'appareil n'a pas pu lire du tout (ni durée, ni image, ni allègement) : elle
// reste acceptée (certains Android ne savent pas lire une vraie vidéo d'iPhone), mais on ne dit plus « Vidéo prête »
// sans réserve : la personne est invitée à vérifier que c'est bien la bonne.
function videoPrete(fichier, duree, origine, lue = true) {
  videoChoisie = fichier;
  const info = document.getElementById('ca-video-info');
  info.style.color = lue ? 'var(--gris)' : 'var(--rouge)';
  const details = `(${duree ? Math.round(duree) + ' s, ' : ''}${enMo(fichier.size)}${origine && origine.size > fichier.size ? T(', allégée depuis ', ', reduced from ') + enMo(origine.size) : ''})`;
  info.textContent = lue ? `✓ ${T('Vidéo prête', 'Video ready')} ${details}.`
    : `${T('Vidéo choisie', 'Video selected')} ${details}. ${T('Ce téléphone n’arrive pas à la lire : vérifiez que c’est bien votre vidéo de présentation.', 'This phone cannot play it: please check it is really your introduction video.')}`;
}
document.getElementById('ca-video').addEventListener('change', async (e) => {
  const info = document.getElementById('ca-video-info');
  const fichier = e.target.files && e.target.files[0];
  const numero = ++numeroVideo;
  videoChoisie = null;
  videoEnPreparation = null;
  cacherJauge('ca-video-jauge');
  montrerApercuVideo(null, '');
  info.style.color = 'var(--rouge)';
  if (!fichier) { info.textContent = ''; return; }
  if (!/^video\//.test(fichier.type || '') && !/\.(mp4|mov|m4v|3gp|webm)$/i.test(fichier.name || '')) { info.textContent = T("Ce fichier n'est pas une vidéo.", 'This file is not a video.'); e.target.value = ''; return; }
  if (fichier.size > VIDEO_MAX_ORIGINAL) {
    info.textContent = T(`Vidéo beaucoup trop lourde (${enMo(fichier.size)}). Filmez 1 minute maximum.`, `Video far too large (${enMo(fichier.size)}). Please film 1 minute maximum.`);
    e.target.value = ''; return;
  }
  info.style.color = 'var(--gris)';
  info.textContent = T('Lecture de la vidéo…', 'Reading the video…');
  const examen = window.examinerVideo ? await window.examinerVideo(fichier) : { duree: null, apercu: null };
  if (numero !== numeroVideo) return;
  const duree = examen.duree || (fichier.size <= 300 * 1048576 ? await dureeVideo(fichier) : null);
  if (numero !== numeroVideo) return;
  if (duree && isFinite(duree) && duree > VIDEO_MAX_SECONDES) {
    info.style.color = 'var(--rouge)';
    info.textContent = T(`Vidéo trop longue (${dureeLisible(duree)}) : 1 minute maximum.`, `Video too long (${dureeLisible(duree)}): 1 minute maximum.`);
    e.target.value = ''; return;
  }
  montrerApercuVideo(examen.apercu, examen.apercu ? T('Votre vidéo : vérifiez que c\'est bien la bonne.', 'Your video: please check it is the right one.') : '');

  const refuserTropLourde = () => {
    info.style.color = 'var(--rouge)';
    info.textContent = T(`Vidéo trop lourde (${enMo(fichier.size)}) et cet appareil ne peut pas l'alléger : 60 Mo maximum. Filmez 1 minute maximum, ou baissez la qualité de la caméra (720p au lieu de 1080p ou 4K).`, `Video too large (${enMo(fichier.size)}) and this device cannot reduce it: 60 MB maximum. Film 1 minute maximum, or lower the camera quality (720p instead of 1080p or 4K).`);
    e.target.value = '';
  };
  info.textContent = '';
  videoEnPreparation = (async () => {
    let allegee = null;
    try {
      if (window.allegerVideo) allegee = await window.allegerVideo(fichier, (pc) => {
        if (numero === numeroVideo) majJauge('ca-video-jauge', pc, T('Préparation de votre vidéo (allègement pour un envoi rapide)…', 'Preparing your video (reducing it for a faster upload)…'));
      }, VIDEO_ALLEGEMENT_RAPIDE);
    } catch (err) {
      allegee = null;
      if (window.signalerErreur) window.signalerErreur('Vidéo non allégée (envoi de l\'originale)', (err && err.message) || String(err), enMo(fichier.size) + ', ' + (fichier.type || 'type inconnu'));
    }
    if (numero !== numeroVideo) return;
    if (allegee && allegee.size <= VIDEO_MAX_OCTETS) { majJauge('ca-video-jauge', 100, T('Vidéo préparée', 'Video ready')); videoPrete(allegee, duree, fichier); }
    else if (fichier.size <= VIDEO_MAX_OCTETS) { cacherJauge('ca-video-jauge'); videoPrete(fichier, duree, null, !!(duree || examen.apercu)); }
    else { cacherJauge('ca-video-jauge'); montrerApercuVideo(null, ''); refuserTropLourde(); }
    videoEnPreparation = null;
  })();
});

// --- Photos : 3 ou 4 minimum selon le parcours, avec aperçu, compteur en direct,
// et gestion individuelle (ajouter/supprimer/remplacer une seule photo sans
// reprendre toute la sélection depuis le début — cahier des charges, étape 5). ---
let photosSelectionnees = [];
let indexPhotoARemplacer = null;

const adressesApercu = new WeakMap();
const adresseApercu = (f) => { if (!adressesApercu.has(f)) adressesApercu.set(f, URL.createObjectURL(f)); return adressesApercu.get(f); };
function rafraichirApercuPhotos() {
  const compteur = document.getElementById('ca-photos-compteur');
  const apercu = document.getElementById('ca-photos-apercu');
  const n = photosSelectionnees.length;
  const min = photosMin();
  const pl = n > 1 ? 's' : '';
  compteur.textContent = n >= min
    ? T(`${n} photo${pl} sélectionnée${pl}.`, `${n} photo${pl} selected.`)
    : T(`${n} photo${pl} sélectionnée${pl} · ${min} minimum requises.`, `${n} photo${pl} selected · ${min} minimum required.`);
  compteur.style.color = n >= min ? 'var(--gris)' : 'var(--rouge)';

  apercu.innerHTML = photosSelectionnees.map((f, i) => `
    <div class="ca-photo-vignette ca-20">
      <img src="${adresseApercu(f)}" class="ca-21" alt="Photo ${i + 1}">
      <button type="button" class="ca-photo-remplacer ca-22" data-index="${i}" title="${T('Remplacer cette photo', 'Replace this photo')}">⇄</button>
      <button type="button" class="ca-photo-suppr ca-23" data-index="${i}" title="${T('Supprimer cette photo', 'Remove this photo')}">✕</button>
    </div>
  `).join('');

  document.getElementById('ca-photos-consigne').classList.toggle('u-hidden', n === 0);
  apercu.querySelectorAll('.ca-photo-vignette img').forEach(img => {
    img.addEventListener('click', () => ouvrirVisionneuse(img.src));
  });
  apercu.querySelectorAll('.ca-photo-suppr').forEach(btn => {
    btn.addEventListener('click', () => {
      photosSelectionnees.splice(Number(btn.dataset.index), 1);
      rafraichirApercuPhotos();
    });
  });
  apercu.querySelectorAll('.ca-photo-remplacer').forEach(btn => {
    btn.addEventListener('click', () => {
      indexPhotoARemplacer = Number(btn.dataset.index);
      document.getElementById('ca-photo-remplacement').click();
    });
  });
}

// Photo en grand, pour vérifier que ce sont bien les bonnes avant d'envoyer.
function ouvrirVisionneuse(adresse) {
  const v = document.getElementById('ca-visionneuse');
  v.querySelector('img').src = adresse;
  v.classList.remove('u-hidden');
  v.querySelector('.visionneuse-fermer').focus();
}
function fermerVisionneuse() { document.getElementById('ca-visionneuse').classList.add('u-hidden'); }
// La visionneuse est créée ici (12/10/2026 : avant, recopiée dans les 4 pages de candidature).
(function creerVisionneuse() {
  const v = document.createElement('div');
  v.id = 'ca-visionneuse'; v.className = 'visionneuse u-hidden';
  v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', T('Photo en grand', 'Full-size photo'));
  v.innerHTML = '<img alt=""><button type="button" class="btn visionneuse-fermer">' + T('✕ Fermer', '✕ Close') + '</button>';
  document.getElementById('form-casting').closest('section').appendChild(v);
})();
document.getElementById('ca-visionneuse').addEventListener('click', fermerVisionneuse);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerVisionneuse(); });

// (12/11/2026) chaque photo est lue et allégée DÈS QU'ELLE EST CHOISIE (preparerPhotosEnvoi, js/app.js) : à l'envoi,
// plus rien à relire sur le téléphone. photosEnPreparation : l'envoi attend la fin de la préparation.
let photosEnPreparation = Promise.resolve();
function preparerPuis(fichiers, ranger) {
  const compteur = document.getElementById('ca-photos-compteur');
  compteur.textContent = T('Préparation des photos…', 'Preparing the photos…');
  const travail = photosEnPreparation.then(() => preparerPhotosEnvoi(fichiers)).then(({ pretes, illisibles, pasPhotos }) => {
    ranger(pretes);
    rafraichirApercuPhotos();
    if (illisibles.length || pasPhotos.length) { compteur.textContent += ' ' + textePhotosIllisibles(illisibles, pasPhotos); compteur.style.color = 'var(--rouge)'; }
  });
  photosEnPreparation = travail.catch(() => {});
}
document.getElementById('ca-photos').addEventListener('change', (e) => {
  const fichiers = Array.from(e.target.files || []);
  e.target.value = '';
  preparerPuis(fichiers, (pretes) => { photosSelectionnees.push(...pretes); });
});

document.getElementById('ca-photo-remplacement').addEventListener('change', (e) => {
  const fichier = e.target.files[0], rang = indexPhotoARemplacer;
  e.target.value = '';
  indexPhotoARemplacer = null;
  if (!fichier || rang === null) return;
  preparerPuis([fichier], (pretes) => { if (pretes[0]) photosSelectionnees[rang] = pretes[0]; });
});

// Liste « Taille » selon le genre (taille minimale, mineurs exemptés) : js/app.js.
function remplirTailleSelonGenre() {
  remplirTailleMinimale('ca', estMineur(), T('Pas de taille minimale pour les candidatures de mineurs.', 'No minimum height for applications from minors.'));
}
document.getElementById('ca-genre').addEventListener('change', remplirTailleSelonGenre);
// Civilité choisie par la candidate (décision de la propriétaire, 07/10/2026) : Madame ou
// Mademoiselle pour une femme ; « Monsieur » d'office pour un homme. Sert aux messages.
function majCivilite() {
  const femme = document.getElementById('ca-genre').value === 'femme';
  document.getElementById('ca-civilite-wrap').style.display = femme ? 'block' : 'none';
  document.getElementById('ca-civilite').required = femme;
}
document.getElementById('ca-genre').addEventListener('change', majCivilite);
majCivilite();
remplirTailleSelonGenre();

// --- Gestion mineur / parent-tuteur ---
// (22/11/2026, minimisation ARTCI) « 18 ans ou plus » ou « moins de 18 ans » : plus de date de naissance ici
function estMineur() {
  return document.getElementById('ca-majorite').value === 'mineur';
}
document.getElementById('ca-majorite').addEventListener('change', () => {
  const blocParent = document.getElementById('ca-bloc-parent');
  const mineur = estMineur();
  blocParent.style.display = mineur ? 'block' : 'none';
  document.getElementById('ca-parent-nom').required = mineur;
  document.getElementById('ca-parent-civilite').required = mineur;
  document.getElementById('ca-parent-telephone-numero').required = mineur;
  document.getElementById('ca-parent-email').required = mineur;
  remplirTailleSelonGenre();
  majConsentement();
});

// Le consentement générique ne suffit pas à prouver qu'un parent a bien
// donné son accord (rien n'empêche un mineur de cocher la case lui-même) —
// on rend donc la case à cocher indisponible tant que le nom du parent/
// tuteur n'a pas été renseigné, et on reformule le texte comme une véritable
// attestation nominative ("je soussigné(e) [nom du parent]...").
function majConsentement() {
  const label = document.getElementById('ca-consentement-label');
  const checkbox = document.getElementById('ca-consentement');
  const lienPolitique = '<a href="politique-confidentialite.html" target="_blank" class="ca-19">' + T('politique de confidentialité', 'privacy policy') + '</a>';
  const mineur = estMineur();
  if (!mineur) {
    label.innerHTML = T(`J'ai pris connaissance de la ${lienPolitique}. *`, `I have read the ${lienPolitique}. *`);
    checkbox.disabled = false;
    return;
  }
  const parentNom = document.getElementById('ca-parent-nom').value.trim();
  const nomCandidat = document.getElementById('ca-nom').value.trim();
  if (!parentNom) {
    label.innerHTML = T('Merci de renseigner ci-dessus le nom du parent ou tuteur légal pour activer ce consentement. *', 'Please enter the name of the parent or legal guardian above to enable this consent. *');
    checkbox.checked = false;
    checkbox.disabled = true;
    return;
  }
  checkbox.disabled = false;
  label.innerHTML = T(
    `Je soussigné(e) <strong>${echapperHtml(parentNom)}</strong>, parent ou tuteur légal${nomCandidat ? ` de <strong>${echapperHtml(nomCandidat)}</strong>` : ''}, certifie autoriser cette candidature et avoir pris connaissance de la ${lienPolitique}. *`,
    `I, the undersigned <strong>${echapperHtml(parentNom)}</strong>, parent or legal guardian${nomCandidat ? ` of <strong>${echapperHtml(nomCandidat)}</strong>` : ''}, certify that I authorise this application and have read the ${lienPolitique}. *`);
}
document.getElementById('ca-parent-nom').addEventListener('input', majConsentement);
document.getElementById('ca-nom').addEventListener('input', majConsentement);

majParcours();
remplirIndicatifs(document.getElementById('ca-indicatif'));
remplirIndicatifs(document.getElementById('ca-parent-indicatif'));

// ---------- Envoi des photos et de la vidéo (12/11/2026 : sorti du formulaire pour pouvoir REPRENDRE un envoi coupé) ----------
// etat : { candidature, projetNom, parcours, photos (déjà prêtes), video, page, photosFaites, dossier, nbPhotosEchouees,
//         videoFaite, lienVideo, agencePrevenue } gardé dans le téléphone (EnvoiFiable, js/app.js) à chaque étape franchie.
async function envoyerMedias(etat) {
  const { candidature, projetNom, mineur } = etat, fichiersPhotos = etat.photos || [], videoChoisie = etat.video, PARCOURS = etat.parcours, msg = document.getElementById('ca-msg');
  document.getElementById('ca-envoi-jauges').classList.remove('u-hidden');
  let nbPhotosEchouees = 0;
  let dossierDrive = null;
  if (etat.photosFaites) { dossierDrive = etat.dossier || null; nbPhotosEchouees = etat.nbPhotosEchouees || 0; }
  else {
    // Jauges et envoi : envoyerPhotosAvecJauges (js/app.js, partagé avec les cours de talons). Depuis le 15/11/2026,
    // le programme Google enregistre LUI-MÊME les liens dans la base (enregistre = true) : même si sa réponse se perd
    // en route, les photos arrivent dans l'Administration (et la base les recherche dans Drive toutes les 15 min).
    document.getElementById('ca-envoi-jauges').classList.remove('u-hidden');
    const boiteJauges = document.getElementById('ca-jauges-photos');
    boiteJauges.textContent = '';
    const idsPhotos = fichiersPhotos.map((f, i) => { boiteJauges.appendChild(creerJauge('ca-jauge-photo-' + (i + 1))); return 'ca-jauge-photo-' + (i + 1); });
    const nomPhoto = (i) => 'Photo ' + (i + 1);
    idsPhotos.forEach((id, i) => majJauge(id, 0, nomPhoto(i) + T(' : en attente…', ': waiting…')));
    majJauge('ca-jauge-video', 0, T('Vidéo : en attente des photos…', 'Video: waiting for the photos…'));
    // (16/11/2026, L-17) d'abord Cloudflare R2 (affichage fiable dans l'Administration) ; ensuite la copie Drive
    // (archive), comme avant. Les jauges des photos arrivées chez Cloudflare restent vertes : la copie Drive de ces
    // photos se fait sans jauge ; une photo qui n'est pas arrivée chez Cloudflare garde sa jauge pour Drive.
    let arriveesR2 = etat.arriveesR2 || [];
    if (!etat.r2Fait) {
      // (relecture du superviseur, 22 h 30) chaque photo arrivée est gardée AUSSITÔT : une reprise ne la renvoie pas
      const suivi = { rangs: arriveesR2, surArrivee: (r) => { etat.arriveesR2 = r.rangs; return EnvoiFiable.garder('candidature', etat); } };
      try { arriveesR2 = (await envoyerPhotosCandidatureR2(candidature.id, fichiersPhotos, idsPhotos, nomPhoto, 'candidatures', suivi)).rangs; }
      catch (e) { arriveesR2 = etat.arriveesR2 || []; }
      Object.assign(etat, { r2Fait: true, arriveesR2 }); await EnvoiFiable.garder('candidature', etat);
    }
    const idsDrive = idsPhotos.map((id, i) => (arriveesR2.includes(i) ? 'ca-copie-drive-' + i : id));  // (jauge absente : rien ne bouge)
    try {
      const { liens, echec, dossier, enregistre, manquantes } = await envoyerPhotosAvecJauges(fichiersPhotos, idsDrive, nomPhoto, {
        nom: candidature.full_name,
        email: candidature.email,
        phone: candidature.phone,
        type: PARCOURS,
        projet: projetNom || '',
        source: 'candidature',
        ref: candidature.id
      });
      // (une photo manque seulement si elle n'est arrivée NI chez Cloudflare NI dans Drive)
      nbPhotosEchouees = Math.min(manquantes, fichiersPhotos.length - arriveesR2.length);
      dossierDrive = dossier || null;
      // (ancien programme Google, sans enregistrement de son côté : la page enregistre elle-même, comme avant ;
      // une photo déjà enregistrée par Google est refusée en double par la base, code 23505, sans souci)
      // (relecture du superviseur, 17/11 02 h 15) si TOUTES les photos sont arrivées chez Cloudflare, elles sont déjà dans
      // le dossier : la page n'y ajoute pas leurs copies Drive. Sinon elle les ajoute toutes (l'Administration cache les
      // copies Drive quand il y a au moins autant de photos Cloudflare : P.photosR2.cacherDrive, js/admin/coque.js) ; un
      // refus « limite de 12 atteinte » (code 42501) n'est pas compté, au plus autant de fois qu'il y a de photos arrivées
      // chez Cloudflare (leur place est prise par elles) ; au-delà, c'est une photo manquante (journal), comme avant.
      const toutesChezCloudflare = arriveesR2.length >= fichiersPhotos.length;
      let refusDusACloudflare = 0;
      if (!echec && !enregistre && !toutesChezCloudflare) {
        for (const lien of liens) {
          const { error: erreurInsertPhoto } = await sb.from('casting_photos').insert({ application_id: candidature.id, url: lien, chemin: null });
          if (erreurInsertPhoto && erreurInsertPhoto.code === '42501' && refusDusACloudflare < arriveesR2.length) { refusDusACloudflare++; continue; }
          if (erreurInsertPhoto && erreurInsertPhoto.code !== '23505') {
            nbPhotosEchouees++;
            sb.from('journal_erreurs').insert({
              message: 'DIAGNOSTIC casting_photos insert: ' + erreurInsertPhoto.message,
              page: window.location.pathname,
              pile: erreurInsertPhoto.code ? ('code=' + erreurInsertPhoto.code + ' details=' + erreurInsertPhoto.details) : null
            }).then(() => {}).catch(() => {});
          }
        }
      }
    } catch (e) {
      // Une coupure réseau ne doit jamais bloquer tout l'envoi (le dossier est déjà
      // enregistré côté Supabase) — on signale juste que les photos n'ont pas pu partir.
      nbPhotosEchouees = fichiersPhotos.length - arriveesR2.length;
      idsPhotos.forEach((id, i) => { if (!arriveesR2.includes(i)) jaugeEnErreur(id, nomPhoto(i) + T(' : non envoyée', ': not sent')); });
    }
    Promise.resolve(journaliserPhotosEchouees('candidature', candidature.id, nbPhotosEchouees)).catch(() => {});
    // (au moins une photo arrivée : l'étape est franchie ; aucune, à cause du réseau : la reprise réessaiera)
    if (nbPhotosEchouees < fichiersPhotos.length) { Object.assign(etat, { photosFaites: true, dossier: dossierDrive, nbPhotosEchouees }); await EnvoiFiable.garder('candidature', etat); }
  }

  // Vidéo de présentation : envoyée APRÈS les photos (elle est plus lourde), dans le
  // même dossier Drive ; son lien est ensuite rattaché à la candidature.
  let lienVideo = null;
  if (etat.videoFaite) lienVideo = etat.lienVideo || null;
  else if (etat.lienVideo) {
    // (vidéo déjà sur Drive, page coupée avant de la rattacher au dossier : on ne fait que la rattacher)
    lienVideo = etat.lienVideo;
    const { error: erreurVideo } = await sb.rpc('ajouter_video_candidature', { p_id: candidature.id, p_url: lienVideo });
    if (!erreurVideo) { etat.videoFaite = true; await EnvoiFiable.garder('candidature', etat); }
  } else {
    afficherMsg(msg, T('Envoi de votre vidéo… Si la connexion est coupée, l’envoi reprendra tout seul.', 'Sending your video… If the connection drops, sending will resume by itself.'), 'ok');
    try {
      lienVideo = await envoyerVideoAvecJauge(URL_SCRIPT_PHOTOS_CASTING, {
        nom: candidature.full_name, email: candidature.email, phone: candidature.phone,
        type: PARCOURS, projet: projetNom || '', dossier: dossierDrive, source: 'candidature', ref: candidature.id
      }, videoChoisie, 'ca-jauge-video');
      if (lienVideo) {
        etat.lienVideo = lienVideo; await EnvoiFiable.garder('candidature', etat);
        const { error: erreurVideo } = await sb.rpc('ajouter_video_candidature', { p_id: candidature.id, p_url: lienVideo });
        // (la vidéo est sur Drive et son lien part dans l'e-mail à l'agence ; on note seulement l'échec de l'ajout au dossier)
        if (erreurVideo && window.signalerErreur) window.signalerErreur('Vidéo non ajoutée au dossier de candidature', erreurVideo.message || String(erreurVideo), lienVideo);
      else { etat.videoFaite = true; await EnvoiFiable.garder('candidature', etat); }
      }
    } catch (e) {
      lienVideo = null;
      jaugeEnErreur('ca-jauge-video', T('Vidéo : non envoyée', 'Video: not sent'));
      if (window.signalerErreur) window.signalerErreur('Vidéo de candidature non envoyée', 'lecture du fichier sur le téléphone : ' + ((e && e.message) || e), (videoChoisie ? (videoChoisie.size / 1048576).toFixed(1) + ' Mo, ' + (videoChoisie.type || 'type inconnu') : ''));
    }

  }

  if (etat.agencePrevenue && !etat.agenceComplete && etat.photosFaites && etat.videoFaite) {
    // (envoi repris : l'agence avait reçu un premier e-mail incomplet ; elle apprend que tout est arrivé)
    envoyerNotificationEmail({ name: candidature.full_name, telephone: candidature.phone, email: candidature.email,
      message: 'Complément de candidature : les photos et la vidéo de ' + candidature.full_name + ' sont maintenant arrivées (envoi repris automatiquement).' + (lienVideo ? '\nVidéo : ' + lienVideo : '') });
    etat.agenceComplete = true; await EnvoiFiable.garder('candidature', etat);
  }
  if (!etat.agencePrevenue) {
    envoyerNotificationEmail({
      name: candidature.full_name,
      telephone: candidature.phone,
      email: candidature.email,
      // (25/11/2026) en clair : « Nouvelle candidature — MA2M Academy : se former et intégrer l'agence · Débutant(e) »
      message: `${titreEmailCandidature(candidature)}${EN ? ' (site en anglais)' : ''}.\nPostule pour : ${PARCOURS === 'projet' ? 'Projet/casting : ' + projetNom : (libelleEmailPorte(candidature) || "Intégrer l'agence") + (candidature.experience_mannequin === 'non' ? ' · Débutant(e)' : ' · Déjà mannequin')}\nVille : ${candidature.city || '-'}${candidature.quartier ? ' · ' + candidature.quartier : ''}\nTaille de vêtements : ${candidature.clothing_size || '-'}\nVidéo : ${lienVideo || 'non reçue'}\nTaille : ${candidature.height_cm || '-'} cm\nMessage : ${candidature.message || '-'}${mineur ? `\n⚠️ MINEUR. Parent ou tuteur : ${candidature.parent_nom || '-'} — ${candidature.parent_telephone || '-'}` : ''}`
    });
    etat.agencePrevenue = true; etat.agenceComplete = !!(etat.photosFaites && etat.videoFaite); await EnvoiFiable.garder('candidature', etat);
  }

  if (window.jouerSon) window.jouerSon('envoi');
  const soucis = [];
  if (nbPhotosEchouees) soucis.push(T(`${nbPhotosEchouees} photo${nbPhotosEchouees > 1 ? 's n\'ont' : ' n\'a'} pas pu être envoyée${nbPhotosEchouees > 1 ? 's' : ''}`, `${nbPhotosEchouees} photo${nbPhotosEchouees > 1 ? 's' : ''} could not be sent`));
  if (!lienVideo) soucis.push(T('votre vidéo n\'a pas pu être envoyée, envoyez-la sur WhatsApp au +225 05 45 65 66 87 en indiquant votre nom', 'your video could not be sent, please send it on WhatsApp to +225 05 45 65 66 87 with your name'));
  const complet = etat.photosFaites && etat.videoFaite;
  etat.essais = (etat.essais || 0) + 1;
  const reprendra = !complet && etat.essais < 3 && etat.fichiersGardes;
  if (reprendra) { soucis.length = 0; soucis.push(T('l’envoi n’est pas terminé (connexion instable ?) : il repartira tout seul quand vous reviendrez sur cette page', 'sending is not finished (unstable connection?): it will resume automatically when you come back to this page')); await EnvoiFiable.garder('candidature', etat); }
  else if (!complet) await EnvoiFiable.oublier('candidature');  // (3 essais : on n'insiste plus, la consigne WhatsApp reste affichée)
  afficherMsg(msg, soucis.length
    ? T(`Candidature envoyée, mais ${soucis.join(' ; ')} (connexion instable ?). Le reste du dossier est bien enregistré.`, `Application sent, but ${soucis.join('; ')} (unstable connection?). The rest of your application has been saved.`)
    : T('Merci ! Votre candidature a bien été envoyée. Notre équipe vous recontactera si votre profil est retenu.', 'Thank you! Your application has been sent. Our team will contact you if your profile is selected.'), 'ok');
  // (25/11/2026, décision de la propriétaire) MA2M Academy : les tarifs ne sont pas sur le site ; une fois le dossier
  // envoyé, la candidate peut consulter la fiche d'inscription (droits d'inscription et frais de formation, en PDF)
  const porteEnvoyee = window.Partage.porteDuMessage(candidature.message);
  // (le bouton est placé juste après le message, pas dedans : afficherMsg compare le texte du message)
  if (porteEnvoyee && (porteEnvoyee.cle === 'academie' || porteEnvoyee.cle === 'equipe') && msg && !document.getElementById('ca-fiche-inscription')) {
    const fiche = document.createElement('a');
    fiche.id = 'ca-fiche-inscription'; fiche.className = 'btn btn--principal ca-fiche-inscription';
    fiche.href = '/assets/documents/MA2M-Academy-Frais-de-formation.pdf'; fiche.target = '_blank'; fiche.rel = 'noopener';
    fiche.textContent = T('Consulter la fiche d’inscription', 'View the registration sheet');
    msg.insertAdjacentElement('afterend', fiche);
  }
  if (complet) {
    await EnvoiFiable.oublier('candidature');
    void EnvoiFiable.prevenir(T('Candidature envoyée ✓', 'Application sent ✓'), T('Merci ! Votre candidature est bien arrivée chez Maître Akesse Model Management.', 'Thank you! Your application has reached Maître Akesse Model Management.'), etat.page);
  }
  // (29/11/2026) pages des rubriques : « Félicitations ! » avec des paillettes (js/candidature-etapes.js)
  // (mineur : retenu ici aussi pour une reprise d'envoi, où le formulaire rouvert est vide)
  document.dispatchEvent(new CustomEvent('ma2m:candidature-envoyee', { detail: { complet, soucis: soucis.length, mineur: !!(candidature && (candidature.parent_telephone || candidature.parent_nom)) } }));
  return complet;
}

// Évite les envois multiples : un visiteur qui tape plusieurs fois sur "Envoyer" ne déclenche l'envoi qu'une seule
// fois (journal du site, 01-02/10/2026 : 4 clics en 2 s). (16/11/2026, audit R-07) le verrou est posé DÈS L'APPUI :
// avant, le bouton n'était grisé qu'après l'attente des photos en préparation, et deux appuis rapides passaient tous
// les deux (deux candidatures, deux envois de photos).
let envoiCandidatureEnCours = false;
document.getElementById('form-casting').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (envoiCandidatureEnCours || document.getElementById('btn-envoyer').disabled) return;
  envoiCandidatureEnCours = true;
  try { await soumettreCandidature(); } finally { envoiCandidatureEnCours = false; }
});
async function soumettreCandidature() {
  EnvoiFiable.demanderNotifications();  // (12/11/2026 : « Candidature envoyée ✓ » si elle passe sur une autre application)
  const msg = document.getElementById('ca-msg');

  const genre = document.getElementById('ca-genre').value;
  const taille = parseInt(document.getElementById('ca-taille').value) || 0;
  const mineur = estMineur();

  let projetNom = '';
  if (PARCOURS === 'projet') {
    const projetSelect = document.getElementById('ca-projet').value;
    projetNom = projetSelect === '__autre__' ? document.getElementById('ca-projet-autre').value.trim() : projetSelect;
    if (!projetNom) {
      afficherMsg(msg, T('Merci de préciser le projet ou casting concerné.', 'Please specify the project or casting concerned.'), 'err');
      return;
    }
  }


  if (document.getElementById('ca-ville').value === 'Abidjan' && document.getElementById('ca-commune').value === 'Abidjan') {
    afficherMsg(msg, T('Merci de préciser votre commune à Abidjan.', 'Please specify your district in Abidjan.'), 'err');
    return;
  }

  await photosEnPreparation;  // (photos encore en préparation : on attend, quelques secondes)
  if (window.CasesCandidature) await window.CasesCandidature.attendre();  // (cases photos des rubriques : js/cases-photos.js)
  const fichiersPhotos = photosSelectionnees;
  const minPhotos = photosMin();
  if (fichiersPhotos.length < minPhotos) {
    afficherMsg(msg, T(`Merci d'ajouter au moins ${minPhotos} photos (${fichiersPhotos.length} sélectionnée${fichiersPhotos.length > 1 ? 's' : ''} pour l'instant).`, `Please add at least ${minPhotos} photos (${fichiersPhotos.length} selected so far).`), 'err');
    return;
  }
  if (videoEnPreparation) {
    afficherMsg(msg, T('Votre vidéo est en cours de préparation, l\'envoi démarre dès qu\'elle est prête…', 'Your video is being prepared, sending will start as soon as it is ready…'), 'ok');
    document.getElementById('btn-envoyer').disabled = true;
    await videoEnPreparation;
    document.getElementById('btn-envoyer').disabled = false;
  }
  if (!videoChoisie) {
    afficherMsg(msg, T('Merci d\'ajouter votre vidéo de présentation (1 minute maximum).', 'Please add your introduction video (1 minute maximum).'), 'err');
    return;
  }
  if (fichiersPhotos.length > 12) {
    afficherMsg(msg, T(`12 photos maximum par candidature (${fichiersPhotos.length} sélectionnées). Retirez-en quelques-unes.`, `12 photos maximum per application (${fichiersPhotos.length} selected). Please remove a few.`), 'err');
    return;
  }

  const btn = document.getElementById('btn-envoyer');
  btn.disabled = true;
  afficherMsg(msg, T('Envoi en cours…', 'Sending…'), 'ok');

  const candidature = {
    full_name: document.getElementById('ca-nom').value.trim(),
    email: document.getElementById('ca-email').value.trim(),
    phone: composerTelephone(document.getElementById('ca-indicatif'), document.getElementById('ca-telephone-numero')),
    city: villeAvecCommune(valeurSelectOuAutre('ca-ville', 'ca-ville-autre'), 'ca-commune', 'ca-commune-autre'),
    mineur: estMineur(),
    genre: genre,
    civilite: genre === 'homme' ? 'Monsieur' : (document.getElementById('ca-civilite').value || null),
    height_cm: taille,
    shoe_size: document.getElementById('ca-pointure').value.trim(),
    weight_kg: parseInt(document.getElementById('ca-poids').value) || null,
    chest_cm: parseInt(document.getElementById('ca-poitrine').value) || null,
    waist_cm: parseInt(document.getElementById('ca-tourtaille').value) || null,
    hips_cm: parseInt(document.getElementById('ca-hanches').value) || null,
    message: messageAvecLien(),
    parent_nom: mineur ? [document.getElementById('ca-parent-civilite').value, document.getElementById('ca-parent-nom').value.trim()].filter(Boolean).join(' ') : null,
    parent_telephone: mineur ? composerTelephone(document.getElementById('ca-parent-indicatif'), document.getElementById('ca-parent-telephone-numero')) : null,
    parent_email: mineur ? (document.getElementById('ca-parent-email').value.trim().toLowerCase() || null) : null,
    type_candidature: PARCOURS,
    projet_nom: PARCOURS === 'projet' ? projetNom : null,
    experience_mannequin: PARCOURS === 'agence' ? document.getElementById('ca-experience').value : 'oui',
    clothing_size: document.getElementById('ca-vetements').value || null
  };

  candidature.id = crypto.randomUUID();

  const { error: erreurInsert } = await insererAvecPatience('casting_applications', candidature,
    (reste) => afficherMsg(msg, texteAttenteEnvoi(reste), 'ok'));

  if (erreurInsert) {
    // (24/11/2026) mineur : coordonnées du parent recopiées des siennes, refusées par la base
    if (erreurInsert.parentIdentique) afficherMsg(msg, T('Les coordonnées du parent (nom, WhatsApp ou e-mail) sont les vôtres : touchez « Changer » sur la ligne « Vous » et écrivez celles de votre parent ou tuteur.', 'The parent’s details (name, WhatsApp or email) are yours: tap “Change” on the “You” line and enter your parent’s or guardian’s details.'), 'err');
    else afficherMsg(msg, T("Erreur lors de l'envoi. Réessayez ou contactez-nous directement.", 'Error while sending. Please try again or contact us directly.'), 'err');
    btn.disabled = false;
    return;
  }

  // (12/11/2026) le dossier est gardé dans le téléphone pendant l'envoi : s'il est coupé, il reprend tout seul
  const etat = { candidature, projetNom, mineur, parcours: PARCOURS, photos: fichiersPhotos, video: videoChoisie, page: location.pathname, photosFaites: false };
  await EnvoiFiable.garder('candidature', etat);
  await EnvoiFiable.seul('candidature', () => envoyerMedias(etat), true);
  document.getElementById('form-casting').reset();
  document.getElementById('ca-bloc-parent').style.display = 'none';
  if (PARCOURS === 'projet') document.getElementById('ca-bloc-projet-autre').style.display = 'none';
  videoChoisie = null;
  numeroVideo++;
  document.getElementById('ca-video-info').textContent = '';
  cacherJauge('ca-video-jauge');
  montrerApercuVideo(null, '');
  photosSelectionnees = [];
  rafraichirApercuPhotos();
  majParcours();
  document.getElementById('ca-photos-compteur').textContent = '';
  document.getElementById('ca-photos-apercu').innerHTML = '';
  document.getElementById('ca-photos-consigne').classList.add('u-hidden');
  document.getElementById('ca-consentement').disabled = false;
  majConsentement();
  btn.disabled = false;
}

// Reprise d'un envoi coupé (12/11/2026) : à l'ouverture de la page, s'il reste des photos ou une vidéo à envoyer
window.MA2M_REPRISE_ICI = 'candidature';
void (async () => {
  const etat = await EnvoiFiable.lire('candidature');
  if (!etat || !etat.candidature) return;
  const msg = document.getElementById('ca-msg'), btn = document.getElementById('btn-envoyer');
  const prenom = String(etat.candidature.full_name || '').trim().split(/\s+/)[0];
  // (pages des rubriques, js/rubriques.js : on montre l'écran du formulaire, pas la couverture)
  const ecran = msg.closest('.pc-ecran');
  if (ecran && ecran.hidden && window.Rubriques) window.Rubriques.montrerId(ecran.id);
  btn.disabled = true;
  afficherMsg(msg, T(`La candidature de ${prenom} n’avait pas fini de s’envoyer : nous terminons l’envoi de ses photos et de sa vidéo…`, `${prenom}'s application had not finished sending: we are finishing sending the photos and video…`), 'ok');
  // (téléphone partagé, ou envoi déjà fait autrement) : « Annuler cet envoi »
  const annuler = document.createElement('button');
  annuler.type = 'button'; annuler.className = 'lien-annuler-envoi'; annuler.textContent = T('Annuler cet envoi', 'Cancel this submission');
  annuler.addEventListener('click', async () => { await EnvoiFiable.oublier('candidature'); location.reload(); });
  msg.appendChild(annuler);
  msg.scrollIntoView({ block: 'center' });
  try { await EnvoiFiable.seul('candidature', () => envoyerMedias(etat), false); } finally { btn.disabled = false; }
})();

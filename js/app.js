// ================== Compatibilité anciens téléphones ==================
// crypto.randomUUID n'existe que depuis iOS 15.4 / Chrome 92 : sur un iPhone plus
// ancien, l'envoi d'une candidature ou d'une sélection recruteur plantait sans
// message (audit du 28 septembre 2026). Équivalent standard (UUID v4) basé sur
// crypto.getRandomValues, disponible partout.
if (window.crypto && typeof window.crypto.randomUUID !== 'function' && typeof window.crypto.getRandomValues === 'function') {
  try {
    window.crypto.randomUUID = function () {
      const o = window.crypto.getRandomValues(new Uint8Array(16));
      o[6] = (o[6] & 0x0f) | 0x40;
      o[8] = (o[8] & 0x3f) | 0x80;
      const hex = Array.prototype.map.call(o, function (b) { return (b + 0x100).toString(16).slice(1); }).join('');
      return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
    };
  } catch (e) {}
}

// ================== Surveillance des erreurs réelles du site ==================
// Déplacée dans js/surveillance.js (chargé tout en haut de chaque page, bien avant
// ce fichier) et élargie aux dysfonctionnements silencieux. Ici, un simple relais
// pour signaler aussi les échecs que le code rattrape sans planter.
function signalerProbleme(categorie, message, detail) {
  if (window.signalerErreur) window.signalerErreur(categorie, message, detail);
}

// Conversion des photos HEIC (iPhone) en JPEG (heic2any, convertirSiHeic) : js/conversion-heic.js,
// chargé juste avant ce fichier (partagé avec l'Administration, 19/10/2026).

// Verrou du défilement (verrouillerDefilement / deverrouillerDefilement) : js/verrou-defilement.js.

// ================== Retour arrière fiable, sur toutes les pages ==================
// Sur mobile/tablette, le bouton "retour" restaure très souvent une page depuis
// le cache du navigateur (bfcache) exactement telle qu'elle était figée en la
// quittant — sans jamais relancer les scripts. Il est arrivé qu'une page reste
// figée dans un état intermédiaire (défilement verrouillé sans possibilité de le
// déverrouiller). On ne force un rechargement complet QUE dans ce cas précis
// (détecté via le verrou de défilement resté actif) — jamais pour un retour
// arrière normal, pour ne pas retélécharger inutilement les photos et données à
// chaque navigation.
window.addEventListener('pageshow', (evenement) => {
  if (evenement.persisted && document.body.style.position === 'fixed') {
    window.location.reload();
  }
});

document.addEventListener('DOMContentLoaded', () => {
  // Animation d'apparition au scroll (fade-in + translation)
  // Observe aussi bien les éléments déjà présents au chargement que ceux
  // ajoutés dynamiquement ensuite (fiches mannequins, actualités… chargées depuis la base).
  const observerReveal = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observerReveal.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  document.querySelectorAll('.reveal').forEach(el => observerReveal.observe(el));

  const observerAjouts = new MutationObserver((mutations) => {
    mutations.forEach(m => {
      m.addedNodes.forEach(node => {
        if (node.nodeType !== 1) return;
        if (node.classList && node.classList.contains('reveal')) observerReveal.observe(node);
        node.querySelectorAll && node.querySelectorAll('.reveal').forEach(el => observerReveal.observe(el));
      });
    });
  });
  observerAjouts.observe(document.body, { childList: true, subtree: true });
});
// Outils partagés avec le serveur (js/partage.js, phase 2, 02/11/2026)
const { deriverNiveauMannequin, niveauNormalise, libelleNiveauPublic, enPieds, enPouces, enLivres, pointureUS, TRADUCTIONS_EN, enAnglais, cleProjet, anneesDe, memeProjet, TYPES_EXPERIENCE_AGENDA, estDoublonDe, fusionnerExperiences, photosAffichees, experiencesDepuisParcours, urlHttpSure, rognerBlancs, empreinteTexte } = window.Partage || {};
// (11/11/2026, journal : « Cannot destructure … of window.Partage », un iPhone sur /services) si js/partage.js n'a pas
// pu être chargé (coupure réseau), le reste du site (menu, apparitions, formulaires) fonctionne quand même ; le
// journal garde la trace du fichier manquant.
if (!window.Partage) console.error('[MA2M] js/partage.js non chargé : outils partagés indisponibles sur cette page');


// Sécurité : neutralise tout HTML dans un texte avant de l'insérer dans la page
// (protège contre les injections XSS via un nom, un titre, un commentaire...)
// Neutralise un texte avant de l'insérer dans le HTML — protège aussi bien le contenu
// texte que les attributs (src="...", alt="...", data-chemin="...", etc.), en échappant
// systématiquement les caractères qui pourraient casser la structure de la page.
// Noms courts des mois (11/11/2026 ; partagés : billets des Convocations, Accueil de l'Administration,
// application des mannequins). moisCourt('2026-11-15') → « Nov. » ; en capitales : .toUpperCase()
const MA2M_MOIS_COURTS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
function moisCourtDe(iso) { return MA2M_MOIS_COURTS[Number(String(iso).slice(5, 7)) - 1] || ''; }
// Texte espacé lettre par lettre sur une toile (« C O M P C A R D », libellés) : marche dans tous les
// navigateurs (compcard et CV, 11/11/2026). espacePx : l'espace entre deux lettres, en pixels.
function texteEspaceToile(ctx, texte, x, y, espacePx, aligne) {
  const lettres = String(texte).split('');
  const largeur = lettres.reduce((t, c) => t + ctx.measureText(c).width, 0) + espacePx * (lettres.length - 1);
  let xx = aligne === 'right' ? x - largeur : aligne === 'center' ? x - largeur / 2 : x;
  const avant = ctx.textAlign; ctx.textAlign = 'left';
  lettres.forEach((c) => { ctx.fillText(c, xx, y); xx += ctx.measureText(c).width + espacePx; });
  ctx.textAlign = avant;
}
// Aperçu léger d'une toile (compcard, CV ; 11/11/2026) : une copie réduite à 1200 px de large, pour ne pas garder
// en mémoire une image de 15 millions de pixels sur les petits téléphones (les fichiers PDF / image restent nets).
function apercuLeger(toile, largeur) {
  const l = Math.min(largeur || 1200, toile.width), h = Math.round(toile.height * l / toile.width);
  const c = document.createElement('canvas'); c.width = l; c.height = h;
  c.getContext('2d').drawImage(toile, 0, 0, l, h);
  return c.toDataURL('image/jpeg', 0.85);
}
function echapperHtml(texte) {
  if (texte === null || texte === undefined) return '';
  return String(texte)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Niveau des mannequins (décision de la propriétaire, 06/10/2026) : DEUX niveaux seulement,
// « New Face » et « Professionnel » (le mot « Amateur » n'est plus utilisé ; une ancienne
// valeur « Amateur » compte comme New Face). Sur le site public, la compcard et le CV,
// « Professionnel » s'affiche « Main Board », comme dans les grandes agences.
// Règle d'ancienneté : de 0 à 2 ans → New Face ; plus de 2 ans → Professionnel.
// Niveau à utiliser pour un profil : la valeur enregistrée (Amateur → New Face), sinon la
// règle d'ancienneté.
// Années couvertes par les expériences saisies (de la plus ancienne année à aujourd'hui).
function anneesDepuisPremiereExperience(experiences) {
  const annees = (experiences || []).map(function (e) { const m = String((e && e.annee) || '').match(/(19|20)\d{2}/); return m ? parseInt(m[0], 10) : NaN; })
    .filter(function (a) { return !isNaN(a) && a <= new Date().getFullYear(); });
  return annees.length ? new Date().getFullYear() - Math.min.apply(null, annees) : 0;
}
// Contrôle en coulisses : « Professionnel » coché n'est gardé que si le parcours le justifie
// (plus de 2 ans entre la première expérience et aujourd'hui, ou ancienneté déjà déclarée
// de plus de 2 ans) ; sinon la mannequin reste New Face, même avec dix expériences la même
// année.
function niveauControle(choix, experiences, anneesExperience) {
  if (choix !== 'Professionnel') return 'New Face';
  const annees = Math.max(anneesDepuisPremiereExperience(experiences), parseInt(anneesExperience, 10) || 0);
  return annees > 2 ? 'Professionnel' : 'New Face';
}

// ================== CV mannequin ("Model CV") ==================
// Gabarit de l'aperçu personnel du mannequin (espace-mannequin.html)
// (l'ancien tableau de bord, démoli le 23/10/2026, s'en servait aussi) — un seul endroit
// à maintenir. construireHtmlCv() prend un objet de données simple
// (pas de dépendance à un état global) et renvoie le HTML à placer à l'intérieur
// d'un conteneur ayant la classe .cv-sheet (styles définis localement dans
// chaque page, qui ont chacune leur propre système de variables CSS).
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function formaterPeriode(valeur) {
  if (!valeur) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valeur);
  if (m) { const mois = MOIS_FR[parseInt(m[2], 10) - 1]; return mois ? (parseInt(m[3], 10) + ' ' + mois + ' ' + m[1]) : valeur; }
  const m2 = /^(\d{4})-(\d{2})$/.exec(valeur);
  if (m2) { const mois = MOIS_FR[parseInt(m2[2], 10) - 1]; return mois ? (mois.charAt(0).toUpperCase() + mois.slice(1) + ' ' + m2[1]) : valeur; }
  return valeur;
}

const MCV_ICONS = {
  user: '<circle cx="9" cy="6.2" r="3"/><path d="M3.2 16c.6-3.3 3-5.2 5.8-5.2s5.2 1.9 5.8 5.2"/>',
  body: '<rect x="3.2" y="1.8" width="11.6" height="14.4" rx="1.6"/><path d="M5.7 5.4h1.9M5.4 8.4h2.5M5.7 11.4h1.9M5.4 14h2.5"/>',
  grad: '<path d="M1.5 7 9 3.5 16.5 7 9 10.5 1.5 7Z"/><path d="M5 8.6v3.4c0 1 1.8 2 4 2s4-1 4-2V8.6"/><path d="M16.5 7v4.5"/>',
  star: '<path d="M9 2 11.1 6.5 16 7.2 12.5 10.6 13.3 15.5 9 13.2 4.7 15.5 5.5 10.6 2 7.2 6.9 6.5 9 2Z"/>',
  medal: '<circle cx="9" cy="11.3" r="4.1"/><path d="M6.6 7 4.3 2.2M11.4 7 13.7 2.2"/><path d="M7.2 11.3 8.4 12.6 11 9.9"/>',
  image: '<rect x="1.7" y="3" width="14.6" height="12" rx="1"/><circle cx="6" cy="7.3" r="1.3"/><path d="M2 13.5l4-4 3 3 2.6-2.6L16.3 13"/>',
  calendar: '<rect x="2" y="3.3" width="14" height="12.2" rx="1"/><path d="M2 7h14M5.5 1.8v3M12.5 1.8v3"/>',
  pin: '<path d="M9 16.3S3.8 11 3.8 7.1a5.2 5.2 0 0 1 10.4 0C14.2 11 9 16.3 9 16.3Z"/><circle cx="9" cy="7.1" r="1.9"/>',
  globe: '<circle cx="9" cy="9" r="7"/><path d="M2 9h14M9 2c2.2 2 2.2 12 0 14M9 2c-2.2 2-2.2 12 0 14"/>',
  home: '<path d="M2.5 8.2 9 2.7l6.5 5.5"/><path d="M4 7v8h10V7"/><path d="M7.3 15V10.7h3.4V15"/>',
  phone: '<path d="M5.8 2.3 7.4 2.3 8.4 5.3 6.6 6.7C7.4 8.7 8.9 10.2 10.9 11l1.4-1.8 3 1v1.6c0 1-.8 1.8-1.8 1.6C9.2 12.6 5.9 9.3 5.1 5 4.9 4 5 3.3 5.8 2.3Z"/>',
  insta: '<rect x="2" y="2" width="14" height="14" rx="4"/><circle cx="9" cy="9" r="3.4"/><circle cx="13.2" cy="4.8" r=".9"/>',
  link: '<path d="M7.5 10.5 10.5 7.5"/><path d="M8.6 5.5 10 4a2.9 2.9 0 0 1 4.1 4.1l-1.5 1.5"/><path d="M9.4 12.5 8 14a2.9 2.9 0 0 1-4.1-4.1l1.5-1.5"/>',
  mail: '<rect x="2" y="4" width="14" height="10" rx="1.5"/><path d="M2.5 4.8 9 9.8l6.5-5"/>',
};
function mcvIcon(name, size) {
  size = size || 18;
  return '<svg viewBox="0 0 18 18" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + (MCV_ICONS[name] || '') + '</svg>';
}

const LIBELLES_COMPETENCES = {
  runway: 'Défilé', pose: 'Pose photographique', editorial: 'Éditorial', campagne: 'Campagne de mode',
  fitting: 'Essayage', presentation: 'Présentation de collection', expression: 'Expression corporelle',
  equipe: 'Travail en équipe', discipline: 'Discipline professionnelle'
};
const ORDRE_COMPETENCES = ['runway', 'pose', 'editorial', 'campagne', 'fitting', 'presentation', 'expression', 'equipe', 'discipline'];
const ORDRE_CATEGORIES_PROJETS = ['Défilés', 'Campagnes & Éditoriaux', 'Shootings', 'Autres expériences'];
function categoriserProjet(type) {
  if (type === 'Défilé') return 'Défilés';
  if (['Campagne', 'Publicité', 'Éditorial', 'Lookbook'].indexOf(type) !== -1) return 'Campagnes & Éditoriaux';
  if (type === 'Shooting') return 'Shootings';
  return 'Autres expériences';
}
function groupExperiences(experiences) {
  const groupes = ORDRE_CATEGORIES_PROJETS.map(function (label) { return { label: label, items: [] }; });
  (experiences || []).forEach(function (e) {
    const cat = categoriserProjet(e.type);
    const groupe = groupes.find(function (g) { return g.label === cat; });
    const meta = [e.lieu, formaterPeriode(e.annee)].filter(Boolean).filter(function (x) { return x !== '—'; });
    groupe.items.push((e.nom || 'Expérience') + (meta.length ? ' (' + meta.join(', ') + ')' : ''));
  });
  return groupes.filter(function (g) { return g.items.length; });
}

// Remplissage automatique des cases photo du CV et de la compcard (demande de la
// propriétaire, 28 septembre 2026) : tant qu'un mannequin n'a pas choisi de photo
// pour une case, elle est remplie avec ses photos du Book plutôt que laissée vide.
// Son propre choix reste toujours prioritaire, et rien n'est enregistré en base :
// dès qu'il choisit, c'est son choix qui s'affiche.
// choisies : tableau d'URL (ou null) par case ; reserve : URL du Book par ordre de
// préférence. Une même photo n'apparaît jamais deux fois tant qu'il en reste d'autres.
function completerEmplacementsPhotos(choisies, reserve, nb) {
  const res = [];
  for (let i = 0; i < nb; i++) res.push((choisies || [])[i] || null);
  const prises = new Set(res.filter(Boolean));
  const dispo = [];
  (reserve || []).forEach(function (u) { if (u && !prises.has(u) && dispo.indexOf(u) === -1) dispo.push(u); });
  for (let i = 0; i < nb; i++) if (!res[i] && dispo.length) res[i] = dispo.shift();
  return res;
}
// Photo principale du CV + 5 photos du portfolio, complétées automatiquement.
// d.photosBook : URL des photos du Book, photo de profil en premier.
function photosCvCompletees(d) {
  const book = (d.photosBook || []).filter(Boolean);
  const hero = d.photoCvUrl || book[0] || '';
  const reserve = book.filter(function (u) { return u !== hero; }).concat(hero ? [hero] : []);
  return { hero: hero, compcard: completerEmplacementsPhotos(d.compcardPhotos, reserve, 5) };
}

// « Poitrine / taille / hanches » du CV (HTML et image) ; mesures incohérentes
// (js/tailles.js) : non affichées (« — »), comme sur la fiche publique.
function texteMensurationsCv(p, sexe) {
  if (typeof ma2mMesuresAReprendre === 'function' && ma2mMesuresAReprendre({ category: sexe, chest_cm: p.poitrine, waist_cm: p.tourTaille, hips_cm: p.hanches })) return '—';
  return [p.poitrine, p.tourTaille, p.hanches || p.entrejambe].some(Boolean) ? [p.poitrine || '–', p.tourTaille || '–', p.hanches || p.entrejambe || '–'].join(' / ') : '—';
}

// d = { nomComplet, dateNaissance, villeNaissance, lieuNaissance, nationalite, ville,
//   quartier, citation, bio, instagram, niveauMannequin, mannequinId, photoCvUrl,
//   compcardPhotos: [url|null, ...] (jusqu'à 5), photosBook: [url, ...] (complète les
//   cases vides, voir photosCvCompletees), physique: {...}, formation: {...},
//   competences: {...}, experiences: [{ type, nom, lieu, annee }, ...] }
// Renvoie le HTML à placer à l'intérieur d'un conteneur .cv-sheet — n'inclut pas
// le conteneur lui-même ni les boutons d'action (fermer/imprimer), propres à
// chaque page.
function construireHtmlCv(d) {
  const p = d.physique || {}, f = d.formation || {};
  const groups = groupExperiences(d.experiences);
  const photosAuto = photosCvCompletees(d);
  const heroPhoto = photosAuto.hero ? '<img src="' + photosAuto.hero + '" alt="Photo">' : '';
  const handle = d.instagram ? String(d.instagram).replace(/^@/, '') : '';
  const lienFichePublique = 'https://www.maitreakessemodelmanagement.com/mannequin.html?id=' + encodeURIComponent(d.mannequinId || '');
  const compcardPhotosCv = [0, 1, 2, 3, 4].map(function (i) {
    const url = photosAuto.compcard[i];
    return url ? '<img src="' + url + '" alt="Compcard ' + (i + 1) + '">' : '<div></div>';
  }).join('');
  return (
    '<div class="private-note">Document privé, visible uniquement par ' + echapperHtml((d.nomComplet || '').split(' ')[0] || 'le mannequin') + ' et l’administrateur MA2M</div>' +
    '<div class="mcv-wrap"><aside class="mcv-side">' +
      '<div class="mcv-photo">' + heroPhoto + mcvIcon('user', 48) + '<div class="mcv-photo-logo"><img src="/assets/logo-header.png" alt="Maître Akesse Model Management"></div></div>' +
      '<div class="mcv-tagline">Former · Révéler · Valoriser</div>' +
      '<div class="mcv-name"><span class="mcv-nom">' + echapperHtml(d.nomComplet || '') + '</span></div>' +
      '<div class="mcv-divider"></div>' +
      '<ul class="mcv-info-list">' +
        '<li>' + mcvIcon('calendar') + '<div><span class="k">Date de naissance</span><span class="v">' + formaterPeriode(d.dateNaissance) + '</span></div></li>' +
        '<li>' + mcvIcon('pin') + '<div><span class="k">Lieu de naissance</span><span class="v">' + echapperHtml([d.villeNaissance, d.lieuNaissance].filter(Boolean).join(', ') || '—') + '</span></div></li>' +
        '<li>' + mcvIcon('globe') + '<div><span class="k">Nationalité</span><span class="v">' + echapperHtml(d.nationalite || '—') + '</span></div></li>' +
        '<li>' + mcvIcon('home') + '<div><span class="k">Ville de résidence</span><span class="v">' + echapperHtml([d.ville, d.quartier].filter(Boolean).join(', ') || '—') + '</span></div></li>' +
        '<li>' + mcvIcon('phone') + '<div><span class="k">Contact agence</span><span class="v">' + [MA2M_TELEPHONES[0], MA2M_TELEPHONES.slice(1).join(' / '), MA2M_EMAIL].join('<br>') + '</span></div></li>' +
      '</ul>' +
      '<div class="mcv-cat"><span class="lbl">Catégorie</span><span class="val">' + echapperHtml(d.niveauMannequin ? libelleNiveauPublic(d.niveauMannequin) : '') + '</span></div>' +
      (d.citation ? '<blockquote class="mcv-quote">« ' + echapperHtml(d.citation) + ' »</blockquote>' : '') +
      '<div class="mcv-agency"><img src="/assets/logo-header.png" alt="Maître Akesse Model Management"></div>' +
    '</aside><div class="mcv-right"><div class="mcv-main"><div class="mcv-topline">Model CV</div>' +
      '<section class="mcv-sec mcv-sec-subtile"><h4>' + mcvIcon('user') + ' Profil</h4><p class="mcv-profile-text">' + echapperHtml(d.bio || 'Profil à compléter.') + '</p></section>' +
      '<section class="mcv-sec"><h4>' + mcvIcon('body') + ' Informations physiques</h4><div class="mcv-two-col">' +
        '<ul class="mcv-kv"><li><span>Taille</span><b>' + (p.taille ? p.taille + ' cm' : '—') + '</b></li><li><span>Poids</span><b>' + (p.poids ? p.poids + ' kg' : '—') + '</b></li>' +
        '<li><span>Mensurations</span><b>' + echapperHtml(texteMensurationsCv(p, d.sexe)) + '</b></li>' +
        '<li><span>Pointure</span><b>' + (p.pointure || '—') + '</b></li></ul>' +
        '<ul class="mcv-kv"><li><span>Taille vêtements</span><b>' + echapperHtml(p.tailleVet || '—') + '</b></li><li><span>Couleur des yeux</span><b>' + (p.yeux || '—') + '</b></li>' +
        '<li><span>Couleur des cheveux</span><b>' + (p.cheveux || '—') + '</b></li><li><span>Carnation</span><b>' + (p.carnation || '—') + '</b></li></ul>' +
      '</div></section>' +
      '<section class="mcv-sec"><h4>' + mcvIcon('grad') + ' Formation</h4><ul class="mcv-kv">' +
        '<li><span>Niveau d’étude</span><b>' + (f.niveau || '—') + '</b></li><li><span>Établissement</span><b>' + (f.etablissement || '—') + '</b></li>' +
        '<li><span>Formation particulière</span><b>' + (f.particuliere || 'Aucune') + '</b></li><li><span>Formation mannequin</span><b>' + (f.mannequin || '—') + '</b></li></ul></section>' +
      '<section class="mcv-sec"><h4>' + mcvIcon('star') + ' Expérience professionnelle</h4>' +
        (groups.length ? groups.map(function (g) { return '<div class="mcv-expgroup"><div class="gh">' + g.label + '</div><ul>' + g.items.map(function (i) { return '<li>' + echapperHtml(i) + '</li>'; }).join('') + '</ul></div>'; }).join('')
          : '<p class="p20-11">Aucune expérience renseignée pour le moment.</p>') + '</section>' +
      '<section class="mcv-sec"><div class="mcv-bottom-row"><div><h4>' + mcvIcon('medal') + ' Compétences mannequin</h4><div class="mcv-skills">' +
        ORDRE_COMPETENCES.map(function (cle) { const pct = (((d.competences || {})[cle] || 3) / 5) * 100; return '<div class="mcv-skill-row"><span class="lbl">' + LIBELLES_COMPETENCES[cle] + '</span><div class="mcv-skill-bar"><i data-largeur="' + pct + '"></i></div></div>'; }).join('') +
        '</div></div><div><h4>' + mcvIcon('image') + ' Portfolio</h4><div class="mcv-portfolio">' +
        '<div class="mcv-portfolio-photos">' + compcardPhotosCv + '</div>' +
        (handle ? '<div class="soc">' + mcvIcon('insta', 15) + ' @' + echapperHtml(handle) + '</div>' : '') +
        '<div class="soc">' + mcvIcon('link', 15) + ' <a href="' + lienFichePublique + '" target="_blank" rel="noopener" class="p20-6">Voir la fiche publique</a></div>' +
        '<div class="mcv-qr"><img src="https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&color=241a12&bgcolor=ffffff&data=' + encodeURIComponent(lienFichePublique) + '" alt="QR code vers la fiche publique" width="260" height="260"><span>Scannez pour ouvrir la fiche</span></div>' +
        '</div></div></div></section>' +
    '</div></div></div>'
  );
}

// ================== Champs mensurations/apparence en listes déroulantes ==================
// Mensurations en listes déroulantes plutôt qu'en saisie libre : évite les fautes
// de frappe (ex. "17O" au lieu de "170") et les valeurs invraisemblables — déjà en
// production sur espace-mannequin-ancien.html, repris ici pour espace-mannequin.html
// (l'ancien Premium 20, devenu la page définitive) sans dupliquer une 3e fois cette
// même logique.
function remplirSelectNombres(id, min, max, pas, suffixe) {
  const champ = document.getElementById(id);
  if (!champ) return;
  if (champ.hasAttribute('data-rempli') && champ.options.length > 1) return;  // (phase 2 : déjà écrite par le serveur)
  champ.appendChild(new Option('—', ''));
  for (let v = min; v <= max; v += pas) {
    champ.appendChild(new Option(v + (suffixe || ''), v));
  }
}

// Lien cliquable seulement pour une vraie adresse web (http/https) : bloque les liens piégés
// du type « javascript:… » ou « data:… ». Partagé le 11/10/2026 (Actualités, fiche mannequin).


// Liste « Taille » des formulaires (candidature et inscription) : elle commence à la taille
// minimale requise selon le genre (175 cm femmes, 185 cm hommes) — impossible de choisir en
// dessous. Mineurs exemptés : liste complète (140 cm et plus). prefixe : 'ca' ou 'ins' (ids
// <prefixe>-genre, -taille, -taille-indication) ; texteMineur : phrase affichée pour un mineur.
// Partagé le 12/10/2026 (avant, recopié dans les deux formulaires).
function remplirTailleMinimale(prefixe, mineur, texteMineur) {
  const genre = document.getElementById(prefixe + '-genre').value;
  const indication = document.getElementById(prefixe + '-taille-indication');
  const champ = document.getElementById(prefixe + '-taille');
  const valeurActuelle = champ.value;
  const min = mineur ? 140 : (genre === 'homme' ? 185 : (genre === 'femme' ? 175 : 140));

  champ.innerHTML = '';
  champ.appendChild(new Option('—', ''));
  for (let v = min; v <= 210; v++) champ.appendChild(new Option(v + ' cm', v));
  if ([...champ.options].some(o => o.value === valeurActuelle)) champ.value = valeurActuelle;

  if (mineur) { indication.textContent = texteMineur; }
  else if (genre === 'homme') { indication.textContent = T('Taille minimale requise : 185 cm', 'Minimum height required: 185 cm'); }
  else if (genre === 'femme') { indication.textContent = T('Taille minimale requise : 175 cm', 'Minimum height required: 175 cm'); }
  else { indication.textContent = ''; }
}

// Réponse refusée d'un accès protégé (connexion de l'Espace et du tableau de bord, code de
// validation) : message à afficher, ou '' si l'accès est accordé. refus : début de la phrase
// d'erreur (« E-mail ou mot de passe incorrect », « Code de validation incorrect »…).
// Partagé le 12/10/2026 (avant, recopié trois fois).
function messageAccesRefuse(reponse, resultat, refus) {
  // (pages anglaises : même message en anglais, T() plus bas — 19/10/2026)
  if (reponse.status === 429) {
    const h = Math.ceil(resultat.minutesRestantes / 60);
    return resultat.dejaBloque
      ? T(`Accès temporairement bloqué. Revenez dans ${resultat.minutesRestantes} min.`, `Access temporarily blocked. Please come back in ${resultat.minutesRestantes} min.`)
      : T(`Trop de tentatives. Accès bloqué. Revenez dans ${h >= 1 ? h + ' heure' + (h > 1 ? 's' : '') : resultat.minutesRestantes + ' min'}.`,
        `Too many attempts. Access blocked. Please come back in ${h >= 1 ? h + ' hour' + (h > 1 ? 's' : '') : resultat.minutesRestantes + ' min'}.`);
  }
  if (reponse.ok) return '';
  const reste = resultat.essaisRestants;
  return reste === 2 ? refus + T('. Attention : il vous reste 2 tentatives.', '. Warning: you have 2 attempts left.')
    : reste === 1 ? refus + T('. Il vous reste 1 tentative.', '. You have 1 attempt left.')
    : refus + '.';
}

// Lien de « mot de passe oublié » (Supabase ajoute type=recovery à l'adresse) : Espace
// mannequin et tableau de bord. Partagé le 11/10/2026.
function urlIndiqueRecuperationMdp() {
  return /type=recovery/.test(window.location.hash + window.location.search);
}

// Adresse e-mail acceptée (même règle que api/_commun.js ; SonarCloud S8786, 26/10/2026)
const EMAIL_VALIDE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

// Langue de la page et petit traducteur partagés (11/10/2026) : T('texte français',
// 'English text') renvoie le texte de la langue de la page (<html lang="en"> = anglais).
const EN = document.documentElement.lang === 'en';
function T(fr, en) { return EN ? en : fr; }

// Liste déroulante remplie depuis une liste, avec « Autre » à la fin (« Other » sur le site
// anglais). Partagée le 11/10/2026 (avant : recopiée dans 5 pages).
function remplirSelectListe(id, liste) {
  const champ = document.getElementById(id);
  if (!champ) return;
  if (champ.hasAttribute('data-rempli') && champ.options.length > 1) return;  // (phase 2 : déjà écrite par le serveur)
  champ.appendChild(new Option('—', ''));
  liste.forEach(v => champ.appendChild(new Option(v, v)));
  champ.appendChild(new Option(T('Autre', 'Other'), 'Autre'));
}
// Bascule l'affichage du champ "Autre" (texte libre) selon que le select est sur
// l'option "Autre" ou non — utilisé par tous les selects qui acceptent une valeur
// hors liste (ville, carnation, yeux, cheveux, taille de vêtements...).
function configurerSelectAvecAutre(idSelect, idAutre) {
  const select = document.getElementById(idSelect);
  const autre = document.getElementById(idAutre);
  if (!select || !autre) return;
  select.addEventListener('change', () => {
    autre.style.display = select.value === 'Autre' ? 'block' : 'none';
    if (select.value !== 'Autre') autre.value = '';
  });
}
function valeurSelectOuAutre(idSelect, idAutre) {
  const select = document.getElementById(idSelect);
  const autre = document.getElementById(idAutre);
  if (!select) return '';
  if (select.value === 'Autre') return ((autre && autre.value) || '').trim();
  return select.value;
}
function definirSelectOuAutre(idSelect, idAutre, valeur) {
  const select = document.getElementById(idSelect);
  const autre = document.getElementById(idAutre);
  if (!select) return;
  const options = Array.from(select.options).map(o => o.value);
  if (valeur && options.includes(valeur)) {
    select.value = valeur;
    if (autre) { autre.style.display = 'none'; autre.value = ''; }
  } else if (valeur) {
    select.value = 'Autre';
    if (autre) { autre.style.display = 'block'; autre.value = valeur; }
  } else {
    select.value = '';
    if (autre) { autre.style.display = 'none'; autre.value = ''; }
  }
}

// ================== Fiche Compcard (PDF/JPEG) ==================
// Générateur partagé entre la fiche publique (mannequin.html) et l'espace mannequin
// (téléchargement personnel) : un seul rendu, jamais deux générateurs qui pourraient
// diverger silencieusement l'un de l'autre.

// Charge une photo à sa pleine résolution d'origine (jamais réduite ici) : la netteté
// finale dépend uniquement de la qualité de la photo importée, jamais d'une compression
// ajoutée par le générateur de fiche.
//
// On télécharge d'abord la photo nous-mêmes (fetch) puis on la relit depuis une URL
// locale (blob:) plutôt que de charger l'image directement depuis le nom de domaine de
// Supabase avec crossOrigin="anonymous" : cette dernière méthode dépend d'un en-tête CORS
// correctement présent sur CHAQUE réponse, et échouait silencieusement (canvas "entaché")
// pour certaines photos — d'où des fiches Compcard où seules une ou deux photos
// apparaissaient sans message d'erreur. Le passage par fetch+blob évite ce problème
// d'origine croisée.
// Journal du 07/10/2026 : une photo pourtant intacte (2069 × 3000) était parfois
// « illisible » à la création de la compcard / du CV (réception coupée sur une connexion
// faible), et le dessin de très grandes photos figeait les téléphones Android plusieurs
// secondes. Désormais : deuxième essai sans cache si la photo ne se décode pas, et photo
// réduite à 3000 px de côté au plus (24/10/2026 : 2000 px avant ; une case de compcard A4 à
// 400 ppp fait jusqu'à ~1700 px : marge pour une impression nette, sans figer les téléphones).
const COTE_MAX_FICHE = 3000;
// Petites cases (grille de la compcard, photo et portfolio du CV, 70 mm au plus) : 1600 px
// suffisent (≈ 1100 px à 400 ppp, plus la marge du recadrage) — bien moins de mémoire pour les
// téléphones, qui décodent toutes les photos en même temps.
const COTE_PETITE_CASE = 1600;
async function telechargerImage(url, cache) {
  try {
    // (par le relais de la même adresse que la page : js/photos.js)
    const source = typeof urlPhotoMemeOrigine === 'function' ? urlPhotoMemeOrigine(url) : url;
    const reponse = await fetch(source, cache ? { cache: cache } : undefined);
    if (!reponse.ok) return null; // déjà signalé par la surveillance des requêtes
    const blob = await reponse.blob();
    return blob && blob.size ? blob : null;
  } catch (e) {
    return null; // idem (réseau injoignable)
  }
}
function decoderImage(blob, coteMax) {
  const urlLocale = URL.createObjectURL(blob);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const echelle = Math.min(1, (coteMax || COTE_MAX_FICHE) / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * echelle);
        canvas.height = Math.round(img.height * echelle);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ canvas, largeur: canvas.width, hauteur: canvas.height, coteOrigine: Math.max(img.width, img.height) });
      } catch (e) {
        resolve(null);
      } finally {
        URL.revokeObjectURL(urlLocale);
      }
    };
    img.onerror = () => { URL.revokeObjectURL(urlLocale); resolve(false); };
    img.src = urlLocale;
  });
}
// Photo trop petite pour une fiche nette (24/10/2026, demande de la propriétaire) : moins de
// 300 points par pouce une fois imprimée à la taille de sa case (photo passée par WhatsApp,
// capture d'écran…). cases : [{ image, url, coteMm }] ; une même photo placée deux fois
// (photo principale ET portfolio du CV) ne compte qu'une fois.
const PPP_FICHE_NETTE = 300;
function photosTropPetites(cases) {
  const faibles = new Set();
  cases.forEach(function (c) {
    if (c.image && c.image.coteOrigine && c.image.coteOrigine < c.coteMm / 25.4 * PPP_FICHE_NETTE) faibles.add(c.url);
  });
  return faibles.size;
}
// Message à montrer après la création d'un CV ou d'une compcard (canvas.photosFaibles), ou ''.
function messagePhotosFaibles(canvas, en) {
  const n = canvas && canvas.photosFaibles;
  if (!n) return '';
  return en
    ? n + ' photo(s) are low quality: the file may look blurry. For a sharp card, upload the original photos (from the phone gallery, or on WhatsApp as HD / as a document).'
    : n + ' photo(s) de faible qualité : le fichier peut paraître flou. Pour une fiche nette, envoyez les photos originales (depuis la galerie du téléphone, ou sur WhatsApp en « HD » / « en document »).';
}
async function chargerImageHauteRes(url, coteMax) {
  let blob = await telechargerImage(url);
  if (!blob) return null;
  let resultat = await decoderImage(blob, coteMax);
  if (resultat === false) {
    blob = await telechargerImage(url, 'reload');
    resultat = blob ? await decoderImage(blob, coteMax) : null;
    if (resultat === false) signalerProbleme('Photo illisible pour la fiche/CV', url);
  }
  return resultat || null;
}

// Charge une image du site (même origine, ex. le logo), sans filigrane.
function chargerImageLocale(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d').drawImage(img, 0, 0);
      resolve({ canvas, largeur: canvas.width, hauteur: canvas.height });
    };
    img.onerror = () => { signalerProbleme('Image du site non chargée', url); resolve(null); };
    img.src = url;
  });
}

// Icônes de réseaux sociaux, dessinées en vectoriel (jamais en emoji, dont le rendu est
// flou et incohérent d'un système à l'autre une fois agrandi).
function dessinerIconeReseau(ctx, cle, cx, cy, taille, couleurGlyphe) {
  ctx.save();
  ctx.strokeStyle = couleurGlyphe;
  ctx.fillStyle = couleurGlyphe;
  ctx.lineWidth = Math.max(1, taille * 0.09);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const r = taille / 2;
  switch (cle) {
    case 'instagram': {
      const c = r * 1.55;
      const rr = c * 0.32;
      ctx.beginPath();
      ctx.moveTo(cx - c / 2 + rr, cy - c / 2);
      ctx.lineTo(cx + c / 2 - rr, cy - c / 2);
      ctx.quadraticCurveTo(cx + c / 2, cy - c / 2, cx + c / 2, cy - c / 2 + rr);
      ctx.lineTo(cx + c / 2, cy + c / 2 - rr);
      ctx.quadraticCurveTo(cx + c / 2, cy + c / 2, cx + c / 2 - rr, cy + c / 2);
      ctx.lineTo(cx - c / 2 + rr, cy + c / 2);
      ctx.quadraticCurveTo(cx - c / 2, cy + c / 2, cx - c / 2, cy + c / 2 - rr);
      ctx.lineTo(cx - c / 2, cy - c / 2 + rr);
      ctx.quadraticCurveTo(cx - c / 2, cy - c / 2, cx - c / 2 + rr, cy - c / 2);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + c * 0.28, cy - c * 0.28, r * 0.09, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'facebook':
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${taille * 1.55}px Arial, Helvetica, sans-serif`;
      ctx.fillText('f', cx + taille * 0.02, cy + taille * 0.08);
      break;
    case 'tiktok':
      ctx.beginPath();
      ctx.arc(cx - r * 0.2, cy + r * 0.4, r * 0.46, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.24, cy + r * 0.4);
      ctx.lineTo(cx + r * 0.24, cy - r * 0.8);
      ctx.quadraticCurveTo(cx + r * 0.5, cy - r * 0.32, cx + r * 0.8, cy - r * 0.3);
      ctx.lineTo(cx + r * 0.8, cy + r * 0.12);
      ctx.quadraticCurveTo(cx + r * 0.52, cy + r * 0.08, cx + r * 0.36, cy - r * 0.14);
      ctx.lineTo(cx + r * 0.36, cy + r * 0.4);
      ctx.closePath(); ctx.fill();
      break;
    case 'youtube':
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.42, cy - r * 0.55);
      ctx.lineTo(cx + r * 0.6, cy);
      ctx.lineTo(cx - r * 0.42, cy + r * 0.55);
      ctx.closePath(); ctx.fill();
      break;
  }
  ctx.restore();
}

// Mesures impériales pour les recruteurs américains / britanniques (06/10/2026, fiche et
// Compcard en anglais) : taille en pieds et pouces, mensurations en pouces, poids en livres,
// pointure US — à côté des valeurs métriques, calculées automatiquement (rien à saisir).
// Carnation, yeux et cheveux sont saisis en français par les mannequins : traduits ici pour
// les recruteurs internationaux (une valeur inconnue reste telle quelle).
// Textes saisis dans l'Administration (actualités, événements, agenda, partenaires, mot du
// fondateur, présentations…) : sur les pages anglaises, leur version anglaise (table traductions_en,
// supabase-traductions.sql ; écrite dans Administration › Traductions anglaises). Elle est retrouvée
// par l'empreinte du texte français (la même qu'en base : traduction_cle) ; sans traduction, le
// français reste. versAnglais remplace les champs des lignes lues, avant leur affichage.
// (rognerBlancs et empreinteTexte : js/partage.js, partagées avec le serveur, middleware.js — lues en haut du fichier)
// textes → Map(texte français → anglais), pour ceux qui ont une traduction (lecture par paquets,
// en même temps) ; aussi utilisé par l'Administration (js/admin/site-traductions.js)
async function traductionsDe(textes) {
  const uniques = [...new Set(textes.filter((t) => typeof t === 'string' && t.trim()))];
  const cles = await Promise.all(uniques.map((t) => empreinteTexte(t))), en = {}, paquets = [];
  // (pages anglaises préparées par le serveur : toutes les traductions sont déjà dans la page, 100 % dynamique)
  const serveur = typeof donneesServeur === 'function' ? donneesServeur('traductions-donnees') : null;
  if (serveur && typeof serveur === 'object') return new Map(uniques.map((t, i) => [t, serveur[cles[i]]]).filter((x) => x[1]));
  for (let i = 0; i < cles.length; i += 80) paquets.push(cles.slice(i, i + 80));
  await Promise.all(paquets.map(async (p) => {
    const { data, error } = await sb.from('traductions_en').select('cle, en').in('cle', p);
    if (error) throw error;
    (data || []).forEach((r) => { en[r.cle] = r.en; });
  }));
  return new Map(uniques.map((t, i) => [t, en[cles[i]]]).filter((x) => x[1]));
}
// Les lignes sont modifiées sur place (rien n'est rendu : SonarCloud S3516, 26/10/2026).
async function versAnglais(lignes, champs) {
  const liste = (Array.isArray(lignes) ? lignes : [lignes]).filter(Boolean);
  if (!EN || !liste.length || typeof sb === 'undefined' || !sb || !(window.crypto && crypto.subtle)) return;
  try {
    const parTexte = await traductionsDe(liste.flatMap((l) => champs.map((c) => l[c])));
    liste.forEach((l) => champs.forEach((c) => { const v = parTexte.get(l[c]); if (v) l[c] = v; }));
  } catch (e) { /* table pas encore créée, réseau… : le français reste */ }
}
window.empreinteTexte = empreinteTexte; window.traductionsDe = traductionsDe;
function avecImperial(metrique, imperial) { return imperial ? metrique + ' · ' + imperial : metrique; }

// Mensurations de la Compcard, libellées selon la langue (en anglais : valeurs impériales
// ajoutées et couleurs traduites). Mesures incohérentes (« à reprendre », js/tailles.js) :
// poitrine, tour de taille et bassin/entrejambe non affichés.
function champsCompcard(profil, langue) {
  const masquer = typeof ma2mMesuresAReprendre === 'function' && ma2mMesuresAReprendre(profil);
  const homme = profil.category === 'homme';
  const tailleVetements = (typeof ma2mTailleVetements === 'function' ? ma2mTailleVetements(profil) : profil.clothing_size) || null;
  if (langue === 'en') {
    const cmPouces = v => v ? avecImperial(v + ' cm', enPouces(v)) : null;
    return [
      ['Height', profil.height_cm ? avecImperial(profil.height_cm + ' cm', enPieds(profil.height_cm)) : null],
      ['Weight', profil.weight_kg ? avecImperial(profil.weight_kg + ' kg', enLivres(profil.weight_kg)) : null],
      ['Chest', masquer ? null : cmPouces(profil.chest_cm)],
      ['Waist', masquer ? null : cmPouces(profil.waist_cm)],
      [homme ? 'Inseam' : 'Hips', masquer ? null : cmPouces(homme ? profil.inseam_cm : profil.hips_cm)],
      ['Shoe Size', profil.shoe_size ? avecImperial('EU ' + profil.shoe_size, pointureUS(profil.shoe_size, profil.category)) : null],
      ['Skin Tone', profil.carnation ? enAnglais(profil.carnation) : null],
      ['Clothing Size', tailleVetements],
      ['Eyes', profil.eye_color ? enAnglais(profil.eye_color) : null],
      ['Hair', profil.hair_color ? enAnglais(profil.hair_color) : null]
    ].filter(([, v]) => v);
  }
  const cm = v => v ? v + ' cm' : null;
  return [
    ['Taille', cm(profil.height_cm)],
    ['Poids', profil.weight_kg ? profil.weight_kg + ' kg' : null],
    ['Poitrine', masquer ? null : cm(profil.chest_cm)],
    ['Tour de taille', masquer ? null : cm(profil.waist_cm)],
    [homme ? 'Entrejambe' : 'Bassin', masquer ? null : cm(homme ? profil.inseam_cm : profil.hips_cm)],
    ['Pointure', profil.shoe_size || null],
    ['Carnation', profil.carnation || null],
    ['Taille vêtements', tailleVetements],
    ['Yeux', profil.eye_color || null],
    ['Cheveux', profil.hair_color || null]
  ].filter(([, v]) => v);
}

// Construit la fiche Compcard sur un grand canvas (qualité impression professionnelle,
// 400 dpi sur une page A4 — net même de très près sur un écran géant) à partir de
// { profil, photos, projets } :
// - profil : colonnes model_profiles utiles (full_name, city, category,
//   years_experience, height_cm, weight_kg, chest_cm, waist_cm, hips_cm, inseam_cm,
//   shoe_size, carnation, clothing_size, eye_color, hair_color)
// - photos : tableau de { url, compcard_ordre } (url = pleine résolution)
// - projets : tableau quelconque, seule sa longueur sert (résumé du parcours en pied de page)
// langue : 'fr' (par défaut) ou 'en' (fiche anglaise en/mannequin.html — même dessin,
// textes traduits et mesures impériales en plus).
async function construireCanvasCompcard(ficheData, langue) {
  const { profil, photos } = ficheData;
  const en = langue === 'en';
  // (11/11/2026, compcard « premium » choisie par la propriétaire) fond blanc, rouge mat de l'agence, photos en grand
  const ROUGE = '#7C2128', BLANC = '#ffffff', ENCRE = '#2a1416', DOUX = '#8a6a6d', FILET = '#e6d6d7';
  // (23/11/2026, demande de la propriétaire) nom et mensurations dans la police des titres du site ; (25/11/2026)
  // retour à la police d'avant : Cormorant Garamond (graisse 600, la plus forte qu'elle ait)
  const TITRE = '"Cormorant Garamond", Georgia, serif', SANS = '"Work Sans", Arial, sans-serif';
  const LARGEUR_MM = 210, HAUTEUR_MM = 297;
  const DPI = 400;
  const ESCALE = DPI / 25.4;
  const px = mm => mm * ESCALE;
  const fpx = pt => pt * 0.3528 * ESCALE;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(LARGEUR_MM * ESCALE);
  canvas.height = Math.round(HAUTEUR_MM * ESCALE);
  const ctx = canvas.getContext('2d');

  await Promise.all([
    document.fonts.load('600 100px "Cormorant Garamond"'),
    document.fonts.load('600 100px "Work Sans"'), document.fonts.load('500 100px "Work Sans"')
  ].map((x) => x.catch(() => null)));
  await document.fonts.ready;

  // Chaque case garde la photo choisie pour elle ; les cases vides sont complétées
  // avec les autres photos du Book (voir completerEmplacementsPhotos).
  const choisiesParCase = [1, 2, 3, 4, 5].map(n => { const ph = photos.find(p => p.compcard_ordre === n); return ph ? ph.url : null; });
  const urlsPhotos = completerEmplacementsPhotos(choisiesParCase, photos.map(p => p.url), 5).filter(Boolean);
  const [logo, ...imagesPhotos] = await Promise.all([
    chargerImageLocale('/assets/logo-header.png'),  // (logo blanc en largeur, posé sur le cartouche rouge)
    ...urlsPhotos.map((u, i) => chargerImageHauteRes(u, i ? COTE_PETITE_CASE : COTE_MAX_FICHE))
  ]);

  function dessinerCouvrant(image, xMm, yMm, lMm, hMm, ancrage) {
    if (!image) return;
    const ratioImage = image.largeur / image.hauteur;
    const ratioCadre = lMm / hMm;
    let sx = 0, sy = 0, sL = image.largeur, sH = image.hauteur;
    if (ratioImage > ratioCadre) { sL = image.hauteur * ratioCadre; sx = (image.largeur - sL) / 2; }
    else { sH = image.largeur / ratioCadre; sy = (image.hauteur - sH) / 2; }
    if (ancrage === 'haut') {
      // Marge de sécurité volontaire : on laisse un peu de champ au-dessus du sujet
      // plutôt que de coller pile sur le haut de la tête, pour ne jamais risquer de
      // rogner cheveux/coiffure sur les photos où le sujet est déjà proche du bord.
      const zoom = 0.93;
      const nSL = sL * zoom, nSH = sH * zoom;
      sx = sx + (sL - nSL) / 2;
      sy = sy + (sH - nSH) * 0.6;
      sL = nSL; sH = nSH;
    }
    ctx.drawImage(image.canvas, sx, sy, sL, sH, px(xMm), px(yMm), px(lMm), px(hMm));
  }

  // texte espacé (« C O M P C A R D », libellés), lettre par lettre : marche dans tous les navigateurs
  const texteEspace = (texte, x, yy, espaceMm, aligne) => texteEspaceToile(ctx, texte, x, yy, px(espaceMm), aligne);
  const M = 14, LARGEUR_UTILE = LARGEUR_MM - 2 * M;

  // --- Fond blanc ---
  ctx.fillStyle = BLANC;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // --- En-tête : logo sur un petit cartouche rouge, « COMPCARD » espacé à droite ---
  ctx.textBaseline = 'alphabetic';
  if (logo) {
    const hLogoMm = 8.5, wLogoMm = hLogoMm * (logo.largeur / logo.hauteur);
    ctx.fillStyle = ROUGE;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(px(M), px(11), px(wLogoMm + 6), px(hLogoMm + 4), px(1.2)); else ctx.rect(px(M), px(11), px(wLogoMm + 6), px(hLogoMm + 4));
    ctx.fill();
    ctx.drawImage(logo.canvas, px(M + 3), px(13), px(wLogoMm), px(hLogoMm));
  }
  ctx.fillStyle = ROUGE;
  ctx.font = `600 ${fpx(8.5)}px ${SANS}`;
  texteEspace('COMPCARD', px(LARGEUR_MM - M), px(18.5), 2.2, 'right');

  // --- Nom (grand, élégant) et niveau · ville en italique rouge ---
  let taillePolice = 44;
  ctx.font = `600 ${fpx(taillePolice)}px ${TITRE}`;
  const nom = profil.full_name || (en ? 'Model' : 'Mannequin');
  while (ctx.measureText(nom).width > px(LARGEUR_UTILE) && taillePolice > 22) { taillePolice -= 2; ctx.font = `600 ${fpx(taillePolice)}px ${TITRE}`; }
  ctx.fillStyle = ENCRE; ctx.textAlign = 'left';
  ctx.fillText(nom, px(M), px(39));
  const niveauMannequin = libelleNiveauPublic(niveauNormalise(profil.niveau_mannequin, profil.years_experience));
  ctx.fillStyle = ROUGE;
  ctx.font = `500 ${fpx(13)}px ${SANS}`;
  ctx.fillText([niveauMannequin, profil.city].filter(Boolean).join(' · '), px(M), px(47.5));

  // Grande photo EN ENTIER (31/10/2026, demande de la propriétaire : une photo en pied avait la tête
  // ou les pieds coupés) : si la remplir couperait plus de 6 % de la photo, elle est posée entière,
  // et les bandes qui restent montrent la même photo floutée et assombrie (pas de vide).
  function dessinerEntiere(image, xMm, yMm, lMm, hMm) {
    if (!image) return;
    const ratioImage = image.largeur / image.hauteur, ratioCadre = lMm / hMm;
    const perte = 1 - Math.min(ratioImage / ratioCadre, ratioCadre / ratioImage);
    if (perte < 0.06) { dessinerCouvrant(image, xMm, yMm, lMm, hMm, 'haut'); return; }
    // (11/11/2026, case haute de la compcard premium) photo plus LARGE que la case : seuls les côtés sont rognés,
    // jamais la tête ni les pieds ; la photo remplit donc la case (sans bandes) tant qu'il en reste plus de la moitié.
    if (ratioImage > ratioCadre && perte < 0.5) { dessinerCouvrant(image, xMm, yMm, lMm, hMm); return; }
    // fond : la photo réduite à quelques dizaines de pixels puis agrandie (flou qui marche partout)
    const petit = document.createElement('canvas');
    petit.width = 24; petit.height = Math.max(1, Math.round(24 * hMm / lMm));
    const pctx = petit.getContext('2d');
    const sLf = ratioImage > ratioCadre ? image.hauteur * ratioCadre : image.largeur;
    const sHf = ratioImage > ratioCadre ? image.hauteur : image.largeur / ratioCadre;
    pctx.drawImage(image.canvas, (image.largeur - sLf) / 2, (image.hauteur - sHf) / 2, sLf, sHf, 0, 0, petit.width, petit.height);
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(petit, 0, 0, petit.width, petit.height, px(xMm), px(yMm), px(lMm), px(hMm));
    ctx.fillStyle = 'rgba(90,20,27,0.45)';
    ctx.fillRect(px(xMm), px(yMm), px(lMm), px(hMm));
    ctx.restore();
    // la photo entière, centrée
    const l = ratioImage > ratioCadre ? lMm : hMm * ratioImage, h = ratioImage > ratioCadre ? lMm / ratioImage : hMm;
    ctx.drawImage(image.canvas, 0, 0, image.largeur, image.hauteur, px(xMm + (lMm - l) / 2), px(yMm + (hMm - h) / 2), px(l), px(h));
  }

  // --- Photos : la principale en grand à gauche, les 4 autres à droite (deux tiers de la page) ---
  const yPhotos = 54, hPhotos = 166, ecart = 2.4;
  const lGrande = 76, lCellule = (LARGEUR_UTILE - lGrande - 2 * ecart) / 2, hCellule = (hPhotos - ecart) / 2;
  dessinerEntiere(imagesPhotos[0], M, yPhotos, lGrande, hPhotos);
  let idxGrille = 1;
  for (const yy of [yPhotos, yPhotos + hCellule + ecart]) {
    for (const xx of [M + lGrande + ecart, M + lGrande + ecart + lCellule + ecart]) {
      dessinerCouvrant(imagesPhotos[idxGrille], xx, yy, lCellule, hCellule);
      idxGrille++;
    }
  }

  // --- Logo discret au milieu des photos (demande de la propriétaire, 11/11/2026) : à cheval entre la grande photo et
  // les petites, il reste sur l'image même si la compcard est recadrée ou une photo découpée ; blanc, en partie transparent.
  if (logo) {
    const lBadge = 30, hBadge = lBadge * (logo.hauteur / logo.largeur);
    const cx = M + lGrande + ecart / 2, cy = yPhotos + hPhotos / 2;
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.shadowColor = 'rgba(40,8,12,0.55)';
    ctx.shadowBlur = px(1.8);
    ctx.drawImage(logo.canvas, px(cx - lBadge / 2), px(cy - hBadge / 2), px(lBadge), px(hBadge));
    ctx.restore();
  }

  // --- Mensurations : deux lignes fines sous les photos (libellé espacé, valeur en lettres élégantes) ---
  const champs = champsCompcard(profil, en ? 'en' : 'fr');
  const lignes = champs.length > 6 ? [champs.slice(0, 6), champs.slice(6)] : [champs];
  const filet = (yy) => { ctx.fillStyle = FILET; ctx.fillRect(px(M), px(yy), px(LARGEUR_UTILE), px(0.3)); };
  let y = yPhotos + hPhotos + 5;
  filet(y);
  lignes.forEach((ligne) => {
    const pas = LARGEUR_UTILE / ligne.length;
    ligne.forEach(([label, valeur], i) => {
      const cx = M + pas * (i + 0.5);
      ctx.fillStyle = DOUX; ctx.font = `600 ${fpx(6.6)}px ${SANS}`;
      texteEspace(label.toUpperCase(), px(cx), px(y + 6.5), 0.55, 'center');
      ctx.fillStyle = ENCRE; ctx.font = `600 ${fpx(15)}px ${TITRE}`;
      let t = String(valeur);
      while (ctx.measureText(t).width > px(pas - 2) && t.length > 4) t = t.slice(0, -2) + '…';
      ctx.textAlign = 'center'; ctx.fillText(t, px(cx), px(y + 13.5)); ctx.textAlign = 'left';
    });
    y += 17;
    filet(y);
  });

  // --- Pied de page rouge : contact de l'agence ---
  const yPiedPage = Math.max(y + 5, 271), hPiedPage = HAUTEUR_MM - yPiedPage;
  ctx.fillStyle = ROUGE;
  ctx.fillRect(0, px(yPiedPage), canvas.width, px(hPiedPage));
  ctx.fillStyle = BLANC;
  ctx.font = `700 ${fpx(7.5)}px ${SANS}`;
  texteEspace('BOOKING · MAÎTRE AKESSE MODEL MANAGEMENT', px(M), px(yPiedPage + 8), 0.9, 'left');
  ctx.font = `500 ${fpx(9)}px ${SANS}`;
  const adresseSite = 'maitreakessemodelmanagement.com';
  ctx.font = `600 ${fpx(9)}px ${SANS}`;
  const largeurContact = px(LARGEUR_MM - 2 * M - 4) - ctx.measureText(adresseSite).width;
  ctx.font = `500 ${fpx(9)}px ${SANS}`;
  ctx.fillText(MA2M_TELEPHONES.join('  ·  ') + '  ·  ' + MA2M_EMAIL, px(M), px(yPiedPage + 14), largeurContact);
  const reseaux = ['instagram', 'facebook', 'tiktok', 'youtube'];
  let xIcone = M;
  reseaux.forEach(cle => { dessinerIconeReseau(ctx, cle, px(xIcone + 1.6), px(yPiedPage + 19), px(3.2), BLANC); xIcone += 5.4; });
  ctx.fillText('@maitreakessemodelmanagement', px(xIcone + 1.5), px(yPiedPage + 20.2));
  ctx.textAlign = 'right';
  ctx.font = `600 ${fpx(9)}px ${SANS}`;
  ctx.fillText(adresseSite, px(LARGEUR_MM - M), px(yPiedPage + 14));
  ctx.font = `italic 400 ${fpx(6)}px ${SANS}`;
  ctx.fillText(en ? 'All booking requests go exclusively through the agency.' : 'Toute demande de booking passe exclusivement par l’agence.', px(LARGEUR_MM - M), px(yPiedPage + 20.2));
  ctx.textAlign = 'left';

  canvas.photosFaibles = photosTropPetites(imagesPhotos.map((image, i) => ({ image, url: urlsPhotos[i], coteMm: i ? hCellule : hPhotos })));
  return canvas;
}

// Charge jsPDF seulement quand on en a réellement besoin (bouton "Fiche en PDF") au lieu
// de l'imposer à chaque visite de la page — ça allège nettement le chargement initial,
// surtout sur mobile, pour une bibliothèque que la plupart des visiteurs n'utilisent jamais.
let promesseJsPdf = null;
function chargerJsPdf() {
  if (window.jspdf) return Promise.resolve();
  if (promesseJsPdf) return promesseJsPdf;
  promesseJsPdf = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/js/vendor/jspdf-4.2.1.umd.min.js'; // copie locale (jsdelivr trop lent depuis certains réseaux ivoiriens)
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('jsPDF n\'a pas pu être chargé'));
    document.body.appendChild(script);
  });
  return promesseJsPdf;
}

// Notifications sur le téléphone (Web Push) : abonnement de cet appareil, partagé par
// l'Administration (js/admin/notifications.js) et l'application des mannequins
// (js/mannequin-app.js, 26/10/2026). Clé publique : sans danger à montrer (le secret est sur
// le serveur, Vercel : api/notifications-webhook.js).
const MA2M_VAPID_PUBLIQUE = 'BIPDSRMEcSkhim6QoaWlJrY1bORghBeyRDw2x5q7LgjrhoenwLQ9zfk1I-ZR1HSv1QA4ebKNwR18npIqBcw33vc';
const notificationsPossibles = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// renvoie { endpoint, keys: { p256dh, auth } } (demande l'autorisation si besoin)
async function abonnementPush(enregistrement) {
  const brut = atob((MA2M_VAPID_PUBLIQUE + '='.repeat((4 - (MA2M_VAPID_PUBLIQUE.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  const abonnement = (await enregistrement.pushManager.getSubscription()) ||
    await enregistrement.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(brut, (c) => c.codePointAt(0)) });
  return abonnement.toJSON();
}

// Paiement à l'avance des mensualités (26/10/2026, décision de la propriétaire : jusqu'à 3 mois,
// même prix) : parmi les 3 prochains mois de COURS (01/11/2026 : décembre, janvier et février sont des
// congés sans mensualité, sautés), ceux encore « à venir », quand aucun mois n'est à payer. Partagé par
// Mes paiements (js/mes-paiements.js) et l'onglet Paiements de l'application (js/mannequin-app.js) ;
// la base décide en dernier (mensualites_payer_avance, supabase-formation.sql).
const MA2M_AVANCE_MAX = 3;
function moisPayablesAvance(mois) {
  const liste = mois || [];
  if (liste.some((m) => m.etat === 'a_payer' || m.etat === 'non_paye')) return [];
  const d = new Date(), courant = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  return liste.filter((m) => !m.conge && m.etat !== 'conge' && String(m.mois).slice(0, 7) > courant).slice(0, MA2M_AVANCE_MAX).filter((m) => m.etat === 'a_venir');
}
// Mensualités de la formation (01/11/2026) : 18 mois de cours ; un mois de congé payé (reporté sur le
// mois de cours suivant) n'est pas compté deux fois. Partagé par Mes paiements et l'application.
function bilanFormation(d) {
  const cours = (d?.mois || []).filter((m) => !m.conge && m.etat !== 'conge' && m.etat !== 'rodage');
  // (reprise de mars : les mois déjà faits avant la reprise comptent, faits_avant de mes_mensualites)
  return { payes: (Number(d && d.faits_avant) || 0) + cours.filter((m) => m.etat === 'paye').length, total: (d && d.total) || Math.max(18, cours.length) };
}
// Où en est la mannequin (Reprise de mars, supabase-reprise-mars.sql, mes_mensualites) : « Niveau 1 · mois 3 sur 9 ·
// il reste 15 mois de formation », la prochaine mensualité, ou rodage / pause de décembre à février — en
// phrases simples, sans balises (chaque écran les échappe). null tant que la base n'a pas ces informations.
// Partagé par Mes paiements (js/mes-paiements.js) et l'application (js/mannequin-app.js).
// Lien Wave marchand de l'agence (le montant se met à la fin) et montant écrit « 30 000 FCFA » : partagés le
// 08/11/2026 (Mes paiements, cours de talons sur le site et dans l'Administration).
const LIEN_WAVE_AGENCE = 'https://pay.wave.com/m/M_ci_5eXs19LXWW_D/c/ci/?amount=';
function enFcfa(n) { return Number(n || 0).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') + ' FCFA'; }
const MA2M_NOMS_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function moisEnToutes(iso) { return MA2M_NOMS_MOIS[Number(String(iso).slice(5, 7)) - 1] + ' ' + String(iso).slice(0, 4); }
// Programme de formation des mannequins (14/11/2026, validé par la propriétaire ; supabase-programme-mannequins.sql,
// mon_programme_formation / programme_formation_de) : titres des niveaux, et où en est la mannequin : le mois en cours
// (ou, agence fermée, le prochain), mois faits / total. Partagé par l'application (js/mannequin-app.js) et
// l'Administration (fiche du mannequin, js/portail/espace-paiements.js).
// (14/11/2026) formation finie : la « Révision » (9 thèmes, de mars à novembre, chaque année) : revision, revEnCours,
// revProchain (le thème du mois, ou le prochain pendant les congés)
const MA2M_NIVEAUX_FORMATION = { 1: 'Les fondations', 2: 'La professionnelle', 3: 'Révision' };
function resumeProgrammeFormation(p) {
  const mois = (p && Array.isArray(p.mois)) ? p.mois : [];
  if (!mois.length) return null;
  const enCours = mois.find((x) => x.etat === 'en_cours') || null;
  const termine = !!(p && p.termine) || mois.every((x) => x.etat === 'fait');
  const revision = termine && Array.isArray(p.revision) ? p.revision : [];
  const revEnCours = revision.find((x) => x.etat === 'en_cours') || null;
  return { mois, enCours, prochain: enCours || mois.find((x) => x.etat === 'a_venir') || null,
    faits: mois.filter((x) => x.etat === 'fait').length, total: Number(p.total) || mois.length, termine,
    revision, revEnCours, revProchain: revEnCours || revision.find((x) => x.etat === 'a_venir') || null };
}
function situationFormation(d) {
  if (!d || d.niveau === undefined || d.niveau === null) return null;
  const fcfa = enFcfa;
  if (d.termine) return { titre: 'Formation terminée', lignes: ['Vous restez à l’agence, sans mensualité à payer.'], ferme: false, termine: true };
  const reste = Number(d.reste) || 0;
  const lignes = [(Number(d.mois_niveau) > 0 ? 'Mois ' + d.mois_niveau + ' sur 9' : 'La formation commence bientôt') + ' · il reste ' + reste + ' mois de formation'];
  let ferme = false, pause = false;
  if (d.fermee_jusqu_au) {
    // (16/11/2026, audit D-05 / L-13, décision de la propriétaire) les mois de rodage COMPTENT dans la formation ; seuls
    // décembre, janvier et février (congés) ne comptent pas. Le calcul ne change pas : seulement le message (avant :
    // « Agence fermée… », qui faisait croire que la formation était arrêtée). (situationFormation.maintenant : essais)
    ferme = true;
    const j = String(d.fermee_jusqu_au);
    const reprise = (j.slice(8, 10) === '01' ? '1er' : String(Number(j.slice(8, 10)))) + ' ' + moisEnToutes(j);
    const mois = ((situationFormation.maintenant && situationFormation.maintenant()) || new Date()).getUTCMonth() + 1;  // (Abidjan : UTC)
    pause = mois === 12 || mois <= 2;
    lignes.unshift(pause
      ? 'Pause de la formation (congés de décembre à février) : reprise le ' + reprise + ', aucune mensualité à payer d’ici là.'
      : 'Aucune mensualité à payer jusqu’au ' + reprise + ' : vos mois de cours comptent quand même dans la formation (pause en décembre, janvier et février).');
  }
  if (d.prochaine) lignes.push('Prochaine mensualité : ' + moisEnToutes(d.prochaine) + ' · ' + fcfa(d.mensualite));
  return { titre: 'Niveau ' + d.niveau + (Number(d.niveaux) === 1 ? ' (formation en 1 niveau)' : ' sur 2'), lignes, ferme, pause, termine: false };
}

// Coordonnées officielles de l'agence pour les documents générés (PDF), à un seul endroit.
const MA2M_SITE = 'https://www.maitreakessemodelmanagement.com';
const MA2M_TELEPHONES = ['+225 27 22 23 11 76', '+225 05 45 65 66 87', '+225 01 41 98 13 86'];
// Lien WhatsApp officiel de l'agence (bouton flottant ; les pieds de page HTML l'écrivent en dur).
const MA2M_WHATSAPP = 'https://wa.me/message/HJAMXGXHCL46I1';
const MA2M_EMAIL = 'infos.ma2m@gmail.com';
const MA2M_CONTACT_PDF = 'CONTACT OFFICIEL MA2M  ·  ' + MA2M_TELEPHONES.join('  ·  ') + '  ·  ' + MA2M_EMAIL;

// Lit TOUTES les lignes d'une requête Supabase, par paquets de 1000 (la base ne
// renvoie jamais plus de 1000 lignes d'un coup). fabrique() renvoie une requête
// neuve (sb.from(…).select(…)…) avec un ordre stable. Renvoie { data, error }.
async function lireToutesLignes(fabrique) {
  const toutes = [];
  for (let depart = 0; ; depart += 1000) {
    const { data, error } = await fabrique().range(depart, depart + 999);
    if (error) return { data: toutes, error };
    toutes.push(...(data || []));
    if (!data || data.length < 1000) return { data: toutes, error: null };
  }
}

// Agenda MA2M (Extension 124) : libellés des types de projet [français, anglais] et
// date lisible (« jeu. 15 oct. 2026 », ou « 15 – 17 oct. 2026 » sur plusieurs jours),
// partagés par le tableau de bord et la page Agenda.
const MA2M_TYPES_AGENDA = window.Partage.MA2M_TYPES_AGENDA;  // (js/partage.js, phase 2)
// Rôles proposés pour les intervenants d'un projet (la liste reste libre).
const MA2M_ROLES_INTERVENANTS = ['Photographe', 'Vidéaste', 'Chorégraphe', 'Styliste', 'Créateur / créatrice',
  'Maquilleur / maquilleuse', 'Coiffeur / coiffeuse', 'Directeur artistique', 'Organisateur', 'Présentateur', 'Formateur'];
function libelleTypeAgenda(type, enAnglais) { return window.Partage.libelleTypeAgenda(type, enAnglais); }
// Lien vers la fiche publique d'une mannequin : adresse « book » si elle existe (Agenda,
// Parcours MA2M). Partagé le 11/10/2026.
// Lien vide pour une mannequin écrite à la main dans l'agenda (« Autres mannequins »,
// Extension 137) : elle n'a pas encore de profil sur le site.
function lienFicheMannequin(m) { return window.Partage.lienFicheMannequin(m); }

// Parcours MA2M (Extension 136) : projets réalisés de l'agenda entre deux dates (« AAAA-MM-JJ »),
// pour une seule mannequin si idMannequin est donné. Rien de privé (ni adresse exacte, ni
// heure, ni notes). Utilisé par la page Parcours et par la fiche de chaque mannequin.
const ma2mParcoursCache = new Map();
function ma2mParcours(debut, fin, idMannequin) {
  const cle = [debut, fin, idMannequin || ''].join('|');
  if (!ma2mParcoursCache.has(cle)) ma2mParcoursCache.set(cle, lireParcours(debut, fin, idMannequin));
  return ma2mParcoursCache.get(cle);
}
async function lireParcours(debut, fin, idMannequin) {
  if (typeof sb === 'undefined' || !sb) return [];
  const { data, error } = await sb.rpc('parcours_public', { p_debut: debut, p_fin: fin, p_model: idMannequin || null });
  if (error) {
    // panne signalée au journal (sinon elle ressemblerait à « aucune activité »)
    if (window.signalerErreur) window.signalerErreur('Parcours MA2M : lecture impossible', error.message || String(error));
    return [];
  }
  // La page est réservée à nos mannequins : un projet (ex. un casting ouvert organisé par
  // l'agence) n'y figure que s'il montre au moins un nom — une de nos mannequins publiées
  // cochée, ou une mannequin de l'agence écrite à la main (Extension 137). Pour une seule
  // mannequin (idMannequin), ses projets comptent même si son profil n'est pas public.
  return idMannequin ? (data || []) : projetsAvecNoms(data);
}
function projetsAvecNoms(data) { return window.Partage.projetsAvecNoms(data); }

// Expériences d'une mannequin synchronisées avec l'agenda (demande de la propriétaire,
// 12/10/2026) : chaque projet réalisé avec l'agence apparaît tout seul dans ses expériences
// — fiche publique, CV, Espace mannequin, tableau de bord — sans qu'elle ait rien à saisir.
// Rien n'est écrit ni effacé dans sa base : la fusion se fait à l'affichage. Une ligne
// qu'elle a écrite elle-même pour le même projet est remplacée par celle de l'agence :
// même nom (majuscules, accents, ponctuation et années ignorés) — ou un nom d'au moins trois
// mots contenu mot pour mot dans l'autre (« JNCC/ cacao fashion show » = « Cacao Fashion
// Show ») — et, si elle a indiqué une année, la même année : « Abidjan Fashion Week 2023 »
// ne remplace pas l'édition 2026. Un nom court (« Shooting ») ne remplace jamais rien.
// Types de l'agenda qui comptent comme expérience professionnelle (pas les castings,
// essayages, formations, masterclasses ni rencontres).
// Projets de l'agence d'une mannequin, au format des expériences (table model_projects).
// Une panne de lecture ne bloque jamais la page : la liste est alors simplement vide.
// (parcoursServeur : parcours des 10 dernières années déjà posé dans la page par le serveur, 100 % dynamique)
async function ma2mExperiencesAgence(idMannequin, parcoursServeur) {
  if (!idMannequin) return [];
  try {
    const fin = new Date(), debut = new Date(fin.getFullYear() - 10, fin.getMonth(), 1);
    const projets = parcoursServeur || await ma2mParcours(dateLocaleIso(debut), dateLocaleIso(fin), idMannequin);
    return experiencesDepuisParcours(projets, EN);  // (js/partage.js)
  } catch (e) {
    if (window.signalerErreur) window.signalerErreur('Expériences avec l’agence : lecture', (e && e.message) || String(e));
    return [];
  }
}
// Projets de l'agence d'abord, puis les expériences de la mannequin qui ne les répètent pas.
// Les deux listes peuvent être au format model_projects (titre, periode) ou CV (nom, annee).
// Format attendu par le CV (construireHtmlCv / construireCanvasCv).
function experiencePourCv(e) {
  return e.titre !== undefined || e.type_projet !== undefined
    ? { type: e.type_projet, nom: e.titre, lieu: e.ville, annee: e.periode, agence: !!e.agence }
    : e;
}
// Date du jour (ou d'une date) au format « AAAA-MM-JJ » dans le fuseau du visiteur
// (toISOString passe en heure universelle et peut décaler d'un jour).
function dateLocaleIso(d) { return window.Partage.dateDuJour(d); }
// « Sofitel, Abidjan, Côte d'Ivoire » et « sam. 20 sept. 2026 · Sofitel, Abidjan, … »
function lieuProjet(p) { return window.Partage.lieuProjet(p); }
function dateLieuProjet(p) { return window.Partage.dateLieuProjet(p, EN); }
// Nombre de projets par type, du plus fréquent au moins fréquent : [['defile', 4], …]
function ma2mCompteParType(projets) { return window.Partage.ma2mCompteParType(projets); }

// « 3 défilés », « 1 shooting », « 2 fashion shows » : nombre + type, au pluriel si besoin.
function nombreTypeAgenda(type, n, enAnglais) { return window.Partage.nombreTypeAgenda(type, n, enAnglais); }

function dateAgenda(debut, fin, enAnglais) { return window.Partage.dateAgenda(debut, fin, enAnglais); }

// « CACAO FASHION SHOW » → « Cacao Fashion Show », « AFRICA IN RYTHM » → « Africa in Rythm »
// (titres saisis en capitales). Les mots avec un chiffre (MA2M, 2026…) gardent leurs
// capitales ; les petits mots (de, la, in, of…) restent en minuscules sauf en tête.
// titreLisible : js/partage.js (phase 2, partagé avec le serveur)
const titreLisible = (t) => window.Partage.titreLisible(t);

// 'AAAA-MM-JJ' → « samedi 14 novembre » (Programmation défilé de l'Administration, application des mannequins)
function jourLong(j) {
  return new Date(j + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}
// Date du jour au format AAAA-MM-JJ (heure de l'appareil), et projets d'agenda séparés
// en « à venir » (du plus proche au plus lointain) et « réalisés » (du plus récent au
// plus ancien) ; un projet sur plusieurs jours reste « à venir » jusqu'à son dernier jour.
function dateDuJour(d = new Date()) { return window.Partage.dateDuJour(d); }
function separerAgenda(projets) { return window.Partage.separerAgenda(projets); }

// Copie mélangée d'une liste (mélange de Fisher-Yates) : photos de l'accueil, visages et
// photos d'événements de la page « Qui sommes-nous »…
function melanger(liste) {
  const copie = liste.slice();
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(aleatoire() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

// Photos affichées sur la fiche publique d'un mannequin (règle unique, partagée par la
// fiche FR/EN et le rapport des profils, 07/10/2026) : photo de profil = celle choisie
// (« principale »), sinon la plus ancienne ; couverture = celle choisie, sinon la photo de
// profil. Les photos écartées du book ne comptent pas (le public ne les voit pas). Renvoie
// aussi les photos choisies (null si aucune). L'aperçu des liens partagés (middleware.js)
// a sa propre règle côté serveur.

// Fiche mannequin FR/EN (journal du 07/10/2026 : « délai dépassé », « sb is not defined »
// sur connexion faible) : second essai automatique avant d'afficher le bouton
// « Réessayer ». Si la bibliothèque de la base n'a pas pu se charger, la page est
// rechargée une fois (une seule par session, pour ne jamais boucler).
function relancerChargementFiche(contenu, texteChargement, relancer) {
  let dejaRecharge = '1';
  try { dejaRecharge = sessionStorage.getItem('ma2m_fiche_recharge'); } catch (x) { /* navigation privée */ }
  if ((typeof sb === 'undefined' || !sb) && !dejaRecharge) {
    try { sessionStorage.setItem('ma2m_fiche_recharge', '1'); } catch (x) { /* navigation privée */ }
    window.location.reload();
    return;
  }
  const attente = document.createElement('span');
  attente.className = 'fiche-en-chargement';
  attente.textContent = texteChargement;
  contenu.replaceChildren(attente);
  setTimeout(relancer, 1500);
}

// Informations personnelles des mannequins (Extension 131, décision de la propriétaire du
// 07/10/2026 : « tout ce qui est information personnelle doit être verrouillé ») : plus
// lisibles directement dans model_profiles ; seules la mannequin (sa propre fiche) et
// l'agence les obtiennent, par la fonction sécurisée profils_prives(). Le téléphone et
// l'e-mail passent toujours par mon_contact_prive() / contacts_mannequins_admin().
const CHAMPS_PRIVES_PROFIL = ['date_naissance', 'ville_naissance', 'lieu_naissance', 'nationalite', 'quartier', 'raison_refus', 'etablissement'];
// Retire les champs privés d'une liste de colonnes « a, b, c » (sinon la lecture est refusée).
function sansChampsPrives(colonnes) {
  return colonnes.split(',').map(c => c.trim()).filter(c => c && CHAMPS_PRIVES_PROFIL.indexOf(c) === -1).join(', ');
}
// Complète des fiches lues (avec leur id) par leurs champs privés. Tant que l'Extension 131
// n'est pas exécutée, la fonction n'existe pas : lecture directe, comme avant.
async function completerProfilsPrives(lignes) {
  const liste = (Array.isArray(lignes) ? lignes : [lignes]).filter(Boolean);
  if (!liste.length) return lignes;
  const ids = liste.map(l => l.id);
  let { data, error } = await sb.rpc('profils_prives', { ids: ids });
  if (error) ({ data, error } = await sb.from('model_profiles').select('id, ' + CHAMPS_PRIVES_PROFIL.join(', ')).in('id', ids));
  if (error) { console.warn('Informations personnelles non chargées :', error.message); return lignes; }
  const parId = {};
  (data || []).forEach(p => { parId[p.id] = p; });
  liste.forEach(l => { const p = parId[l.id]; if (p) CHAMPS_PRIVES_PROFIL.forEach(c => { l[c] = p[c]; }); });
  return lignes;
}

// Prénom (premier mot du nom complet), pour personnaliser les messages.
function prenomDe(nomComplet) { return String(nomComplet || '').trim().split(/\s+/)[0] || ''; }
// « Madame AWA KONÉ », « Mme Awa Koné » → « AK » (visages sans photo : Administration, application
// des mannequins) ; un nom d'un seul mot garde son initiale
function initialesNom(nom) {
  return String(nom || '').trim().split(/\s+/).filter((x, i, t) => !(t.length > 1 && /^(madame|mademoiselle|monsieur|mme|mlle|m\.?)$/i.test(x)))
    .map((x) => x.charAt(0)).slice(0, 2).join('').toUpperCase();
}
// « AYA KOUASSI » → « Aya » (accueil de l'application des mannequins)
function prenomAffiche(nomComplet) { return prenomDe(nomComplet).toLowerCase().replace(/(^|[-'’])(\p{L})/gu, (t, a, l) => a + l.toUpperCase()); }

// Numéro au format WhatsApp (wa.me) : chiffres seuls, indicatif ivoirien ajouté s'il
// manque. Chaîne vide si le numéro est inutilisable. Partagé par le tableau de bord
// (messages groupés, rapports de revue, rapport des profils).
function numeroWhatsApp(tel) {
  let n = String(tel || '').replace(/[^\d]/g, '');
  if (n.indexOf('00') === 0) n = n.slice(2);
  // Un numéro ivoirien à neuf chiffres commençant par 1, 5 ou 7 a perdu son zéro initial.
  if (/^225[157]\d{8}$/.test(n)) return '2250' + n.slice(3);
  if (!/^\s*(?:\+|00)/.test(String(tel || '')) && /^[157]\d{8}$/.test(n)) return '2250' + n;
  if ((n.length === 10 && n.charAt(0) === '0') || n.length === 8) n = '225' + n; // numéro ivoirien sans indicatif
  return n.length >= 8 ? n : '';
}
// (24/11/2026, demande de la propriétaire) WhatsApp affiche « Ouvrir le lien ? » quand un lien vient d'un numéro qui
// n'est pas dans les contacts : ça inquiète certaines personnes. Juste après le premier lien du site dans un message
// WhatsApp préparé par le site, une phrase rassure (une seule fois). Partagée par tous ces messages.
const PHRASE_LIEN_SUR = '(Ce lien mène à notre site officiel. Si WhatsApp affiche « Ouvrir le lien ? », c’est une sécurité normale de WhatsApp : appuyez sur « Ouvrir le lien ».)';
function texteLienRassurant(texte) {
  const t = String(texte == null ? '' : texte);
  const m = /https:\/\/(?:www\.|mannequin\.)?maitreakessemodelmanagement\.com\S*/.exec(t);
  if (!m || /Ouvrir le lien\s*\?/.test(t)) return t;   // (déjà expliqué, quelle que soit l'espace avant « ? »)
  const fin = t.indexOf('\n', m.index + m[0].length);
  return fin < 0 ? t + '\n' + PHRASE_LIEN_SUR : t.slice(0, fin) + '\n' + PHRASE_LIEN_SUR + t.slice(fin);
}

// ---- « 📇 Mes contacts » (24/10/2026, demande de la propriétaire) ----
// Bouton à côté d'un numéro : ouvre le répertoire du téléphone (Chrome sur Android : API « Contact
// Picker » ; ailleurs le bouton n'apparaît pas), la personne choisie remplit le numéro, et aussi son
// nom (et e-mail) s'ils sont vides. Seul le contact choisi est lu. La date de naissance n'est jamais
// transmise par le téléphone : elle se tape à la main. idTel, idNom, idEmail : identifiants des champs.
const CONTACTS_DISPONIBLES = typeof navigator !== 'undefined' && !!(navigator.contacts && navigator.contacts.select);
function boutonContactTelephone(idTel, idNom, idEmail) {
  if (!CONTACTS_DISPONIBLES) return '';
  return '<button type="button" class="btn petit bouton-contact" data-contact-tel="' + idTel + '"' + (idNom ? ' data-contact-nom="' + idNom + '"' : '') +
    (idEmail ? ' data-contact-email="' + idEmail + '"' : '') + '>📇 Mes contacts</button>';
}
document.addEventListener('click', async function (e) {
  const bouton = e.target.closest && e.target.closest('[data-contact-tel]');
  if (!bouton) return;
  e.preventDefault();
  let choix;
  try { choix = await navigator.contacts.select(['name', 'tel', 'email'], { multiple: false }); } catch (x) { return; }
  const c = choix && choix[0];
  if (!c) return;
  const remplir = (id, valeur, toujours) => {
    const champ = id && document.getElementById(id);
    if (!champ || !valeur || (!toujours && champ.value.trim())) return;
    champ.value = valeur;
    champ.dispatchEvent(new Event('input', { bubbles: true }));
  };
  remplir(bouton.dataset.contactTel, String((c.tel || [])[0] || '').replace(/[^\d+]/g, ''), true);
  remplir(bouton.dataset.contactNom, String((c.name || [])[0] || '').trim());
  remplir(bouton.dataset.contactEmail, String((c.email || [])[0] || '').trim());
});

// Place une photo sur une case (1 à 5) de la compcard d'un mannequin, ou l'en retire
// (caseN = null). Fonction partagée par l'Espace mannequin et le tableau de bord
// (06/10/2026). La photo qui occupait déjà la case la quitte — APRÈS la pose de la
// nouvelle, pour qu'un échec ne laisse jamais la case vide. Renvoie l'erreur ou null.
async function affecterCaseCompcard(modelId, photoId, caseN) {
  const r = await sb.from('model_photos').update({ compcard_ordre: caseN }).eq('id', photoId).eq('model_id', modelId);
  if (r.error || caseN == null) return r.error || null;
  const l = await sb.from('model_photos').update({ compcard_ordre: null }).eq('model_id', modelId).eq('compcard_ordre', caseN).neq('id', photoId);
  return l.error || null;
}

// Date et heure ajoutées au nom des fichiers téléchargés (compcard, CV) : avec un nom
// toujours identique, le téléphone ouvrait l'ANCIEN fichier déjà enregistré (signalé
// le 06/10/2026 : compcard JPEG avec les anciennes photos). Ex. « -2026-10-06-14h32-05 ».
// Fait enregistrer un fichier par le navigateur (adresse « data: » ou Blob). Un Blob reste
// disponible 2 minutes : Safari sur iPhone demande d'abord de confirmer le téléchargement.
function telechargerFichier(contenu, nom) {
  const adresse = contenu instanceof Blob ? URL.createObjectURL(contenu) : contenu;
  const lien = document.createElement('a');
  lien.href = adresse; lien.download = nom;
  document.body.appendChild(lien); lien.click(); lien.remove();
  if (adresse !== contenu) setTimeout(() => URL.revokeObjectURL(adresse), 120000);
}
function horodatageFichier() {
  const d = new Date(), deux = (n) => String(n).padStart(2, '0');
  return '-' + d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()) + '-' + deux(d.getHours()) + 'h' + deux(d.getMinutes()) + '-' + deux(d.getSeconds());
}

// Génère et télécharge la fiche (PDF ou JPEG) à partir de ficheData ({ profil, photos,
// projets }), en désactivant/réactivant pendant la génération les deux boutons désignés
// par leur id (idBtnPdf/idBtnJpeg — chaque page peut leur donner l'id de son choix).
// langue 'en' : fiche et messages en anglais (en/mannequin.html).
// avertir : conseil « photos de faible qualité » (Espace mannequin seulement : jamais aux visiteurs
// de la fiche publique)
async function genererFiche(format, ficheData, idBtnPdf, idBtnJpeg, langue, avertir) {
  const en = langue === 'en';
  if (!ficheData || !ficheData.profil) return;
  const btnPdf = idBtnPdf ? document.getElementById(idBtnPdf) : null;
  const btnJpeg = idBtnJpeg ? document.getElementById(idBtnJpeg) : null;
  const btnActif = format === 'jpeg' ? btnJpeg : btnPdf;
  const texteOriginal = btnActif ? btnActif.textContent : '';
  if (btnPdf) btnPdf.disabled = true;
  if (btnJpeg) btnJpeg.disabled = true;
  if (btnActif) btnActif.textContent = en ? 'Generating…' : 'Génération…';

  try {
    if (format !== 'jpeg') await chargerJsPdf();
    const canvas = await construireCanvasCompcard(ficheData, langue);
    const nomFichier = (en ? 'card-' : 'fiche-') + (ficheData.profil.full_name || (en ? 'model' : 'mannequin')).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() + horodatageFichier();

    if (format === 'jpeg') {
      telechargerFichier(canvas.toDataURL('image/jpeg', 0.98), nomFichier + '.jpg');
    } else {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      doc.addImage(canvas.toDataURL('image/jpeg', 0.98), 'JPEG', 0, 0, 210, 297);
      doc.save(nomFichier + '.pdf');
    }
    const avertissement = avertir && messagePhotosFaibles(canvas, en);
    if (avertissement) alert(avertissement);
  } catch (e) {
    signalerProbleme('Génération de fichier échouée', (e && e.message) || String(e), e && e.stack);
    alert(en ? 'An error occurred while generating the file. Please try again.' : 'Une erreur est survenue pendant la génération du fichier. Réessayez.');
  } finally {
    if (btnPdf) btnPdf.disabled = false;
    if (btnJpeg) btnJpeg.disabled = false;
    if (btnActif) btnActif.textContent = texteOriginal;
  }
}

// Découpe un texte en lignes qui tiennent chacune dans une largeur donnée (en px), pour
// dessiner un paragraphe multi-lignes sur canvas — measureText() sert à la fois à mesurer
// (peu importe la taille du canvas utilisé pour mesurer) et à dessiner, du moment que
// ctx.font est identique dans les deux cas.
function envelopperLignesCanvas(ctxMesure, texte, largeurMaxPx, police) {
  ctxMesure.font = police;
  const mots = String(texte || '').split(/\s+/).filter(Boolean);
  if (!mots.length) return [''];
  const lignes = [];
  let ligne = '';
  mots.forEach(function (mot) {
    const essai = ligne ? ligne + ' ' + mot : mot;
    if (ligne && ctxMesure.measureText(essai).width > largeurMaxPx) {
      lignes.push(ligne);
      ligne = mot;
    } else {
      ligne = essai;
    }
  });
  if (ligne) lignes.push(ligne);
  return lignes;
}

// Dessine une icône du CV (MCV_ICONS, viewBox 18x18, contour seul) sur canvas à partir de
// son fragment SVG — évite d'avoir à recoder chaque icône à la main une deuxième fois en
// commandes canvas : on réinterprète directement les <circle> et <path d="…"> déjà écrits
// pour l'affichage HTML (voir mcvIcon() ci-dessus).
function dessinerIconeMcvCanvas(ctx, cle, xPx, yPx, taillePx, couleur) {
  const frag = MCV_ICONS[cle];
  if (!frag) return;
  ctx.save();
  ctx.translate(xPx, yPx);
  ctx.scale(taillePx / 18, taillePx / 18);
  ctx.strokeStyle = couleur;
  ctx.fillStyle = couleur;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const reCircle = /<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.-]+)"\s*\/>/g;
  let m;
  while ((m = reCircle.exec(frag))) {
    ctx.beginPath();
    ctx.arc(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), 0, Math.PI * 2);
    ctx.stroke();
  }
  const reRect = /<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)" height="([\d.-]+)"(?: rx="([\d.-]+)")?\s*\/>/g;
  while ((m = reRect.exec(frag))) {
    const rx = m[5] ? parseFloat(m[5]) : 0;
    ctx.beginPath();
    if (rx && ctx.roundRect) ctx.roundRect(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), parseFloat(m[4]), rx);
    else ctx.rect(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), parseFloat(m[4]));
    ctx.stroke();
  }
  const rePath = /<path d="([^"]+)"\s*\/>/g;
  while ((m = rePath.exec(frag))) {
    ctx.stroke(new Path2D(m[1]));
  }
  ctx.restore();
}

// Charge (une seule fois) le générateur de QR code hébergé sur le site — voir
// js/qrcode-generator.js pour le pourquoi (plus de service extérieur).
let promesseQrLib = null;
function chargerQrLib() {
  if (window.qrcode) return Promise.resolve();
  if (promesseQrLib) return promesseQrLib;
  promesseQrLib = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/js/qrcode-generator.js';
    script.onload = () => resolve();
    script.onerror = () => { promesseQrLib = null; reject(new Error('QR indisponible')); };
    document.body.appendChild(script);
  });
  return promesseQrLib;
}

// Dessine un QR code net (modules pleins, sans image intermédiaire) dans un carré de
// tailleMm, fond blanc + petite marge. Ne fait rien si le générateur n'a pas pu charger.
function dessinerQrCanvas(ctx, texte, xPx, yPx, taillePx, couleur) {
  if (!window.qrcode) return false;
  const qr = window.qrcode(0, 'M');
  qr.addData(texte);
  qr.make();
  const n = qr.getModuleCount(), marge = 2;
  const module = taillePx / (n + marge * 2);
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(xPx, yPx, taillePx, taillePx);
  ctx.fillStyle = couleur;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(xPx + (c + marge) * module, yPx + (r + marge) * module, Math.ceil(module), Math.ceil(module));
    }
  }
  ctx.restore();
  return true;
}

// Construit le CV sur un grand canvas (qualité impression, 300 dpi), même principe que
// construireCanvasCompcard() ci-dessus : un dessin recomposé à la main plutôt qu'une
// "photographie" de la page (html2canvas), pour un rendu garanti identique quel que soit
// l'appareil.
//
// Hauteur : le CV n'a pas une longueur fixe (un mannequin peut renseigner une dizaine de
// défilés ou plus). Plutôt que d'ESTIMER la hauteur à part (l'ancienne méthode surestimait
// et laissait un grand vide en bas — retour de la propriétaire, 28 sept. 2026), le dessin
// complet est fait deux fois par la même fonction : une première fois « à blanc » sur un
// canvas jetable pour relever où s'arrête réellement chaque colonne, puis pour de vrai à
// la hauteur exacte. Impossible que les deux divergent.
//
// Bas de la colonne droite (même retour) : compétences sur deux colonnes, puis le
// portfolio en une rangée de photos, puis Instagram + lien vers la fiche + QR code.
// d : même objet que celui attendu par construireHtmlCv() ci-dessus.
// Le canvas renvoyé porte canvas.zonesLiens = [{ x, y, l, h, url }] (en mm) pour que le
// PDF rende le lien et le QR cliquables.
async function construireCanvasCv(d) {
  const p = d.physique || {}, f = d.formation || {};
  const groupes = groupExperiences(d.experiences);
  const NOIR = '#060504', BORDEAUX2 = '#9c1c2c', OR = '#d55468', IVOIRE = '#f4f0ea';
  const TEXTE_SOMBRE = '#2a2622', TEXTE_GRIS = '#6b6560', TEXTE_GRIS_CLAIR = '#8a8378', TRAIT = '#ddd0b8';
  const LARGEUR_MM = 210, SIDEBAR_MM = 68, MAIN_MM = LARGEUR_MM - SIDEBAR_MM;
  const DPI = 300;
  const ESCALE = DPI / 25.4;
  const px = function (mm) { return mm * ESCALE; };
  const fpx = function (pt) { return pt * 0.3528 * ESCALE; };

  await Promise.all([
    // (23/11/2026, demande de la propriétaire) CV dans les polices du site : titres Cormorant Garamond (depuis le
    // 25/11/2026, retour à la police d'avant), texte Work Sans
    document.fonts.load('600 100px "Work Sans"'), document.fonts.load('500 100px "Work Sans"'), document.fonts.load('400 100px "Work Sans"'),
    document.fonts.load('600 100px "Cormorant Garamond"')
  ].map((x) => x.catch(() => null)));
  await document.fonts.ready;

  const lienFichePublique = 'https://www.maitreakessemodelmanagement.com/mannequin.html?id=' + encodeURIComponent(d.mannequinId || '');
  const photosAuto = photosCvCompletees(d);
  const [photoHero, logo, ...photosPortfolio] = await Promise.all([
    photosAuto.hero ? chargerImageHauteRes(photosAuto.hero, COTE_PETITE_CASE) : Promise.resolve(null),
    chargerImageLocale('/assets/logo-header.png'),
    ...[0, 1, 2, 3, 4].map(function (i) { const u = photosAuto.compcard[i]; return u ? chargerImageHauteRes(u, COTE_PETITE_CASE) : Promise.resolve(null); }),
    chargerQrLib().catch(function () { return null; })
  ]);
  photosPortfolio.pop(); // résultat de chargerQrLib, pas une photo
  if (!window.qrcode) signalerProbleme('QR code absent du CV', 'le générateur de QR code n\'a pas pu se charger');
  const photosPresentes = photosPortfolio.filter(Boolean);
  const handle = d.instagram ? String(d.instagram).replace(/^@/, '') : '';

  const PAD_SIDEBAR = 7, PAD_MAIN = 8;
  // Portfolio : une rangée de 5 photos (format 3/4) sur la largeur de la colonne principale
  const ECART_PORTFOLIO = 2, L_PORTFOLIO = (MAIN_MM - PAD_MAIN * 2 - ECART_PORTFOLIO * 4) / 5, H_PORTFOLIO = L_PORTFOLIO * 4 / 3;
  const hPhotoHero = SIDEBAR_MM; // photo carrée pleine largeur (ratio 1/1, plus sûr que 3/4 quelle que soit la photo fournie)
  const hBanniere = 9;
  const RESERVE_LOGO_BAS = 22; // logo de l'agence en pied de colonne gauche

  function dessinerTout(ctx, hColonnes) {
    const zonesLiens = [];
    function dessinerCouvrant(image, xMm, yMm, lMm, hMm) {
      if (!image) return;
      const ratioImage = image.largeur / image.hauteur, ratioCadre = lMm / hMm;
      let sx = 0, sy = 0, sL = image.largeur, sH = image.hauteur;
      if (ratioImage > ratioCadre) { sL = image.hauteur * ratioCadre; sx = (image.largeur - sL) / 2; }
      else { sH = image.largeur / ratioCadre; sy = (image.hauteur - sH) / 2; }
      ctx.drawImage(image.canvas, sx, sy, sL, sH, px(xMm), px(yMm), px(lMm), px(hMm));
    }

    // --- Bandeau "document privé" ---
    ctx.fillStyle = '#2c1116';
    ctx.fillRect(0, 0, px(LARGEUR_MM), px(hBanniere));
    ctx.fillStyle = '#f0d3d7';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `400 ${fpx(9)}px "Work Sans", sans-serif`;
    ctx.fillText('Document privé, visible uniquement par ' + ((d.nomComplet || '').split(' ')[0] || 'le mannequin') + ' et l’administrateur MA2M', px(LARGEUR_MM) / 2, px(hBanniere / 2));

    // ============== COLONNE GAUCHE (sidebar sombre) ==============
    const yColDebut = hBanniere;
    const degradeSidebar = ctx.createLinearGradient(0, px(yColDebut), px(SIDEBAR_MM) * 0.6, px(yColDebut + hColonnes));
    degradeSidebar.addColorStop(0, '#141010');
    degradeSidebar.addColorStop(0.55, NOIR);
    degradeSidebar.addColorStop(1, NOIR);
    ctx.fillStyle = degradeSidebar;
    ctx.fillRect(0, px(yColDebut), px(SIDEBAR_MM), px(hColonnes));

    dessinerCouvrant(photoHero, 0, yColDebut, SIDEBAR_MM, hPhotoHero);
    const degradePhoto = ctx.createLinearGradient(0, px(yColDebut), 0, px(yColDebut + hPhotoHero));
    degradePhoto.addColorStop(0, 'rgba(13,10,8,.55)');
    degradePhoto.addColorStop(0.3, 'rgba(13,10,8,0)');
    degradePhoto.addColorStop(0.62, 'rgba(13,10,8,0)');
    degradePhoto.addColorStop(1, 'rgba(13,10,8,.6)');
    ctx.fillStyle = degradePhoto;
    ctx.fillRect(0, px(yColDebut), px(SIDEBAR_MM), px(hPhotoHero));
    if (logo) {
      const hLogoMm = 6.5, wLogoMm = hLogoMm * (logo.largeur / logo.hauteur);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = px(1);
      ctx.drawImage(logo.canvas, px(4), px(yColDebut + 4), px(wLogoMm), px(hLogoMm));
      ctx.restore();
    }

    let y = yColDebut + hPhotoHero + 8;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = OR;
    ctx.font = `400 ${fpx(6.2)}px "Work Sans", sans-serif`;
    ctx.fillText('F O R M E R   ·   R É V É L E R   ·   V A L O R I S E R', px(SIDEBAR_MM / 2), px(y));
    y += 6;

    ctx.textAlign = 'left';
    ctx.fillStyle = IVOIRE;
    const lignesNom = envelopperLignesCanvas(ctx, d.nomComplet || '', px(SIDEBAR_MM - PAD_SIDEBAR * 2), `600 ${fpx(17)}px "Cormorant Garamond", Georgia, serif`);
    ctx.font = `600 ${fpx(17)}px "Cormorant Garamond", Georgia, serif`;
    lignesNom.forEach(function (ligne) { y += 7.5; ctx.fillText(ligne, px(PAD_SIDEBAR), px(y)); });
    y += 6;

    ctx.strokeStyle = BORDEAUX2; ctx.lineWidth = px(0.35);
    ctx.beginPath(); ctx.moveTo(px(PAD_SIDEBAR), px(y)); ctx.lineTo(px(SIDEBAR_MM - PAD_SIDEBAR), px(y)); ctx.stroke();
    y += 6;

    const infosCv = [
      ['calendar', 'Date de naissance', [formaterPeriode(d.dateNaissance)]],
      ['pin', 'Lieu de naissance', [[d.villeNaissance, d.lieuNaissance].filter(Boolean).join(', ') || '—']],
      ['globe', 'Nationalité', [d.nationalite || '—']],
      ['home', 'Ville de résidence', [[d.ville, d.quartier].filter(Boolean).join(', ') || '—']],
      ['phone', 'Contact agence', [MA2M_TELEPHONES[0], MA2M_TELEPHONES.slice(1).join(' / '), MA2M_EMAIL]]
    ];
    infosCv.forEach(function (ligne) {
      dessinerIconeMcvCanvas(ctx, ligne[0], px(PAD_SIDEBAR), px(y - 3.2), px(4.2), OR);
      ctx.fillStyle = 'rgba(244,240,234,.55)';
      ctx.font = `400 ${fpx(6.6)}px "Work Sans", sans-serif`;
      ctx.fillText(ligne[1].toUpperCase(), px(PAD_SIDEBAR + 6.5), px(y));
      y += 4;
      ctx.fillStyle = IVOIRE;
      ligne[2].forEach(function (valeur) {
        const lignesVal = envelopperLignesCanvas(ctx, valeur, px(SIDEBAR_MM - PAD_SIDEBAR * 2 - 6.5), `400 ${fpx(9.5)}px "Work Sans", sans-serif`);
        lignesVal.forEach(function (l) { ctx.fillText(l, px(PAD_SIDEBAR + 6.5), px(y)); y += 4.2; });
      });
      y += 4;
    });

    y += 4;
    ctx.strokeStyle = 'rgba(244,237,225,.14)'; ctx.lineWidth = px(0.3);
    ctx.beginPath(); ctx.moveTo(px(PAD_SIDEBAR), px(y)); ctx.lineTo(px(SIDEBAR_MM - PAD_SIDEBAR), px(y)); ctx.stroke();
    y += 5;
    ctx.fillStyle = 'rgba(244,240,234,.55)';
    ctx.font = `400 ${fpx(6.6)}px "Work Sans", sans-serif`;
    ctx.fillText('CATÉGORIE', px(PAD_SIDEBAR), px(y));
    y += 5;
    ctx.fillStyle = IVOIRE;
    ctx.font = `500 ${fpx(11)}px "Work Sans", sans-serif`;
    ctx.fillText(d.niveauMannequin ? libelleNiveauPublic(d.niveauMannequin) : '—', px(PAD_SIDEBAR), px(y));

    if (d.citation) {
      y += 6;
      ctx.strokeStyle = 'rgba(244,237,225,.1)'; ctx.lineWidth = px(0.3);
      ctx.beginPath(); ctx.moveTo(px(PAD_SIDEBAR), px(y)); ctx.lineTo(px(SIDEBAR_MM - PAD_SIDEBAR), px(y)); ctx.stroke();
      y += 6;
      ctx.fillStyle = '#e8e0d2';
      const lignesCitation = envelopperLignesCanvas(ctx, '« ' + d.citation + ' »', px(SIDEBAR_MM - PAD_SIDEBAR * 2), `400 ${fpx(9.5)}px "Work Sans", sans-serif`);
      lignesCitation.forEach(function (l) { ctx.fillText(l, px(PAD_SIDEBAR), px(y)); y += 5.5; });
    }
    const finSidebar = y - yColDebut;

    if (logo) {
      const hLogoBasMm = 7, wLogoBasMm = hLogoBasMm * (logo.largeur / logo.hauteur);
      ctx.save(); ctx.globalAlpha = 0.9;
      ctx.drawImage(logo.canvas, px(SIDEBAR_MM / 2 - wLogoBasMm / 2), px(yColDebut + hColonnes - hLogoBasMm - 8), px(wLogoBasMm), px(hLogoBasMm));
      ctx.restore();
    }

    // ============== COLONNE DROITE (contenu clair) ==============
    ctx.fillStyle = IVOIRE;
    ctx.fillRect(px(SIDEBAR_MM), px(yColDebut), px(MAIN_MM), px(hColonnes));

    const xMain = SIDEBAR_MM + PAD_MAIN, lMain = MAIN_MM - PAD_MAIN * 2;
    let ym = yColDebut + PAD_MAIN;
    ctx.textAlign = 'right'; ctx.fillStyle = TEXTE_GRIS_CLAIR;
    ctx.font = `400 ${fpx(6.8)}px "Work Sans", sans-serif`;
    ctx.fillText('M O D E L   C V', px(SIDEBAR_MM + MAIN_MM - PAD_MAIN), px(ym));
    ym += 6;

    function titreSection(icone, libelle) {
      dessinerIconeMcvCanvas(ctx, icone, px(xMain), px(ym - 3.2), px(4.4), BORDEAUX2);
      ctx.textAlign = 'left'; ctx.fillStyle = TEXTE_SOMBRE;
      ctx.font = `600 ${fpx(8.4)}px "Work Sans", sans-serif`;
      ctx.fillText(libelle.toUpperCase(), px(xMain + 6.5), px(ym));
      ctx.strokeStyle = TRAIT; ctx.lineWidth = px(0.3);
      const largeurTexte = ctx.measureText(libelle.toUpperCase()).width / ESCALE;
      ctx.beginPath(); ctx.moveTo(px(xMain + 6.5 + largeurTexte + 1.5), px(ym - 1.5)); ctx.lineTo(px(xMain + lMain), px(ym - 1.5)); ctx.stroke();
      ym += 6;
    }

    // --- Profil ---
    titreSection('user', 'Profil');
    ctx.fillStyle = TEXTE_GRIS_CLAIR;
    envelopperLignesCanvas(ctx, d.bio || 'Profil à compléter.', px(lMain), `italic 400 ${fpx(10.5)}px "Work Sans", sans-serif`).forEach(function (l) {
      ctx.fillText(l, px(xMain), px(ym)); ym += 5.2;
    });
    ym += 4;

    // --- Informations physiques ---
    titreSection('body', 'Informations physiques');
    const colInfosPhysiques = [
      [['Taille', p.taille ? p.taille + ' cm' : '—'], ['Poids', p.poids ? p.poids + ' kg' : '—'],
       ['Mensurations', texteMensurationsCv(p, d.sexe)],
       ['Pointure', p.pointure || '—']],
      [['Taille vêtements', p.tailleVet || '—'], ['Couleur des yeux', p.yeux || '—'], ['Couleur des cheveux', p.cheveux || '—'], ['Carnation', p.carnation || '—']]
    ];
    const yInfosDebut = ym;
    const largeurColMm = (lMain - 5) / 2;
    colInfosPhysiques.forEach(function (col, iCol) {
      let yc = yInfosDebut;
      const xcMm = xMain + iCol * (largeurColMm + 5);
      col.forEach(function (ligne) {
        ctx.strokeStyle = TRAIT; ctx.lineWidth = px(0.25);
        ctx.beginPath(); ctx.moveTo(px(xcMm), px(yc + 2)); ctx.lineTo(px(xcMm + largeurColMm), px(yc + 2)); ctx.stroke();
        ctx.textAlign = 'left'; ctx.fillStyle = TEXTE_GRIS;
        ctx.font = `400 ${fpx(8.2)}px "Work Sans", sans-serif`;
        ctx.fillText(ligne[0], px(xcMm), px(yc));
        ctx.textAlign = 'right'; ctx.fillStyle = TEXTE_SOMBRE;
        ctx.font = `500 ${fpx(8.6)}px "Work Sans", sans-serif`;
        ctx.fillText(String(ligne[1]), px(xcMm + largeurColMm), px(yc));
        yc += 7;
      });
    });
    ym = yInfosDebut + 4 * 7 + 6;

    // --- Formation ---
    titreSection('grad', 'Formation');
    ctx.textAlign = 'left';
    [['Niveau d’étude', f.niveau || '—'], ['Établissement', f.etablissement || '—'], ['Formation particulière', f.particuliere || 'Aucune'], ['Formation mannequin', f.mannequin || '—']].forEach(function (ligne) {
      ctx.strokeStyle = TRAIT; ctx.lineWidth = px(0.25);
      ctx.beginPath(); ctx.moveTo(px(xMain), px(ym + 2)); ctx.lineTo(px(xMain + lMain), px(ym + 2)); ctx.stroke();
      ctx.fillStyle = TEXTE_GRIS; ctx.font = `400 ${fpx(8.2)}px "Work Sans", sans-serif`;
      ctx.fillText(ligne[0], px(xMain), px(ym));
      ctx.textAlign = 'right'; ctx.fillStyle = TEXTE_SOMBRE; ctx.font = `500 ${fpx(8.6)}px "Work Sans", sans-serif`;
      ctx.fillText(String(ligne[1]), px(xMain + lMain), px(ym));
      ctx.textAlign = 'left';
      ym += 7;
    });
    ym += 4;

    // --- Expérience professionnelle (autant de lignes que nécessaire) ---
    titreSection('star', 'Expérience professionnelle');
    if (groupes.length) {
      groupes.forEach(function (g) {
        ctx.fillStyle = TEXTE_SOMBRE; ctx.font = `600 ${fpx(7.6)}px "Work Sans", sans-serif`;
        ctx.fillText(g.label.toUpperCase(), px(xMain), px(ym));
        ym += 5;
        g.items.forEach(function (item) {
          ctx.fillStyle = BORDEAUX2;
          ctx.beginPath(); ctx.arc(px(xMain + 1), px(ym - 1.6), px(0.55), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = TEXTE_SOMBRE;
          envelopperLignesCanvas(ctx, item, px(lMain - 3.5), `400 ${fpx(8.4)}px "Work Sans", sans-serif`).forEach(function (l) {
            ctx.fillText(l, px(xMain + 3.5), px(ym)); ym += 4.6;
          });
          ym += 0.6;
        });
        ym += 1.5;
      });
    } else {
      ctx.fillStyle = TEXTE_GRIS_CLAIR; ctx.font = `italic 400 ${fpx(8.4)}px "Work Sans", sans-serif`;
      ctx.fillText('Aucune expérience renseignée pour le moment.', px(xMain), px(ym));
      ym += 6;
    }
    ym += 4;

    // --- Compétences : deux colonnes ---
    titreSection('medal', 'Compétences mannequin');
    const nbGauche = Math.ceil(ORDRE_COMPETENCES.length / 2);
    const largeurColSkills = (lMain - 8) / 2;
    const ySkillsDebut = ym;
    ORDRE_COMPETENCES.forEach(function (cle, i) {
      const pct = (((d.competences || {})[cle] || 3) / 5);
      const iCol = i < nbGauche ? 0 : 1;
      const xs = xMain + iCol * (largeurColSkills + 8);
      const ys = ySkillsDebut + (i - iCol * nbGauche) * 7;
      ctx.textAlign = 'left'; ctx.fillStyle = TEXTE_SOMBRE; ctx.font = `400 ${fpx(7.6)}px "Work Sans", sans-serif`;
      ctx.fillText(LIBELLES_COMPETENCES[cle], px(xs), px(ys));
      const yBarre = ys + 1.5, lBarre = largeurColSkills, hBarre = 1.4;
      ctx.fillStyle = '#e3d9c4';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px(xs), px(yBarre), px(lBarre), px(hBarre), px(0.7)) : ctx.rect(px(xs), px(yBarre), px(lBarre), px(hBarre));
      ctx.fill();
      const degradeBarre = ctx.createLinearGradient(px(xs), 0, px(xs + lBarre * pct), 0);
      degradeBarre.addColorStop(0, BORDEAUX2); degradeBarre.addColorStop(1, OR);
      ctx.fillStyle = degradeBarre;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px(xs), px(yBarre), px(lBarre * pct), px(hBarre), px(0.7)) : ctx.rect(px(xs), px(yBarre), px(lBarre * pct), px(hBarre));
      ctx.fill();
    });
    ym = ySkillsDebut + nbGauche * 7 + 4;

    // --- Portfolio : une rangée de photos (5 emplacements), tout en bas ---
    if (photosPresentes.length) {
      titreSection('image', 'Portfolio');
      const ecart = ECART_PORTFOLIO, lPhoto = L_PORTFOLIO, hPhoto = H_PORTFOLIO;
      const lRangee = photosPresentes.length * lPhoto + (photosPresentes.length - 1) * ecart;
      const xRangee = xMain + (lMain - lRangee) / 2;
      photosPresentes.forEach(function (photo, i) {
        dessinerCouvrant(photo, xRangee + i * (lPhoto + ecart), ym - 1, lPhoto, hPhoto);
      });
      ym += hPhoto + 6;
    }

    // --- En ligne : Instagram + lien vers la fiche publique + QR code ---
    titreSection('link', 'En ligne');
    const tailleQr = 24;
    const xQr = xMain + lMain - tailleQr;
    const yBlocLiens = ym - 2;
    let yl = ym + 3;
    ctx.textAlign = 'left';
    if (handle) {
      dessinerIconeMcvCanvas(ctx, 'insta', px(xMain), px(yl - 3.3), px(4.2), BORDEAUX2);
      ctx.fillStyle = TEXTE_GRIS; ctx.font = `400 ${fpx(6.6)}px "Work Sans", sans-serif`;
      ctx.fillText('INSTAGRAM', px(xMain + 6.5), px(yl - 0.2));
      ctx.fillStyle = TEXTE_SOMBRE; ctx.font = `500 ${fpx(9)}px "Work Sans", sans-serif`;
      ctx.fillText('@' + handle, px(xMain + 6.5), px(yl + 4.2));
      zonesLiens.push({ x: xMain, y: yl - 4, l: 70, h: 10, url: 'https://www.instagram.com/' + encodeURIComponent(handle) });
      yl += 12;
    }
    dessinerIconeMcvCanvas(ctx, 'link', px(xMain), px(yl - 3.3), px(4.2), BORDEAUX2);
    ctx.fillStyle = TEXTE_GRIS; ctx.font = `400 ${fpx(6.6)}px "Work Sans", sans-serif`;
    ctx.fillText('FICHE EN LIGNE', px(xMain + 6.5), px(yl - 0.2));
    ctx.fillStyle = BORDEAUX2; ctx.font = `500 ${fpx(9)}px "Work Sans", sans-serif`;
    ctx.fillText('maitreakessemodelmanagement.com', px(xMain + 6.5), px(yl + 4.2));
    zonesLiens.push({ x: xMain, y: yl - 4, l: 80, h: 10, url: lienFichePublique });
    yl += 10;

    if (dessinerQrCanvas(ctx, lienFichePublique, px(xQr), px(yBlocLiens), px(tailleQr), '#241a12')) {
      ctx.strokeStyle = TRAIT; ctx.lineWidth = px(0.25);
      ctx.strokeRect(px(xQr), px(yBlocLiens), px(tailleQr), px(tailleQr));
      ctx.textAlign = 'center'; ctx.fillStyle = TEXTE_GRIS; ctx.font = `400 ${fpx(6)}px "Work Sans", sans-serif`;
      ctx.fillText('Scannez pour ouvrir la fiche', px(xQr + tailleQr / 2), px(yBlocLiens + tailleQr + 3.8));
      zonesLiens.push({ x: xQr, y: yBlocLiens, l: tailleQr, h: tailleQr, url: lienFichePublique });
      yl = Math.max(yl, yBlocLiens + tailleQr + 4);
    }
    ym = yl + PAD_MAIN;

    return { finSidebar: finSidebar, finMain: ym - yColDebut, zonesLiens: zonesLiens };
  }

  // Passe 1 : dessin « à blanc » pour connaître la hauteur réelle de chaque colonne.
  const essai = document.createElement('canvas');
  essai.width = 1; essai.height = 1;
  const fins = dessinerTout(essai.getContext('2d'), 297);
  const hColonnes = Math.max(fins.finSidebar + RESERVE_LOGO_BAS, fins.finMain);

  // Passe 2 : dessin réel, à la hauteur exacte.
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(px(LARGEUR_MM));
  canvas.height = Math.round(px(hBanniere + hColonnes));
  const resultat = dessinerTout(canvas.getContext('2d'), hColonnes);
  canvas.zonesLiens = resultat.zonesLiens;
  canvas.photosFaibles = photosTropPetites([{ image: photoHero, url: photosAuto.hero, coteMm: hPhotoHero }].concat(
    photosPortfolio.map(function (image, i) { return { image: image, url: photosAuto.compcard[i], coteMm: H_PORTFOLIO }; })));
  return canvas;
}
// (12/11/2026, demande de la propriétaire) retour à l’ancien modèle du CV (celui d’avant le « CV premium » du 11/11).


// Génère et télécharge le CV (PDF ou JPEG) d'un mannequin à partir de son objet de
// données (même format que celui attendu par construireHtmlCv()) — dessiné directement
// sur canvas (construireCanvasCv), jamais une "photographie" de la page, pour un rendu
// fidèle garanti quel que soit l'appareil.
async function genererCvFichier(format, donneesCv, idBtnPdf, idBtnJpeg) {
  if (!donneesCv) return;
  const btnPdf = idBtnPdf ? document.getElementById(idBtnPdf) : null;
  const btnJpeg = idBtnJpeg ? document.getElementById(idBtnJpeg) : null;
  const btnActif = format === 'jpeg' ? btnJpeg : btnPdf;
  const texteOriginal = btnActif ? btnActif.textContent : '';
  if (btnPdf) btnPdf.disabled = true;
  if (btnJpeg) btnJpeg.disabled = true;
  if (btnActif) btnActif.textContent = 'Génération…';

  try {
    if (format !== 'jpeg') await chargerJsPdf();
    const canvas = await construireCanvasCv(donneesCv);
    const nomFichier = 'cv-' + (donneesCv.nomComplet || 'mannequin').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() + horodatageFichier();

    if (format === 'jpeg') {
      telechargerFichier(canvas.toDataURL('image/jpeg', 0.95), nomFichier + '.jpg');
    } else {
      const { jsPDF } = window.jspdf;
      const largeurMm = 210;
      const hauteurMm = largeurMm * canvas.height / canvas.width;
      const doc = new jsPDF({ unit: 'mm', format: [largeurMm, hauteurMm] });
      doc.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, largeurMm, hauteurMm);
      // Lien vers la fiche, Instagram et QR code cliquables dans le PDF (mêmes mm que le canvas).
      (canvas.zonesLiens || []).forEach(function (z) { doc.link(z.x, z.y, z.l, z.h, { url: z.url }); });
      doc.save(nomFichier + '.pdf');
    }
    const avertissement = messagePhotosFaibles(canvas);
    if (avertissement) alert(avertissement);
  } catch (e) {
    signalerProbleme('Génération de fichier échouée', (e && e.message) || String(e), e && e.stack);
    alert('Une erreur est survenue pendant la génération du fichier. Réessayez.');
  } finally {
    if (btnPdf) btnPdf.disabled = false;
    if (btnJpeg) btnJpeg.disabled = false;
    if (btnActif) btnActif.textContent = texteOriginal;
  }
}

// Nettoie un nom de fichier avant de l'utiliser dans un chemin de stockage (Supabase Storage) :
// ne garde que lettres/chiffres/point/tiret/underscore, pour éviter qu'un nom de fichier
// bricolé ne perturbe le chemin de stockage ou son affichage ailleurs sur le site.
function nomFichierSur(nom) {
  if (!nom) return 'fichier';
  try { nom = nom.normalize('NFKD'); } catch (e) {}
  return nom.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'fichier';
}

// ================== Photos du Book (07/10/2026 : regroupé ici, c'était recopié dans
// js/espace-mannequin.js et tableau-de-bord.html) ==================
// Nombre au hasard entre 0 et 1, tiré par le générateur sûr du navigateur (crypto, présent
// sur tous les navigateurs depuis 2014 : iOS 6.1, Android 4.4).
function aleatoire() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
}
// Petit suffixe au hasard (6 caractères a-z0-9) pour des noms de fichiers uniques.
function suffixeAleatoire() {
  let s = '';
  while (s.length < 6) s += Math.floor(aleatoire() * 36).toString(36);
  return s;
}
// Identifiant de cet appareil pour la connexion protégée (blocage après trop d'erreurs) :
// créé une fois, gardé dans le navigateur ; null si le stockage est indisponible.
function idAppareilMa2m() {
  try {
    let v = localStorage.getItem('ma2m_appareil');
    if (!v || !/^[A-Za-z0-9-]{8,64}$/.test(v)) {
      v = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(16) + suffixeAleatoire() + suffixeAleatoire());
      localStorage.setItem('ma2m_appareil', v);
    }
    return v;
  } catch (e) { return null; }
}
// Connexion d'une mannequin (Espace mannequin, application MA2M Mannequin) par le serveur
// protégé (api/connexion-protegee.js : blocage après trop d'erreurs, par appareil). Renvoie ''
// quand la session est ouverte, sinon le message à afficher.
async function connexionMannequin(email, mdp) {
  const reponse = await fetch('/api/connexion-protegee', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: mdp, espace: 'mannequin', appareil: idAppareilMa2m() })
  });
  const resultat = await reponse.json().catch(() => ({}));
  const refus = messageAccesRefuse(reponse, resultat, 'E-mail ou mot de passe incorrect');
  if (refus) return refus;
  const { error } = await sb.auth.setSession({ access_token: resultat.access_token, refresh_token: resultat.refresh_token });
  return error ? 'Erreur de connexion, réessayez.' : '';
}
// Jeton de la session ouverte (mannequin ou admin), ou null.
async function jetonSessionCourante() {
  const { data: { session } } = await sb.auth.getSession();
  return session ? session.access_token : null;
}
// Après chaque envoi vers R2 (lot 3, 01/11/2026) : le serveur lit le début du fichier déposé et le supprime si ce
// n'est pas une vraie photo / vidéo / PDF (api/_r2.js, verifierContenuR2). Erreur « refuse » : définitive.
async function verifierEnvoiR2(adresse, jeton, corps) {
  const rep = await fetch(adresse, { method: 'POST', headers: enTetesServeur(jeton), body: JSON.stringify({ action: 'verifier', ...corps }) });
  if (rep.ok) return;
  // (01/11/2026, panne) seul un refus explicite (422 : le fichier n'est pas une vraie photo) bloque l'envoi ;
  // une vérification qui n'a pas pu se faire laisse passer la photo (elle est déjà déposée)
  if (rep.status !== 422) return;
  const r = await rep.json().catch(() => ({}));
  const e = new Error(r.error || 'Vérification du fichier impossible.');
  e.refuse = rep.status === 422;
  throw e;
}
// Jauge des envois de photos (01/11/2026, demande de la propriétaire) : EN BAS de l'écran (au-dessus du menu de
// l'application), comme celle du formulaire « Intégrer l'agence » : « Photos : 3 / 10 » et le pourcentage des
// octets envoyés ; verte une fois tout envoyé. Une seule jauge pour tous les envois en cours, sur toutes les
// pages qui envoient des photos. suiviPhotos.debut(n) / photoFinie() / fin() : le nombre de photos d'un lot.
const envoisEnCours = new Map();
const suiviPhotos = { total: 0, finies: 0, octetsFinis: 0, octetsTotal: 0,
  debut(n) { Object.assign(this, { total: n, finies: 0, octetsFinis: 0, octetsTotal: 0 }); majBarreEnvoi(); },
  photoFinie() { this.finies++; majBarreEnvoi(); },
  fin() { this.total = 0; majBarreEnvoi(); } };
let barreEnvoi = null, finBarreEnvoi = null;
function creerBarreEnvoi() {
  const b = document.createElement('div');
  b.className = 'barre-envoi'; b.setAttribute('role', 'progressbar'); b.setAttribute('aria-valuemin', '0'); b.setAttribute('aria-valuemax', '100');
  // (styles posés par le programme et non écrits dans le HTML : permis par la règle de sécurité de toutes les pages)
  const nav = document.querySelector('.ap-nav');
  const basNav = nav ? Math.round(window.innerHeight - nav.getBoundingClientRect().top) + 8 : 12;
  Object.assign(b.style, { position: 'fixed', left: '12px', right: '12px', bottom: 'calc(' + basNav + 'px + env(safe-area-inset-bottom, 0px) * ' + (nav ? 0 : 1) + ')', zIndex: '100000',
    maxWidth: '520px', margin: '0 auto', background: '#FFFFFF', color: '#1B1817', borderRadius: '14px', padding: '12px 14px',
    boxShadow: '0 6px 24px rgba(0,0,0,.28)', font: '600 14px/1.2 "Work Sans", system-ui, sans-serif' });
  const haut = document.createElement('div'), titre = document.createElement('span'), pc = document.createElement('span');
  Object.assign(haut.style, { display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '8px' });
  titre.className = 'barre-envoi-texte'; pc.className = 'barre-envoi-pc'; pc.style.fontVariantNumeric = 'tabular-nums';
  haut.append(titre, pc);
  const piste = document.createElement('div'), plein = document.createElement('div');
  Object.assign(piste.style, { height: '12px', borderRadius: '999px', background: 'rgba(124,33,40,.15)', overflow: 'hidden' });
  Object.assign(plein.style, { height: '100%', width: '0', borderRadius: '999px', background: '#7C2128', transition: 'width .35s ease' });
  plein.className = 'barre-envoi-plein';
  piste.appendChild(plein); b.append(haut, piste);
  return b;
}
function majBarreEnvoi() {
  if (!document.body) return;
  const liste = [...envoisEnCours.values()];
  const lot = suiviPhotos.total > 0;
  if (!liste.length && !lot) {
    clearTimeout(finBarreEnvoi);
    finBarreEnvoi = setTimeout(() => { if (!envoisEnCours.size && !suiviPhotos.total && barreEnvoi) { barreEnvoi.remove(); barreEnvoi = null; } }, 1500);
    if (barreEnvoi) {  // (tout est envoyé : la jauge passe au vert un instant)
      barreEnvoi.querySelector('.barre-envoi-plein').style.width = '100%';
      barreEnvoi.querySelector('.barre-envoi-plein').style.background = '#1E7A45';
      barreEnvoi.querySelector('.barre-envoi-pc').textContent = '100 %';
    }
    return;
  }
  clearTimeout(finBarreEnvoi);
  if (!barreEnvoi) barreEnvoi = creerBarreEnvoi();
  if (!barreEnvoi.isConnected) document.body.appendChild(barreEnvoi);
  const total = liste.reduce((t, e) => t + e.total, 0), charge = liste.reduce((t, e) => t + Math.min(e.charge, e.total), 0);
  // (un lot de photos : la part des photos déjà finies, plus l'avancée de celles en cours)
  // (lot : photos finies + avancée des photos en cours, 2 à la fois au plus)
  const enCours = Math.min(2, suiviPhotos.total - suiviPhotos.finies);
  const pct = lot ? Math.round(100 * (suiviPhotos.finies + (total ? charge / total : 0) * enCours) / suiviPhotos.total)
    : (total ? Math.round(charge / total * 100) : 0);
  const p = Math.max(0, Math.min(lot && suiviPhotos.finies < suiviPhotos.total ? 99 : 100, pct));
  barreEnvoi.setAttribute('aria-valuenow', String(p));
  const plein = barreEnvoi.querySelector('.barre-envoi-plein');
  plein.style.width = p + '%'; plein.style.background = '#7C2128';
  barreEnvoi.querySelector('.barre-envoi-pc').textContent = p + ' %';
  barreEnvoi.querySelector('.barre-envoi-texte').textContent = lot ? 'Photos envoyées : ' + suiviPhotos.finies + ' / ' + suiviPhotos.total : 'Envoi de la photo…';
}
// Envoi vers Cloudflare R2 par une adresse signée temporaire, délivrée par
// api/r2-presigner.js (au propriétaire de la photo ou à un admin) : les clés R2 ne
// sont jamais dans le navigateur. Sur une connexion mobile instable, ce trajet échoue
// parfois une fois puis réussit : 3 essais avant de faire remonter l'échec.
// (verifier : false pour les copies réduites fabriquées par le téléphone lui-même ; seule la photo choisie
// par la personne est relue par le serveur : un aller-retour de moins par copie, 01/11/2026)
// (silencieux : envoi sans la jauge du bas, pour le travail automatique de l'Administration, 02/11/2026)
async function uploaderVersR2(modelId, chemin, blob, contentType, verifier = true, silencieux = false) {
  const jeton = await jetonSessionCourante();
  if (!jeton) throw new Error('Session expirée, reconnectez-vous.');
  let derniereErreur;
  for (let essai = 1; essai <= 3; essai++) {
    try {
      const reponse = await fetch('/api/r2-presigner', {
        method: 'POST',
        headers: enTetesServeur(jeton),
        body: JSON.stringify({ modelId, chemin, contentType: contentType || 'image/jpeg', taille: blob.size })
      });
      const resultat = await reponse.json().catch(() => ({}));
      if (!reponse.ok) throw new Error(resultat.error || "Échec de l'obtention de l'URL d'envoi.");
      const envoi = await envoyerAvecProgression(resultat.uploadUrl, blob, null, contentType || 'image/jpeg', silencieux);
      if (!envoi.ok) throw new Error("Échec de l'envoi vers le stockage.");
      if (verifier) await verifierEnvoiR2('/api/r2-presigner', jeton, { modelId, chemin, contentType: contentType || 'image/jpeg' });
      return resultat.publicUrl;
    } catch (e) {
      derniereErreur = e;
      if (e && e.refuse) break;  // (pas une vraie photo : inutile de réessayer)
      if (essai < 3) await new Promise(r => setTimeout(r, 700 * essai));
    }
  }
  throw derniereErreur;
}
async function supprimerDeR2(modelId, chemin) {
  if (!chemin) return;
  // une version « -w.jpg » a une copie WebP au même nom : elle part avec elle
  const copieWebp = cheminWebp(chemin);
  if (copieWebp) await supprimerDeR2(modelId, copieWebp);
  try {
    const jeton = await jetonSessionCourante();
    if (!jeton) return;
    await fetch('/api/r2-presigner', {
      method: 'POST',
      headers: enTetesServeur(jeton),
      body: JSON.stringify({ action: 'suppression', modelId, chemin })
    });
  } catch (e) { console.warn('Suppression R2 non confirmée :', e); }
}
// (16/11/2026, chantier L-17, demande de la propriétaire) PHOTOS D'UNE CANDIDATURE vers Cloudflare R2, AVANT la copie
// Google Drive : l'Administration les affiche depuis R2 (Drive ne les servait pas de façon fiable). Visiteur sans compte :
// le serveur (api/r2-presigner.js, actions « candidature_… ») choisit le nom du fichier et relit le contenu ; pour une
// candidature il note lui-même la photo dans la base. Chaque photo a sa jauge ; 2 essais par photo.
// Renvoie { rangs (photos arrivées), chemins (« r2:… », dans le même ordre) }.
// Partagé par « Postuler à un casting », « Intégrer l'agence » (js/formulaire-candidature.js) et le cours de talons
// (js/cours-talons.js, dossier « cours-talons » : la page met ensuite les chemins dans l'inscription).
// (relecture du superviseur, 22 h 30) suivi = { rangs, chemins } : photos DÉJÀ arrivées (gardées dans le téléphone),
// jamais renvoyées ; surArrivee() est appelé après CHAQUE photo arrivée, pour que la page la garde aussitôt : un envoi
// coupé reprend à la photo suivante (avant : tout repartait, en double, et mangeait le plafond de photos).
async function envoyerPhotosCandidatureR2(idCandidature, fichiers, ids, nomPhoto, dossier = 'candidatures', suivi = {}) {
  const appel = (corps) => fetch('/api/r2-presigner', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) })
    .then(async (r) => ({ statut: r.status, ok: r.ok, corps: await r.json().catch(() => ({})) }));
  const arrivees = (suivi.rangs || []).slice(), chemins = (suivi.chemins || []).slice();
  for (let i = 0; i < fichiers.length; i++) {
    const f = fichiers[i], type = f && f.type;
    if (arrivees.includes(i)) { majJauge(ids[i], 100, nomPhoto(i) + T(' : arrivée', ': received')); continue; }
    if (!f || !/^image\/(jpeg|png|webp)$/.test(type)) continue;  // (autre format : seulement la copie Drive, comme avant)
    let fini = false, depose = null;  // (fichier déjà déposé : le 2ᵉ essai le revérifie au lieu d'en déposer un second)
    for (let essai = 1; essai <= 2 && !fini; essai++) {
      try {
        majJauge(ids[i], 5, nomPhoto(i) + T(' : envoi…', ': sending…'));
        if (!depose) {
          const signe = await appel({ action: 'candidature_signer', dossier, candidature: idCandidature, contentType: type, taille: f.size });
          if (!signe.ok) { if (signe.statut === 400 || signe.statut === 403) return { rangs: arrivees, chemins }; throw new Error(signe.corps.error || 'signature'); }  // (refus : inutile de continuer)
          const envoi = await envoyerAvecProgression(signe.corps.uploadUrl, f, (part) => majJauge(ids[i], 5 + part * 85), type, true);
          if (!envoi.ok) throw new Error('envoi ' + envoi.status);
          depose = signe.corps.chemin;
        }
        const verif = await appel({ action: 'candidature_verifier', dossier, candidature: idCandidature, chemin: depose });
        if (verif.statut === 422) { jaugeEnErreur(ids[i], nomPhoto(i) + T(' : refusée (pas une vraie photo)', ': refused (not a real photo)')); fini = true; break; }
        if (verif.statut === 404) depose = null;  // (fichier jamais arrivé : le 2ᵉ essai renvoie la photo)
        if (!verif.ok) throw new Error(verif.corps.error || 'vérification');
        majJauge(ids[i], 100, nomPhoto(i) + T(' : arrivée', ': received'));
        arrivees.push(i); chemins.push('r2:' + depose); fini = true;
        if (suivi.surArrivee) { try { await suivi.surArrivee({ rangs: arrivees.slice(), chemins: chemins.slice() }); } catch (e2) { /* garde impossible : l'envoi continue */ } }
      } catch (e) {
        if (essai < 2) await new Promise((r) => setTimeout(r, 900));
      }
    }
  }
  return { rangs: arrivees, chemins };
}
// Photo redessinée dans un cadre de « coteMax » pixels, sur fond blanc (transparence PNG → blanc).
function redessinerPhoto(fichier, coteMax, rendu) {
  return new Promise(resolve => {
    const img = new Image();
    const adresse = URL.createObjectURL(fichier);
    const fin = valeur => { URL.revokeObjectURL(adresse); resolve(valeur); };
    img.onload = () => {
      try {
        const coteActuel = Math.max(img.width, img.height);
        const ratio = coteActuel > coteMax ? coteMax / coteActuel : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        rendu(canvas, fin);
      } catch (e) { fin(null); }
    };
    img.onerror = () => fin(null);
    img.src = adresse;
  });
}
// Compresse toute photo lourde (> 900 Ko) en JPEG de 4000 px au plus ; les GIF (animés)
// et les photos déjà légères restent intactes ; jamais plus lourde qu'au départ.
// 24/10/2026 (demande de la propriétaire : CV et compcards flous) : l'originale garde sa pleine
// qualité (4000 px, JPEG 0,92 ; avant 2200 px, 0,85). Elle ne sert qu'aux CV, compcards et à la
// photo agrandie ; le site affiche la miniature (800 px) ou la version moyenne (1400 px).
// Informations cachées d'une photo (07/11/2026, W6, sécurité) : un JPEG de téléphone porte souvent un bloc « Exif »
// avec le LIEU (GPS) où la photo a été prise, le modèle du téléphone et la date. Une photo qui en a est redessinée
// (comme pour la réduire) : seule l'image part, sans ces informations, et toujours dans le bon sens (le navigateur
// applique la rotation avant de redessiner). Partagé par tous les envois de photos (Book, site, candidatures).
// Limite connue : seuls les JPEG sont vérifiés (les photos de téléphone) ; un PNG ou un WebP passe tel quel.
async function aDesDonneesCachees(fichier) {
  try {
    const o = new Uint8Array(await fichier.slice(0, 262144).arrayBuffer());
    if (o[0] !== 0xff || o[1] !== 0xd8) return false;
    for (let i = 2; i + 10 < o.length && o[i] === 0xff;) {
      const m = o[i + 1], longueur = (o[i + 2] << 8) | o[i + 3];
      if (m === 0xda || m === 0xd9) return false;  // (début de l'image : plus d'en-tête après)
      // APP1 « Exif » ou XMP (« http://ns.adobe.com/xap… »)
      if (m === 0xe1 && ((o[i + 4] === 0x45 && o[i + 5] === 0x78 && o[i + 6] === 0x69 && o[i + 7] === 0x66) || (o[i + 4] === 0x68 && o[i + 5] === 0x74))) return true;
      i += 2 + longueur;
    }
  } catch (e) { /* lecture impossible : on redessine par prudence */ return true; }
  return false;
}
async function sansDonneesCachees(fichier, coteMax = 4000, qualite = 0.92) {
  if (!/^image\/(jpeg|jpg|pjpeg)$/i.test(fichier.type || '') || !(await aDesDonneesCachees(fichier))) return fichier;
  const propre = await redessinerPhoto(fichier, coteMax, (canvas, fin) => canvas.toBlob((b) => fin(b ? new File([b], (fichier.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : null), 'image/jpeg', qualite));
  return propre || fichier;
}
async function compresserPhotoOrigine(fichier, coteMax = 4000, qualite = 0.92) {
  const propre = await sansDonneesCachees(fichier, coteMax, qualite);
  if (propre !== fichier) return propre;  // (déjà redessinée à 4000 px et 0,92 : pas une seconde fois)
  const compressible = /^image\/(jpeg|jpg|pjpeg|png|webp)$/i.test(fichier.type || '');
  if (!compressible || fichier.size < 900 * 1024) return fichier;
  return reduireEnJpeg(fichier, coteMax, qualite);
}
// Photos légères en WebP et photos directes Cloudflare : js/photos.js (chargé avant ce fichier).
// Version réduite d'une photo (fichier ou blob), envoyée dans « dossier » ; fin : fin du nom
// avant l'extension (« -n800 » pour la miniature). Renvoie { url, chemin } ou null.
// silencieux : sans la jauge du bas (rattrapage automatique des photos, js/photos.js ; 02/11/2026).
async function envoyerVersionPhoto(modelId, source, dossier, fin, cote, qualite, silencieux = false) {
  const blobs = await redessinerPhoto(source, cote, (canvas, finir) => canvas.toBlob(jpg => {
    if (!jpg) { finir(null); return; }
    canvas.toBlob(webp => finir({ jpg, webp: webp?.type === 'image/webp' ? webp : null }), 'image/webp', qualite);
  }, 'image/jpeg', qualite));
  if (!blobs) return null;
  const base = modelId + '/' + dossier + '/' + Date.now() + '-' + suffixeAleatoire() + fin;
  // (01/11/2026, vitesse) la copie WebP et le JPEG partent EN MÊME TEMPS ; le JPEG porte le nom « -w » (qui
  // annonce sa copie WebP) seulement si celle-ci est bien arrivée
  if (!blobs.webp) {  // (iPhone ancien : pas de WebP, un seul envoi, sans « -w »)
    const chemin = base + '.jpg';
    return { url: await uploaderVersR2(modelId, chemin, blobs.jpg, 'image/jpeg', false, silencieux), chemin };
  }
  const [webp, jpg] = await Promise.allSettled([
    uploaderVersR2(modelId, base + '-w.webp', blobs.webp, 'image/webp', false, silencieux),
    uploaderVersR2(modelId, base + '-w.jpg', blobs.jpg, 'image/jpeg', false, silencieux)
  ]);
  if (jpg.status === 'rejected') {
    if (webp.status === 'fulfilled') await supprimerDeR2(modelId, base + '-w.webp');  // pas de copie WebP orpheline
    throw jpg.reason;
  }
  if (webp.status === 'fulfilled') return { url: jpg.value, chemin: base + '-w.jpg' };
  // (copie WebP perdue en route, rare : le JPEG est renvoyé sans « -w », comme avant)
  const chemin = base + '.jpg';
  try {
    const url = await uploaderVersR2(modelId, chemin, blobs.jpg, 'image/jpeg', false, silencieux);
    await supprimerDeR2(modelId, base + '-w.jpg');
    return { url, chemin };
  } catch (e) { console.warn('Copie JPEG renommée non envoyée :', e); return { url: jpg.value, chemin: base + '-w.jpg' }; }
}
// Book / Lifestyle (07 au 24/10/2026) : le tri automatique se trompait (photos de studio
// rangées en Lifestyle) ; décision de la propriétaire, toutes les photos vont dans le Book.

// Versions réduites d'une photo du Book : [colonne, dossier, fin du nom, côté, qualité JPEG/WebP].
// Petite (24/10/2026, supabase-photos-petites.sql) : les grilles sur téléphone (js/photos.js, urlGrille).
const VERSIONS_PHOTO_BOOK = [['miniature', 'miniatures', '-n800', 800, 0.75], ['moyenne', 'moyennes', '', 1400, 0.78], ['petite', 'petites', '-n480', 480, 0.72]];
// Préparation complète d'une photo du Book puis envoi : conversion HEIC, compression,
// original + ses versions réduites, dans le dossier du mannequin. Une version qui échoue
// n'empêche pas l'envoi de la photo. Renvoie les colonnes de model_photos à enregistrer
// (url, chemin, url_miniature, chemin_miniature… ).
async function envoyerPhotoBook(modelId, fichierOriginal) {
  const fichierConverti = await convertirSiHeic(fichierOriginal);
  const fichier = await compresserPhotoOrigine(fichierConverti);
  const chemin = modelId + '/' + Date.now() + '-' + suffixeAleatoire() + '-' + nomFichierSur(fichier.name);
  // (01/11/2026, vitesse) l'originale et ses versions réduites partent EN MÊME TEMPS (avant : 7 fichiers l'un après
  // l'autre, avec chacun 3 allers-retours ; très lent en 3G/4G)
  const [origine, ...versions] = await Promise.allSettled([uploaderVersR2(modelId, chemin, fichier, fichier.type || 'image/jpeg')]
    .concat(VERSIONS_PHOTO_BOOK.map(([cle, dossier, fin, cote, qualite]) => envoyerVersionPhoto(modelId, fichier, dossier, fin, cote, qualite)
      .catch((e) => { console.warn('Version ' + cle + ' non envoyée :', e); return null; }))));
  const faites = versions.map((v) => v.value);
  if (origine.status === 'rejected') {  // (l'originale n'est pas passée : ses copies ne restent pas seules dans le stockage)
    await Promise.all(faites.filter(Boolean).map((v) => supprimerDeR2(modelId, v.chemin)));
    throw origine.reason;
  }
  const url = origine.value, colonnes = { url, chemin, categorie: 'book' };
  VERSIONS_PHOTO_BOOK.forEach(([cle], k) => { const v = faites[k]; colonnes['url_' + cle] = v ? v.url : null; colonnes['chemin_' + cle] = v ? v.chemin : null; });
  return colonnes;
}
// Une photo choisie dans la galerie du téléphone devient une photo du Book (fiche model_photos) ; partagé par
// l'Espace mannequin et l'application (« Mon profil » : photo ronde, couverture), 11/11/2026. Renvoie la ligne créée.
async function insererPhotoBook(modelId, fichier) {
  const colonnes = await envoyerPhotoBook(modelId, fichier);
  const { data, error } = await sb.from('model_photos').insert(Object.assign({ model_id: modelId, originale_optimisee: true }, colonnes)).select().single();
  if (error) throw error;
  return data;
}
// Un seul rôle à la fois par mannequin pour chaque colonne (principale, photo_couverture, photo_cv, photo_pleinpied) :
// l'ancienne photo perd le rôle, la nouvelle le reçoit. Renvoie l'erreur éventuelle (null si tout va bien).
async function definirRolePhoto(modelId, colonne, photoId) {
  const off = await sb.from('model_photos').update({ [colonne]: false }).eq('model_id', modelId).eq(colonne, true);
  if (off.error) return off.error;
  if (!photoId) return null;
  const on = await sb.from('model_photos').update({ [colonne]: true }).eq('id', photoId).eq('model_id', modelId);
  return on.error || null;
}
// Tous les fichiers d'une photo du Book (originale et versions réduites, d'après les colonnes de
// model_photos), retirés de R2. Partagé le 24/10/2026 (avant, la liste était recopiée à 5 endroits).
async function supprimerFichiersPhoto(modelId, p) {
  await Promise.all([p.chemin].concat(VERSIONS_PHOTO_BOOK.map(([cle]) => p['chemin_' + cle])).filter(Boolean).map((c) => supprimerDeR2(modelId, c)));
}

// Envoi PUT avec suivi de la progression (XMLHttpRequest : fetch ne la donne pas) : barre en haut de l'écran
// (majBarreEnvoi) et, si donné, rappel progression(0 à 1). Partagé par toutes les photos (01/11/2026).
// silencieux : pas de jauge (travail automatique en arrière-plan : la propriétaire voyait « Envoi de la
// photo… » à l'ouverture de l'Administration sans rien envoyer elle-même, 02/11/2026).
function envoyerAvecProgression(url, fichier, progression, type, silencieux = false) {
  const cle = {};
  const suivre = (etat) => { if (!silencieux) { envoisEnCours.set(cle, etat); majBarreEnvoi(); } };
  suivre({ charge: 0, total: fichier.size || 1 });
  const fin = () => { if (!silencieux) { envoisEnCours.delete(cle); majBarreEnvoi(); } };
  return new Promise((ok, ko) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', type || fichier.type || 'image/jpeg');
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      suivre({ charge: e.loaded, total: e.total });
      if (progression) progression(e.loaded / e.total);
    };
    xhr.onload = () => { fin(); ok({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status }); };
    xhr.onerror = () => { fin(); ko(new Error("Échec de l'envoi du fichier (connexion).")); };
    xhr.send(fichier);
  });
}

// (envoi et suppression des images du site : js/images-site-ecriture.js, Administration seulement ; phase 2, W4)

// ================== Texte enrichi (actualités, événements, partenaires) ==================
// Les champs "commentaire"/"description" étaient de simples <textarea> : un mannequin
// pouvait coller un texte mis en forme dans Word (gras, titres, paragraphes), mais un
// <textarea> ne peut physiquement contenir QUE du texte brut — toute la mise en forme
// disparaissait déjà au moment du copier-coller, avant même l'enregistrement. Ces
// champs utilisent désormais un éditeur enrichi (Quill), qui enregistre du HTML.
// Ces fonctions permettent d'afficher correctement À LA FOIS ce nouveau contenu ET les
// anciens textes bruts déjà enregistrés (en leur redonnant au moins leurs paragraphes et
// retours à la ligne, la seule chose qu'un ancien <textarea> pouvait préserver).

function texteEstDejaHtml(texte) {
  return /<[a-z][\s\S]*>/i.test(String(texte || ''));
}

// Ancien texte brut → paragraphes HTML équivalents (une ligne vide = nouveau paragraphe).
function convertirTexteBrutEnHtml(texte) {
  const paragraphes = String(texte || '').split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  if (!paragraphes.length) return '';
  return paragraphes.map(p => '<p>' + echapperHtml(p).replace(/\n/g, '<br>') + '</p>').join('');
}

// Liste blanche volontairement réduite : assez pour une "belle mise en page" (gras,
// italique, titres, listes, citation, paragraphes) sans jamais autoriser de script ou
// d'attribut dangereux, même si la source du texte est un admin — défense en profondeur.
const CONTENU_RICHE_BALISES_AUTORISEES = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'a'];
const CONTENU_RICHE_ATTRIBUTS_AUTORISES = ['href', 'target', 'rel', 'class', 'data-list'];
// Seules classes conservées : alignement (centré, à droite, justifié) et retrait des
// listes imbriquées, telles que l'éditeur les pose — tout le reste est retiré.
const CONTENU_RICHE_CLASSES_AUTORISEES = /^ql-(align-(center|right|justify)|indent-[1-8])$/;

// Quill 2 enregistre TOUTES les listes dans un seul <ol>, le type réel étant porté par
// chaque <li data-list="bullet|ordered"> (sa propre feuille de style fait la
// différence). Sur les pages publiques, sans cette feuille, une liste à puces
// s'affichait donc numérotée, et deux listes qui se suivent étaient fusionnées. On
// reconstruit ici de vrais <ul>/<ol>, et on retire les pastilles internes de Quill.
function normaliserListesQuill(racine) {
  racine.querySelectorAll('.ql-ui').forEach(el => el.remove());
  racine.querySelectorAll('ol, ul').forEach(liste => {
    const items = Array.from(liste.children).filter(li => li.tagName === 'LI' && li.hasAttribute('data-list'));
    if (!items.length) return;
    const parent = liste.parentNode;
    let courant = null;
    let typeCourant = '';
    Array.from(liste.children).forEach(li => {
      const type = li.getAttribute('data-list') === 'bullet' ? 'ul' : 'ol';
      if (!courant || type !== typeCourant) {
        courant = document.createElement(type);
        typeCourant = type;
        parent.insertBefore(courant, liste);
      }
      li.removeAttribute('data-list');
      courant.appendChild(li);
    });
    liste.remove();
  });
}

// Rend un contenu (nouveau HTML ou ancien texte brut) prêt à être injecté avec
// .innerHTML : convertit l'ancien texte brut en paragraphes puis nettoie systématiquement
// via DOMPurify (si la bibliothèque a pu charger ; repli sur du texte échappé sinon).
function rendreContenuRiche(texte) {
  const html = texteEstDejaHtml(texte) ? String(texte) : convertirTexteBrutEnHtml(texte);
  if (!html) return '';
  if (typeof DOMPurify === 'undefined') return echapperHtml(texte || '').replace(/\n/g, '<br>');
  const propre = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: CONTENU_RICHE_BALISES_AUTORISEES,
    ALLOWED_ATTR: CONTENU_RICHE_ATTRIBUTS_AUTORISES,
    ALLOW_DATA_ATTR: false,
    RETURN_DOM_FRAGMENT: true
  });
  propre.querySelectorAll('[class]').forEach(el => {
    const gardees = el.className.split(/\s+/).filter(c => CONTENU_RICHE_CLASSES_AUTORISEES.test(c));
    if (gardees.length) el.className = gardees.join(' ');
    else el.removeAttribute('class');
  });
  const conteneur = document.createElement('div');
  conteneur.appendChild(propre);
  normaliserListesQuill(conteneur);
  abaisserTitresPrincipaux(conteneur);
  retirerParagraphesVides(conteneur);
  rendreLiensCliquables(conteneur);
  return conteneur.innerHTML;
}

// (16/11/2026, audit C-P8) un « Titre 1 » tapé dans l'éditeur devient un titre de niveau 2 à l'affichage : la page a
// déjà son grand titre, et deux titres principaux gênent Google et les lecteurs d'écran (article « Alpha Blondy… »).
function abaisserTitresPrincipaux(racine) {
  racine.querySelectorAll('h1').forEach((h1) => {
    const h2 = document.createElement('h2');
    for (const a of h1.attributes) h2.setAttribute(a.name, a.value);
    while (h1.firstChild) h2.appendChild(h1.firstChild);
    h1.replaceWith(h2);
  });
}

// Lignes vides tapées dans l'éditeur (« Entrée » deux fois) : retirées, l'écart entre deux
// paragraphes suffit (20/10/2026 : 12 lignes vides dans un seul article, de grands trous).
function retirerParagraphesVides(racine) {
  racine.querySelectorAll('p').forEach(p => {
    if (!p.textContent.trim() && !p.querySelector('img, iframe, video')) p.remove();
  });
}

// Adresses web et numéros de téléphone écrits en clair dans un texte : rendus cliquables
// (20/10/2026 : lien WhatsApp et numéro d'un article qu'on ne pouvait pas toucher). Les
// liens sont fabriqués élément par élément (jamais de HTML recollé), seulement en http(s).
const LIEN_OU_TELEPHONE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])|(\+?225[\s.]?(?:\d{2}[\s.]?){4}\d{2}|\b0\d(?:[\s.]?\d{2}){4}\b)/g;
function rendreLiensCliquables(racine) {
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  const noeuds = [];
  while (marcheur.nextNode()) if (!marcheur.currentNode.parentElement.closest('a')) noeuds.push(marcheur.currentNode);
  noeuds.forEach(noeud => {
    const texte = noeud.nodeValue;
    LIEN_OU_TELEPHONE.lastIndex = 0;
    if (!LIEN_OU_TELEPHONE.test(texte)) return;
    LIEN_OU_TELEPHONE.lastIndex = 0;
    const morceaux = document.createDocumentFragment();
    let debut = 0, m;
    while ((m = LIEN_OU_TELEPHONE.exec(texte))) {
      morceaux.appendChild(document.createTextNode(texte.slice(debut, m.index)));
      const a = document.createElement('a');
      a.textContent = m[0];
      if (m[1]) { a.href = m[1]; a.target = '_blank'; a.rel = 'noopener'; }
      else a.href = 'tel:' + m[0].replace(/[\s.]/g, '').replace(/^(?!\+)225/, '+225');
      morceaux.appendChild(a);
      debut = m.index + m[0].length;
    }
    morceaux.appendChild(document.createTextNode(texte.slice(debut)));
    noeud.replaceWith(morceaux);
  });
}

// Version texte brut (pour les extraits de carte, tronqués à N caractères) : dépouille
// tout le HTML éventuel pour ne garder que le texte lisible.
function texteBrutDepuis(texte) {
  if (!texte) return '';
  if (!texteEstDejaHtml(texte)) return String(texte);
  const conteneur = document.createElement('div');
  // Un espace après chaque bloc (paragraphe, titre, puce) : sinon "Puce un" et
  // "Puce deux" se retrouvaient collés ("Puce unPuce deux") dans l'extrait.
  const avecEspaces = String(texte).replace(/<\/(p|h[1-6]|li|blockquote)>/gi, '$& ');
  conteneur.innerHTML = typeof DOMPurify !== 'undefined' ? DOMPurify.sanitize(avecEspaces) : '';
  return (conteneur.textContent || conteneur.innerText || '').replace(/\s+/g, ' ').trim();
}

// Crée un éditeur de texte enrichi (Quill) dans le conteneur donné — barre d'outils
// volontairement réduite (gras/italique/souligné, titres, listes, citation) : de quoi
// reproduire une mise en page Word sans complexité inutile. Le collage d'un texte déjà
// mis en forme (Word, Claude…) est automatiquement nettoyé par Quill (styles Office
// superflus retirés, structure — gras/italique/titres/paragraphes — conservée).
// Renvoie null si la bibliothèque n'a pas pu charger (CDN indisponible) plutôt que de
// planter la page — le conteneur reste alors simplement vide.
// Repli utilisé quand Quill ne peut pas s'afficher correctement (script indisponible,
// ou chargé sans sa feuille de style — voir plus bas) : une simple zone de texte, pour
// que l'admin puisse toujours écrire quelque chose plutôt que de se retrouver sans
// aucun moyen de saisir son commentaire/sa description. Expose la même interface
// minimale que Quill (getText/setText/root.innerHTML) pour rester compatible avec
// lireContenuEditeur/chargerContenuDansEditeur sans les modifier.
function creerRepliEditeur(conteneur, placeholder) {
  conteneur.innerHTML = '';
  const zone = document.createElement('textarea');
  zone.rows = 8;
  zone.placeholder = placeholder || 'Écrivez ici…';
  conteneur.appendChild(zone);
  return {
    getText: () => zone.value,
    setText: (t) => { zone.value = t || ''; },
    root: {
      get innerHTML() { return convertirTexteBrutEnHtml(zone.value); },
      set innerHTML(html) {
        const tmp = document.createElement('div');
        tmp.innerHTML = String(html || '');
        zone.value = tmp.textContent || tmp.innerText || '';
      }
    }
  };
}

// Collage depuis Word, Google Docs, Claude… : beaucoup de mises en forme y sont
// écrites en style ("font-weight:700", "text-align:center"…). Or la sécurité du site
// (CSP, qui interdit les styles écrits dans le HTML) empêche le navigateur de lire ces
// styles pendant le collage : Quill perdait alors le gras, l'italique, le souligné et
// le centrage. On relit donc ici le texte brut de l'attribut "style" pour retrouver
// ces mises en forme, sans jamais appliquer le style lui-même.
function lireStyleBrut(node, propriete) {
  const brut = node.getAttribute && node.getAttribute('style');
  if (!brut) return '';
  const m = brut.match(new RegExp('(?:^|;)\\s*' + propriete + '\\s*:\\s*([^;]+)', 'i'));
  return m ? m[1].trim().toLowerCase() : '';
}

function ajouterLectureStylesCollage(quill) {
  if (!quill || !quill.clipboard || typeof Quill === 'undefined') return;
  const Delta = Quill.import('delta');
  const BLOCS = /^(P|DIV|H[1-6]|LI|BLOCKQUOTE)$/;
  quill.clipboard.addMatcher(Node.ELEMENT_NODE, (node, delta) => {
    const inline = {};
    const poids = lireStyleBrut(node, 'font-weight');
    if (poids === 'bold' || poids === 'bolder' || parseInt(poids, 10) >= 600) inline.bold = true;
    if (lireStyleBrut(node, 'font-style') === 'italic') inline.italic = true;
    const deco = lireStyleBrut(node, 'text-decoration') + ' ' + lireStyleBrut(node, 'text-decoration-line');
    if (/underline/.test(deco)) inline.underline = true;
    if (/line-through/.test(deco)) inline.strike = true;
    const vertical = lireStyleBrut(node, 'vertical-align');
    if (vertical === 'super') inline.script = 'super';
    else if (vertical === 'sub') inline.script = 'sub';
    let alignement = lireStyleBrut(node, 'text-align') || (node.getAttribute('align') || '').toLowerCase();
    if (!/^(center|right|justify)$/.test(alignement) || !BLOCS.test(node.tagName)) alignement = '';
    if (!Object.keys(inline).length && !alignement) return delta;
    const resultat = new Delta();
    delta.ops.forEach(op => {
      if (typeof op.insert !== 'string') { resultat.push(op); return; }
      op.insert.split(/(\n)/).forEach(morceau => {
        if (!morceau) return;
        if (morceau === '\n') {
          const attrs = Object.assign({}, op.attributes);
          if (alignement && attrs.align === undefined) attrs.align = alignement;
          resultat.insert('\n', Object.keys(attrs).length ? attrs : undefined);
        } else {
          const attrs = Object.assign({}, inline, op.attributes);
          resultat.insert(morceau, Object.keys(attrs).length ? attrs : undefined);
        }
      });
    });
    return resultat;
  });
}

// Texte copié depuis l'application Claude (bouton « Copier ») ou un autre outil qui
// écrit en « Markdown » : la mise en forme y est notée avec des symboles (**gras**,
// *italique*, « ## » pour un titre, « - » pour une puce) et le presse-papiers ne
// contient que ce texte brut, sans aucune mise en forme. Sans conversion, ces
// symboles apparaissaient tels quels ou la mise en page était perdue. On reconnaît ce
// format et on le transforme en vraie mise en forme au moment du collage.
function ressembleMarkdown(texte) {
  return /(^|\n)[ \t]{0,3}(#{1,6}[ \t]|[-*+][ \t]|\d+[.)][ \t]|>)|\*\*[^*\n]+\*\*|__[^_\n]+__|(^|[\s(])\*[^*\s][^*\n]*\*|~~[^~\n]+~~|\[[^[\]\n]+\]\(https?:\/\/[^)\s]+\)/.test(texte);
}

function markdownEnLigneVersHtml(texte) {
  let t = echapperHtml(texte);
  t = t.replace(/`([^`\n]+)`/g, '$1');
  t = t.replace(/\[([^[\]\n]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g, '<a href="$2">$1</a>');
  t = t.replace(/(\*\*\*|___)(?=\S)([^\n]*?\S)\1/g, '<strong><em>$2</em></strong>');
  t = t.replace(/(\*\*|__)(?=\S)([^\n]*?\S)\1/g, '<strong>$2</strong>');
  t = t.replace(/(^|[^*\w])\*(?=\S)([^*\n]*?\S)\*(?!\*)/g, '$1<em>$2</em>');
  t = t.replace(/(^|[^_\w])_(?=\S)([^_\n]*?\S)_(?![_\w])/g, '$1<em>$2</em>');
  t = t.replace(/~~(?=\S)([^~\n]*?\S)~~/g, '<s>$1</s>');
  return t;
}

function markdownVersHtml(texte) {
  const lignes = String(texte || '').replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let liste = '';
  const fermerListe = () => { if (liste) { html.push('</' + liste + '>'); liste = ''; } };
  lignes.forEach(ligne => {
    const brute = ligne.trim();
    let m;
    if (!brute || /^([-*_])(\s*\1){2,}$/.test(brute)) { fermerListe(); return; }
    // (« brute » est déjà sans espace aux bouts : après les espaces vient toujours un caractère
    // visible — une seule façon de lire la ligne, SonarCloud S8786)
    if ((m = brute.match(/^(#{1,6})\s+(\S.*)$/))) {
      fermerListe();
      const niveau = Math.min(m[1].length, 3);
      let titre = m[2];  // « ## Titre ## » : dièses de fin retirés
      while (titre.endsWith('#')) titre = titre.slice(0, -1);
      html.push('<h' + niveau + '>' + markdownEnLigneVersHtml(titre.trimEnd()) + '</h' + niveau + '>');
    } else if ((m = brute.match(/^[-*+•]\s+(\S.*)$/)) || (m = brute.match(/^\d+[.)]\s+(\S.*)$/))) {
      const type = /^\d/.test(brute) ? 'ol' : 'ul';
      if (liste !== type) { fermerListe(); html.push('<' + type + '>'); liste = type; }
      html.push('<li>' + markdownEnLigneVersHtml(m[1]) + '</li>');
    } else if ((m = brute.match(/^>\s?(.*)$/))) {
      fermerListe();
      html.push('<blockquote>' + markdownEnLigneVersHtml(m[1]) + '</blockquote>');
    } else {
      fermerListe();
      html.push('<p>' + markdownEnLigneVersHtml(brute) + '</p>');
    }
  });
  fermerListe();
  return html.join('');
}

function ajouterCollageMarkdown(quill) {
  if (!quill || !quill.root || !quill.clipboard) return;
  // Phase de capture : passe avant le gestionnaire de collage de Quill.
  quill.root.addEventListener('paste', (e) => {
    const donnees = e.clipboardData;
    if (!donnees) return;
    const html = donnees.getData('text/html') || '';
    const texte = donnees.getData('text/plain') || '';
    if (html.trim() || !texte.trim() || !ressembleMarkdown(texte)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const selection = quill.getSelection(true) || { index: quill.getLength(), length: 0 };
    if (selection.length) quill.deleteText(selection.index, selection.length, 'user');
    const avant = quill.getLength();
    quill.clipboard.dangerouslyPasteHTML(selection.index, markdownVersHtml(texte), 'user');
    quill.setSelection(selection.index + (quill.getLength() - avant), 0, 'silent');
  }, true);
}

function creerEditeurRiche(idConteneur, placeholder) {
  const conteneur = document.getElementById(idConteneur);
  if (!conteneur) return null;
  if (typeof Quill === 'undefined') return creerRepliEditeur(conteneur, placeholder);
  const quill = new Quill(conteneur, {
    theme: 'snow',
    placeholder: placeholder || 'Écrivez ici… (vous pouvez coller un texte déjà mis en forme depuis Word)',
    modules: {
      toolbar: [
        ['bold', 'italic', 'underline', 'strike'],
        [{ header: [1, 2, 3, false] }],
        [{ align: [] }],
        [{ list: 'ordered' }, { list: 'bullet' }],
        ['blockquote', 'link'],
        ['clean']
      ]
    }
  });
  ajouterLectureStylesCollage(quill);
  ajouterCollageMarkdown(quill);
  // Les liens « Modifier / Retirer » de la bulle de lien de Quill n'ont pas d'adresse :
  // href="#" les rend lisibles par Google et les lecteurs d'écran (Lighthouse, 12/10/2026).
  // Quill gère lui-même le clic (il annule la navigation).
  conteneur.querySelectorAll('.ql-tooltip a:not([href])').forEach(a => { a.setAttribute('href', '#'); a.setAttribute('role', 'button'); });
  // Le script Quill peut charger sans sa feuille de style associée (CDN lent ou
  // partiellement indisponible sur le réseau du visiteur) : l'éditeur serait alors
  // fonctionnel mais complètement non stylé — en particulier, le menu déroulant des
  // titres (H2/H3) resterait déplié en permanence au lieu d'être masqué par défaut
  // (symptôme observé : gros triangles superposés, bien plus déroutant qu'un champ
  // simplement vide). "display:none" par défaut sur .ql-picker-options vient
  // uniquement de quill.snow.css — jamais de notre propre feuille — c'est donc un
  // signal fiable que la feuille de style a bien été appliquée.
  const barreOutils = conteneur.previousElementSibling;
  const optionsMenu = barreOutils ? barreOutils.querySelector('.ql-picker-options') : null;
  const stylesAppliques = optionsMenu && getComputedStyle(optionsMenu).display === 'none';
  if (!stylesAppliques) {
    if (barreOutils) barreOutils.remove();
    return creerRepliEditeur(conteneur, placeholder);
  }
  return quill;
}

// (16/11/2026, audit B-P12) l'éditeur riche « différé » (editeurRicheDiffere, preparerEditeursDifferes, chargerQuill) n'était
// plus appelé nulle part depuis la nouvelle Administration : retiré.
// La poignée d'un éditeur différé, ou l'éditeur lui-même. Lire ou remplir une poignée pas
// encore prête serait une erreur silencieuse (texte vide enregistré) : on la signale.
function editeurReel(quill) {
  if (!quill || typeof quill.preparer !== 'function') return quill;
  if (!quill.pret) throw new Error('Éditeur de texte pas encore préparé : attendre preparer()');
  return quill.editeur;
}

// Charge un contenu existant (nouveau HTML ou ancien texte brut) dans un éditeur Quill —
// utilisé à l'ouverture du formulaire de modification d'une fiche déjà publiée.
function chargerContenuDansEditeur(quill, texte) {
  quill = editeurReel(quill);
  if (!quill) return;
  quill.root.innerHTML = texteEstDejaHtml(texte) ? String(texte) : convertirTexteBrutEnHtml(texte);
}

// Lit le HTML actuel d'un éditeur Quill, ou '' s'il est resté vide — Quill laisse
// toujours au moins "<p><br></p>" même sans saisie, il faut donc le détecter via le
// texte brut plutôt que de tester le HTML directement.
function lireContenuEditeur(quill) {
  quill = editeurReel(quill);
  if (!quill) return '';
  return quill.getText().trim() ? quill.root.innerHTML : '';
}

// ================== Effets sonores ==================
// Bruit blanc (souffle de l'effet « Rideau » ; le son du menu est retiré depuis le 13/11/2026) tiré par le générateur sûr du
// navigateur, par paquets (getRandomValues accepte au plus 65 536 octets à la fois).
function remplirBruitBlanc(donnees) {
  const paquet = new Uint32Array(16384);
  for (let i = 0; i < donnees.length; i += paquet.length) {
    crypto.getRandomValues(paquet);
    const n = Math.min(paquet.length, donnees.length - i);
    for (let k = 0; k < n; k++) donnees[i + k] = paquet[k] / 2147483648 - 1;
  }
}
// Demande de la propriétaire (29/09/2026) : un son discret au clic sur
// « Entrer » (porte d'entrée de l'accueil), pour commencer. Le son est fabriqué par le
// navigateur (Web Audio) : aucun fichier à télécharger, rien qui ralentisse le site.
// Il ne se joue qu'après un geste du visiteur (les navigateurs l'imposent de toute
// façon) et jamais si le visiteur a coupé le son (clé ma2m_son_coupe).
window.jouerSon = function (nom) {
  try {
    if (localStorage.getItem('ma2m_son_coupe') === '1') return;
  } catch (e) {}
  try {
    const Contexte = window.AudioContext || window.webkitAudioContext;
    if (!Contexte) return;
    const ctx = window.__ma2mAudio || (window.__ma2mAudio = new Contexte());
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + 0.02;
    const sortie = ctx.createGain();
    sortie.gain.value = 2.5;
    sortie.connect(ctx.destination);
    if (nom === 'entree') {
      // « Rideau » (choisi par la propriétaire parmi 5 essais) : souffle d'air filtré
      // qui monte puis retombe, comme un rideau de défilé qui s'ouvre (≈ 1,8 s).
      const taille = Math.floor(ctx.sampleRate * 2);
      const tampon = ctx.createBuffer(1, taille, ctx.sampleRate);
      const donnees = tampon.getChannelData(0);
      remplirBruitBlanc(donnees);
      const souffle = ctx.createBufferSource();
      souffle.buffer = tampon;
      const filtre = ctx.createBiquadFilter();
      filtre.type = 'bandpass';
      filtre.Q.value = 0.8;
      filtre.frequency.setValueAtTime(300, t);
      filtre.frequency.exponentialRampToValueAtTime(3500, t + 0.9);
      filtre.frequency.exponentialRampToValueAtTime(1200, t + 1.8);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      souffle.connect(filtre); filtre.connect(gain); gain.connect(sortie);
      souffle.start(t); souffle.stop(t + 2);
    } else if (nom === 'coeur') {
      // Petite note cristalline (mi aigu + son harmonique), ≈ 0,3 s.
      [[1318.5, 0.05, 0.35], [2637, 0.012, 0.2]].forEach(([frequence, volume, duree]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = frequence;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
        osc.connect(gain); gain.connect(sortie);
        osc.start(t); osc.stop(t + duree + 0.05);
      });
    } else if (nom === 'envoi') {
      // « Bien reçu » : deux notes douces qui montent (sol puis do), ≈ 0,6 s.
      [[783.99, 0], [1046.5, 0.15]].forEach(([frequence, decalage]) => {
        const debut = t + decalage;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = frequence;
        gain.gain.setValueAtTime(0.0001, debut);
        gain.gain.exponentialRampToValueAtTime(0.06, debut + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, debut + 0.45);
        osc.connect(gain); gain.connect(sortie);
        osc.start(debut); osc.stop(debut + 0.5);
      });
    }
  } catch (e) {}
};

// Sur iPhone/iPad, le son n'est autorisé que s'il est « réveillé » pendant un geste
// du visiteur. Les formulaires jouent leur son après l'envoi (donc après ce geste) :
// on réveille le lecteur audio dès le clic sur « Envoyer », sans rien jouer.
document.addEventListener('submit', () => {
  try {
    if (localStorage.getItem('ma2m_son_coupe') === '1') return;
    const Contexte = window.AudioContext || window.webkitAudioContext;
    if (!Contexte) return;
    const ctx = window.__ma2mAudio || (window.__ma2mAudio = new Contexte());
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) {}
}, true);

// Libère la place réservée au bloc « À la une » (classe .une-reservee, voir
// css/style.css) dès qu'il est rempli, que le message « Aucune… » s'affiche, ou
// au bout de 12 s au plus tard (connexion coupée) : jamais de grand vide durable.
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.une-reservee').forEach(zone => {
    const vide = zone.parentElement ? zone.parentElement.querySelector('[id$="-vide"]') : null;
    let observateur = null;
    let minuteur = null;
    function liberer() {
      zone.classList.remove('une-reservee');
      if (observateur) observateur.disconnect();
      clearTimeout(minuteur);
    }
    function verifier() {
      if (zone.children.length || (vide && getComputedStyle(vide).display !== 'none')) liberer();
    }
    minuteur = setTimeout(liberer, 12000);
    if (window.MutationObserver) {
      observateur = new MutationObserver(verifier);
      observateur.observe(zone, { childList: true });
      if (vide) observateur.observe(vide, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    verifier();
  });
});

// ================== Partage d'une actualité / d'un événement ==================
// Demande de la propriétaire (29/09/2026) : quand une fiche est ouverte, l'adresse
// du navigateur devient celle de CETTE fiche (?actu=ID ou ?evenement=ID), et des
// boutons Partager / WhatsApp / Copier le lien envoient ce lien précis. Collé dans
// WhatsApp, Facebook…, il affiche l'aperçu de la fiche (voir middleware.js).
// Appelé par les pages actualités/événements (FR et EN) à l'ouverture et à la
// fermeture de la fiche.
(function () {
  let ficheCourante = null;
  function anglais() { return (document.documentElement.lang || '').indexOf('en') === 0; }
  function remplacerAdresse(url) {
    try { history.replaceState(history.state, '', url.pathname + url.search + url.hash); } catch (e) {}
  }
  // Liens marqués (UTM, validé le 29/09) : Google Analytics indique ensuite d'où
  // viennent les visiteurs (WhatsApp, lien copié, partage du téléphone) et pour
  // quelle fiche. L'aperçu du lien (middleware.js) n'en est pas affecté.
  function lienFiche(source) {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set(ficheCourante.param, ficheCourante.id);
    if (source) {
      url.searchParams.set('utm_source', source);
      url.searchParams.set('utm_medium', 'partage');
      url.searchParams.set('utm_campaign', ficheCourante.param === 'evenement' ? 'evenement' : 'actualite');
    }
    return url.toString();
  }
  async function copierLien(lien, bouton) {
    let ok = false;
    try { await navigator.clipboard.writeText(lien); ok = true; } catch (e) {
      try {
        const zone = document.createElement('textarea');
        zone.value = lien; zone.setAttribute('readonly', ''); zone.style.position = 'fixed'; zone.style.opacity = '0';
        document.body.appendChild(zone); zone.select(); ok = document.execCommand('copy'); zone.remove();
      } catch (x) {}
    }
    const avant = bouton.textContent;
    bouton.textContent = ok ? (anglais() ? '✓ Link copied' : '✓ Lien copié') : (anglais() ? 'Copy failed' : 'Copie impossible');
    setTimeout(() => { bouton.textContent = avant; }, 2200);
  }
  async function clicPartage(e) {
    const bouton = e.target.closest('[data-partage]');
    if (!bouton || !ficheCourante) return;
    const titre = ficheCourante.titre;
    const action = bouton.dataset.partage;
    const lien = lienFiche(action === 'whatsapp' ? 'whatsapp' : action === 'partager' ? 'partage_telephone' : 'lien_copie');
    if (action === 'partager' && navigator.share) {
      try { await navigator.share({ title: titre, text: titre, url: lien }); } catch (x) {}
    } else if (action === 'whatsapp') {
      window.open('https://wa.me/?text=' + encodeURIComponent((titre ? titre + '\n' : '') + lien), '_blank', 'noopener');
    } else {
      void copierLien(lien, bouton);
    }
  }
  window.ficheOuverte = function (param, id, titre) {
    try {
      if (!id) return;
      ficheCourante = { param: param, id: id, titre: titre || '' };
      const url = new URL(location.href);
      url.searchParams.set(param, id);
      remplacerAdresse(url);
      let barre = document.getElementById('news-modal-partage');
      if (!barre) {
        const texte = document.getElementById('news-modal-texte');
        if (!texte) return;
        const en = anglais();
        barre = document.createElement('div');
        barre.id = 'news-modal-partage';
        barre.className = 'fiche-partage';
        barre.innerHTML =
          (navigator.share ? '<button type="button" class="fiche-partage-btn" data-partage="partager">' + (en ? '↗ Share' : '↗ Partager') + '</button>' : '') +
          '<button type="button" class="fiche-partage-btn" data-partage="whatsapp">WhatsApp</button>' +
          '<button type="button" class="fiche-partage-btn" data-partage="copier">' + (en ? '🔗 Copy link' : '🔗 Copier le lien') + '</button>';
        texte.insertAdjacentElement('beforebegin', barre);
        barre.addEventListener('click', clicPartage);
      }
    } catch (e) {}
  };
  window.ficheFermee = function () {
    try {
      ficheCourante = null;
      const url = new URL(location.href);
      if (!url.searchParams.has('actu') && !url.searchParams.has('evenement')) return;
      url.searchParams.delete('actu');
      url.searchParams.delete('evenement');
      remplacerAdresse(url);
    } catch (e) {}
  };
})();

// Pages de l'agence (Administration) : ni pastille « Nous contacter », ni visite comptée
function pageAdministration() { return /^\/admin(\/|$)/.test(window.location.pathname) || window.location.pathname.includes('tableau-de-bord'); }
// Application MA2M Mannequin (/app/, 25/10/2026) : son propre menu et son service worker
// (app/sw.js) — ni pastille WhatsApp, ni visite comptée
function pageApplicationMannequin() { return /^\/app(\/|$)/.test(window.location.pathname); }

// Pastille WhatsApp flottante, injectée sur toutes les pages publiques
document.addEventListener('DOMContentLoaded', () => {
  if (pageAdministration() || pageApplicationMannequin()) return;
  const bouton = document.createElement('a');
  bouton.href = MA2M_WHATSAPP;
  bouton.target = '_blank';
  bouton.rel = 'noopener';
  bouton.className = 'whatsapp-flottant';
  const libelle = (document.documentElement.lang || '').indexOf('en') === 0 ? 'Contact us on WhatsApp' : 'Nous contacter sur WhatsApp';
  bouton.setAttribute('aria-label', libelle);
  bouton.innerHTML = '<svg viewBox="0 0 32 32" fill="#fff"><path d="M16.001 3C9.373 3 4 8.373 4 15c0 2.386.7 4.61 1.902 6.475L4 29l7.727-1.868A11.94 11.94 0 0016 27c6.628 0 12-5.373 12-12S22.629 3 16.001 3zm0 21.6c-1.98 0-3.833-.55-5.41-1.505l-.388-.23-4.586 1.108 1.146-4.47-.253-.397A9.58 9.58 0 016.4 15c0-5.302 4.299-9.6 9.601-9.6 5.301 0 9.6 4.298 9.6 9.6 0 5.301-4.299 9.6-9.6 9.6zm5.263-7.19c-.288-.144-1.705-.841-1.969-.937-.264-.096-.456-.144-.648.144-.192.288-.744.937-.912 1.129-.168.192-.336.216-.624.072-.288-.144-1.216-.448-2.316-1.428-.856-.763-1.434-1.706-1.602-1.994-.168-.288-.018-.443.126-.587.129-.129.288-.336.432-.504.144-.168.192-.288.288-.48.096-.192.048-.36-.024-.504-.072-.144-.648-1.563-.888-2.14-.234-.562-.472-.486-.648-.495-.168-.009-.36-.011-.552-.011-.192 0-.504.072-.768.36-.264.288-1.008.985-1.008 2.403s1.032 2.786 1.176 2.978c.144.192 2.03 3.1 4.92 4.347.688.297 1.224.474 1.643.606.69.22 1.318.189 1.815.115.554-.083 1.705-.697 1.945-1.371.24-.674.24-1.251.168-1.371-.072-.12-.264-.192-.552-.336z"/></svg>';
  // rangée dans une zone repère (« aside ») : les lecteurs d'écran la trouvent dans la liste
  // des zones de la page (accessibilité axe « region », 26/10/2026) ; position fixe inchangée
  const zone = document.createElement('aside');
  zone.setAttribute('aria-label', libelle);
  zone.appendChild(bouton);
  document.body.appendChild(zone);
  // Discrète pendant la lecture (20/10/2026, visites « comme un humain ») : posée sur le coin
  // de l'écran, elle cachait des titres, des noms et des champs. Elle s'efface quand on descend
  // dans la page ou qu'on remplit un champ, et revient dès qu'on remonte.
  let dernierY = window.scrollY;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (Math.abs(y - dernierY) < 6) return;
    bouton.classList.toggle('whatsapp-discret', y > dernierY && y > 120);
    dernierY = y;
  }, { passive: true });
  const estChamp = (el) => el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]), select, textarea');
  document.addEventListener('focusin', (e) => { if (estChamp(e.target)) bouton.classList.add('whatsapp-saisie'); });
  document.addEventListener('focusout', (e) => { if (estChamp(e.target)) bouton.classList.remove('whatsapp-saisie'); });
});

// Identifiant anonyme de visiteur, pour compter les visiteurs uniques (statistiques
// du tableau de bord). Avant le 30/09/2026, l'adresse IP du visiteur était envoyée à
// un service extérieur (ipify) pour en tirer une empreinte : retiré (données
// minimales, aucun service tiers). Désormais : un simple nombre tiré au hasard,
// sans lien avec la personne — gardé dans ce navigateur seulement si le visiteur a
// accepté les cookies de mesure d'audience, sinon valable pour la visite en cours.
async function empreinteVisiteur() {
  const nouveau = () => {
    const octets = new Uint8Array(32);
    crypto.getRandomValues(octets);
    return Array.from(octets).map(b => b.toString(16).padStart(2, '0')).join('');
  };
  try {
    let accord = false;
    try { accord = localStorage.getItem('ma2m_cookies') === 'oui'; } catch (e) {}
    const stockage = accord ? localStorage : sessionStorage;
    let id = stockage.getItem('ma2m_visiteur');
    if (!id) { id = nouveau(); stockage.setItem('ma2m_visiteur', id); }
    return id;
  } catch (e) {
    try { return nouveau(); } catch (x) { return null; }
  }
}

// Doit être EXACTEMENT le même texte que celui défini côté script Google
// Apps Script (CLE_ATTENDUE) — évite qu'un script tiers, qui aurait
// simplement trouvé l'adresse du endpoint, puisse l'appeler directement en
// dehors du site. Ce n'est pas un secret absolu (visible ici, comme
// n'importe quel code de ce fichier public), mais ça arrête l'immense
// majorité des abus automatisés qui ne visitent jamais le vrai site.
const CLE_SCRIPT_PHOTOS_DRIVE = 'b56772fb9c5075517dc36a6b20db10734701e262274f3beb';

// Envoi des photos (candidature/inscription) vers Google Drive via l'Apps
// Script partagé — centralise ce qui était dupliqué à l'identique entre
// candidature.html et inscription-mannequin.html (FR/EN), et ajoute une
// vraie tentative de nouvel essai : jusqu'ici, une simple coupure réseau
// pendant l'envoi faisait perdre les photos pour de bon, sans aucun moyen
// de rattraper le coup. Un second essai automatique, après une courte
// pause, résout la grande majorité des échecs purement transitoires.
// Délai maximum pour une attente réseau : si la promesse ne répond pas à temps, elle échoue avec
// une erreur dont le code est « delai » (mauvaise connexion : on prévient au lieu d'attendre sans fin).
function avecDelai(promesse, ms) {
  let minuteur;
  const delai = new Promise((_, echec) => { minuteur = setTimeout(() => echec(Object.assign(new Error('Délai dépassé'), { code: 'delai' })), ms); });
  return Promise.race([promesse, delai]).finally(() => clearTimeout(minuteur));
}

// Envoi d'un formulaire public (candidature, contact, demande de sélection) avec patience.
// La base limite le nombre d'envois par minute (protection contre les robots). Lors d'un
// vrai afflux (annonce de casting, jour de casting où tout le monde est sur le même
// Wi-Fi), un envoi refusé pour cette seule raison était perdu avec « Erreur lors de
// l'envoi » (constaté lors de l'audit du 30/09). Il est désormais retenté tout seul,
// en affichant un compte à rebours. Les autres erreurs sont renvoyées telles quelles.
// ---- Anti-robots des formulaires publics (Extension 152, 01/11/2026, clé Cloudflare Turnstile de la propriétaire) ----
// Candidature, Contact et Demande d'un recruteur passent par le serveur (api/portail.js, action « formulaire »),
// qui vérifie le jeton Turnstile. Le contrôle est invisible pour la plupart des visiteurs ; une case à cocher
// n'apparaît (en bas de l'écran) que si Cloudflare a un doute.
const CLE_SITE_TURNSTILE = '0x4AAAAAAFvunC6ncjwuy5if';  // (clé publique ; la clé secrète est seulement sur le serveur)
const TABLES_ANTI_ROBOTS = ['casting_applications', 'messages_contact', 'recruiter_requests', 'cours_talons'];
let chargementTurnstile = null;
function chargerTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!chargementTurnstile) chargementTurnstile = new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true; s.onload = () => (window.turnstile ? ok(window.turnstile) : ko(new Error('Turnstile absent')));
    s.onerror = () => { chargementTurnstile = null; ko(new Error('Turnstile injoignable')); };
    document.head.appendChild(s);
  });
  return chargementTurnstile;
}
// un jeton neuf (à usage unique) ; null si Cloudflare ne répond pas (le serveur dira alors ce qu'il faut faire) ;
// la raison d'un échec est gardée dans raisonJetonAntiRobot (envoyée au serveur, qui la note au journal)
let raisonJetonAntiRobot = '';
async function jetonAntiRobot() {
  raisonJetonAntiRobot = '';
  try {
    const ts = await chargerTurnstile();
    return await new Promise((ok) => {
      const boite = document.createElement('div');
      boite.className = 'anti-robot';
      Object.assign(boite.style, { position: 'fixed', left: '50%', bottom: '16px', transform: 'translateX(-50%)', zIndex: '100000' });
      document.body.appendChild(boite);
      let fini = false;
      const finir = (j) => { if (fini) return; fini = true; clearTimeout(minuteur); try { ts.remove(id); } catch (e) { /* déjà retiré */ } boite.remove(); ok(j); };
      const minuteur = setTimeout(() => { raisonJetonAntiRobot = 'délai de 60 s dépassé'; finir(null); }, 60000);
      const id = ts.render(boite, { sitekey: CLE_SITE_TURNSTILE, appearance: 'interaction-only', language: document.documentElement.lang === 'en' ? 'en' : 'fr',
        callback: (j) => finir(j), 'error-callback': (code) => { raisonJetonAntiRobot = 'erreur Turnstile ' + code; finir(null); return true; }, 'expired-callback': () => { raisonJetonAntiRobot = 'jeton expiré'; finir(null); } });
    });
  } catch (e) { raisonJetonAntiRobot = 'script Cloudflare non chargé (' + ((e && e.message) || e) + ')'; return null; }
}
// (24/11/2026, décision de la propriétaire) candidature d'une personne mineure : coordonnées du parent recopiées des
// siennes ? 'telephone', 'email', 'nom' ou null. Même règle que la base (supabase-parent-candidature.sql) : les 8
// derniers chiffres du numéro ; le nom sans civilité, sans accents, mots dans n'importe quel ordre (le nom de famille seul
// peut être le même). Partagée par le formulaire (js/candidature-etapes.js) et l'Administration (js/admin/site-dossiers.js).
// mots d'un nom, comparables (sans civilité, sans accents, rangés) : même règle que nom_comparable dans la base
function motsDuNom(x) {
  return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/^\s*(madame|mademoiselle|monsieur|mme|mlle|mr|m)\.?\s+/, '').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}
// (24/11/2026, essai réel) le nom donné par le parent fait-il entièrement partie du nom de l'enfant ? Ce n'est pas
// bloqué (en Côte d'Ivoire, un enfant porte souvent les noms de ses parents) : l'Administration le signale seulement.
function nomPrisDansNomEnfant(parentNom, enfantNom) {
  const parent = motsDuNom(parentNom), enfant = motsDuNom(enfantNom);
  return parent.length > 0 && parent.every((m) => enfant.includes(m));
}
// Accord nominatif du parent d'une personne mineure (24/11/2026 pour la candidature ; 30/11/2026, décision de la
// propriétaire : aussi pour les cours de talons). Une case cochée par l'enfant ne prouve rien : tant que le nom du parent
// n'est pas écrit, la case est inactive ; ensuite, elle devient « Je soussigné(e) [parent], parent ou tuteur légal de
// [enfant], certifie autoriser [objet]… ». o : { label, caseACocher, mineur, parentNom, nomEnfant, texteMajeur (HTML de la
// case pour un majeur), objet: [fr, en], lienClasse }
function majAccordParent(o) {
  const lien = '<a href="politique-confidentialite.html" target="_blank" rel="noopener"' + (o.lienClasse ? ' class="' + o.lienClasse + '"' : '') + '>' + T('politique de confidentialité', 'privacy policy') + '</a>';
  // (30/11/2026, relecture) l'accord est signé par UNE personne : si le nom du parent, de l'enfant ou la majorité change
  // après la case cochée, la case se décoche (sinon « Je soussigné(e) M. Yao » paraîtrait coché par quelqu'un d'autre)
  const signataire = o.mineur ? String(o.parentNom || '').trim() + '|' + String(o.nomEnfant || '').trim() : 'majeur';
  if (o.caseACocher.dataset.signataire !== undefined && o.caseACocher.dataset.signataire !== signataire) o.caseACocher.checked = false;
  o.caseACocher.dataset.signataire = signataire;
  if (!o.mineur) { o.label.innerHTML = o.texteMajeur.replace('{lien}', lien); o.caseACocher.disabled = false; return; }
  const parent = String(o.parentNom || '').trim(), enfant = String(o.nomEnfant || '').trim();
  if (!parent) {
    o.label.innerHTML = T('Merci de renseigner ci-dessus le nom du parent ou tuteur légal pour activer ce consentement. *', 'Please enter the name of the parent or legal guardian above to enable this consent. *');
    o.caseACocher.checked = false; o.caseACocher.disabled = true;
    return;
  }
  o.caseACocher.disabled = false;
  o.label.innerHTML = T(
    `Je soussigné(e) <strong>${echapperHtml(parent)}</strong>, parent ou tuteur légal${enfant ? ` de <strong>${echapperHtml(enfant)}</strong>` : ''}, certifie autoriser ${o.objet[0]} et avoir pris connaissance de la ${lien}. *`,
    `I, the undersigned <strong>${echapperHtml(parent)}</strong>, parent or legal guardian${enfant ? ` of <strong>${echapperHtml(enfant)}</strong>` : ''}, certify that I authorise ${o.objet[1]} and have read the ${lien}. *`);
}
function coordonneesParentCopiees(c) {
  const chiffres = (x) => String(x || '').replace(/\D/g, '').slice(-8);
  const nom = (x) => motsDuNom(x).join(' ');
  const tel = chiffres(c.parentTelephone);
  if (tel.length >= 6 && tel === chiffres(c.telephone)) return 'telephone';
  if (String(c.parentEmail || '').trim() && String(c.parentEmail).trim().toLowerCase() === String(c.email || '').trim().toLowerCase()) return 'email';
  if (nom(c.parentNom) && nom(c.parentNom) === nom(c.nom)) return 'nom';
  return null;
}
async function envoyerFormulairePublic(table, ligne, dejaRedemande) {
  const jeton = await jetonAntiRobot();
  const rep = await fetch('/api/portail', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'formulaire', table, ligne, jeton, raisonJeton: raisonJetonAntiRobot }) })
    .catch(() => null);
  if (!rep) return { error: { message: 'Connexion interrompue.' } };
  const r = await rep.json().catch(() => ({}));
  if (rep.ok) return { error: null };
  // (16/11/2026, anti-robots strict) : un jeton refusé ou perdu est redemandé UNE fois, sans rien demander au visiteur
  // (Cloudflare n'affiche une case à cocher que s'il a un doute).
  if (rep.status === 403 && r.robot && !dejaRedemande) return envoyerFormulairePublic(table, ligne, true);
  // (beaucoup d'envois : même code que l'ancienne règle de la base, le navigateur patiente et réessaie)
  return { error: { code: rep.status === 429 ? '42501' : String(rep.status), message: r.error || 'Envoi refusé.', pasPret: !!r.pasPret, creneauPris: !!r.creneauPris, parentIdentique: !!r.parentIdentique, retires: Array.isArray(r.retires) ? r.retires : null } };
}
async function insererAvecPatience(table, ligne, surAttente) {
  // (30/11/2026, simulation de 400 envois à la même minute avec les limites de la base : avec 3 nouveaux essais, 60 % des
  // personnes voyaient une erreur ; avec 6, la page attend jusqu'à ~4 min 30 et la plupart des envois passent)
  const attentes = [15, 25, 35, 45, 60, 90];
  for (let essai = 0; ; essai++) {
    const { error } = TABLES_ANTI_ROBOTS.includes(table) ? await envoyerFormulairePublic(table, ligne) : await sb.from(table).insert(ligne);
    if (!error) return { error: null };
    // Déjà enregistré lors d'un essai précédent dont la réponse s'est perdue.
    if (error.code === '23505' && ligne && ligne.id) return { error: null };
    const limiteAtteinte = error.code === '42501' || /row-level security/i.test(error.message || '');
    if (!limiteAtteinte || essai >= attentes.length) return { error };
    for (let reste = attentes[essai]; reste > 0; reste--) {
      if (surAttente) surAttente(reste);
      await new Promise(ok => setTimeout(ok, 1000));
    }
  }
}
function texteAttenteEnvoi(secondes) {
  return (document.documentElement.lang || '').indexOf('en') === 0
    ? `Many submissions right now, trying again automatically in ${secondes} s. Please keep this page open.`
    : `Beaucoup d'envois en ce moment, nouvel essai automatique dans ${secondes} s. Merci de garder la page ouverte.`;
}

// Photos de candidature / d'inscription envoyées vers Google Drive (partagé le 11/10/2026 :
// avant, recopié dans les formulaires de candidature, l'inscription FR/EN et le tableau de bord).
// Les photos (parfois des milliers lors d'un gros casting) vont vers Drive plutôt que vers
// Supabase, pour ne pas charger son stockage gratuit ; seul le lien est enregistré.
const URL_SCRIPT_PHOTOS_CASTING = 'https://script.google.com/macros/s/AKfycbxzPeaTLvMqZKtBvJJabLeZBh6JJ9ZaggPYUY8XAoh1-tyBq1Byi3lBm3SkhkH8rqNxxg/exec';

// Message sous un formulaire, jauges d'envoi, taille en Mo et durée d'une vidéo : partagés le 08/11/2026 entre la
// candidature (js/formulaire-candidature.js) et l'inscription aux cours de talons (js/cours-talons.js).
function afficherMsg(el, texte, type) {
  // même message qu'au tap précédent : il « clignote » pour montrer que le bouton a bien réagi (journal du 11/11/2026 :
  // « Envoyer ma candidature » tapé 4 fois en 2 s, le message d'erreur restant identique, rien ne semblait bouger)
  const memeMessage = el.textContent === texte && el.classList.contains(type);
  el.className = 'form-msg ' + type;
  el.textContent = texte;
  if (memeMessage) { void el.offsetWidth; el.classList.add('rappel'); }
  // le message ramené à l'écran : sur un petit téléphone, il restait hors de vue et le visiteur
  // tapait « Envoyer » encore et encore sans savoir pourquoi rien ne partait (journal du 19/10/2026)
  if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// Durée lue directement dans le fichier (boîte « mvhd » des vidéos MP4/MOV/3GP de
// téléphone) : l'ancienne méthode passait par un lecteur vidéo que la sécurité du
// site bloque (journal du 30/09 : « media-src → blob »). null si illisible.
async function dureeVideo(fichier) {
  try {
    const octets = new Uint8Array(await fichier.arrayBuffer());
    const vue = new DataView(octets.buffer);
    for (let i = 4; i < octets.length - 32; i++) {
      if (octets[i] !== 0x6d || octets[i + 1] !== 0x76 || octets[i + 2] !== 0x68 || octets[i + 3] !== 0x64) continue; // "mvhd"
      const version = octets[i + 4];
      const echelle = vue.getUint32(i + (version === 1 ? 24 : 16));
      const duree = version === 1
        ? vue.getUint32(i + 28) * 4294967296 + vue.getUint32(i + 32)
        : vue.getUint32(i + 20);
      return echelle ? duree / echelle : null;
    }
  } catch (e) {}
  return null;
}

function majJauge(id, pc, titre) {
  const j = document.getElementById(id);
  if (!j) return;
  pc = Math.max(0, Math.min(100, Math.round(pc)));
  j.classList.remove('u-hidden', 'en-erreur');
  j.classList.toggle('terminee', pc >= 100);
  j.querySelector('.jauge-remplie').style.width = pc + '%';
  j.querySelector('.jauge-pc').textContent = pc + ' %';
  j.setAttribute('aria-valuenow', pc);
  if (titre) j.querySelector('.jauge-titre').textContent = titre;
}
function jaugeEnErreur(id, titre) {
  const j = document.getElementById(id);
  if (!j) return;
  j.classList.add('en-erreur'); j.classList.remove('terminee');
  if (titre) j.querySelector('.jauge-titre').textContent = titre;
}
function cacherJauge(id) { const j = document.getElementById(id); if (j) j.classList.add('u-hidden'); }
// Crée une jauge vide (même structure que celles écrites dans les pages) : une par photo pendant l'envoi
// (cours de talons et candidatures, 10/11/2026 : chaque photo a sa barre, verte une fois arrivée).
function creerJauge(id) {
  const j = document.createElement('div'); j.id = id; j.className = 'jauge';
  j.setAttribute('role', 'progressbar'); j.setAttribute('aria-valuemin', '0'); j.setAttribute('aria-valuemax', '100');
  const haut = document.createElement('div'); haut.className = 'jauge-haut';
  const titre = document.createElement('span'); titre.className = 'jauge-titre';
  const pc = document.createElement('span'); pc.className = 'jauge-pc'; pc.textContent = '0 %';
  const barre = document.createElement('div'); barre.className = 'jauge-barre';
  const remplie = document.createElement('span'); remplie.className = 'jauge-remplie';
  haut.append(titre, pc); barre.appendChild(remplie); j.append(haut, barre);
  return j;
}
// Fait avancer doucement des jauges vers un plafond pendant un envoi d'un seul bloc (le navigateur ne dit pas où en
// est l'envoi vers Google) : elles ne restent jamais figées, puis passent à 100 % (vertes) à la réponse.
// Renvoie la fonction qui arrête l'avancée.
function avancerDoucement(ids, depart, plafond, dureeEstimeeMs, titre) {
  const debut = Date.now();
  const pas = () => { const pc = depart + (plafond - depart) * (1 - Math.exp(-(Date.now() - debut) / dureeEstimeeMs)); ids.forEach((id) => majJauge(id, pc, titre)); };
  pas();
  const minuterie = setInterval(pas, 250);
  return () => clearInterval(minuterie);
}
// Envoi rapide des candidatures et des cours de talons (10/11/2026, l'envoi décourageait) : vidéo de 3 minutes au plus,
// allégée en 480p (~6 Mo la minute, son compris) ; photos réduites à 1600 px. Le programme Google Drive refuse plus
// de 60 Mo par vidéo (VIDEO_MAX_OCTETS des pages).
// (30/11/2026, propriétaire : « une vidéo d'1 minute maximum, allégée au maximum ») 1 minute annoncée, petite marge
const VIDEO_DUREE_MAX_SECONDES = 65;
const VIDEO_ENVOI_MAX_OCTETS = 60 * 1024 * 1024;           // limite du programme Google Drive
const VIDEO_ORIGINALE_MAX_OCTETS = 4 * 1024 * 1024 * 1024; // vidéo choisie, avant allègement (3 min en 4K)
// Durée lisible : « 45 s », « 2 min 05 ».
function dureeLisible(d) { const t = Math.round(d); return t < 90 ? t + ' s' : Math.floor(t / 60) + ' min ' + String(t % 60).padStart(2, '0'); }
// Jauges des photos après la réponse de Google : ids = une jauge par photo choisie ; rangs = numéros des photos
// réellement envoyées (une photo illisible est laissée de côté) ; recues = nombre de liens rendus par Google.
// Google rend la liste des photos reçues sans dire laquelle manque : si toutes sont arrivées, toutes passent au vert ;
// sinon aucune n'est donnée pour sûre (jamais une jauge verte pour une photo peut-être perdue). Renvoie le nombre de
// photos manquantes (illisibles comprises).
function jaugesPhotosArrivees(ids, rangs, recues, nomPhoto) {
  ids.forEach((id, i) => {
    if (rangs.indexOf(i) === -1) jaugeEnErreur(id, nomPhoto(i) + T(' : illisible', ': unreadable'));
    else if (recues >= rangs.length) majJauge(id, 100, nomPhoto(i) + T(' : envoyée ✓', ': sent ✓'));
    else if (!recues) jaugeEnErreur(id, nomPhoto(i) + T(' : non envoyée', ': not sent'));
    else jaugeEnErreur(id, nomPhoto(i) + T(` : envoi incomplet (${recues} sur ${rangs.length} reçues)`, `: incomplete (${recues} of ${rangs.length} received)`));
  });
  return ids.length - Math.min(recues, rangs.length);
}
// (30/11/2026) allègement au maximum pour un envoi rapide : 640 px, ~3,5 Mo la minute son compris
const VIDEO_ALLEGEMENT_RAPIDE = { coteLong: 640, debit: 420000, audioDebit: 48000, dejaLegere: 3 * 1024 * 1024 };
const PHOTO_COTE_ENVOI = 1600, PHOTO_QUALITE_ENVOI = 0.82;

const enMo = (octets) => EN ? (octets / 1048576).toFixed(1) + ' MB' : (octets / 1048576).toFixed(1).replace('.', ',') + ' Mo';

async function redimensionnerImage(fichier, coteMax = 2800, qualite = 0.88) {
  // On ne retouche que les JPEG : un PNG/GIF/WebP peut avoir de la transparence,
  // qui deviendrait un fond noir en le convertissant en JPEG (pas de canal alpha).
  const propre = await sansDonneesCachees(fichier, coteMax, qualite);  // (lieu GPS et téléphone retirés, W6)
  if (propre !== fichier) return propre;  // (déjà redessinée : pas une seconde fois)
  if (fichier.type !== 'image/jpeg' || fichier.size < 900 * 1024) return fichier;
  return reduireEnJpeg(fichier, coteMax, qualite);
}

// Réduit une photo (plus grand côté ≤ coteMax) et la réenregistre en JPEG ; garde l'originale
// si le résultat n'est pas plus léger ou si le navigateur échoue. Partagé le 12/10/2026
// (avant, recopié dans js/tableau-de-bord.js pour la photo du responsable) ; s'appuie sur
// redessinerPhoto(), comme la compression des photos du Book.
async function reduireEnJpeg(fichier, coteMax, qualite) {
  const resultat = await redessinerPhoto(fichier, coteMax, (canvas, fin) => canvas.toBlob(blob => {
    if (!blob || blob.size >= fichier.size) { fin(null); return; }
    fin(new File([blob], fichier.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }));
  }, 'image/jpeg', qualite));
  return resultat || fichier;
}

// Photo d'une page du site (ex. photo du fondateur) : JPEG / PNG / WebP de plus de 1,5 Mo
// réduite (2400 px, JPEG) ; sinon gardée telle quelle. Partagé le 22/10/2026 (ancien tableau
// de bord et nouvelle Administration).
// seuil (facultatif) : taille en dessous de laquelle la photo est gardée telle quelle (16/11/2026, audit L-9 :
// photos des actualités et événements, 1600 px dès 400 Ko, au lieu de photos d'origine de plusieurs Mo).
async function allegerPhotoSite(fichier, coteMax = 2400, qualite = 0.88, seuil = 1.5 * 1024 * 1024) {
  const propre = await sansDonneesCachees(fichier, coteMax, qualite);  // (lieu GPS et téléphone retirés, W6)
  if (propre !== fichier) return propre;  // (déjà redessinée : pas une seconde fois)
  if (!/^image\/(jpeg|png|webp)$/.test(fichier.type) || fichier.size < seuil) return fichier;
  return reduireEnJpeg(fichier, coteMax, qualite);
}

// Photo d'un formulaire (candidature, cours de talons) PRÉPARÉE DÈS QU'ELLE EST CHOISIE (12/11/2026 : deux candidates
// d'Intégrer l'agence ont eu « Photo 1 : illisible » à l'envoi, après 8 minutes de formulaire : certains Android ne
// laissent plus lire une photo de la galerie (Google Photos, nuage) quelques minutes après le choix). Convertie (HEIC),
// réduite (1600 px) et COPIÉE EN MÉMOIRE tout de suite : à l'envoi, plus rien à relire sur le téléphone, et c'est
// plus léger. Lève une erreur si la photo est déjà illisible (la personne la choisit à nouveau).
// (16/11/2026, audit R-05 / R-06) seul un fichier d'image est accepté (un PDF ou un document n'est plus compté comme
// photo), et la photo prête doit réellement s'afficher (un HEIC que le téléphone ne sait pas convertir est signalé au
// lieu de partir illisible). Les captures d'écran PNG / WebP lourdes sont aussi réduites en JPEG 1600 px (une capture
// de 13 Mo partait telle quelle) : la transparence ne sert à rien sur une photo de candidature.
const PHOTO_LOURDE_OCTETS = 1.5 * 1024 * 1024;
// (type inconnu : certains Android donnent une photo de la galerie sans type ni extension, « 1000012345 » : elle n'est
// pas refusée ici, c'est la vérification de l'affichage qui tranche)
// (16/11/2026, relecture du superviseur) une photo au type « application/octet-stream » (HEIC d'iPhone, JPG… depuis
// Windows ou certains Android) est acceptée si son extension est celle d'une photo ; elle reçoit ensuite le bon type
// (typeImageDuNom), sinon le Drive de l'agence l'écarterait. Un type qui dit clairement autre chose (PDF, vidéo) reste refusé.
const EXTENSIONS_PHOTO = Object.assign(Object.create(null), { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', heic: 'image/heic', heif: 'image/heif' });
const typeImageDuNom = (nom) => EXTENSIONS_PHOTO[String((String(nom || '').match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase()] || null;
const estFichierImage = (f) => !f.type || /^image\//.test(f.type) || (f.type === 'application/octet-stream' && !!typeImageDuNom(f.name));
function verifierImageLisible(fichier) {
  return new Promise((ok, ko) => {
    const adresse = URL.createObjectURL(fichier), img = new Image();
    img.onload = () => { URL.revokeObjectURL(adresse); if (img.naturalWidth) ok(); else ko(new Error('image vide')); };
    img.onerror = () => { URL.revokeObjectURL(adresse); ko(new Error('image illisible')); };
    img.src = adresse;
  });
}
async function preparerPhotoEnvoi(fichier) {
  if (!estFichierImage(fichier)) { const e = new Error('pas une photo'); e.pasPhoto = true; throw e; }
  if (fichier.type === 'application/octet-stream') fichier = new File([fichier], fichier.name, { type: typeImageDuNom(fichier.name) });
  let prete = await redimensionnerImage(await convertirSiHeic(fichier), PHOTO_COTE_ENVOI, PHOTO_QUALITE_ENVOI);
  if (prete.type !== 'image/jpeg' && prete.size > PHOTO_LOURDE_OCTETS) prete = await reduireEnJpeg(prete, PHOTO_COTE_ENVOI, PHOTO_QUALITE_ENVOI);
  await verifierImageLisible(prete);
  if (prete !== fichier) return prete;
  return new File([await fichier.arrayBuffer()], fichier.name || 'photo.jpg', { type: fichier.type || 'image/jpeg' });
}
// Prépare une liste de photos choisies : { pretes: [File], illisibles: [noms], pasPhotos: [noms] } (les illisibles et
// les fichiers qui ne sont pas des photos sont laissés de côté)
async function preparerPhotosEnvoi(fichiers) {
  const pretes = [], illisibles = [], pasPhotos = [];
  for (const f of fichiers) {
    try { pretes.push(await preparerPhotoEnvoi(f)); } catch (e) { (e && e.pasPhoto ? pasPhotos : illisibles).push(f.name || 'photo'); }
  }
  return { pretes, illisibles, pasPhotos };
}
const textePhotosIllisibles = (illisibles, pasPhotos = []) => [illisibles.length ? T(
  `${illisibles.length > 1 ? illisibles.length + ' photos n’ont' : '1 photo n’a'} pas pu être ${illisibles.length > 1 ? 'lues' : 'lue'} par le téléphone : choisissez-${illisibles.length > 1 ? 'les' : 'la'} à nouveau (depuis la galerie, de préférence).`,
  `${illisibles.length > 1 ? illisibles.length + ' photos' : '1 photo'} could not be read by your phone: please choose ${illisibles.length > 1 ? 'them' : 'it'} again (from your gallery, preferably).`) : '',
  pasPhotos.length ? T(
    `${pasPhotos.length > 1 ? pasPhotos.length + ' fichiers ne sont pas des photos' : '« ' + pasPhotos[0] + ' » n’est pas une photo'} (document, PDF…) : choisissez des photos (JPEG, PNG).`,
    `${pasPhotos.length > 1 ? pasPhotos.length + ' files are not photos' : '“' + pasPhotos[0] + '” is not a photo'} (document, PDF…): please choose photos (JPEG, PNG).`) : ''].filter(Boolean).join(' ');

// ---------- Envois fiables (12/11/2026, demande de la propriétaire : « même si la personne quitte la page, que ça
// s'envoie quand même, et qu'une notification dise candidature envoyée ») ----------
// Pendant l'envoi des photos et de la vidéo, le dossier (photos déjà allégées, vidéo) est GARDÉ DANS LE TÉLÉPHONE
// (IndexedDB) : si l'envoi est coupé (page fermée, réseau perdu, téléphone en veille), il reprend tout seul la
// prochaine fois que la personne ouvre la page du formulaire ; sur les autres pages du site, un bandeau l'y invite.
// Quand l'envoi finit alors que la personne est sur une autre application, le téléphone affiche une notification
// (si elle l'a acceptée : demande faite au moment d'appuyer sur « Envoyer »). Un site ne peut pas envoyer un message
// WhatsApp tout seul, ni continuer à envoyer une fois la page fermée : c'est la reprise qui termine le travail.
const EnvoiFiable = (() => {
  const BASE = 'ma2m-envois', MAGASIN = 'envois', DUREE_MAX = 7 * 24 * 3600 * 1000;
  const ouvrir = () => new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  });
  async function operation(mode, faire) {
    const db = await ouvrir();
    return new Promise((ok, ko) => {
      const t = db.transaction(MAGASIN, mode), req = faire(t.objectStore(MAGASIN));
      t.oncomplete = () => { db.close(); ok(req.result); };
      t.onerror = t.onabort = () => { db.close(); ko(t.error); };
    });
  }
  // les photos et la vidéo sont gardées UNE fois (clé « …:fichiers ») ; l'état (petit) est réécrit à chaque étape.
  // Renvoie false si le téléphone refuse (plus de place) : la reprise n'existera pas, l'envoi continue quand même.
  async function garder(cle, valeur) {
    if (!window.indexedDB) return false;
    const { photos, video, ...etat } = valeur;
    try {
      if (!valeur.fichiersGardes) { await operation('readwrite', (m) => m.put({ photos, video }, cle + ':fichiers')); valeur.fichiersGardes = true; etat.fichiersGardes = true; }
      await operation('readwrite', (m) => m.put(Object.assign(etat, { garde_le: Date.now() }), cle));
      return true;
    } catch (e) { return false; }
  }
  const oublier = (cle) => (window.indexedDB ? Promise.all([operation('readwrite', (m) => m.delete(cle)), operation('readwrite', (m) => m.delete(cle + ':fichiers'))]).catch(() => {}) : Promise.resolve());
  async function lire(cle) {
    if (!window.indexedDB) return null;
    const v = await operation('readonly', (m) => m.get(cle)).catch(() => null);
    if (!v) return null;
    if (Date.now() - (v.garde_le || 0) > DUREE_MAX) { await oublier(cle); return null; }  // (trop ancien : oublié)
    const f = await operation('readonly', (m) => m.get(cle + ':fichiers')).catch(() => null);
    return Object.assign(v, f || {});
  }
  // un seul onglet à la fois envoie un même dossier (sinon : photos, vidéo et e-mail en double). « attendre » : l'envoi
  // lancé à la main attend son tour ; la reprise automatique, elle, renonce si un autre onglet est déjà en train d'envoyer.
  function seul(cle, faire, attendre) {
    if (!navigator.locks) return faire();
    return navigator.locks.request('ma2m-envoi-' + cle, { ifAvailable: !attendre }, (verrou) => (verrou ? faire() : null));
  }
  // à appeler pendant l'appui sur « Envoyer » (le téléphone n'accepte la question qu'à ce moment-là)
  function demanderNotifications() {
    // (SonarCloud 13/11/2026 : pas de « try » autour d'une promesse ; les anciens navigateurs répondent sans promesse)
    if (!('Notification' in window) || Notification.permission !== 'default') return;
    // (une erreur, même immédiate, devient un refus de promesse : jamais d'erreur qui bloquerait « Envoyer »)
    new Promise((fini) => { fini(Notification.requestPermission()); }).catch(() => {});
  }
  // notification seulement si la personne n'a plus la page sous les yeux (sinon, le message à l'écran suffit)
  async function prevenir(titre, texte, adresse) {
    try {
      if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
      const options = { body: texte, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: 'ma2m-envoi', data: { url: adresse || location.pathname } };
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) await reg.showNotification(titre, options); else new Notification(titre, options);
    } catch (e) { /* notification refusée par le téléphone : rien de plus */ }
  }
  return { garder, lire, oublier, seul, demanderNotifications, prevenir };
})();
// Bandeau sur les autres pages : « votre candidature n'a pas fini de s'envoyer » (le formulaire, lui, reprend tout seul :
// il pose window.MA2M_REPRISE_ICI)
window.addEventListener('load', async () => {
  if (pageAdministration() || pageApplicationMannequin()) return;
  const enAttente = [];
  // (la page qui reprend elle-même un envoi pose window.MA2M_REPRISE_ICI = sa clé : pas de bandeau pour celle-là)
  for (const cle of ['candidature', 'cours-talons']) { if (window.MA2M_REPRISE_ICI === cle) continue; const e = await EnvoiFiable.lire(cle); if (e && e.page) enAttente.push(e); }
  if (!enAttente.length || document.getElementById('envoi-a-finir')) return;
  const b = document.createElement('div');
  b.id = 'envoi-a-finir'; b.className = 'envoi-a-finir'; b.setAttribute('role', 'status');
  b.innerHTML = '<span>' + T('Votre envoi n’est pas terminé : vos photos ou votre vidéo attendent encore.', 'Your submission is not finished: your photos or video are still waiting.') + '</span>' +
    '<a href="' + echapperHtml(enAttente[0].page) + '">' + T('Terminer l’envoi', 'Finish sending') + '</a>';
  document.body.appendChild(b);
});

function fichierEnBase64(fichier) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(lecteur.result);
    lecteur.onerror = reject;
    lecteur.readAsDataURL(fichier);
  });
}

// payload : { nom, email, phone, type, projet, source, ref, photos }. Depuis le 15/11/2026, source ('candidature' ou
// 'cours_talons') et ref (numéro du dossier) permettent au programme Google d'enregistrer LUI-MÊME les liens dans la
// base (supabase-medias-drive.sql) : enregistre = true quand c'est fait. Un nouvel essai (même ref) réutilise le même
// dossier Drive et les mêmes fichiers : rien n'est rangé deux fois.
async function envoyerPhotosVersDrive(urlScript, payload, tentatives = 2) {
  const payloadAvecCle = { ...payload, cle: CLE_SCRIPT_PHOTOS_DRIVE };
  for (let essai = 1; essai <= tentatives; essai++) {
    try {
      const reponse = await fetch(urlScript, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payloadAvecCle)
      });
      const resultat = await reponse.json();
      if (resultat.ok && Array.isArray(resultat.liens)) {
        return { liens: resultat.liens, echec: false, dossier: resultat.dossier || null, enregistre: resultat.enregistre === true };
      }
    } catch (e) {}
    if (essai < tentatives) await new Promise(r => setTimeout(r, 1500));
  }
  return { liens: [], echec: true, dossier: null, enregistre: false };
}

// Photos d'un formulaire vers Drive, avec UNE JAUGE PAR PHOTO : préparée (0 → 25 %), puis toutes envoyées ensemble
// (un seul envoi : un seul dossier Drive) ; pendant l'envoi les jauges avancent selon le temps estimé, sans dépasser
// 95 % avant la réponse de Google, puis passent au vert (ou au rouge). Partagé le 15/11/2026 par les candidatures
// (castings, Intégrer l'agence : js/formulaire-candidature.js) et les cours de talons (js/cours-talons.js).
// fichiers : photos prêtes ; ids : identifiants des jauges ; infos : { nom, email, phone, type, projet, source, ref }.
// Renvoie { liens, echec, dossier, enregistre, rangs (numéros des photos lisibles réellement envoyées), manquantes }.
async function envoyerPhotosAvecJauges(fichiers, ids, nomPhoto, infos) {
  const base64 = [], rangs = [];
  for (let i = 0; i < fichiers.length; i++) {
    majJauge(ids[i], 10, nomPhoto(i) + T(' : préparation…', ': preparing…'));
    try {
      base64.push(await fichierEnBase64(fichiers[i]));  // (déjà prête en mémoire depuis le choix)
      rangs.push(i);
      majJauge(ids[i], 25, nomPhoto(i) + T(' : prête', ': ready'));
    } catch (e) {
      jaugeEnErreur(ids[i], nomPhoto(i) + T(' : illisible', ': unreadable'));
    }
  }
  const octets = base64.reduce((t, b) => t + b.length, 0);
  const debit = ((navigator.connection && navigator.connection.downlink) || 1) * 125000 * 0.6; // octets/s
  const idsEnvoyes = rangs.map((i) => ids[i]);
  rangs.forEach((i) => majJauge(ids[i], 25, nomPhoto(i) + T(' : envoi…', ': sending…')));
  const arreter = avancerDoucement(idsEnvoyes, 25, 95, Math.max(3000, (octets / debit + 3) * 1000 / 1.6), null);
  let r = { liens: [], echec: true, dossier: null, enregistre: false };
  try {
    r = base64.length ? await envoyerPhotosVersDrive(URL_SCRIPT_PHOTOS_CASTING, { ...infos, photos: base64 })
      : { liens: [], echec: false, dossier: null, enregistre: false };
  } finally { arreter(); }
  // (Google peut écarter une photo sans dire laquelle : comptée comme manquante)
  const manquantes = jaugesPhotosArrivees(ids, rangs, r.echec ? 0 : r.liens.length, nomPhoto);
  return { ...r, rangs, manquantes: r.echec ? fichiers.length : manquantes };
}

// Vidéo de présentation (candidatures) : envoyée à part, après les photos, vers le
// même programme Google, EN MORCEAUX de 4 Mo (constaté le 30/09 : une vidéo de
// téléphone de 20 Mo envoyée d'un seul bloc faisait échouer le programme Google).
// Chaque morceau est retenté ; après une coupure, on reprend là où Google s'est
// arrêté. Renvoie le lien de la vidéo, ou null (cause notée dans le Journal MA2M).
const TAILLE_MORCEAU_VIDEO = 4 * 1024 * 1024; // multiple de 256 Ko (exigé par Google Drive)
async function appelScriptDrive(urlScript, donnees) {
  const reponse = await fetch(urlScript, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...donnees, cle: CLE_SCRIPT_PHOTOS_DRIVE })
  });
  const texte = await reponse.text();
  try { return JSON.parse(texte); }
  catch (e) { throw new Error(`HTTP ${reponse.status}, réponse non lisible « ${texte.slice(0, 60).replace(/\s+/g, ' ')} »`); }
}
function morceauEnBase64(blob) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(String(lecteur.result).split(',')[1] || '');
    lecteur.onerror = () => reject(lecteur.error || new Error('lecture impossible'));
    lecteur.readAsDataURL(blob);
  });
}
async function envoyerVideoVersDrive(urlScript, infos, fichier, surProgres) {
  const causes = [];
  const debut = Date.now();
  const total = fichier.size;
  const typeVideo = /^video\//.test(fichier.type || '') ? fichier.type
    : /\.mov$/i.test(fichier.name || '') ? 'video/quicktime' : 'video/mp4';
  const pause = (ms) => new Promise(r => setTimeout(r, ms));
  let lien = null;
  try {
    let session = null;
    for (let essai = 1; !session && essai <= 3; essai++) {
      try {
        const r = await appelScriptDrive(urlScript, { ...infos, action: 'video_debut', typeVideo, taille: total });
        if (r.ok && r.session) session = r.session;
        else causes.push('ouverture : ' + (r.erreur || JSON.stringify(r).slice(0, 80)));
      } catch (e) { causes.push(`ouverture essai ${essai} : ${(e && e.message) || e}`); }
      if (!session && essai < 3) await pause(3000);
    }
    if (!session) throw new Error('envoi non ouvert');

    let position = 0, echecsDeSuite = 0;
    while (!lien && position < total) {
      if (surProgres) surProgres(Math.floor(position / total * 100));
      try {
        const morceau = await morceauEnBase64(fichier.slice(position, Math.min(position + TAILLE_MORCEAU_VIDEO, total)));
        const r = await appelScriptDrive(urlScript, { ...infos, action: 'video_morceau', session, debut: position, total, morceau });
        if (r.ok && r.video) { lien = r.video; break; }
        if (!r.ok) throw new Error(r.erreur || 'refusé');
        position = typeof r.recu === 'number' && r.recu > position ? r.recu : Math.min(position + TAILLE_MORCEAU_VIDEO, total);
        echecsDeSuite = 0;
      } catch (e) {
        causes.push(`morceau à ${(position / 1048576).toFixed(1)} Mo : ${(e && e.message) || e} (en ligne : ${navigator.onLine})`);
        if (++echecsDeSuite > 4) throw new Error('trop de coupures');
        await pause(3000 * echecsDeSuite);
        // Reprise : demander à Google ce qu'il a déjà reçu.
        try {
          const etat = await appelScriptDrive(urlScript, { ...infos, action: 'video_etat', session, total });
          if (etat.ok && etat.video) lien = etat.video;
          else if (etat.ok && typeof etat.recu === 'number') position = etat.recu;
        } catch (e2) {}
      }
    }
    if (surProgres && lien) surProgres(100);
  } catch (e) {
    causes.push((e && e.message) || String(e));
  }
  if (!lien && window.signalerErreur) {
    const conn = navigator.connection || {};
    window.signalerErreur('Vidéo de candidature non envoyée',
      `${infos.nom || '?'}, vidéo ${(total / 1048576).toFixed(1)} Mo (${typeVideo}), ${Math.round((Date.now() - debut) / 1000)} s au total, réseau ${conn.effectiveType || '?'}${conn.downlink ? ' ~' + conn.downlink + ' Mbit/s' : ''}`,
      causes.slice(-6).join(' | '));
  }
  return lien;
}

// Envoie la vidéo vers Drive (envoyerVideoVersDrive) en faisant avancer SA jauge en douceur à l'intérieur de chaque
// morceau de 4 Mo, puis verte à l'arrivée (rouge si l'envoi échoue). Partagé par les cours de talons et les
// candidatures (10/11/2026). Renvoie le lien de la vidéo, ou null.
async function envoyerVideoAvecJauge(urlScript, infos, fichier, idJauge) {
  const titre = T(`Vidéo (${enMo(fichier.size)}) : envoi…`, `Video (${enMo(fichier.size)}): sending…`);
  const part = Math.min(98, TAILLE_MORCEAU_VIDEO / fichier.size * 100);       // part d'un morceau
  const duree = Math.max(2500, Math.min(TAILLE_MORCEAU_VIDEO, fichier.size) * 1.37 / 150);  // ~150 Ko/s
  let arreter = avancerDoucement([idJauge], 0, part, duree, titre);
  const lien = await envoyerVideoVersDrive(urlScript, infos, fichier, (pc) => {
    arreter();
    if (pc < 100) arreter = avancerDoucement([idJauge], pc, Math.min(98, pc + part), duree, titre);
  }).catch((e) => {
    // (envoyerVideoVersDrive note déjà ses propres échecs ; ici, seulement l'imprévu)
    if (window.signalerErreur) window.signalerErreur('Vidéo non envoyée (erreur imprévue)', (e && e.message) || String(e), enMo(fichier.size) + ', ' + (fichier.type || 'type inconnu'));
    return null;
  });
  arreter();
  if (lien) majJauge(idJauge, 100, T('Vidéo : envoyée ✓', 'Video: sent ✓'));
  else jaugeEnErreur(idJauge, T('Vidéo : non envoyée', 'Video: not sent'));
  return lien;
}

// Journalise, côté base de données, les photos qui n'ont vraiment pas pu être
// envoyées (même après nouvel essai) — jusqu'ici, l'agence ne pouvait
// découvrir un dossier avec des photos manquantes qu'en l'ouvrant et en
// comptant lui-même, sans aucune alerte. Écriture ouverte (comme
// journal_erreurs/page_views), limitée en fréquence par visiteur.
async function journaliserPhotosEchouees(source, dossierId, nbEchouees) {
  if (!sb || !nbEchouees || !dossierId) return;
  try {
    await sb.from('photos_upload_echouees').insert({ source, dossier_id: dossierId, nb_photos_echouees: nbEchouees });
  } catch (e) {}
}

// Comptage de visites (statistiques pour le tableau de bord admin)
// Une seule visite comptée par page et par session de navigation, pour limiter
// l'impact d'un rechargement en boucle (accidentel ou automatisé). L'empreinte IP
// anonyme permet en plus de compter les vraies visites distinctes (pas de vraie
// personne = pas de doublon), notamment pour le classement des fiches mannequins.
document.addEventListener('DOMContentLoaded', async () => {
  if (!sb) return;
  // L'Administration (agence) n'est pas une visite du site : elle ne fausse plus les chiffres.
  if (pageAdministration() || pageApplicationMannequin()) return;
  // Clé par page ET par fiche : avant, toutes les fiches mannequin partageaient la
  // même clé (/mannequin) — seule la première fiche vue dans la session était
  // comptée, ce qui faussait le classement des mannequins les plus vus.
  // Adresse lisible /book/nom (06/10/2026) : comptée comme la fiche du mannequin,
  // retrouvé par son nom d'adresse (js/adresse-fiche.js).
  let chemin = window.location.pathname;
  let idMannequin = new URLSearchParams(window.location.search).get('id');
  const joli = chemin.match(/^\/(en\/)?book\/[a-z0-9-]{1,80}\/?$/);
  if (joli) {
    chemin = (joli[1] ? '/en' : '') + '/mannequin';
    idMannequin = typeof window.ma2mIdFiche === 'function' ? await window.ma2mIdFiche() : null;
  }
  const cle = 'ma2m_vue_' + chemin + (idMannequin ? '?id=' + idMannequin : '');
  try {
    if (sessionStorage.getItem(cle)) return;
    sessionStorage.setItem(cle, '1');
  } catch (e) {}

  const surPageMannequin = /\/mannequin(\.html)?$/.test(chemin);
  const modelId = (surPageMannequin && idMannequin) ? idMannequin : null;
  const ipHash = await empreinteVisiteur();

  sb.from('page_views').insert({ page: chemin, ip_hash: ipHash, model_id: modelId }).then(() => {}).catch(() => {});
});

// Protection des images : empêche le clic-droit/enregistrer, le glisser-déposer et
// l'appui long (copier une image) sur l'ensemble du site, SAUF dans l'Administration
// (/admin/), où l'agence doit pouvoir télécharger les photos normalement.
// NB : ceci décourage la récupération "facile" d'une image, mais ne peut techniquement
// pas empêcher une vraie capture d'écran (impossible à bloquer depuis un site web).
(function protectionImages() {
  if (pageAdministration()) return;

  document.addEventListener('contextmenu', (e) => {
    if (e.target.tagName === 'IMG') e.preventDefault();
  });

  document.addEventListener('dragstart', (e) => {
    if (e.target.tagName === 'IMG') e.preventDefault();
  });

  // Empêche aussi la sélection tactile prolongée (menu "Enregistrer l'image" sur mobile)
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('img').forEach(img => { img.draggable = false; });
  });
  const observateurImages = new MutationObserver((mutations) => {
    mutations.forEach(m => {
      m.addedNodes.forEach(node => {
        if (node.nodeType !== 1) return;
        if (node.tagName === 'IMG') node.draggable = false;
        node.querySelectorAll && node.querySelectorAll('img').forEach(img => { img.draggable = false; });
      });
    });
  });
  observateurImages.observe(document.body || document.documentElement, { childList: true, subtree: true });
})();

// ================== Bande « Télécharger l'application » (25/10/2026) ==================
// Partagée par le site, l'Administration et l'application MA2M Mannequin (demande de la
// propriétaire : les mannequins étaient perdues). Dès l'ouverture, tant que l'application n'est
// pas installée sur ce téléphone, une bande avec l'icône s'affiche en bas ; un appui suit la
// procédure du téléphone :
// - Chrome/Android (ou ordinateur) qui propose l'installation : la fenêtre « Installer » s'ouvre ;
// - Android sans cette proposition (lien ouvert dans WhatsApp, Claude…, ou Chrome qui ne l'a pas
//   encore faite) : la page est rouverte dans Chrome (« ?installer=1 »), puis, là, une flèche
//   montre le menu ⋮ › « Installer l'application » ;
// - iPhone : Apple n'autorise aucune fenêtre d'installation ; un guide en images montre le
//   bouton Partager puis « Sur l'écran d'accueil ».
// Fermée d'un ✕ : revient à la prochaine visite. window.MA2M_INSTALLATION.installer() sert aussi
// au bouton « Installer l'application » de l'Administration (js/portail/noyau.js).
(function bandeInstallation() {
  // service worker du site (l'Administration et l'application des mannequins ont le leur)
  if (!pageAdministration() && !pageApplicationMannequin() && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/service-worker.js').catch(() => { /* site utilisable sans */ }); });
  }
  const anglais = (document.documentElement.lang || '').indexOf('en') === 0;
  const T = (fr, en) => (anglais ? en : fr);
  const ua = navigator.userAgent;
  const estIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const estAndroid = /android/i.test(ua);
  // Le vrai Chrome d'Android (pas Samsung Internet, Opera, Edge, Xiaomi, Firefox… ni le navigateur
  // intégré de WhatsApp/Facebook/Instagram). Seul Chrome fait installer l'application par Google :
  // Samsung Internet la fabrique lui-même et Google Play Protect la bloque (« Appli non sécurisée
  // bloquée », captures réelles du 27/10/2026).
  const estChromeAndroid = estAndroid && /Chrome\/\d/.test(ua) &&
    !/SamsungBrowser|OPR\/|OPT\/|EdgA\/|MiuiBrowser|XiaoMi|YaBrowser|UCBrowser|HuaweiBrowser|HeyTapBrowser|VivoBrowser|DuckDuckGo|Firefox|; wv\)|FBAN|FBAV|FB_IAB|Instagram/i.test(ua);
  const PARAM = 'installer', CLE_FERMEE = 'ma2m_installation_fermee';
  const appli = pageAdministration() ? { nom: 'Administration MA2M', icone: '/icons/admin-192.png' }
    : pageApplicationMannequin() ? { nom: 'MA2M Mannequin', icone: '/icons/mannequin-192.png' }
      : { nom: 'MA2M', icone: '/icons/icon-192.png' };
  const installee = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
  const fermee = () => { try { return sessionStorage.getItem(CLE_FERMEE) === '1'; } catch (e) { return false; } };
  const rouverteDansChrome = new URLSearchParams(location.search).has(PARAM);
  // (le repère est retiré de l'adresse : recopiée et renvoyée par WhatsApp, elle ne doit pas le garder)
  if (rouverteDansChrome) { try { const u = new URL(location.href); u.searchParams.delete(PARAM); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) { /* adresse laissée telle quelle */ } }
  let invitation = null;  // proposition d'installation du navigateur (Chrome d'Android, Chrome/Edge d'ordinateur)
  let dejaProposee = false;  // Chrome a su proposer l'installation : on est déjà dans le bon navigateur

  function lienChrome() {
    const u = new URL(location.href);
    u.searchParams.set(PARAM, '1'); u.hash = '';
    return 'intent://' + u.host + u.pathname + u.search + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(u.href) + ';end';
  }
  function retirer() {
    const b = document.getElementById('ma2m-installer');
    if (b) b.remove();
    document.body.classList.remove('ma2m-installer-visible');
  }
  function afficher() {
    if (installee() || fermee() || document.getElementById('ma2m-installer') || !document.body) return;
    const cookies = document.getElementById('bandeau-cookies');
    if (cookies) {  // le choix des cookies d'abord (même place en bas de l'écran), la bande juste après
      new MutationObserver((l, obs) => { if (!cookies.isConnected) { obs.disconnect(); afficher(); } }).observe(document.body, { childList: true });
      return;
    }
    // (08/11/2026, phase 3 V1 ; décision de la propriétaire : la bande reste, mais ne cache plus rien) sur le site public :
    // bande compacte à droite, à côté de la bulle WhatsApp (elle cachait le nom de la mannequin sur sa fiche et des
    // champs des formulaires) ; elle s'efface le temps d'écrire dans un champ, puis revient
    const surLeSite = !pageAdministration() && !pageApplicationMannequin();
    // (16/11/2026, audit R-04, réserve de C) pages de formulaire : la bande n'est jamais créée (elle cachait « Envoyer ») ;
    // la règle CSS de css/installation.css fait de même, mais :has n'existe pas avant Chrome 105 / Safari 15.4
    if (surLeSite && document.querySelector('#form-casting, #form-talons, #form-contact')) return;
    const b = document.createElement('div');
    b.id = 'ma2m-installer'; b.className = 'ma2m-installer';
    if (surLeSite) b.classList.add('ma2m-installer--site');
    b.innerHTML = '<button type="button" data-bouton-libre class="ma2m-installer-ouvrir"><img src="' + appli.icone + '" alt="" width="44" height="44">' +
      // (site public, bande compacte : texte court)
      '<span class="ma2m-installer-texte"><b>' + (surLeSite ? T('Appli MA2M', 'MA2M app') : T('Télécharger l’application', 'Download the app')) + '</b><small>' +
      (surLeSite ? T('gratuite · à installer', 'free · install') : echapperHtml(appli.nom) + ' · ' + T('gratuit', 'free')) + '</small></span>' +
      '<span class="ma2m-installer-fleche" aria-hidden="true">⬇</span></button>' +
      '<button type="button" data-bouton-libre class="ma2m-installer-fermer" aria-label="' + T('Fermer', 'Close') + '">✕</button>';
    b.querySelector('.ma2m-installer-ouvrir').addEventListener('click', installer);
    b.querySelector('.ma2m-installer-fermer').addEventListener('click', () => {
      try { sessionStorage.setItem(CLE_FERMEE, '1'); } catch (e) { /* stockage indisponible : fermée pour cette page */ }
      retirer();
    });
    document.body.appendChild(b);
    document.body.classList.add('ma2m-installer-visible');
    // (30/11/2026, visite de 5 personnes : la bande cachait encore des boutons et du texte en faisant défiler) sur le site
    // public, elle ne se montre qu'en haut de la page et tout en bas ; pendant la lecture, elle se range
    if (surLeSite) {
      const placer = () => {
        if (!b.isConnected) { removeEventListener('scroll', placer); return; }   // (bande fermée : plus rien à suivre)
        const bas = innerHeight + scrollY >= document.documentElement.scrollHeight - 40;
        const range = scrollY > 80 && !bas;
        b.classList.toggle('ma2m-installer--range', range);
        b.inert = range;   // (rangée : ses boutons ne prennent pas le focus du clavier)
      };
      addEventListener('scroll', placer, { passive: true }); placer();
    }
    if (surLeSite && !afficher.saisie) {
      afficher.saisie = true;
      const champ = (e) => e.target && e.target.matches && e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select');
      document.addEventListener('focusin', (e) => { if (champ(e)) document.body.classList.add('ma2m-saisie'); });
      document.addEventListener('focusout', (e) => { if (champ(e)) document.body.classList.remove('ma2m-saisie'); });
    }
  }
  // fenêtre d'aide en images. Pas de flèche : sur le nouveau Safari le bouton Partager n'est plus
  // toujours au même endroit, une flèche fixe pointait dans le vide. La barre rouge est cachée
  // pendant que l'aide est ouverte (elle gênait la lecture, surtout sur iPhone).
  function guide(ou, titre, etapes) {
    const ancien = document.getElementById('ma2m-guide');
    if (ancien) ancien.remove();
    document.body.classList.add('ma2m-guide-ouvert');
    const g = document.createElement('div');
    g.id = 'ma2m-guide'; g.className = 'ma2m-guide ma2m-guide--' + ou;
    g.innerHTML = '<div class="ma2m-guide-carte" role="dialog" aria-modal="true" aria-labelledby="ma2m-guide-titre">' +
      '<button type="button" class="ma2m-guide-fermer" aria-label="' + T('Fermer', 'Close') + '">✕</button>' +
      '<img src="' + appli.icone + '" alt="" width="56" height="56"><h2 id="ma2m-guide-titre">' + titre + '</h2>' +
      '<ol>' + etapes.map((x, i) => '<li><b>' + (i + 1) + '</b><span>' + x + '</span></li>').join('') + '</ol></div>';
    const fermer = () => { g.remove(); document.body.classList.remove('ma2m-guide-ouvert'); };
    g.addEventListener('click', (e) => { if (e.target === g || e.target.closest('.ma2m-guide-fermer')) fermer(); });
    document.body.appendChild(g);
    g.querySelector('.ma2m-guide-fermer').focus();
  }
  const ICONE_PARTAGE = '<svg class="ma2m-pictogramme" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICONE_AJOUTER = '<svg class="ma2m-pictogramme" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function guideIOS() {
    const autreAppli = /Instagram|FBAN|FBAV|FB_IAB|Line\//i.test(ua);
    // Chrome, Firefox, Edge de l'iPhone : le bouton Partager est en haut, dans la barre d'adresse
    const enHaut = /CriOS|FxiOS|EdgiOS/.test(ua);
    // Applis (Instagram, Facebook…) et Chrome/Firefox/Edge de l'iPhone : on ne peut installer que
    // depuis Safari → d'abord rouvrir dans Safari.
    if (autreAppli || enHaut) {
      guide('bas', T('Ouvrez d’abord Safari', 'Open Safari first'), [
        T('Touchez <strong>⋯</strong> (ou <strong>⤴</strong>) puis <strong>« Ouvrir dans Safari »</strong>', 'Tap <strong>⋯</strong> (or <strong>⤴</strong>) then <strong>“Open in Safari”</strong>'),
        T('Dans Safari, touchez de nouveau <strong>« Télécharger l’application »</strong>', 'In Safari, tap <strong>“Download the app”</strong> again')]);
      return;
    }
    // Safari : nouveau Safari (iOS 26, barre d'adresse en bas avec ⋯) et ancien (Partager en bas)
    guide('bas', T('Installer sur iPhone', 'Install on iPhone'), [
      T('En bas, dans la barre d’adresse, touchez <strong>⋯</strong> (ou <strong>≡</strong>), puis <strong>Partager</strong> ' + ICONE_PARTAGE + '<small>Ancien iPhone : touchez directement <strong>Partager</strong> ' + ICONE_PARTAGE + ' en bas.</small>',
        'At the bottom, in the address bar, tap <strong>⋯</strong> (or <strong>≡</strong>), then <strong>Share</strong> ' + ICONE_PARTAGE + '<small>Older iPhone: tap <strong>Share</strong> ' + ICONE_PARTAGE + ' at the bottom.</small>'),
      T('Faites glisser vers le bas et touchez <strong>« Sur l’écran d’accueil »</strong> ' + ICONE_AJOUTER + '<small>Pas dans la liste ? Touchez <strong>« Plus »</strong>.</small>',
        'Scroll down and tap <strong>“Add to Home Screen”</strong> ' + ICONE_AJOUTER + '<small>Not in the list? Tap <strong>“More”</strong>.</small>'),
      T('Touchez <strong>« Ajouter »</strong> : l’icône apparaît sur votre écran', 'Tap <strong>“Add”</strong>: the icon appears on your screen')]);
  }
  function guideAndroid() {
    if (!estChromeAndroid) {  // Chrome absent, ou Administration ouverte dans un autre navigateur
      guide('haut', T('Ouvrez avec Google Chrome', 'Open with Google Chrome'), [
        T('Ce navigateur ne peut pas installer l’application. Ouvrez ce lien avec <strong>Google Chrome</strong>.', 'This browser cannot install the app. Open this link with <strong>Google Chrome</strong>.'),
        T('Pas de Chrome ? <a href="https://play.google.com/store/apps/details?id=com.android.chrome" target="_blank" rel="noopener"><strong>Installez Chrome</strong></a> (gratuit), puis rouvrez le lien.', 'No Chrome? <a href="https://play.google.com/store/apps/details?id=com.android.chrome" target="_blank" rel="noopener"><strong>Install Chrome</strong></a> (free), then reopen the link.')]);
      return;
    }
    guide('haut', T('Installer en 2 touches', 'Install in 2 taps'), [
      T('Touchez le menu <strong>⋮</strong> en haut à droite de Chrome', 'Tap the <strong>⋮</strong> menu at the top right of Chrome'),
      T('Choisissez <strong>« Installer l’application »</strong> (ou <strong>« Ajouter à l’écran d’accueil »</strong>), puis <strong>« Installer »</strong>', 'Choose <strong>“Install app”</strong> (or <strong>“Add to Home screen”</strong>), then <strong>“Install”</strong>')]);
  }
  function guideOrdinateur() {
    guide('haut', T('Installer l’application', 'Install the app'), [
      T('Cliquez sur l’icône d’installation à droite de la barre d’adresse (Chrome, Edge)', 'Click the install icon on the right of the address bar (Chrome, Edge)'),
      T('Ou menu <strong>⋮</strong> › <strong>« Installer… »</strong>', 'Or menu <strong>⋮</strong> › <strong>“Install…”</strong>')]);
  }
  async function installer() {
    if (invitation) {
      const e = invitation; invitation = null;
      e.prompt();
      const choix = await e.userChoice.catch(() => null);
      if (choix && choix.outcome === 'accepted') retirer();
      return;
    }
    // Android : rouvrir dans le vrai Chrome si Chrome n'a pas proposé l'installation (autre
    // navigateur, ou onglet Chrome intégré à WhatsApp qui ne sait pas installer). Une seule fois :
    // si Chrome est absent, le lien revient ici avec le repère et l'aide s'affiche. Pas pour
    // l'Administration, où l'on perdrait la fiche ouverte.
    if (estIOS) guideIOS();
    else if (!estAndroid) guideOrdinateur();
    else if (!rouverteDansChrome && !dejaProposee && !pageAdministration()) location.href = lienChrome();
    else guideAndroid();
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    // Android hors Chrome (Samsung Internet…) : on n'utilise PAS sa proposition, l'appli qu'il
    // fabrique est bloquée par Play Protect ; notre bouton renverra vers Chrome.
    // (sauf les téléphones Huawei / Honor : souvent sans Chrome ni Play Store, leur navigateur installe lui-même)
    if (estAndroid && !estChromeAndroid && !/HuaweiBrowser|HONOR|HarmonyOS/i.test(ua)) return;
    invitation = e; dejaProposee = true;
    const g = document.getElementById('ma2m-guide');
    if (g) { g.remove(); document.body.classList.remove('ma2m-guide-ouvert'); }
    afficher();
  });
  window.addEventListener('appinstalled', retirer);
  // téléphone : la bande s'affiche tout de suite ; ordinateur : seulement si le navigateur sait installer
  function auChargement() {
    if (estIOS || estAndroid) afficher();
    // déjà installée sur ce téléphone (Chrome Android sait le dire grâce au manifeste) : pas de bande
    if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then((l) => { if (l && l.length) retirer(); }).catch(() => { /* inconnu : la bande reste */ });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auChargement); else auChargement();
  window.MA2M_INSTALLATION = { installer, installee };
})();

// ================== Lightbox plein écran lumineux, réutilisable partout ==================
// Ouvre une image (ou une série d'images, avec balayage/flèches pour naviguer) en vrai
// plein écran, sur fond clair. Utilisation : ouvrirGalerieLightbox([urls...], indexDepart)
(function () {
  let urls = [];
  let index = 0;
  let lightboxEstOuverte = false;

  function creerLightboxGlobal() {
    if (document.getElementById('lightbox-global')) return;
    const div = document.createElement('div');
    div.className = 'lightbox-global';
    div.id = 'lightbox-global';
    div.innerHTML = `
      <button class="lightbox-fermer" id="lbg-fermer">Fermer ✕</button>
      <button class="lightbox-fleche lightbox-precedent" id="lbg-precedent">&#10094;</button>
      <div class="lightbox-conteneur" id="lbg-conteneur"><img class="lightbox-img" id="lbg-img" src="" alt=""></div>
      <button class="lightbox-fleche lightbox-suivant" id="lbg-suivant">&#10095;</button>
      <div class="lightbox-compteur" id="lbg-compteur"></div>
    `;
    document.body.appendChild(div);

    document.getElementById('lbg-fermer').addEventListener('click', fermer);
    document.getElementById('lbg-precedent').addEventListener('click', (e) => { e.stopPropagation(); naviguer(-1); });
    document.getElementById('lbg-suivant').addEventListener('click', (e) => { e.stopPropagation(); naviguer(1); });
    div.addEventListener('click', (e) => { if (e.target === div || e.target.id === 'lbg-conteneur') fermer(); });

    // Balayage tactile (mobile) pour passer à l'image suivante/précédente
    let departX = null;
    div.addEventListener('touchstart', (e) => { departX = e.touches[0].clientX; }, { passive: true });
    div.addEventListener('touchend', (e) => {
      if (departX === null) return;
      const diff = e.changedTouches[0].clientX - departX;
      if (Math.abs(diff) > 45) naviguer(diff > 0 ? -1 : 1);
      departX = null;
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      if (!div.classList.contains('active')) return;
      if (e.key === 'Escape') fermer();
      if (e.key === 'ArrowLeft') naviguer(-1);
      if (e.key === 'ArrowRight') naviguer(1);
    });
  }

  function afficher() {
    const img = document.getElementById('lbg-img');
    // (13/11/2026) photo Google Drive (candidatures, cours de talons) : sans l'adresse de la page, sinon Drive la refuse
    img.referrerPolicy = /^https:\/\/[\w.-]*google(usercontent)?\.com\//.test(urls[index] || '') ? 'no-referrer' : '';
    img.src = urlLegere(urls[index]);  // Cloudflare, comme la page
    const multi = urls.length > 1;
    document.getElementById('lbg-compteur').textContent = multi ? `${index + 1} / ${urls.length}` : '';
    document.getElementById('lbg-precedent').style.display = multi ? 'flex' : 'none';
    document.getElementById('lbg-suivant').style.display = multi ? 'flex' : 'none';
  }

  function naviguer(delta) {
    index = (index + delta + urls.length) % urls.length;
    afficher();
  }

  function fermer() {
    const el = document.getElementById('lightbox-global');
    if (el) el.classList.remove('active');
    if (lightboxEstOuverte) { lightboxEstOuverte = false; window.deverrouillerDefilement(); window.fenetreFermee(fermer); }
  }

  window.ouvrirGalerieLightbox = function (listeUrls, indexDepart) {
    if (!listeUrls || !listeUrls.length) return;
    creerLightboxGlobal();
    urls = listeUrls;
    index = indexDepart || 0;
    afficher();
    document.getElementById('lightbox-global').classList.add('active');
    if (!lightboxEstOuverte) { lightboxEstOuverte = true; window.verrouillerDefilement(); window.fenetreOuverte(fermer); }
  };
})();

// Boutons « touche » (30/09) : sur téléphone, le doigt quitte souvent l'écran avant
// qu'on voie le bouton s'enfoncer — on le garde enfoncé (et rouge) un court instant,
// avec une petite vibration sur Android. Le style est dans css/style.css.
document.addEventListener('pointerdown', function (e) {
  const t = e.target.closest?.('.btn, .btn-mini-admin, .filtre-btn, .fiche-partage-btn, .journal-btn, .lang-switch, .mp-panier-btn, .mpg-bouton-danger');
  if (!t || t.disabled || t.closest('#bloc-tableau')) return;
  t.classList.add('touche-appuyee');
  setTimeout(function () { t.classList.remove('touche-appuyee'); }, 160);
  try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) {}
}, { passive: true });

// ================== Villes de Côte d'Ivoire et communes d'Abidjan ==================
// Intégré ici le 20/10/2026 (avant : fichier à part js/villes-cote-ivoire.js). Journal du jour :
// ce petit fichier ne s'était pas chargé sur le téléphone d'une visiteuse (« VILLES_CI is not
// defined ») et tout le formulaire « Intégrer l'agence » s'arrêtait. Un téléchargement de moins,
// un risque de coupure de moins.
// Villes de Côte d'Ivoire (chefs-lieux de région/département les plus connus) —
// Abidjan en tête car c'est de loin la ville la plus fréquente pour nos mannequins.
// Reprise à l'identique de la liste utilisée jusqu'ici séparément dans
// candidature.html et espace-mannequin-ancien.html (une seule copie désormais,
// réutilisée aussi par espace-mannequin.html).
const VILLES_CI = (window.ListesFormulaires || {}).VILLES_CI || [];  // (js/partage.js, phase 2)

// Communes du Grand Abidjan — affichées dans une seconde liste déroulante qui
// n'apparaît que si "Abidjan" est choisi ci-dessus : les 10 communes historiques
// d'Abidjan-ville + les 3 communes rattachées les plus connues (Anyama et
// Bingerville existent déjà comme villes autonomes dans VILLES_CI ; ici on les
// retrouve aussi comme communes du Grand Abidjan, pour ceux qui partent d'"Abidjan"
// plutôt que de chercher directement leur commune dans la longue liste des villes).
const COMMUNES_ABIDJAN = (window.ListesFormulaires || {}).COMMUNES_ABIDJAN || [];  // (js/partage.js, phase 2)

// Branche la cascade "ville → commune (→ quartier)" sur les champs déjà présents
// dans la page : quand "Abidjan" est choisi dans le select ville, un second select
// commune apparaît (rempli avec COMMUNES_ABIDJAN + "Abidjan (sans précision)" +
// "Autre"), suivi d'un champ libre "Quartier" (aucune liste fixe de quartiers
// n'existe — texte libre, facultatif) ; sinon les deux restent masqués. La valeur
// finalement enregistrée comme "ville" est celle de la commune si elle est
// renseignée, sinon "Abidjan" seul, sinon la ville choisie normalement
// (comportement inchangé pour toutes les autres villes) ; le quartier est
// renvoyé séparément par valeurQuartier().
//
// idSelectVille : le <select> ville existant (déjà rempli par ailleurs avec VILLES_CI).
// idWrapperCommune : l'élément (div) à afficher/masquer contenant le select commune.
// idSelectCommune : le <select> commune à remplir.
// idAutreCommune : le champ texte "Précisez la commune" (affiché seulement si Autre).
// idWrapperQuartier (optionnel) : l'élément (div) du champ libre "Quartier",
// affiché/masqué en même temps que la commune (n'a de sens que pour Abidjan).
function brancherCascadeAbidjan(idSelectVille, idWrapperCommune, idSelectCommune, idAutreCommune, idWrapperQuartier) {
  const selectVille = document.getElementById(idSelectVille);
  const wrapper = document.getElementById(idWrapperCommune);
  const selectCommune = document.getElementById(idSelectCommune);
  const autreCommune = document.getElementById(idAutreCommune);
  const wrapperQuartier = idWrapperQuartier ? document.getElementById(idWrapperQuartier) : null;
  if (!selectVille || !wrapper || !selectCommune) return;

  if (!selectCommune.options.length) {
    selectCommune.appendChild(new Option('Abidjan (sans précision de commune)', 'Abidjan'));
    COMMUNES_ABIDJAN.forEach(c => selectCommune.appendChild(new Option(c, c)));
    selectCommune.appendChild(new Option('Autre', 'Autre'));
  }

  function actualiser() {
    const estAbidjan = selectVille.value === 'Abidjan';
    wrapper.style.display = estAbidjan ? 'block' : 'none';
    if (wrapperQuartier) wrapperQuartier.style.display = estAbidjan ? 'block' : 'none';
    if (!estAbidjan) {
      selectCommune.value = 'Abidjan';
      if (autreCommune) { autreCommune.style.display = 'none'; autreCommune.value = ''; }
    }
  }
  selectVille.addEventListener('change', actualiser);
  actualiser();

  if (autreCommune) {
    selectCommune.addEventListener('change', () => {
      autreCommune.style.display = selectCommune.value === 'Autre' ? 'block' : 'none';
      if (selectCommune.value !== 'Autre') autreCommune.value = '';
    });
  }
}

// Valeur finale de "ville" à enregistrer, une fois la cascade prise en compte :
// - une ville différente d'Abidjan : renvoyée telle quelle (comportement inchangé) ;
// - Abidjan + commune choisie : la commune (ex. "Cocody") ;
// - Abidjan + "Autre" + précision : la précision saisie ;
// - Abidjan sans commune précisée : "Abidjan".
function villeAvecCommune(valeurVille, idSelectCommune, idAutreCommune) {
  if (valeurVille !== 'Abidjan') return valeurVille;
  const selectCommune = document.getElementById(idSelectCommune);
  if (!selectCommune) return 'Abidjan';
  if (selectCommune.value === 'Autre') {
    const autre = document.getElementById(idAutreCommune);
    return (autre && autre.value.trim()) || 'Abidjan';
  }
  return selectCommune.value || 'Abidjan';
}

// ================== Indicatifs téléphoniques des pays ==================
// Intégré ici le 20/10/2026 (avant : fichier à part js/indicatifs-pays.js), pour la même raison que
// les villes ci-dessus : un fichier de moins à télécharger, un risque de coupure de moins (journal du
// 20/10/2026 : « Script non chargé » sur le formulaire « Intégrer l'agence »).
// Liste complète des indicatifs téléphoniques internationaux (drapeau, nom du
// pays, indicatif), utilisée sur tous les formulaires du site qui demandent un
// numéro de téléphone/WhatsApp — pour garantir un numéro toujours complet et
// utilisable en lien WhatsApp cliquable depuis le tableau de bord.
const INDICATIFS_PAYS = (window.ListesFormulaires || {}).INDICATIFS_PAYS || [];  // (js/partage.js, phase 2)

// Pages anglaises : noms des pays en anglais (traduits par le navigateur à partir du
// drapeau, qui contient le code du pays), classés dans l'ordre alphabétique anglais.
// Navigateur trop ancien pour traduire : la liste française reste affichée.
function indicatifsAffiches() { return !window.ListesFormulaires ? INDICATIFS_PAYS : window.ListesFormulaires.indicatifsAffiches((document.documentElement.lang || '').indexOf('en') === 0); }

function remplirIndicatifs(selectEl, indicatifParDefaut) {
  // (phase 2) liste déjà écrite par le serveur (js/partage.js) : seulement le pays choisi
  if (selectEl.hasAttribute('data-rempli') && selectEl.options.length > 1) { selectEl.value = indicatifParDefaut || '+225'; return; }
  selectEl.innerHTML = indicatifsAffiches().map(([valeur, libelle]) => `<option value="${valeur}">${libelle}</option>`).join('');
  selectEl.value = indicatifParDefaut || '+225';
}

function composerTelephone(selectEl, champNumeroEl) {
  const numero = champNumeroEl.value.trim();
  return numero ? `${selectEl.value} ${numero}` : '';
}

// Reconstitue le menu déroulant + le numéro local à partir d'un numéro déjà
// enregistré (ex : "+225 0700000000") — utilisé par les formulaires qui
// modifient un profil existant plutôt qu'une nouvelle inscription.
function preRemplirTelephone(valeur, selectEl, champNumeroEl) {
  const texte = (valeur || '').trim();
  if (!texte) { selectEl.value = '+225'; champNumeroEl.value = ''; return; }
  const correspondance = INDICATIFS_PAYS
    .slice()
    .sort((a, b) => b[0].length - a[0].length) // indicatifs les plus longs d'abord (ex : +1268 avant +1)
    .find(([code]) => texte.startsWith(code));
  if (correspondance) {
    selectEl.value = correspondance[0];
    champNumeroEl.value = texte.slice(correspondance[0].length).trim();
  } else {
    // Numéro ancien enregistré sans indicatif reconnu : on ne perd rien, le
    // texte complet reste visible dans le champ numéro pour correction manuelle.
    selectEl.value = '+225';
    champNumeroEl.value = texte;
  }
}

// Données posées dans la page par le serveur (middleware.js, pageRemplie ; 01/11/2026, site dynamique) :
// l'objet du bloc <script type="application/json" id="…">, ou null (la page lit alors la base elle-même).
function donneesServeur(id) {
  try {
    const bloc = document.getElementById(id);
    return bloc ? JSON.parse(bloc.textContent) : null;
  } catch (e) { return null; }
}

// ---- Mur de photos en haut des pages (28/10/2026, choix de la propriétaire, sur le modèle de la
// connexion de l'Administration) : derrière le titre de chaque page publique, huit visages des
// mannequins publiés, très atténués sous un voile rouge mat. Petites versions des photos, lues une
// seule fois par visite (sessionStorage), jamais derrière les textes longs. Pas sur l'accueil,
// « Qui sommes-nous » et la fiche d'un mannequin, qui ont déjà leur grande photo.
(function murDeTitre() {
  if (!document.querySelector('.site-header-v2') || typeof sb === 'undefined' || !sb || typeof lirePhotosCouverture !== 'function') return;
  const h1 = document.querySelector('main > section > .container > h1');
  if (!h1 || document.getElementById('couverture') || document.querySelector('.qsn-ouverture, .profil-hero-fullbleed')) return;
  if (document.querySelector('.mur-titre')) return;  // (déjà écrit par le serveur, js/gabarit.js poserMur, phase 2)
  const section = h1.parentElement.parentElement;
  const CLE = 'ma2m_mur_titre';
  async function adresses() {
    try { const deja = JSON.parse(sessionStorage.getItem(CLE) || 'null'); if (Array.isArray(deja) && deja.length) return deja; } catch (e) { /* mémoire du navigateur indisponible */ }
    // posés par le serveur dans la page (middleware.js, mur-donnees : 100 % dynamique, 01/11/2026)
    const serveur = donneesServeur('mur-donnees');
    if (Array.isArray(serveur) && serveur.length) return serveur;
    // The Book préparé par le serveur (middleware.js, 01/11/2026) : les visages sont déjà dans la page
    // (mêmes visages que la lecture ci-dessous : les 24 dernières mannequins publiées ; gardés pour la visite)
    const d = donneesServeur('book-donnees');
    if (d && Array.isArray(d.photos) && Array.isArray(d.profils) && d.photos.length) {
      const parId = new Map(d.photos.filter((l) => l.url).map((l) => [l.model_id, l]));
      const liste = d.profils.slice(0, 24).map((p) => parId.get(p.id)).filter(Boolean).map((l) => urlLegere(urlGrille(l, true)));
      try { sessionStorage.setItem(CLE, JSON.stringify(liste)); } catch (e) { /* mémoire du navigateur indisponible */ }
      return liste;
    }
    const { data: profils } = await sb.from('model_profiles').select('id').eq('published', true).order('created_at', { ascending: false }).limit(24);
    const lignes = await lirePhotosCouverture(sb, (profils || []).map((p) => p.id));
    const liste = lignes.filter((l) => l.url).map((l) => urlLegere(urlGrille(l, true)));
    try { sessionStorage.setItem(CLE, JSON.stringify(liste)); } catch (e) { /* idem */ }
    return liste;
  }
  adresses().then((liste) => {
    if (liste.length < 4) return;   // trop peu de visages : le haut de page reste uni
    const melange = liste.slice().sort(() => Math.random() - 0.5).slice(0, 8);
    const mur = document.createElement('div');
    mur.className = 'mur-titre'; mur.setAttribute('aria-hidden', 'true');
    melange.forEach((u) => { const img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; img.src = u; mur.appendChild(img); });
    section.classList.add('avec-mur-titre'); section.prepend(mur);
  }).catch(() => { /* base injoignable : le haut de page reste uni */ });
})();

const DOCUMENTS = require('./_assistant-documents.json');

const SITE = 'https://www.maitreakessemodelmanagement.com';
const CACHE_MS = 3 * 60 * 1000;
const cache = new Map();

const THEMES = [
  [/adresse|situe|localis|ou etes|where|location|riviera|contact|horaire|opening/, ['/contact', '/qui-sommes-nous']],
  [/casting|audition|selection|postuler|apply/, ['/candidature', '/integrer-agence']],
  [/academ|formation|training|apprendre|recyclage|cours|frais d.inscription|fiche d.inscription/, ['/academie', '/integrer-agence']],
  [/talon|heel|posture|atelier|workshop/, ['/cours-talons']],
  [/represent|agence|agency|carriere|career/, ['/representation', '/integrer-agence']],
  [/mannequin|model|book|portfolio|compcard/, ['/mannequins']],
  [/actualit|news|evenement|event|agenda|defile|show/, ['/actualites', '/evenements', '/agenda']],
  [/prestation|service|booking|recrut|marque|brand|devis|partner/, ['/services', '/partenaires']],
  [/privac|confidential|donnees|legal/, ['/politique-confidentialite', '/mentions-legales']]
];

function normaliser(texte) {
  return texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function decoder(texte) {
  const entites = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', ndash: '–', mdash: '—', eacute: 'é', agrave: 'à', ecirc: 'ê' };
  return texte.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, code) => {
    if (code[0] !== '#') return Object.hasOwn(entites, code) ? entites[code] : tout;
    const valeur = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return valeur > 0 && valeur <= 0x10ffff ? String.fromCodePoint(valeur) : tout;
  });
}

function textePublic(html) {
  const corps = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || '';
  return decoder(corps
    .replace(/<!--[^]*?-->/g, '')
    .replace(/<(script|style|template|svg|noscript|form)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ').trim();
}

async function lire(chemin, type) {
  const present = cache.get(chemin);
  if (present && present.expire > Date.now()) return present.valeur;
  const reponse = await fetch(new URL(chemin, SITE), {
    redirect: 'error',
    signal: AbortSignal.timeout(2200)
  });
  if (!reponse.ok || !(reponse.headers.get('content-type') || '').includes(type)) return '';
  const valeur = await reponse.text();
  if (valeur.length > 1_500_000) return '';
  if (cache.size >= 64) cache.delete(cache.keys().next().value);
  cache.set(chemin, { valeur, expire: Date.now() + CACHE_MS });
  return valeur;
}

function pagesPubliques(xml) {
  const pages = new Set();
  for (const [, loc] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    let url;
    try { url = new URL(decoder(loc)); } catch (_) { continue; }
    if (url.origin !== SITE) continue;
    // Routes de vitrine à un segment, profils publics du Book et publications indexées.
    if (!/^\/(?:en\/)?(?:[a-z0-9-]+(?:\/)?|book\/[a-z0-9-]+)?$/.test(url.pathname)) continue;
    if (/^\/(?:en\/)?(?:admin|app|api|recu|places|programme-talons|accord-parent|confirmation-parent|confirmer|tableau-de-bord|espace-mannequin|mes-paiements|inscription-mannequin)(?:\/|$)/.test(url.pathname)) continue;
    pages.add(url.pathname + url.search);
  }
  return pages;
}

function castingsPublies(html) {
  const bloc = html.match(/<script\b[^>]*\bid=["']page-donnees["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!bloc) return 'État actuel des castings indisponible.';
  const projets = JSON.parse(bloc).projets;
  if (!Array.isArray(projets)) return 'État actuel des castings indisponible.';
  if (!projets.length) return 'Aucun casting ouvert sur cette page.';
  return 'Castings publiés comme ouverts : ' + projets.slice(0, 10).map((projet) =>
    [projet.nom, projet.date_casting, projet.lieu, projet.description].filter((champ) => typeof champ === 'string').join(' — ')
  ).join('\n');
}

async function pagesPourIndex() {
  const plan = pagesPubliques(await lire('/sitemap.xml', 'xml'));
  const resultats = [];
  const chemins = [...plan].filter(chemin => /^\/(?:en\/)?[a-z0-9-]*$/.test(chemin)).slice(0, 80);
  for (let debut = 0; debut < chemins.length; debut += 12) {
    const lot = await Promise.all(chemins.slice(debut, debut + 12).map(async chemin => {
      const html = await lire(chemin, 'text/html').catch(() => '');
      const contenu = textePublic(html).slice(0, 12000);
      return contenu ? { chemin, contenu } : null;
    }));
    resultats.push(...lot.filter(Boolean));
  }
  return resultats;
}

async function contexteSite(message, pageActuelle, index = []) {
  const lecturePlan = lire('/sitemap.xml', 'xml').catch(() => '');
  const demande = normaliser(message);
  const themes = THEMES.filter(([mots]) => mots.test(demande));
  const destinations = themes.map(([, liens]) => liens[0]);
  destinations.push(...themes.flatMap(([, liens]) => liens.slice(1)));
  const lectures = new Map([...new Set(destinations)].slice(0, 3)
    .map((chemin) => [chemin, lire(chemin, 'text/html').catch(() => '')]));
  const pages = pagesPubliques(await lecturePlan);
  for (const page of pages) {
    const slug = page.match(/\/book\/([a-z0-9-]+)$/)?.[1];
    if (slug && demande.includes(slug.replace(/-/g, ' '))) destinations.unshift(page);
  }
  const chemins = new Set();
  if (typeof pageActuelle === 'string') {
    const canonique = pageActuelle.replace(/\.html(?=\?|$)/, '').replace(/\/index(?=\?|$)/, '/');
    if (pages.has(canonique)) chemins.add(canonique);
  }
  // Ces parcours publics restent utilisables si le plan du site est momentanément indisponible.
  for (const chemin of destinations.slice(0, 2)) chemins.add(chemin);
  for (const chemin of index) if (pages.has(chemin)) chemins.add(chemin);
  for (const chemin of destinations) chemins.add(chemin);
  chemins.add('/parcours');
  chemins.add('/qui-sommes-nous');
  const extraits = await Promise.all([...chemins].slice(0, 5).map(async (chemin) => {
    try {
      const html = await (lectures.get(chemin) || lire(chemin, 'text/html'));
      const texte = textePublic(html);
      if (!texte) return '';
      const casting = /^\/(?:en\/)?candidature$/.test(chemin) ? castingsPublies(html) : '';
      return JSON.stringify({ source: SITE + chemin, contenu: (casting + '\n' + texte).trim().slice(0, 6500) });
    } catch (_) {
      return '';
    }
  }));
  const documents = new Set([...chemins].map((chemin) => chemin.replace(/^\/en(?=\/)/, '')));
  const notices = [...documents].filter((chemin) => Object.hasOwn(DOCUMENTS, chemin)).slice(0, 3).map((chemin) => {
    const document = DOCUMENTS[chemin];
    return JSON.stringify({ source: SITE + document.chemin, type: 'PDF public', contenu: document.texte });
  });
  return [...extraits.filter(Boolean), ...notices].join('\n');
}

module.exports = contexteSite;
module.exports.pagesPourIndex = pagesPourIndex;

const MOTS_COURANTS = new Set(['model', 'models', 'book', 'paris', 'abidjan', 'show', 'mode', 'ma2m', 'faya', 'elle', 'dame', 'cours', 'page', 'fiche', 'lien', 'main', 'board', 'casting', 'trait', 'belle', 'bien']);

function normaliserNom(texte) {
  return normaliser(texte).replace(/[^a-z0-9]+/g, ' ').trim();
}

function profilsNommes(profils, texte) {
  const phrase = ' ' + normaliserNom(texte) + ' ';
  const nomComplet = profils.filter((profil) => phrase.includes(' ' + normaliserNom(profil.full_name) + ' '));
  if (nomComplet.length) return nomComplet;
  const mots = new Set(phrase.split(' '));
  return profils.filter((profil) => normaliserNom(profil.full_name).split(' ')
    .some((mot) => mot.length >= 3 && !MOTS_COURANTS.has(mot) && mots.has(mot)));
}

async function lireBook() {
  for (const chemin of ['/mannequins', '/en/mannequins']) {
    try {
      const html = await lire(chemin, 'text/html');
      const bloc = html.match(/<script\b[^>]*\bid=["']book-donnees["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
      const profils = bloc && JSON.parse(bloc).profils;
      if (Array.isArray(profils)) return profils.filter((profil) =>
        /^[a-z0-9-]{1,120}$/.test(profil.slug || '') && typeof profil.full_name === 'string' && profil.full_name.trim());
    } catch (_) { /* L’autre édition peut encore fournir le catalogue public. */ }
    cache.delete(chemin);
  }
  return null;
}

function fichePublique(profil) {
  return {
    nom: profil.full_name,
    ville: profil.city,
    taille: profil.height_cm,
    poitrine: profil.chest_cm,
    tailleTour: profil.waist_cm,
    hanches: profil.hips_cm,
    vetement: profil.clothing_size,
    pointure: profil.shoe_size,
    lien: SITE + '/book/' + profil.slug
  };
}

async function chercherMannequins(message, historique) {
  const demande = normaliser(message);
  const echanges = normaliser(historique.concat(message).join(' ').slice(-2300));
  const taille = demande.match(/\b(?:([12])\s*(?:m\s*|[,.])(\d{2})(?:\s*m)?|([12]\d{2})\s*cm)\b/);
  const motsGenre = [...echanges.matchAll(/\b(femmes?|filles?|women|woman|females?|hommes?|garcons?|men|man|males?)\b/g)];
  const dernierGenre = motsGenre.at(-1)?.[0];
  const genre = !dernierGenre ? '' : /^(?:femm|fill|wom|female)/.test(dernierGenre) ? 'femme' : 'homme';
  const vetement = demande.match(/\b(?:taille(?: de vetement)?|clothing size|porte du|du)\s+(xxs|xs|s|m|l|xl|xxl|\d{2})(?!\s*(?:cm|m\d))\b/);
  const pointure = demande.match(/\b(?:pointure|shoe size)\s+(\d{2})\b/);
  const demandeProfil = /\b(?:mannequins?|models?|profil|profiles?|fiche|book|mensurations?|lien|link|parle moi|dis moi|infos? sur|informations? sur)\b/.test(normaliserNom(demande));
  const suivi = /\b(?:sa fiche|son profil|son book|son lien|de lui|d elle|ses mensurations|son nom|ses photos?|their profile|his profile|her profile|her link|his link|send the link)\b/.test(normaliserNom(demande));
  const filtrer = !!(taille || vetement || pointure || (genre && /\b(?:cherch|recherch|propos|trouv|look|suggest)\w*/.test(demande)));
  const nomSeul = /^[\p{L}’'-]+[.!?]?$/u.test(message.trim());
  if (!filtrer && !demandeProfil && !suivi && !nomSeul) return null;

  const profils = await lireBook();
  if (!profils) return filtrer || suivi || /\b(?:fiche de|infos? sur|informations? sur|parle moi de|mensurations de|profil de)\b/.test(normaliserNom(demande))
    ? { disponible: false, profils: [] } : null;

  if (!filtrer) {
    let noms = profilsNommes(profils, message);
    if (!noms.length && suivi && !/\b(?:fiche|profil|book|lien) de [a-z0-9]/.test(normaliserNom(demande))) {
      for (const precedent of historique.slice(-6).reverse()) {
        noms = profilsNommes(profils, precedent);
        if (noms.length || /\b(?:hommes|femmes|mannequins|profils)\b/.test(normaliser(precedent))) break;
      }
    }
    if (!noms.length) return suivi && /\b(?:mannequins?|models?|book|mensurations?|fiche de)\b/.test(echanges)
      ? { disponible: true, type: 'precision', profils: [] } : null;
    return { disponible: true, type: 'fiche', total: noms.length, profils: noms.slice(0, 12).map(fichePublique) };
  }

  const hauteur = taille ? Number(taille[3] || taille[1] + taille[2]) : null;
  const avantTaille = taille ? demande.slice(0, taille.index) : '';
  const apresTaille = taille ? demande.slice(taille.index + taille[0].length) : '';
  const minimum = /(?:au moins|minimum|at least|a partir de)\s*$/.test(avantTaille) || /^\s*(?:minimum|au moins|ou plus|and above|or taller)\b/.test(apresTaille);
  const maximum = /(?:au plus|maximum|at most|jusqu.a)\s*$/.test(avantTaille) || /^\s*(?:maximum|au plus|ou moins|or shorter)\b/.test(apresTaille);
  const superieur = /(?:plus de|over|taller than)\s*$/.test(avantTaille);
  const inferieur = /(?:moins de|under|shorter than)\s*$/.test(avantTaille);
  const tailleCorrespond = (valeur) => {
    if (!hauteur) return true;
    if (!Number.isFinite(valeur) || valeur <= 0) return false;
    if (minimum) return valeur >= hauteur;
    if (maximum) return valeur <= hauteur;
    if (superieur) return valeur > hauteur;
    if (inferieur) return valeur < hauteur;
    return valeur === hauteur;
  };
  const correspondances = profils.filter((profil) =>
    (!genre || profil.category === genre)
    && tailleCorrespond(Number(profil.height_cm))
    && (!vetement || String(profil.clothing_size).trim().toLowerCase() === vetement[1])
    && (!pointure || Number(profil.shoe_size) === Number(pointure[1]))
  );
  return {
    disponible: true,
    type: 'filtre',
    hauteur,
    exacte: !!hauteur && !(minimum || maximum || superieur || inferieur),
    total: correspondances.length,
    profils: correspondances.slice(0, 12).map(fichePublique)
  };
}

module.exports.chercherMannequins = chercherMannequins;

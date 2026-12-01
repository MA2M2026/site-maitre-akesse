// Cours de talons (Atelier Talons & Élégance, 08/11/2026) — comme une visiteuse, téléphone et ordinateur, FR et EN.
// Base, serveur, Cloudflare, Google Drive et EmailJS SIMULÉS : rien n'est écrit pour de vrai.
//  1. serveur (api/portail.js) : la table cours_talons passe par l'anti-robots ; SQL pas encore collé → réponse
//     « pas prêt » (la page propose alors WhatsApp) ;
//  2. page : menu « Cours de talons · Ouvert à toutes », avertissement « pas pour intégrer l'agence », vidéo,
//     4 étapes (formule et total par séance, mineure → parent obligatoire, 2 à 5 photos + vidéo de
//     3 minutes au plus, envoi au clic avec une jauge par photo, Wave ou plus tard),
//     inscription envoyée par le serveur avec les liens Drive ; sans débordement sur téléphone.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const chemin = require('path');
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
const PORT = String(9880 + Math.floor(Math.random() * 30));
const MEDIAS = chemin.resolve(__dirname, 'medias');

async function serveur() {
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'cle-essai'; process.env.TURNSTILE_SECRET_KEY = 'secret-essai';
  const rpcs = []; let pasInstalle = false;
  global.fetch = async (url, o = {}) => {
    const u = String(url);
    const json = (x, s = 200) => ({ ok: s < 300, status: s, json: async () => x, text: async () => JSON.stringify(x) });
    if (u.includes('siteverify')) return json({ success: true });
    if (u.includes('/rpc/formulaire_public_enregistrer')) { rpcs.push(JSON.parse(o.body)); return pasInstalle ? json({ message: 'Formulaire inconnu.' }, 400) : json('id-1'); }
    return json({});
  };
  const portail = require('../../api/portail.js');
  const appeler = async (corps) => {
    let statut = 0, rep = null;
    const res = { status(s) { statut = s; return this; }, json(c) { rep = c; return this; }, setHeader() {} };
    await portail({ method: 'POST', headers: { 'x-forwarded-for': '41.2.3.4' }, body: Object.assign({ action: 'formulaire' }, corps) }, res);
    return { statut, rep };
  };
  const ligne = { formule: 'groupe', nom: 'Awa', telephone: '+2250700000000', decision: 'plus_tard' };
  let r = await appeler({ table: 'cours_talons', ligne, jeton: 'j' });
  ok(r.statut === 200 && rpcs.length === 1 && rpcs[0].p_table === 'cours_talons', 'serveur : une inscription aux cours de talons passe par l’anti-robots puis la base');
  pasInstalle = true; r = await appeler({ table: 'cours_talons', ligne, jeton: 'j' });
  ok(r.statut === 503 && r.rep.pasPret === true, 'serveur : SQL des cours de talons pas encore collé → « pas prêt » (la page propose WhatsApp)');
}

async function navigateur() {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT], { cwd: chemin.resolve(__dirname, '../..'), stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch();
  const cas = [['cours-talons.html', { width: 390, height: 844 }, false], ['en/cours-talons.html', { width: 1280, height: 900 }, false], ['cours-talons.html', { width: 1280, height: 900 }, true], ['cours-talons.html', { width: 390, height: 844 }, 'coupure'], ['cours-talons.html', { width: 820, height: 1180 }, false]];  // (tablette : bug du 08/11/2026)
  for (const [page, ecran, pasPret] of cas) {
    const en = page.startsWith('en/');
    const n = page + ' ' + ecran.width + 'px' + (pasPret === 'coupure' ? ' (connexion coupée au 1er envoi)' : pasPret ? ' (SQL pas encore collé)' : '') + ' : ';
    let essais = 0;
    const p = await (await b.newContext({ viewport: ecran })).newPage(); const errs = [], journal = [], drive = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('ma2m_cookies', 'non'); sessionStorage.setItem('ma2m_entree_vue', '1'); } catch (e) { /* */ } });
    // (14/11/2026) créneaux libres des cours privés : du lundi au samedi, 10 h à 18 h, sauf le 1er mardi de 10 h à 16 h
    // (déjà pris) ; page « SQL pas encore collé » : la fonction n'existe pas → « dates à convenir »
    let creneauRetire = null;   // (le créneau « pris entre-temps » n'est plus libre à la relecture)
    const libresSimules = (c) => { const l = []; let mardis = 0; const d0 = Date.parse(c.p_du + 'T00:00:00Z');
      for (let k = 0; k < c.p_jours; k++) { const d = new Date(d0 + k * 86400000); if (d.getUTCDay() === 0) continue; if (d.getUTCDay() === 2) mardis++;
        for (let h = 10; h <= 18; h++) if (!(d.getUTCDay() === 2 && mardis === 1 && h <= 16) && d.getTime() + h * 3600000 !== creneauRetire) l.push(new Date(d.getTime() + h * 3600000).toISOString().replace('.000Z', '+00:00')); }
      return l; };
    let premierEnvoiCreneau = pasPret === false && ecran.width === 820;   // (tablette : le 1er envoi trouve un créneau pris entre-temps)
    await brancher(p, { tables: {}, rpc: { moyens_paiement_publics: [{ code: 'wave', nom: 'Wave' }, { code: 'orange_money', nom: 'Orange Money', numero: '07 11 22 33 44' }],
      cours_talons_creneaux_libres: pasPret === true ? { erreur: 'Could not find the function public.cours_talons_creneaux_libres' } : libresSimules },
      formulaire: premierEnvoiCreneau ? (corps) => (premierEnvoiCreneau ? (premierEnvoiCreneau = false, creneauRetire = Date.parse(corps.ligne.creneaux[0]), { statut: 409, error: 'Un de vos créneaux n’est plus disponible.', creneauPris: true }) : null) : pasPret === 'coupure' ? () => (++essais === 1 ? { statut: 500, error: 'Envoi impossible pour le moment, réessayez.' } : null)
      : pasPret ? () => ({ statut: 503, error: 'Inscriptions en ligne bientôt ouvertes.', pasPret: true }) : null }, journal);
    // Google Drive simulé (photos, puis vidéo en morceaux)
    await p.route(/script\.google\.com/, (route) => {
      const c = JSON.parse(route.request().postData() || '{}'); drive.push(c.action || 'photos');
      const rep = c.action === 'video_debut' ? { ok: true, session: 's1', dossier: 'd1' } : c.action === 'video_morceau' ? { ok: true, video: 'https://drive.google.com/video-marche' }
        : { ok: true, liens: (c.photos || []).map((x, i) => 'https://drive.google.com/photo-' + i), dossier: 'd1' };
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rep) });
    });
    await p.goto('http://127.0.0.1:' + PORT + '/' + page); await p.waitForTimeout(1300);

    // menu et haut de page
    const menu = await p.textContent('#menuOverlay');
    ok(menu.includes(en ? 'Heel Classes' : 'Cours de talons') && menu.includes(en ? 'Open to all' : 'Ouvert à toutes'), n + 'menu : « ' + (en ? 'Heel Classes · Open to all' : 'Cours de talons · Ouvert à toutes') + ' »');
    // (29/11/2026, maquette validée par la propriétaire) couverture « MA2M » mêlé à la photo, puis la fiche (formules, prix,
    // documentation à télécharger), puis le formulaire ; plus de vidéo, de programme ni de questions sur la page
    ok(await p.isVisible('#couverture .pc-lettres') && /MA2M/.test(await p.textContent('#couverture .pc-lettres')) && await p.isHidden('#fiche') && await p.isHidden('#form-talons')
      && /(Atelier Talons|Heels)/.test(await p.textContent('#couverture h1')) && !(await p.locator('main .ct-avertissement, main .ct-faq, main .video-pleine, main a[href*="integrer-agence"], main a[href*="academie"]').count()),
      n + 'couverture : « MA2M », le titre, « Continuer » ; aucun lien vers une autre rubrique');
    const refus = p.locator('#bandeau-cookies button', { hasText: /Refuser|Decline|Refuse/ }); if (await refus.count() && await refus.first().isVisible()) await refus.first().click();
    await p.click('#couverture [data-pc-continuer]'); await p.waitForTimeout(400);
    // (30/11/2026) l'écran vidéo, juste après la couverture (talons, Academy, Intégrer l'agence)
    if (await p.isVisible('#video')) { ok(await p.locator('#video video').count() >= 1, 'écran vidéo après la couverture'); await p.click('#video [data-pc-continuer]'); await p.waitForTimeout(400); }
    const prix = await p.textContent('#fiche');
    ok(await p.isVisible('#fiche') && prix.includes(en ? '30,000' : '30 000') && prix.includes(en ? '25,000' : '25 000') && /4 (dimanches|Sundays)/.test(prix)
      && await p.locator('#fiche a.pc-doc[href="/assets/documents/MA2M-Atelier-Talons-Documentation.pdf"]').count() === 1, n + 'fiche : les deux formules avec leurs prix, « Télécharger la documentation »');
    // le programme reste dans la page (caché) : le formulaire y lit les thèmes de « J'ai déjà la base »
    const prog = await p.$$eval('.lx-prog-section .lx-prog-mois h3', (l) => l.map((x) => x.textContent));
    ok(prog.length === 7 && prog[0] === (en ? 'The basics' : 'Les bases') && prog[6] === (en ? 'Fine-tuning' : 'Perfectionnement') && await p.isHidden('#programme'), n + 'programme gardé, caché, pour les thèmes du formulaire');
    await p.click('#fiche [data-pc-continuer]'); await p.waitForTimeout(400);
    ok(await p.isVisible('#form-talons') && await p.isHidden('#fiche'), n + '« Continuer » : le formulaire, sur un écran à lui seul');
    await p.goBack(); await p.waitForTimeout(400);
    ok(await p.isVisible('#fiche') && await p.isHidden('#form-talons'), n + 'bouton Retour du téléphone : retour à la fiche');
    await p.click('#fiche [data-pc-continuer]'); await p.waitForTimeout(400);
    // (23/11/2026, demande de la propriétaire) le formulaire en petits écrans, une question à la fois : formule, parcours,
    // thèmes, détails, créneaux, calendrier, vous, parent, objectif, photos, paiement, dernière étape
    const nomCourant = () => p.evaluate(() => { const e = [...document.querySelectorAll('.ct-etape')].find((x) => !x.classList.contains('u-hidden')); return e && e.dataset.nom; });
    const suivant = async () => { await p.click('#ct-suivant'); await p.waitForTimeout(250); };
    const retourA = async (nom) => { for (let i = 0; i < 14 && (await nomCourant()) !== nom; i++) { await p.click('#ct-retour'); await p.waitForTimeout(200); } };
    const avancerA = async (nom) => { for (let i = 0; i < 14 && (await nomCourant()) !== nom; i++) await suivant(); };
    const depasse = async () => p.evaluate(() => { const s = document.querySelector('.ecran-courant'), bar = document.querySelector('.ecrans-barre'); return !s || !bar ? 0 : Math.round(s.getBoundingClientRect().bottom + scrollY + bar.offsetHeight - innerHeight); });
    const tropHauts = [];
    const noter = async () => { const d = await depasse(); if (d > 40) { tropHauts.push((await nomCourant()) + ' (+' + d + ' px)'); if (process.env.CAPTURES_ECRANS) await p.screenshot({ path: process.env.CAPTURES_ECRANS + '/talons-' + (await nomCourant()) + '.png', fullPage: true }); } };
    ok(/(Étape|Step) 1 (sur|of) \d+/.test(await p.textContent('#ct-compteur')), n + 'compteur « Étape 1 sur … » au lieu des 4 ronds');
    // étape 1
    await noter();
    await p.click('#ct-suivant');
    ok(/formule|option/i.test(await p.textContent('#ct-msg')), n + 'étape 1 : sans formule, un message demande de choisir');
    // (14/11/2026) groupe sur plusieurs mois : durée, puis paiement d'un coup ou mois par mois
    await p.click('label.ct-choix:has(input[value="groupe"])');
    await suivant();
    // (14/11/2026) parcours, en groupe comme en privé : d'abord « Je débute » / « J'ai déjà la base » (un écran à lui seul)
    ok(await nomCourant() === 'parcours' && await p.isVisible('#ct-bloc-parcours') && await p.isHidden('#ct-bloc-groupe'), n + 'groupe : on demande d’abord « Je débute » ou « J’ai déjà la base »');
    await noter();
    await p.click('#ct-suivant');
    ok(/débutez|beginner/.test(await p.textContent('#ct-msg')), n + 'sans parcours : un message demande de choisir');
    await p.click('label.ct-parcours-choix:has(input[value="debut"])');
    await suivant();
    ok(await nomCourant() === 'details' && await p.isVisible('#ct-mois') && await p.isHidden('#ct-bloc-paiement-mois') && (await p.textContent('#ct-total')).includes('30 000'), n + 'groupe : choix de la durée (1 mois par défaut, 30 000)');
    await p.selectOption('#ct-mois', '3');
    ok(/(Mois|Month) 1\s*(Les bases|The basics)\s*(Mois|Month) 2\s*(L’assurance|Confidence)\s*(Mois|Month) 3\s*(La prestance|Poise)/.test(await p.textContent('#ct-programme-choisi')), n + 'je débute, 3 mois : « Votre programme » = mois 1, 2, 3 dans l’ordre');
    ok(await p.isVisible('#ct-bloc-paiement-mois') && /90 000/.test((await p.textContent('#ct-total')).replace(/[\u202f\u00a0]/g, ' ')) && /12 (dimanches|Sundays)/.test(await p.textContent('#ct-total')), n + 'groupe 3 mois, tout en une fois : 90 000 pour 12 dimanches');
    await p.click('label.ct-pastille:has(input[name="paiement"][value="mensuel"])');
    ok(/(À payer maintenant|To pay now) : ?30 000|To pay now: 30 000/.test((await p.textContent('#ct-total')).replace(/[\u202f\u00a0]/g, ' ')), n + 'groupe 3 mois, mois par mois : 30 000 maintenant, puis chaque mois');
    await noter();
    // j'ai déjà la base : elle coche ses thèmes, 1 ou 2 mois chacun (écran « Vos thèmes »)
    await retourA('parcours');
    await p.click('label.ct-parcours-choix:has(input[value="base"])');
    await suivant();
    ok(await nomCourant() === 'themes' && await p.locator('#ct-themes .ct-theme').count() === 6 && !(await p.textContent('#ct-themes')).match(/asseoir|escalier|parole|sitting|stairs|speaking/i), n + 'j’ai la base : 6 thèmes à cocher (ni s’asseoir, ni escaliers, ni prise de parole)');
    await p.click('#ct-suivant');
    ok(/thème|theme/.test(await p.textContent('#ct-msg')), n + 'rien de coché : un message demande au moins un thème');
    await p.check('#ct-theme-3'); await p.selectOption('#ct-duree-3', '2'); await p.check('#ct-theme-4');
    await noter();
    await suivant();
    ok(await p.isHidden('#ct-champ-mois') && /3 (mois|months) en tout|3 months in all/.test(await p.textContent('#ct-total')) && /(La prestance|Poise) \((approfondissement|going further)\)/.test(await p.textContent('#ct-programme-choisi')), n + 'La prestance 2 mois + Le podium : 3 mois (payés mois par mois), approfondissement au 2e mois');
    await retourA('formule');
    await p.click('label.ct-choix:has(input[value="prive_salle"])');
    await avancerA('details');
    ok(await p.isHidden('#ct-bloc-groupe') && await p.isHidden('#ct-champ-nb') && /300 000/.test((await p.textContent('#ct-total')).replace(/[\u202f\u00a0]/g, ' ')) && /(Séances|Sessions) 1–4/.test(await p.textContent('#ct-programme-choisi')), n + 'privé + j’ai la base : 3 mois de thèmes = 12 séances (300 000), séances 1–4…');
    await retourA('parcours');
    await p.click('label.ct-parcours-choix:has(input[value="debut"])');
    await suivant();
    ok(await nomCourant() === 'details' && await p.isVisible('#ct-champ-nb'), n + 'privé + je débute : l’écran des thèmes est sauté, le nombre de séances revient');
    ok(/Touchez|Tap/.test(await p.textContent('.ct-etape[data-nom="formule"] .ct-consigne')) && await p.evaluate(() => getComputedStyle(document.querySelector('input[value="prive_salle"] + span'), '::after').content.includes('✓')), n + 'consigne « Touchez la formule », le bloc choisi porte une coche');
    await p.selectOption('#ct-nb', '10');
    ok((await p.textContent('#ct-total')).includes('250 000'), n + 'privé en salle, 10 séances : total 250 000 FCFA');
    await noter();
    await suivant();   // → « Vos créneaux »
    // (14/11/2026) cours privés : créneaux libres seulement, ou « dates à convenir ensemble »
    if (pasPret === true) {
      await p.waitForTimeout(500);
      if (process.env.DEBUG_CT) console.log(await p.evaluate(() => ['ct-bloc-facons', 'ct-facon-maintenant', 'ct-facon-apres', 'ct-bloc-creneaux', 'ct-dispo'].map((i) => i + ':' + !!document.getElementById(i).offsetParent).join(' ') + ' conv:' + document.querySelector('input[name="choix_creneaux"][value="convenir"]').checked));
      ok(await p.isVisible('#ct-bloc-facons') && await p.isHidden('#ct-facon-maintenant') && await p.isHidden('#ct-facon-apres') && await p.isHidden('#ct-bloc-creneaux') && await p.isChecked('input[name="choix_creneaux"][value="convenir"]') && await p.isVisible('#ct-dispo'), n + 'créneaux pas encore installés : « dates à convenir », le champ des disponibilités');
      await p.fill('#ct-dispo', 'samedi matin');
    } else {
      // (15/11/2026, maquette v2) trois façons : maintenant, après le paiement, à convenir
      await p.waitForTimeout(500);
      ok(await p.isVisible('#ct-facon-maintenant') && await p.isVisible('#ct-facon-apres') && await p.isVisible('#ct-facon-convenir') && await p.isHidden('#ct-bloc-creneaux') && await p.isHidden('#ct-dispo'), n + 'cours privés : trois façons de choisir ses créneaux');
      await p.click('#ct-suivant');
      ok(/quand vous choisirez|when you will choose/.test(await p.textContent('#ct-msg')), n + 'sans façon choisie : on reste à l’étape 1 avec un message');
    }
    if (pasPret !== true && en) {
      await p.click('#ct-facon-apres');
      ok(await p.isHidden('#ct-bloc-creneaux') && await p.isHidden('#ct-dispo'), n + '« je choisirai après mon paiement » : rien à choisir maintenant');
    } else if (pasPret !== true) {
      await p.click('#ct-facon-maintenant');
      await noter();
      await suivant();   // → le calendrier, un écran à lui seul
      await p.waitForSelector('#ct-jours button', { timeout: 5000 }).catch(() => {});
      ok(await p.isVisible('#ct-bloc-creneaux') && await p.isHidden('#ct-dispo') && await p.locator('#ct-jours button').count() === 36, n + 'créneaux : 6 semaines du lundi au samedi (36 jours), pas de champ libre');
      ok(!(await p.$$eval('#ct-jours small', (l) => l.map((x) => x.textContent.toLowerCase()))).some((j) => /^(dim|sun)/.test(j)), n + 'jamais le dimanche (réservé au groupe)');
      await p.click('#ct-suivant');
      ok(/créneaux|time slots/.test(await p.textContent('#ct-msg')) && await p.isVisible('#ct-heures'), n + 'sans créneau choisi : on reste à l’étape 1 avec un message');
      // le 1er mardi : 10 h à 16 h barrés, 17 h et 18 h libres
      const mardi = await p.$eval('#ct-jours button', () => { const b = Array.from(document.querySelectorAll('#ct-jours button')).find((x) => /^(mar|tue)/i.test(x.querySelector('small').textContent)); return b.dataset.jour; });
      await p.click('#ct-jours [data-jour="' + mardi + '"]');
      const etats = await p.$$eval('#ct-heures button', (l) => l.map((b) => (b.disabled ? 'x' : 'o')).join(''));
      ok(etats === 'xxxxxxxoo', n + 'heures déjà prises barrées et inactives (' + etats + ')');
      // un jeudi à 14 h, « même jour, même heure chaque semaine » : les 10 séances d'un coup
      const jeudi = await p.$eval('#ct-jours', () => Array.from(document.querySelectorAll('#ct-jours button')).find((x) => /^(jeu|thu)/i.test(x.querySelector('small').textContent)).dataset.jour);
      await p.click('#ct-jours [data-jour="' + jeudi + '"]');
      await p.click('#ct-heures [data-heure="' + jeudi + 'T14:00:00.000Z"]');
      const lignes = await p.$$eval('#ct-choisis li', (l) => l.map((x) => x.textContent));
      ok(lignes.length === 10 && lignes.every((x) => /(Jeudi|Thursday)/.test(x) && /14 h – 16 h|2 pm – 4 pm/.test(x)), n + '« chaque semaine » : 10 jeudis de 14 h à 16 h');
      ok(/(Vos 10 séances|Your 10 sessions)$/.test((await p.textContent('#ct-choisis-titre')).trim()) && /48/.test(await p.textContent('.ct-garde')), n + '« Vos 10 séances », gardées 48 h');
      await noter();
      // 12 séances au lieu de 10 : retour à l'écran des détails, puis de nouveau le calendrier
      await retourA('details'); await p.selectOption('#ct-nb', '12'); await avancerA('calendrier');
      ok(await p.locator('#ct-choisis li').count() === 12 && (await p.textContent('#ct-total')).includes('300 000'), n + '12 séances au lieu de 10 : les 2 jeudis suivants sont ajoutés tout seuls');
      await retourA('details'); await p.selectOption('#ct-nb', '10'); await avancerA('calendrier');
      ok(await p.locator('#ct-choisis li').count() === 10, n + 'retour à 10 séances : les 2 dernières sont retirées');
      if (process.env.CAPTURES) await p.locator('#ct-bloc-prive').screenshot({ path: process.env.CAPTURES + '/creneaux-' + ecran.width + (en ? '-en' : '') + '.png' });
      // 1 h 30 de pause : le même jeudi, 11 h à 17 h deviennent impossibles, 10 h et 18 h restent
      const etatsJeudi = await p.$$eval('#ct-heures button', (l) => l.map((b) => (b.classList.contains('on') ? 'v' : b.disabled ? 'x' : 'o')).join(''));
      ok(etatsJeudi === 'oxxxvxxxo', n + 'autour de sa séance de 14 h : 1 h 30 de pause respectée (' + etatsJeudi + ')');
      // retirer une séance, puis la remplacer à la main (sans « chaque semaine »)
      await p.click('#ct-choisis li:last-child [data-retirer]');
      ok(await p.locator('#ct-choisis li').count() === 9 && /1 (à choisir|still to choose)/.test(await p.textContent('#ct-choisis-titre')), n + 'une séance retirée : « encore 1 à choisir »');
      await p.uncheck('#ct-repeter');
      const samedi = await p.$eval('#ct-jours', () => Array.from(document.querySelectorAll('#ct-jours button')).find((x) => /^(sam|sat)/i.test(x.querySelector('small').textContent)).dataset.jour);
      await p.click('#ct-jours [data-jour="' + samedi + '"]'); await p.click('#ct-heures [data-heure="' + samedi + 'T10:00:00.000Z"]');
      ok(await p.locator('#ct-choisis li').count() === 10, n + 'une séance ajoutée à la main : 10 de nouveau');
      await p.click('#ct-heures [data-heure="' + samedi + 'T18:00:00.000Z"]');
      ok(/déjà choisi|already chosen/.test(await p.textContent('#ct-msg')) && await p.locator('#ct-choisis li').count() === 10, n + 'pas plus de créneaux que de séances');
      // « dates à convenir » puis retour aux créneaux
      await retourA('creneaux');
      await p.click('#ct-facon-convenir');
      ok(await p.isHidden('#ct-bloc-creneaux') && await p.isVisible('#ct-dispo'), n + '« dates à convenir ensemble » : les créneaux disparaissent, le champ des disponibilités apparaît');
      await p.click('#ct-facon-maintenant');
      await suivant();
      ok(await nomCourant() === 'calendrier' && await p.locator('#ct-choisis li').count() === 10, n + 'retour aux créneaux : les choix sont gardés');
    }
    await p.click('#ct-suivant');
    const debEtape2 = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(debEtape2 <= 1, n + 'passage à l’étape 2 : la page ne devient pas plus large que l’écran (' + debEtape2 + ' px)');
    // étape 2 : civilité obligatoire (14/11/2026), puis mineure → parent obligatoire
    await p.click('#ct-suivant');
    ok(/Madame ou Mademoiselle|Mrs or Miss/.test(await p.textContent('#ct-msg')), n + 'sans civilité : on demande « Madame ou Mademoiselle »');
    await p.click('label.ct-pastille:has(input[name="civilite"][value="mademoiselle"])');
    await p.fill('#ct-nom', 'Kouassi Marie'); await p.fill('#ct-telephone', '07 01 02 03 04'); await p.selectOption('#ct-majorite', 'mineure'); await p.dispatchEvent('#ct-majorite', 'change');
    await noter();
    // (relecture du 23/11/2026) « Entrée » au clavier dans un champ : on passe à l'écran suivant, sans rien envoyer ni sauter
    await p.press('#ct-telephone', 'Enter'); await p.waitForTimeout(300);
    ok(await nomCourant() === 'parent' && await p.isVisible('#ct-bloc-parent'), n + 'moins de 18 ans : l’écran du parent apparaît (« Entrée » au clavier = écran suivant)');
    await p.click('#ct-suivant');
    ok(await p.isVisible('#ct-parent-nom') && /parent/i.test(await p.textContent('#ct-msg')), n + 'mineure sans parent : on reste sur l’écran du parent avec un message');
    await p.fill('#ct-parent-nom', 'Mme Kouassi'); await p.fill('#ct-parent-telephone', '05 01 02 03 04');
    await noter();
    await suivant();
    await p.selectOption('#ct-objectif', 'miss'); await p.fill('#ct-concours', 'Miss Côte d’Ivoire');
    await p.click('label.ct-pastille:has(input[value="un_peu"])');
    await noter();
    await p.click('#ct-suivant');
    // étape 3 : photos et vidéo
    await p.click('#ct-suivant');
    ok(/photo/i.test(await p.textContent('#ct-msg')), n + 'étape 3 : sans photos, un message les demande');
    // (29/11/2026, maquette validée) une case par photo demandée : on touche la case, on choisit SA photo (js/cases-photos.js)
    const remplirCase = async (k, fichier) => {
      const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.pc-cases .pc-case:nth-child(' + k + ') .pc-case-choisir')]);
      await fc.setFiles(fichier);
      await p.waitForFunction((k) => { const c = document.querySelector('.pc-cases .pc-case:nth-child(' + k + ')'); return c && c.classList.contains('pc-case--pleine'); }, k, { timeout: 15000 }).catch(() => {});
    };
    const pleines = () => p.locator('.pc-cases .pc-case--pleine').count();
    const noms = await p.locator('.pc-cases .pc-case-nom').allTextContents();
    ok(noms.length === 5 && /(Visage|Face)/.test(noms[0]) && /(Au choix|Your choice)/.test(noms[4]) && await p.locator('.pc-cases .pc-case img').count() === 0 && await p.locator('.pc-cases .pc-case-signe').allTextContents().then((t) => t.every((x) => x === '+')),
      n + 'concours : 5 cases vides avec « + » et leur nom (visage… au choix), sans photo d’exemple');
    await remplirCase(1, chemin.join(MEDIAS, 'photo1.jpg')); await remplirCase(2, chemin.join(MEDIAS, 'photo2.jpg'));
    ok(await pleines() === 2 && /2 photos sur 5|2 photos out of 5/.test(await p.textContent('.pc-cases-info')), n + 'deux cases remplies : « 2 photos sur 5 »');
    await p.click('.pc-cases .pc-case:nth-child(2) .pc-case-retirer');
    ok(await pleines() === 1 && await p.locator('.pc-cases .pc-case:nth-child(2) img').count() === 0 && await p.textContent('.pc-cases .pc-case:nth-child(2) .pc-case-signe') === '+', n + '✕ retire la photo : la case redevient vide, avec « + »');
    await remplirCase(2, chemin.join(MEDIAS, 'photo2.jpg'));
    ok(/1 minute/.test(await p.textContent('.ct-etape[data-nom="photos"]')), n + 'vidéo : « 1 minute » annoncé');
    { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.pc-case--video .pc-case-choisir')]); await fc.setFiles(chemin.join(MEDIAS, 'video.mp4')); }
    await p.waitForFunction(() => /✓/.test(document.getElementById('ct-video-info').textContent), null, { timeout: 30000 }).catch(() => {});
    ok(await pleines() === 2 && /✓/.test(await p.textContent('#ct-video-info')) && await p.locator('.pc-case--video.pc-case--pleine').count() === 1, n + '2 photos, case vidéo remplie (vidéo prête)');
    // (29/11/2026, décision de la propriétaire) concours de Miss : 5 photos et la vidéo obligatoires
    ok(/5 photos/.test(await p.textContent('.ct-etape[data-nom="photos"] h3')), n + 'concours de Miss : l’écran demande « 5 photos et une vidéo »');
    await p.click('#ct-suivant');
    ok(await nomCourant() === 'photos' && /5 photos/.test(await p.textContent('#ct-msg')), n + 'concours de Miss avec 2 photos : refusé, il en faut 5');
    for (const k of [3, 4, 5]) await remplirCase(k, chemin.join(MEDIAS, 'photo' + k % 5 + '.jpg'));
    ok(await pleines() === 5, n + 'les 5 cases sont remplies');
    await noter();
    await p.click('#ct-suivant');
    await p.waitForTimeout(800);
    ok(!drive.length && !(await p.isVisible('#ct-jauge-video')), n + 'paiement : rien n’est envoyé avant le clic sur « Envoyer »');
    // paiement : sans choix, on reste ; Wave maintenant → la dernière étape montre les moyens de paiement
    await p.click('#ct-suivant');
    ok(await nomCourant() === 'paiement' && /maintenant ou plus tard|now or later/.test(await p.textContent('#ct-msg')), n + 'paiement sans choix : un message demande « maintenant ou plus tard »');
    await p.click('label.ct-choix:has(input[value="maintenant"])');
    await noter();
    await suivant();
    ok(await nomCourant() === 'envoi' && await p.isVisible('#ct-envoyer') && await p.isVisible('#ct-consentement') && await p.isHidden('#ct-suivant'), n + 'dernière étape : moyens de paiement, case de confidentialité et « Envoyer » sur le même écran');
    ok((await p.getAttribute('#ct-lien-wave', 'href')).endsWith('?amount=250000'), n + 'lien Wave avec le bon montant (250 000)');
    // (13/11/2026) moyens en tuiles : Orange Money montre le numéro de l'agence et le montant, puis retour à Wave
    await p.click('#ct-moyens [data-moyen="orange_money"]'); await p.waitForTimeout(200);
    ok(/250 000 FCFA (par Orange Money au numéro de l’agence|by Orange Money to the agency number)/.test((await p.textContent('#ct-consigne')).replace(/[\u202f\u00a0]/g, ' ')) && !(await p.isVisible('#ct-lien-wave')), n + 'Orange Money en tuile : numéro de l’agence et montant (250 000), lien Wave caché');
    await p.click('#ct-moyens [data-moyen="wave"]'); await p.waitForTimeout(200);
    ok(await p.isVisible('#ct-lien-wave'), n + 'retour à Wave : le lien Wave revient');
    // (page anglaise) inscription envoyée avec Orange Money : le moyen part avec la ligne, noms en anglais
    const parOrange = page.startsWith('en/');
    if (parOrange) { await p.click('#ct-moyens [data-moyen="orange_money"]'); await p.waitForTimeout(200); ok(/Copy/.test(await p.textContent('#ct-consigne')), n + 'page anglaise : consigne en anglais (« Copy »)'); }
    // (01/12/2026, propriétaire) paiement à la main : 1. payer, 2. revenir, numéro qui a payé, « J'ai payé, envoyer mon dossier »
    { const etat = async () => p.evaluate(() => ({ bouton: document.getElementById('ct-envoyer').textContent, grise: document.getElementById('ct-envoyer').getAttribute('aria-disabled'),
        etapes: document.getElementById('ct-etapes-paiement').innerText, label: document.querySelector('label[for="ct-ref-wave"]').textContent }));
      const e1 = await etat();
      ok(/(J’ai payé, envoyer mon dossier|I have paid, send my file)/.test(e1.bouton) && e1.grise === 'true' && /(Revenez sur cette page|Come back to this page)/.test(e1.etapes) && /(qui a payé|that paid) \*/.test(e1.label),
        n + 'paiement à la main : 2 étapes expliquées, bouton « J’ai payé, envoyer mon dossier » grisé, numéro qui a payé demandé ' + JSON.stringify(e1));
      await p.fill('#ct-ref-wave', '07 01'); ok((await etat()).grise === 'true', n + 'numéro incomplet (« 07 01 ») : bouton toujours grisé');
      await p.fill('#ct-ref-wave', '07.01.02.03.04'); ok((await etat()).grise === 'false', n + 'numéro écrit avec des points (« 07.01.02.03.04 ») : accepté');
      await p.fill('#ct-ref-wave', '07 01 02 03 04');
      ok((await etat()).grise === 'false', n + 'paiement fait et numéro écrit : le bouton « J’ai payé » s’allume'); }
    // (30/11/2026, propriétaire) le récapitulatif avant « Envoyer » : tout ce qui a été choisi, les photos en grand,
    // la vidéo qui se lit, « Modifier » ramène à la bonne étape puis on revient au récapitulatif
    { const r = await p.evaluate(() => { const b = document.getElementById('ct-recap'); const v = b && b.querySelector('video.pc-recap-video');
        return { vu: !!b && b.offsetParent !== null, texte: b ? b.innerText : '', vignettes: b ? b.querySelectorAll('.lx-vignettes i').length : 0, video: !!v && !!v.src && v.controls, parties: b ? b.querySelectorAll('.pc-recap-partie').length : 0 }; });
      ok(r.vu && /Kouassi Marie/.test(r.texte) && /Mme Kouassi|Kouassi/.test(r.texte) && /FCFA/.test(r.texte) && r.vignettes === 5 && r.video && r.parties === 6 && /Je paie maintenant|I.ll pay now|pay now/i.test(r.texte),
        n + 'récapitulatif avant « Envoyer » : formule, montant, moi, parent, objectif, paiement, les 5 photos en grand, vidéo lisible ' + JSON.stringify({ ...r, texte: r.texte.slice(0, 80) }));
      if (process.env.CAPTURES_RECAP) for (const [k, sel] of [[1, '.ct-recap-titre'], [2, '#ct-recap .pc-recap-partie:nth-child(4)'], [3, '#ct-recap .pc-recap-video']]) { await p.$eval(sel, (e) => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(300); await p.screenshot({ path: process.env.CAPTURES_RECAP + '/recap-' + page.replace('/', '-') + '-' + ecran.width + '-' + k + '.png' }); }
      await p.click('#ct-recap .pc-recap-partie:nth-child(2) .lx-changer'); await p.waitForTimeout(250);
      ok(await nomCourant() === 'vous', n + 'récapitulatif : « Modifier » sur « Moi » ramène à l’étape « vous »');
      await avancerA('envoi');
      ok(await p.locator('#ct-recap .pc-recap-partie').count() === 6 && (await p.inputValue('#ct-ref-wave')) === '07 01 02 03 04', n + 'retour au récapitulatif, rien n’est perdu'); }
    await noter();
    if (ecran.width < 700) ok(!tropHauts.length, n + 'chaque écran du formulaire tient sur le téléphone ' + tropHauts.join(', '));
    await p.click('#ct-envoyer');
    ok(/case|tick/i.test(await p.textContent('#ct-msg')), n + 'sans la case de confidentialité : envoi refusé avec un message');
    // (30/11/2026, décision de la propriétaire) élève mineure : la case est l'accord du parent, à son nom
    { const lab = await p.textContent('label[for="ct-consentement"]');
      ok(/(Je soussigné\(e\)|I, the undersigned) Mme Kouassi/.test(lab) && /Kouassi Marie/.test(lab), n + 'mineure : la case est l’accord nominatif du parent (« Je soussigné(e) Mme Kouassi… de Kouassi Marie »)'); }
    // (relecture du 30/11/2026) l'accord du parent couvre aussi photos et vidéo ; le nom du parent change : la case se décoche
    ok(/photos/.test(await p.textContent('label[for="ct-consentement"]')), n + 'mineure : l’accord du parent couvre aussi les photos et la vidéo');
    await p.check('#ct-consentement');
    await p.evaluate(() => { const c = document.getElementById('ct-parent-nom'); c.value = 'M. Yao'; c.dispatchEvent(new Event('input')); });
    ok(!(await p.isChecked('#ct-consentement')) && /M\. Yao/.test(await p.textContent('label[for="ct-consentement"]')), n + 'nom du parent changé après la case cochée : la case se décoche');
    await p.evaluate(() => { const c = document.getElementById('ct-parent-nom'); c.value = 'Mme Kouassi'; c.dispatchEvent(new Event('input')); });
    await p.check('#ct-consentement');
    await p.click('#ct-envoyer');
    if (ecran.width === 820 && !pasPret) {
      // un créneau pris entre-temps par une autre élève : retour à l'étape 1, photos et vidéo gardées
      await p.waitForFunction(() => /plus disponible|no longer available/.test(document.getElementById('ct-msg').textContent), null, { timeout: 30000 }).catch(() => {});
      ok(/plus disponible/.test(await p.textContent('#ct-msg')) && await p.isVisible('#ct-heures') && await p.locator('#ct-choisis li').count() === 9 && /1 (à choisir|still to choose)/.test(await p.textContent('#ct-choisis-titre')),
        n + 'créneau pris entre-temps : retour au choix des créneaux, il est retiré de sa liste (« encore 1 à choisir »)');
      const pris = new Date(creneauRetire).toISOString(), jourPris = pris.slice(0, 10);
      await p.click('#ct-jours [data-jour="' + jourPris + '"]');
      ok(await p.isDisabled('#ct-heures [data-heure="' + pris + '"]'), n + 'le créneau pris est barré');
      const vendredi = await p.$eval('#ct-jours', () => Array.from(document.querySelectorAll('#ct-jours button')).find((x) => /^(ven|fri)/i.test(x.querySelector('small').textContent)).dataset.jour);
      await p.click('#ct-jours [data-jour="' + vendredi + '"]'); await p.click('#ct-heures [data-heure="' + vendredi + 'T10:00:00.000Z"]');
      ok(await p.locator('#ct-choisis li').count() === 10, n + 'un autre créneau choisi : 10 de nouveau');
      await avancerA('envoi');
      await p.click('#ct-envoyer');
    }
    if (pasPret === 'coupure') {
      await p.waitForFunction(() => /erreur|error/i.test(document.getElementById('ct-msg').textContent), null, { timeout: 30000 }).catch(() => {});
      ok(/WhatsApp/.test(await p.textContent('#ct-msg')) && await p.isEnabled('#ct-envoyer'), n + '1er envoi refusé : message d’erreur, lien WhatsApp, on peut réessayer');
      await p.click('#ct-envoyer');
    }
    // (30/11/2026, propriétaire) tout est arrivé : l'écran de fin s'ouvre tout seul, sans bouton vert à toucher
    await p.waitForSelector('#ct-merci:not(.u-hidden)', { timeout: 40000 }).catch(() => {});
    ok(await p.locator('.pc-vert').count() === 0 && await p.isVisible('#ct-merci'), n + 'fin de l’envoi : l’écran de fin s’ouvre tout seul, pas de bouton vert à toucher');
    if (pasPret === 'coupure') {
      const ids = journal.filter((j) => j[0] === 'ANTI-ROBOT').length;
      const l = JSON.parse((journal.find((j) => j[0] === 'POST' && j[1] === 'cours_talons') || [])[3] || '{}');
      ok(ids === 2 && /^[0-9a-f-]{36}$/.test(l.id || '') && drive.filter((x) => x === 'photos').length === 1 && drive.filter((x) => x === 'video_debut').length === 1,
        n + 'nouvel essai : même identifiant (pas de doublon), photos et vidéo envoyées une seule fois vers Drive');
    }
    const envoi = journal.filter((j) => j[0] === 'POST' && j[1] === 'cours_talons');
    const merci = await p.textContent('#ct-merci');
    if (!pasPret || pasPret === 'coupure') ok(drive.filter((x) => x === 'photos').length === 1 && drive.filter((x) => x === 'video_debut').length === 1, n + 'photos et vidéo envoyées une seule fois vers Drive (pas de second envoi au clic)');
    if (pasPret === 'coupure') { /* déjà vérifié */ } else if (!pasPret) {
      const l = envoi.length ? JSON.parse(envoi[0][3]) : {};
      ok(envoi.length === 1 && journal.some((j) => j[0] === 'ANTI-ROBOT' && j[1] === 'cours_talons'), n + 'inscription envoyée une fois, par le serveur (anti-robots)');
      ok(l.parcours === 'debut' && l.modules === null, n + 'parcours « je débute » envoyé (sans thèmes)');
      ok(l.civilite === 'mademoiselle' && l.nb_mois === 1 && l.paiement === 'tout', n + 'civilité choisie (Mademoiselle) envoyée ; privé : 1 « mois », payé en une fois');
      if (en) ok(l.choix_creneaux === 'apres' && !l.creneaux && /lien personnel|personal link/.test(merci), n + '« après mon paiement » envoyé, sans créneau ; merci : « vous recevrez votre lien personnel »');
      else ok(l.choix_creneaux === 'maintenant' && Array.isArray(l.creneaux) && l.creneaux.length === 10 && l.creneaux.every((c, i) => !i || c > l.creneaux[i - 1]) && /^Créneaux choisis : (jeu|ven)\. /.test(l.disponibilites || ''), n + 'ses 10 créneaux envoyés (dans l’ordre), écrits aussi pour l’agence');
      if (!en) ok(/confirme vos créneaux|confirms your slots/.test(merci), n + 'merci : « elle vous confirme vos créneaux »');
      ok(l.formule === 'prive_salle' && l.nb_seances === 10 && l.decision === 'maintenant' && l.reference_wave === '07 01 02 03 04' && (parOrange ? l.moyen === 'orange_money' : !('moyen' in l)) && l.mineure === true && !('age' in l) && !('quartier' in l) && /^\+225/.test(l.parent_telephone || '') && l.objectif === 'miss' && l.niveau === 'un_peu',
        n + 'contenu : formule, 10 séances, ' + (parOrange ? 'Orange Money' : 'Wave') + ' maintenant (référence), mineure avec le téléphone du parent, objectif, niveau');
      ok(Array.isArray(l.photos) && l.photos.length === 5 && l.video === 'https://drive.google.com/video-marche' && !('statut' in l) && !('montant' in l), n + 'liens Drive des 5 photos et de la vidéo ; ni statut ni montant envoyés (la base décide)');
      ok(/Merci|Thank you/.test(merci) && journal.some((j) => j[0] === 'EMAIL'), n + 'message de remerciement, e-mail de notification à l’agence');
      // (30/11/2026, visite : les jauges restaient au-dessus de « Félicitations ! ») la vidéo arrivée (✓), puis les jauges sont rangées
      ok(/bien arrivées|reached the agency/.test(merci) && /✓/.test(await p.textContent('#ct-jauge-video')) && !(await p.isVisible('#ct-envoi-jauges')), n + 'confirmation : « photos et vidéo bien arrivées », vidéo ✓, jauges rangées après « Félicitations ! »');
      const vertes = await p.locator('#ct-jauges-photos .jauge.terminee').count(), videoVerte = await p.locator('#ct-jauge-video.terminee').count();
      ok(vertes === 5 && videoVerte === 1, n + 'une jauge par photo (5) et une pour la vidéo, toutes vertes une fois arrivées');
    } else {
      ok(/WhatsApp/.test(merci) && (await p.getAttribute('#ct-merci a', 'href') || '').startsWith('https://wa.me/2250545656687?text='), n + 'SQL pas encore collé : bouton pour envoyer l’inscription sur WhatsApp');
    }
    const deborde = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(deborde <= 1, n + 'aucun débordement horizontal (' + deborde + ' px)');
    ok(!errs.length, n + 'aucune erreur dans la page ' + errs.join(' | '));
    await p.context().close();
  }
  await b.close();
}

(async () => {
  await serveur();
  await navigateur();
  console.log(ko ? '❌ ' + ko + ' échec(s)' : '✅ cours de talons : tout passe');
  process.exit(ko ? 1 : 0);
})();

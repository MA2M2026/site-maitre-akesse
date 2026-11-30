// Paiement en ligne d'une mensualité par GeniusPay (30/11/2026), comme une vraie mannequin, téléphone et ordinateur,
// base, serveur de l'agence et page GeniusPay SIMULÉS (rien n'est payé ni écrit pour de vrai) :
//  - moyen allumé « en ligne » : tuile, UN seul bouton « Payer 10 000 FCFA », ni numéro ni « J'ai payé » ;
//  - le bouton demande le lien au serveur de l'agence (moyen et mois, jamais de montant), puis ouvre la page GeniusPay ;
//  - retour sur le site : « Nous vérifions… » puis « Paiement reçu, reçu n° … » (ou « n'a pas abouti ») ;
//  - refus du serveur affiché tel quel ; moyen pas en ligne : comme avant (numéro + « J'ai payé ») ;
//  - « Payer à l'avance » garde le paiement à la main.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const { lirePageEntiere } = require('./lisibilite');
const { verifierBoutons } = require('./boutons');
const PORT = String(9600 + Math.floor(Math.random() * 90));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const JETON = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: 'u-awa', role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 36000 }) + '.c2ln';
const SESSION = { access_token: JETON, refresh_token: 'faux', token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: { id: 'u-awa', email: 'awa@test.ci', aud: 'authenticated', role: 'authenticated' } };
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01';
const m0 = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
const MOIS = Array.from({ length: 24 }, (_, i) => ({ mois: iso(new Date(m0.getFullYear(), m0.getMonth() + i, 1)), etat: i === 0 ? 'a_payer' : 'a_venir' }));
const MOYENS = [{ code: 'wave', nom: 'Wave' }, { code: 'orange_money', nom: 'Orange Money', en_ligne: true }, { code: 'mtn_money', nom: 'MTN Money', numero: '05 11 22 33 44' }];
const sansEspaces = (x) => x.replace(/[  ]/g, ' ');

(async () => {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT], { cwd: require('path').resolve(__dirname, '../..'), stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch();
  const ouvrir = async (ecran, api, adresse) => {
    const ctx = await b.newContext({ viewport: ecran }); const p = await ctx.newPage(); const errs = [], journal = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((s) => { localStorage.setItem('sb-dfhghgmwmxiguhtxtsle-auth-token', JSON.stringify(s)); }, SESSION);
    await brancher(p, { tables: {}, rpc: { mes_mensualites: () => ({ inscrit: true, nom: 'KONÉ AWA', mensualite: 10000, statut: 'actif', mineur: false, mois: MOIS }),
      mes_recus: () => [], mes_cachets: () => [], moyens_paiement_publics: MOYENS }, api: { '/api/paiement': api } }, journal);
    // page de paiement GeniusPay simulée (jamais le vrai site)
    await p.route(/^https:\/\/geniuspay\.ci\//, (route) => { journal.push(['GENIUSPAY', route.request().url()]); route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>GeniusPay</title><h1>Page de paiement GeniusPay (simulée)</h1>' }); });
    await p.goto('http://127.0.0.1:' + PORT + (adresse || '/app/mes-paiements.html')); await p.waitForSelector('.mp-calendrier', { timeout: 8000 }); await p.waitForTimeout(400);
    return { ctx, p, errs, journal, t: async () => sansEspaces(await p.evaluate(() => document.getElementById('mp-zone').innerText)) };
  };
  for (const [nomEcran, ecran] of [['téléphone', { width: 390, height: 844 }], ['ordinateur', { width: 1280, height: 900 }]]) {
    // 1. choisir Orange Money (en ligne) : un seul bouton « Payer », puis la page GeniusPay
    let demandes = [];
    let s = await ouvrir(ecran, (corps) => { demandes.push(corps); return corps.action === 'creer' ? { lien: 'https://geniuspay.ci/checkout/MTX-ESSAI00001', reference: 'MA2M-2611-ABCDEF0123' } : null; });
    let p = s.p;
    await p.click('.pp-moyen[data-moyen="orange_money"]'); await p.waitForTimeout(200);
    const texte = await s.t();
    ok(/Payer 10 000 FCFA/.test(texte) && /Paiement sécurisé par GeniusPay/.test(texte) && !(await p.$('.mp-num')) && !(await p.$('[data-mp="paye"]')), nomEcran + ' : Orange Money en ligne → un seul bouton « Payer 10 000 FCFA », ni numéro ni « J’ai payé »');
    const boutons = (await p.evaluate(verifierBoutons)).map((x) => x.texte); ok(!boutons.length, nomEcran + ' : bouton au modèle rouge ' + boutons.join(' | '));
    const pales = (await lirePageEntiere(p)).map((x) => x.texte.slice(0, 25)); ok(!pales.length, nomEcran + ' : textes lisibles ' + pales.join(' | '));
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), nomEcran + ' : rien ne dépasse sur le côté');
    await Promise.all([p.waitForURL(/geniuspay\.ci\/checkout\/MTX-ESSAI00001/, { timeout: 8000 }).catch(() => {}), p.click('[data-mp="enligne"]')]);
    ok(/geniuspay\.ci\/checkout\/MTX-ESSAI00001/.test(p.url()), nomEcran + ' : « Payer » ouvre la page de paiement sécurisée GeniusPay');
    ok(demandes.length === 1 && demandes[0].action === 'creer' && demandes[0].moyen === 'orange_money' && demandes[0].mois === MOIS[0].mois && !('montant' in demandes[0]), nomEcran + ' : le site envoie le mois et le moyen au serveur, jamais de montant');
    const appel = s.journal.find((j) => j[0] === 'API' && j[1] === '/api/paiement');
    ok(!!appel, nomEcran + ' : demande faite au serveur de l’agence (pas directement à GeniusPay)');
    ok(!s.errs.length, nomEcran + ' : aucune erreur de page ' + s.errs.join(' | '));
    await s.ctx.close();

    // 2. retour après paiement réussi : vérification puis « Paiement reçu »
    let tours = 0;
    s = await ouvrir(ecran, (corps) => (corps.action === 'etat' ? (++tours < 2 ? { statut: 'en_attente', reference: corps.reference } : { statut: 'reussi', recu: 'REC-2026-00042', reference: corps.reference }) : null),
      '/app/mes-paiements.html?paiement=MA2M-2611-ABCDEF0123');
    p = s.p;
    await p.waitForFunction(() => /Paiement reçu/.test(document.getElementById('mp-zone').innerText), null, { timeout: 12000 }).catch(() => {});
    ok(/Paiement reçu, merci ! Reçu n° REC-2026-00042/.test(await s.t()) && tours >= 2, nomEcran + ' : retour de GeniusPay → « Nous vérifions » puis « Paiement reçu, reçu n° … »');
    ok(!/paiement=/.test(p.url()), nomEcran + ' : la référence disparaît de l’adresse (pas de nouvelle vérification au rechargement)');
    await s.ctx.close();

    // 3. retour après échec
    s = await ouvrir(ecran, (corps) => (corps.action === 'etat' ? { statut: 'echoue', reference: corps.reference } : null), '/app/mes-paiements.html?paiement=MA2M-2611-ABCDEF0123&retour=echec');
    await s.p.waitForFunction(() => /pas abouti/.test(document.getElementById('mp-zone').innerText), null, { timeout: 8000 }).catch(() => {});
    ok(/Le paiement n’a pas abouti : aucun mois n’a été validé/.test(await s.t()), nomEcran + ' : paiement échoué → « n’a pas abouti, vous pouvez réessayer »');
    await s.ctx.close();

    // 4. adresse de retour trafiquée : ignorée, aucune demande
    demandes = [];
    s = await ouvrir(ecran, (corps) => { demandes.push(corps); return { statut: 'reussi' }; }, '/app/mes-paiements.html?paiement=%3Cscript%3E');
    await s.p.waitForTimeout(800);
    ok(!demandes.length && !/Paiement reçu/.test(await s.t()), nomEcran + ' : référence trafiquée dans l’adresse → ignorée');
    await s.ctx.close();

    // 5. refus du serveur (mois déjà payé, GeniusPay en panne) : message affiché, on reste sur le site
    s = await ouvrir(ecran, () => ({ statut: 502, error: 'Le paiement en ligne ne répond pas pour l’instant : réessayez dans un instant, ou payez par Wave.' }));
    p = s.p;
    await p.click('.pp-moyen[data-moyen="orange_money"]'); await p.waitForTimeout(200);
    await p.click('[data-mp="enligne"]'); await p.waitForTimeout(800);
    ok(/ne répond pas pour l’instant : réessayez dans un instant, ou payez par Wave/.test(await s.t()) && /127\.0\.0\.1/.test(p.url()), nomEcran + ' : serveur en panne → message clair, on reste sur le site');
    // 6. MTN (pas en ligne) : comme avant
    await p.click('.pp-moyen[data-moyen="mtn_money"]'); await p.waitForTimeout(200);
    ok(/05 11 22 33 44/.test(await s.t()) && !!(await p.$('.mp-num')) && !!(await p.$('[data-mp="paye"]')) && !(await p.$('[data-mp="enligne"]')), nomEcran + ' : MTN (pas en ligne) → numéro de l’agence et « J’ai payé », comme avant');
    // 7. payer à l'avance : seulement les moyens payés à la main
    const avance = await p.$$eval('#avance .pp-moyen', (l) => l.map((x) => x.getAttribute('data-moyen')).join(','));
    ok(avance === '' || !/orange_money/.test(avance), nomEcran + ' : « Payer à l’avance » ne propose pas encore le paiement en ligne (' + (avance || 'pas de carte') + ')');
    ok(!s.errs.length, nomEcran + ' : aucune erreur de page ' + s.errs.join(' | '));
    await s.ctx.close();
  }
  await b.close();
  console.log(ko ? '\n❌ ' + ko + ' échec(s)' : '\nTout est bon.');
  process.exit(ko ? 1 : 0);
})();

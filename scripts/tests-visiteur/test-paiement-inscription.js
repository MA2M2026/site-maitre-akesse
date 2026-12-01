// Paiement en ligne de l'INSCRIPTION d'une nouvelle mannequin (01/12/2026, demande de la propriétaire), comme une vraie
// personne : site en français (téléphone), site en anglais (ordinateur), application (téléphone). Serveur de l'agence et
// page GeniusPay SIMULÉS : rien n'est payé ni écrit pour de vrai.
//  - paiement en ligne ouvert : un seul bouton « Payer 25 000 FCFA en ligne », ni tuiles, ni numéro, ni « J'ai payé » ;
//  - « Payer » : le serveur reçoit le code, la date, les 4 chiffres et les informations (jamais de montant), puis la page
//    GeniusPay s'ouvre ;
//  - retour : « Vérification… » puis « Merci ! Votre inscription est confirmée » ; non abouti : « Réessayer avec mon code ».
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const PORT = String(9800 + Math.floor(Math.random() * 90));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
const CODE = 'MA2M-ADULTE', NAISSANCE = '2001-03-04', REF = 'MA2M-2612-ABCDEF0777';
const CASTING = { salutation: 'Mademoiselle TRAORÉ BINTOU', full_name: 'TRAORÉ BINTOU', telephone: '0909090909', email: 'bintou@test.ci', ville: 'Abidjan', genre: 'femme', date_naissance: NAISSANCE, casting: 'Intégrer l\'agence', mineur: false };
const MOYENS = [{ code: 'wave', nom: 'Wave', en_ligne: true }, { code: 'orange_money', nom: 'Orange Money', en_ligne: true }];

(async () => {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT], { cwd: require('path').resolve(__dirname, '../..'), stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch();
  const ouvrir = async (vp, adresse, codeProtege, paiement) => {
    const ctx = await b.newContext({ viewport: vp }); const p = await ctx.newPage(); const errs = [], journal = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (/Content Security Policy/.test(m.text())) errs.push('CSP : ' + m.text().slice(0, 160)); });
    await p.addInitScript(() => { try { localStorage.setItem('ma2m_cookies', 'non'); } catch (e) { /* */ } });
    await brancher(p, { tables: { formation_programme: [1, 2, 3].map((m) => ({ niveau: 1, mois: m, theme: 'Thème ' + m })) },
      rpc: { lien_paiement: () => 'https://pay.wave.com/m/PARAMETRES/c/ci/?amount=25000', moyens_paiement_publics: MOYENS },
      api: { '/api/code-protege': codeProtege || (() => ({ ok: true })), '/api/paiement': paiement || (() => null) } }, journal);
    await p.route(/^https:\/\/geniuspay\.ci\//, (route) => { journal.push(['GENIUSPAY', route.request().url()]); route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>GeniusPay</title><h1>Page de paiement simulée</h1>' }); });
    await p.goto('http://127.0.0.1:' + PORT + adresse); await p.waitForTimeout(800);
    return { ctx, p, errs, journal, t: () => p.evaluate(() => document.getElementById('inn-ecran').innerText.replace(/[  ]/g, ' ')) };
  };
  for (const [page, vp, nom] of [['/inscription-mannequin.html', { width: 390, height: 844 }, 'site, téléphone'], ['/en/inscription-mannequin.html', { width: 1280, height: 900 }, 'site anglais, ordinateur'], ['/app/inscription-mannequin.html', { width: 390, height: 844 }, 'application, téléphone']]) {
    const n = nom + ' : ';
    const appels = [];
    // 1. jusqu'au paiement, puis « Payer 25 000 FCFA en ligne »
    const s = await ouvrir(vp, page, (c) => { appels.push(c); if (c.code !== CODE || c.naissance !== NAISSANCE) return { statut: 401, error: 'refuse', essaisRestants: 2 };
      if (c.type === 'inscription-code') return { ok: true, casting: CASTING, note: null };
      if (c.type === 'inscription-payer-en-ligne') return { ok: true, lien: 'https://geniuspay.ci/checkout/MTX-INS0001', reference: REF };
      return { ok: true }; });
    const p = s.p;
    await p.waitForSelector('#inn-code');
    await p.fill('#inn-code', CODE); await p.fill('#inn-naissance', NAISSANCE); await p.fill('#inn-tel4', '0909'); await p.click('[data-a="entrer"]');
    await p.waitForSelector('[data-a="oui"]', { timeout: 6000 }).catch(() => {});
    await p.click('[data-a="oui"]'); await p.waitForSelector('#inn-regl');
    await p.check('#inn-regl'); await p.click('#inn-vers-paiement');
    await p.waitForSelector('[data-a="payer-en-ligne"]', { timeout: 8000 }).catch(() => {});
    const ecran = await s.t();
    ok(await p.isVisible('[data-a="payer-en-ligne"]') && /(Payer 25 000 FCFA en ligne|Pay 25,000 FCFA online)/.test(ecran) && /(15 000 FCFA)/.test(ecran)
      && !(await p.$('[data-a="paye"]')) && !(await p.$('#inn-num')) && !(await p.$('[data-a="wave"]')) && await p.locator('.pp-en-ligne-logos img').count() === 2,
      n + 'paiement en ligne : un seul bouton « Payer 25 000 FCFA en ligne », les logos, ni numéro, ni lien Wave, ni « J’ai payé »');
    await Promise.all([p.waitForURL(/geniuspay\.ci\/checkout\/MTX-INS0001/, { timeout: 15000 }).catch(() => {}), p.click('[data-a="payer-en-ligne"]')]);
    const envoi = appels.find((c) => c.type === 'inscription-payer-en-ligne') || {};
    ok(envoi.code === CODE && envoi.naissance === NAISSANCE && envoi.tel4 === '0909' && envoi.infos && envoi.infos.reglement === 'accepte' && envoi.infos.full_name === 'TRAORÉ BINTOU'
      && !('montant' in envoi) && !('moyen' in envoi.infos) && envoi.page === (page.startsWith('/app/') ? 'app' : page.startsWith('/en/') ? 'en' : 'site'),
      n + 'le serveur reçoit code, date, 4 chiffres et informations (ni montant ni moyen), et la page d’où elle vient');
    ok(/geniuspay\.ci\/checkout\/MTX-INS0001/.test(p.url()) && !appels.some((c) => c.type === 'inscription-payer'), n + '« Payer » ouvre la page de paiement sécurisée (jamais « J’ai payé »)');
    ok(!s.errs.length, n + 'aucune erreur de page ' + s.errs.join(' | '));
    await s.ctx.close();

    // 2. retour après paiement réussi : « Merci ! Votre inscription est confirmée »
    let tours = 0;
    const r = await ouvrir(vp, page + '?paiement=' + REF, null, (c) => (c.action === 'inscription_etat' ? (++tours < 2 ? { statut: 'en_attente', montant: 25000, reference: REF } : { statut: 'reussi', montant: 25000, inscrite: true, reference: REF }) : null));
    await r.p.waitForSelector('.inn-bravo', { timeout: 20000 }).catch(() => {});
    const merci = await r.t();
    ok(/(Merci|Thank you)/i.test(merci) && /(inscription est confirmée|registration is confirmed)/i.test(merci) && /(Paiement reçu|Payment received)/i.test(merci) && !/(L’agence vérifie votre paiement|agency is checking)/.test(merci),
      n + 'retour : « Merci ! », « Paiement reçu », inscription confirmée (plus de « l’agence vérifie »)');
    ok(tours >= 2, n + 'le site redemande l’état au serveur (qui revérifie auprès de GeniusPay)');
    ok(!r.errs.length, n + 'retour : aucune erreur de page ' + r.errs.join(' | '));
    await r.ctx.close();

    // 3. paiement refusé : rien d'enregistré, « Réessayer avec mon code » ramène au code
    const e = await ouvrir(vp, page + '?paiement=' + REF + '&retour=echec', null, (c) => (c.action === 'inscription_etat' ? { statut: 'echoue', montant: 25000, reference: REF } : null));
    await e.p.waitForSelector('[data-a="recommencer"]', { timeout: 15000 }).catch(() => {});
    const echec = await e.t();
    ok(/(n’a pas abouti|did not go through)/i.test(echec) && /(code reste valable|code is still valid)/i.test(echec), n + 'paiement refusé : « n’a pas abouti », le code reste valable');
    await e.p.click('[data-a="recommencer"]'); await e.p.waitForTimeout(400);
    ok(await e.p.isVisible('#inn-code') && !/paiement=/.test(e.p.url()), n + '« Réessayer avec mon code » : retour à l’écran du code');
    await e.ctx.close();

    // 3 bis. payé, mais l'inscription n'a pas pu se faire seule : jamais « confirmée », l'agence finalise
    const pr = await ouvrir(vp, page + '?paiement=' + REF, null, (c) => (c.action === 'inscription_etat' ? { statut: 'reussi', montant: 25000, inscrite: false, reference: REF } : null));
    await pr.p.waitForTimeout(2500);
    const payeSeul = await pr.t();
    ok(/(Paiement reçu|Payment received)/i.test(payeSeul) && /(finalise|finalising)/i.test(payeSeul) && !/(inscription est confirmée|registration is confirmed)/i.test(payeSeul),
      n + 'payé mais inscription pas enregistrée toute seule : « Paiement reçu, l’agence finalise », jamais « confirmée »');
    await pr.ctx.close();
    // 3 ter. retour « échec » mais paiement encore en attente : on ne propose pas de repayer
    if (nom.startsWith('site, téléphone')) {
      const at = await ouvrir(vp, page + '?paiement=' + REF + '&retour=echec', null, (c) => (c.action === 'inscription_etat' ? { statut: 'en_attente', montant: 25000, reference: REF } : null));
      await at.p.waitForSelector('[data-a="reverifier"]', { timeout: 45000 }).catch(() => {});
      const attente = await at.t();
      ok(/ne payez pas une seconde fois/i.test(attente) && !(await at.p.$('[data-a="recommencer"]')), n + 'retour « échec » mais encore en attente : « ne payez pas une seconde fois », pas de « Réessayer »');
      await at.ctx.close();
    }

    // 4. paiement en ligne pas encore ouvert côté serveur : message clair, on reste sur la page
    const f = await ouvrir(vp, page, (c) => (c.type === 'inscription-code' ? { ok: true, casting: CASTING, note: null } : { statut: 503, error: 'ferme' }));
    await f.p.waitForSelector('#inn-code'); await f.p.fill('#inn-code', CODE); await f.p.fill('#inn-naissance', NAISSANCE); await f.p.fill('#inn-tel4', '0909'); await f.p.click('[data-a="entrer"]');
    await f.p.waitForSelector('[data-a="oui"]', { timeout: 6000 }).catch(() => {}); await f.p.click('[data-a="oui"]'); await f.p.waitForSelector('#inn-regl');
    await f.p.check('#inn-regl'); await f.p.click('#inn-vers-paiement'); await f.p.waitForSelector('[data-a="payer-en-ligne"]', { timeout: 8000 }).catch(() => {});
    await f.p.click('[data-a="payer-en-ligne"]'); await f.p.waitForSelector('.inn-bandeau.erreur', { timeout: 8000 }).catch(() => {});
    ok(/(pas encore ouvert|not open yet)/.test(await f.t()) && !f.journal.some((j) => j[0] === 'GENIUSPAY'), n + 'paiement en ligne pas ouvert : message clair, pas de page de paiement');
    await f.ctx.close();
  }
  await b.close();
  console.log(ko ? '\n❌ ' + ko + ' échec(s)' : '\n✅ paiement en ligne de l’inscription : tout passe');
  process.exit(ko ? 1 : 0);
})();

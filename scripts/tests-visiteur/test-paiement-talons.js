// Paiement en ligne des cours de talons (01/12/2026, décision de la propriétaire, choix A), comme une vraie élève,
// téléphone et ordinateur, FR et EN. Base, serveur de l'agence et page GeniusPay SIMULÉS : rien n'est payé ni écrit.
//  - paiement en ligne ouvert : à la dernière étape, plus de tuiles Wave ni de référence à recopier, les logos du
//    paiement sécurisé et un bouton « Payer 30 000 FCFA en ligne » ;
//  - « Payer » : le dossier est envoyé (sans moyen ni référence), puis la page de paiement GeniusPay s'ouvre — jamais
//    « Félicitations ! » avant d'avoir payé ;
//  - retour sur le site : « Vérification… » puis « Paiement reçu » et « Félicitations ! » ; paiement refusé : message,
//    « Réessayer le paiement » (rouvre la page de paiement) ;
//  - lien de paiement envoyé par l'agence (?payer=…) : la page de paiement s'ouvre directement.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const chemin = require('path');
const PORT = String(9700 + Math.floor(Math.random() * 90));
const MEDIAS = chemin.join(__dirname, 'medias');
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
const MOYENS = [{ code: 'wave', nom: 'Wave', en_ligne: true }, { code: 'orange_money', nom: 'Orange Money', en_ligne: true }, { code: 'carte', nom: 'Carte bancaire (Visa)', en_ligne: true }];
// (01/12/2026) « bascule » : l'agence repasse au paiement à la main pendant que la page est ouverte
let bascule = false;
const MOYENS_MAIN = [{ code: 'wave', nom: 'Wave', en_ligne: false }, { code: 'orange_money', nom: 'Orange Money', numero: '0711250320', en_ligne: false }];
const REF = 'MA2M-2612-ABCDEF0123', JETON = 'a'.repeat(36);
const sansEspaces = (x) => String(x || '').replace(/[  ]/g, ' ');

(async () => {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT], { cwd: chemin.resolve(__dirname, '../..'), stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch();
  const ouvrir = async (ecran, adresse, api) => {
    const ctx = await b.newContext({ viewport: ecran }); const p = await ctx.newPage(); const errs = [], journal = [], demandes = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('ma2m_cookies', 'non'); sessionStorage.setItem('ma2m_entree_vue', '1'); } catch (e) { /* */ } });
    await brancher(p, { tables: {}, rpc: { moyens_paiement_publics: () => (bascule ? MOYENS_MAIN : MOYENS), cours_talons_creneaux_libres: [] },
      api: { '/api/paiement': (corps) => { demandes.push(corps); return api(corps); } } }, journal);
    await p.route(/script\.google\.com/, (route) => {
      const c = JSON.parse(route.request().postData() || '{}');
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, liens: (c.photos || []).map((x, i) => 'https://drive.google.com/photo-' + i), dossier: 'd1' }) });
    });
    // page de paiement GeniusPay simulée (jamais le vrai site)
    await p.route(/^https:\/\/geniuspay\.ci\//, (route) => { journal.push(['GENIUSPAY', route.request().url()]); route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>GeniusPay</title><h1>Page de paiement simulée</h1>' }); });
    await p.goto('http://127.0.0.1:' + PORT + adresse); await p.waitForTimeout(1300);
    return { ctx, p, errs, journal, demandes };
  };

  for (const [nomEcran, ecran, page] of [['téléphone', { width: 390, height: 844 }, '/cours-talons.html'], ['ordinateur (anglais)', { width: 1280, height: 900 }, '/en/cours-talons.html']]) {
    const en = page.startsWith('/en/'), n = nomEcran + ' : ';
    // 1. le parcours jusqu'à « Payer » (groupe, 1 mois, je débute, élégance, une photo, je paie maintenant)
    const s = await ouvrir(ecran, page, (c) => (c.action === 'talons_payer' ? { lien: 'https://geniuspay.ci/checkout/MTX-TAL0001', reference: REF } : null));
    const p = s.p;
    const refus = p.locator('#bandeau-cookies button', { hasText: /Refuser|Decline|Refuse/ }); if (await refus.count() && await refus.first().isVisible()) await refus.first().click();
    await p.click('#couverture [data-pc-continuer]'); await p.waitForTimeout(400);
    if (await p.isVisible('#video')) { await p.click('#video [data-pc-continuer]'); await p.waitForTimeout(400); }
    await p.click('#fiche [data-pc-continuer]'); await p.waitForTimeout(400);
    const nomCourant = () => p.evaluate(() => { const e = [...document.querySelectorAll('.ct-etape')].find((x) => !x.classList.contains('u-hidden')); return e && e.dataset.nom; });
    const suivant = async () => { await p.click('#ct-suivant'); await p.waitForTimeout(250); };
    await p.click('label.ct-choix:has(input[value="groupe"])'); await suivant();
    await p.click('label.ct-parcours-choix:has(input[value="debut"])'); await suivant();
    await suivant();   // (durée : 1 mois)
    await p.click('label.ct-pastille:has(input[name="civilite"][value="madame"])');
    await p.fill('#ct-nom', 'Koné Awa'); await p.fill('#ct-telephone', '07 01 02 03 04'); await p.selectOption('#ct-majorite', 'majeure'); await p.dispatchEvent('#ct-majorite', 'change');
    await suivant();
    await p.selectOption('#ct-objectif', 'elegance'); await p.click('label.ct-pastille:has(input[value="debutante"])'); await suivant();
    { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.pc-cases .pc-case:nth-child(1) .pc-case-choisir')]); await fc.setFiles(chemin.join(MEDIAS, 'photo1.jpg')); }
    await p.waitForFunction(() => document.querySelector('.pc-cases .pc-case--pleine'), null, { timeout: 15000 }).catch(() => {});
    await suivant();
    ok(await nomCourant() === 'paiement', n + 'arrivée à l’écran du paiement (' + await nomCourant() + ')');
    await p.click('label.ct-choix:has(input[value="maintenant"])'); await suivant();
    ok(await nomCourant() === 'envoi', n + 'dernière étape');
    const bloc = await p.evaluate(() => ({ logos: document.querySelectorAll('#ct-moyens .pp-en-ligne-logos img').length, tuiles: document.querySelectorAll('#ct-moyens .pp-moyen').length,
      lienWave: !document.getElementById('ct-lien-wave').classList.contains('u-hidden'), ref: document.getElementById('ct-ref-wave').offsetParent !== null,
      texte: document.getElementById('ct-moyens').innerText, bouton: document.getElementById('ct-envoyer').textContent }));
    ok(bloc.logos === 3 && !bloc.tuiles && !bloc.lienWave && !bloc.ref && /(Paiement en ligne sécurisé|Secure online payment)/.test(bloc.texte),
      n + 'paiement en ligne : les 3 logos du paiement sécurisé, ni tuiles, ni lien Wave, ni référence à recopier ' + JSON.stringify({ ...bloc, texte: undefined }));
    ok(/^(Payer|Pay) 30 000 FCFA (en ligne|online)$/.test(sansEspaces(bloc.bouton)), n + 'bouton « ' + sansEspaces(bloc.bouton) + ' »');
    ok(await p.locator('#ct-recap .pc-recap-partie').count() >= 4, n + 'le récapitulatif est là avant de payer');
    await p.check('#ct-consentement');
    if (!en) {
      // (01/12/2026, essai de la propriétaire) page ouverte quand le paiement était en ligne, puis l'agence repasse à la main :
      // au moment d'envoyer, la page revérifie, montre le paiement à la main et n'envoie rien
      bascule = true; await p.click('#ct-envoyer'); await p.waitForTimeout(1200);
      const r = await p.evaluate(() => ({ msg: document.getElementById('ct-msg').textContent, bouton: document.getElementById('ct-envoyer').textContent, tuiles: document.querySelectorAll('#ct-moyens .pp-moyen').length }));
      ok(/vient de changer/.test(r.msg) && /J’ai payé, envoyer mon dossier/.test(r.bouton) && r.tuiles >= 2 && !s.journal.some((j) => j[0] === 'POST' && j[1] === 'cours_talons'),
        n + 'page restée ouverte, paiement repassé à la main : message « la façon de payer vient de changer », tuiles et « J’ai payé », rien n’est envoyé ' + JSON.stringify({ ...r, msg: r.msg.slice(0, 60) }));
      bascule = false; await p.click('#ct-envoyer', { force: true }); await p.waitForTimeout(1200);   // (bouton grisé : on touche quand même)
      ok(/vient de changer/.test(await p.textContent('#ct-msg')) && /Payer 30/.test(sansEspaces(await p.textContent('#ct-envoyer'))), n + 'et inversement : de nouveau en ligne, la page se remet à jour avant d’envoyer');
    }
    await Promise.all([p.waitForURL(/geniuspay\.ci\/checkout\/MTX-TAL0001/, { timeout: 30000 }).catch(() => {}), p.click('#ct-envoyer')]);
    const envoi = s.journal.filter((j) => j[0] === 'POST' && j[1] === 'cours_talons');
    const l = envoi.length ? JSON.parse(envoi[0][3]) : {};
    ok(envoi.length === 1 && l.decision === 'maintenant' && l.paiement_en_ligne === true && !l.reference_wave && !('moyen' in l) && /^[0-9a-f-]{36}$/.test(l.id || ''), n + 'le dossier est envoyé une fois (« maintenant », « paiement en ligne », sans référence ni moyen)');
    const dem = s.demandes[0] || {};
    ok(dem.action === 'talons_payer' && dem.inscription === l.id && dem.langue === (en ? 'en' : 'fr') && !('montant' in dem), n + 'le site demande le lien au serveur de l’agence (l’inscription, jamais de montant)');
    ok(/geniuspay\.ci\/checkout\/MTX-TAL0001/.test(s.p.url()), n + '« Payer » ouvre la page de paiement sécurisée GeniusPay');
    ok(!s.journal.some((j) => j[0] === 'EMAIL'), n + 'aucun e-mail « nouvelle inscription » avant d’avoir payé');
    ok(!s.errs.length, n + 'aucune erreur de page ' + s.errs.join(' | '));
    await s.ctx.close();

    // 2. retour après paiement réussi : vérification puis « Paiement reçu » et « Félicitations ! »
    let tours = 0;
    const r = await ouvrir(ecran, page + '?paiement=' + REF, (c) => (c.action === 'talons_etat' ? (++tours < 2 ? { statut: 'en_attente', montant: 30000, reference: REF } : { statut: 'reussi', montant: 30000, inscrite: true, reference: REF }) : null));
    await r.p.waitForSelector('.ct-merci h2, #ct-merci h2', { timeout: 20000 }).catch(() => {});
    const merci = sansEspaces(await r.p.textContent('#ct-merci'));
    ok(/(Félicitations|Congratulations)/.test(merci) && /(Paiement reçu|Payment received) ?: 30 000 FCFA/.test(merci) && /(confirmée|confirmed)/.test(merci), n + 'retour : « Paiement reçu : 30 000 FCFA », inscription confirmée, « Félicitations ! »');
    ok(tours >= 2 && r.demandes.every((c) => c.action === 'talons_etat' && c.reference === REF), n + 'le site redemande l’état au serveur (qui revérifie auprès de GeniusPay)');
    ok(await r.p.isHidden('#ct-envoyer') && !(await r.p.locator('.ct-etape:not(.u-hidden)').count()), n + 'retour : plus de formulaire ni de bouton Envoyer');
    ok(!r.errs.length, n + 'retour : aucune erreur de page ' + r.errs.join(' | '));
    await r.ctx.close();

    // 3. paiement refusé : message, « Réessayer le paiement » rouvre la page de paiement
    const e = await ouvrir(ecran, page + '?paiement=' + REF + '&retour=echec', (c) => (c.action === 'talons_etat' ? { statut: 'echoue', montant: 30000, reference: REF }
      : c.action === 'talons_payer' ? { lien: 'https://geniuspay.ci/checkout/MTX-TAL0002', reference: 'MA2M-2612-ABCDEF0999' } : null));
    await e.p.waitForSelector('#ct-merci button', { timeout: 15000 }).catch(() => {});
    const echec = await e.p.textContent('#ct-merci');
    ok(/(n’a pas abouti|did not go through)/.test(echec) && /(bien enregistrée|is saved)/.test(echec) && !/(Félicitations|Congratulations)/.test(echec), n + 'paiement refusé : « n’a pas abouti », inscription gardée, pas de « Félicitations »');
    await Promise.all([e.p.waitForURL(/MTX-TAL0002/, { timeout: 15000 }).catch(() => {}), e.p.click('#ct-merci button')]);
    ok(/MTX-TAL0002/.test(e.p.url()) && e.demandes.some((c) => c.action === 'talons_payer' && c.reference === REF), n + '« Réessayer le paiement » : nouvelle page de paiement (par la référence)');
    await e.ctx.close();

    // 4. lien envoyé par l'agence (« Paiera plus tard ») : la page de paiement s'ouvre directement
    const k = await ouvrir(ecran, page + '?payer=' + JETON, (c) => (c.action === 'talons_payer' ? { lien: 'https://geniuspay.ci/checkout/MTX-TAL0003', reference: REF } : null));
    await k.p.waitForURL(/MTX-TAL0003/, { timeout: 15000 }).catch(() => {});
    ok(/MTX-TAL0003/.test(k.p.url()) && k.demandes[0] && k.demandes[0].jeton === JETON, n + 'lien de paiement de l’agence : la page de paiement s’ouvre (lien personnel)');
    await k.ctx.close();

    // 5. lien déjà payé : message clair, pas de page de paiement
    const d = await ouvrir(ecran, page + '?payer=' + JETON, () => ({ statut: 400, error: 'Cette inscription est déjà payée. Merci !' }));
    await d.p.waitForTimeout(1500);
    ok(/(déjà payée|already paid)/.test(await d.p.textContent('#ct-merci')) && !d.journal.some((j) => j[0] === 'GENIUSPAY'), n + 'lien d’une inscription déjà payée : « déjà payée », pas de nouveau paiement');
    await d.ctx.close();
  }
  await b.close();
  console.log(ko ? '\n❌ ' + ko + ' échec(s)' : '\n✅ paiement en ligne des cours de talons : tout passe');
  process.exit(ko ? 1 : 0);
})();

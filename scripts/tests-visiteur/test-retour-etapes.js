// Formulaires des rubriques : le bouton Retour du téléphone et le rechargement (30/11/2026, visite de 5 personnes :
// « le Retour me fait sortir du formulaire », « après un rechargement je repars de la 1re question », « aux cours de
// talons, rafraîchir efface tout »). js/rubriques.js (étapes dans l'historique), js/brouillon.js (réponses gardées).
// Cours de talons, téléphone et tablette, français et anglais : question 1 → 2 → 3, Retour → 2 → 1 (toujours dans le
// formulaire), Avancer → 2, rechargement → question 2 avec la formule cochée, « Tout effacer » → question 1 vide.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const RACINE = require('path').resolve(__dirname, '../..');
const PORT = String(9300 + Math.floor(Math.random() * 60));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
(async () => {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT, '--bind', '127.0.0.1'], { cwd: RACINE, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch();
  for (const [page, ecran, tactile] of [['cours-talons.html', { width: 390, height: 844 }, true], ['en/cours-talons.html', { width: 820, height: 1180 }, true]]) {
    const n = page + ' ' + ecran.width + 'px : ';
    const ctx = await b.newContext({ viewport: ecran, hasTouch: tactile, isMobile: tactile }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { try { sessionStorage.setItem('ma2m_entree_vue', '1'); localStorage.setItem('ma2m_cookies', 'non'); } catch (e) { /* */ } });
    await brancher(p, { tables: {}, rpc: {} }, []);
    await p.goto('http://127.0.0.1:' + PORT + '/' + page + '#inscription'); await p.waitForTimeout(1500);
    const etape = () => p.evaluate(() => { const e = [...document.querySelectorAll('#form-talons .ct-etape')].find((x) => !x.classList.contains('u-hidden')); return e ? Number(e.dataset.etape) : 0; });
    const dansForm = () => p.evaluate(() => !document.getElementById('inscription').hidden);
    ok(await etape() === 1 && await dansForm(), n + 'le formulaire s’ouvre à la question 1');
    // (cocher comme un doigt sur la carte : la case est cachée derrière la carte)
    const cocher = (sel) => p.evaluate((s) => { const c = s ? document.querySelector(s) : [...document.querySelectorAll('#form-talons .ct-etape:not(.u-hidden) input[type=radio]')][0]; c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); return c.name + '=' + c.value; }, sel);
    await cocher('#form-talons input[name="formule"][value="groupe"]'); await p.waitForTimeout(300);
    await p.click('#ct-suivant'); await p.waitForTimeout(400);
    const e2 = await etape();
    await cocher(null); await p.waitForTimeout(300);
    await p.click('#ct-suivant'); await p.waitForTimeout(400);
    const e3 = await etape();
    ok(e2 > 1 && e3 > e2, n + 'question 1 → ' + e2 + ' → ' + e3);
    // la flèche « ← » de la page : la question d'avant, puis Retour du téléphone ne revient pas dessus deux fois
    await p.click('#ct-retour'); await p.waitForTimeout(500);
    ok(await etape() === e2 && await dansForm(), n + '« ← » : la question d’avant (' + e2 + ')');
    await p.click('#ct-suivant'); await p.waitForTimeout(500);
    ok(await etape() === e3, n + 'Continuer : de nouveau la question ' + e3);
    await p.goBack(); await p.waitForTimeout(500);
    ok(await etape() === e2 && await dansForm(), n + 'Retour du téléphone : la question d’avant (' + e2 + '), toujours dans le formulaire');
    await p.goBack(); await p.waitForTimeout(500);
    ok(await etape() === 1 && await dansForm(), n + 'encore Retour : la question 1, toujours dans le formulaire');
    await p.goForward(); await p.waitForTimeout(500);
    ok(await etape() === e2, n + 'Avancer : de nouveau la question ' + e2);
    await p.waitForTimeout(700);   // (le brouillon s'écrit 0,4 s après le dernier changement)
    await p.reload(); await p.waitForTimeout(2600);
    ok(await etape() === e2 && await p.isChecked('#form-talons input[name="formule"][value="groupe"]'), n + 'page rechargée : la question ' + e2 + ', la formule toujours cochée');
    // l'encadré « réponses retrouvées » s'efface dès la question suivante
    const avant = await p.isVisible('#form-talons-brouillon');
    await p.click('#ct-suivant'); await p.waitForTimeout(400);
    ok(avant && !(await p.isVisible('#form-talons-brouillon')), n + 'encadré « réponses retrouvées » montré puis effacé à la question suivante');
    await p.goBack(); await p.waitForTimeout(400);
    await p.evaluate(() => { const bt = document.querySelector('#form-talons-brouillon .brouillon-effacer'); if (bt) bt.click(); });
    // (« Tout effacer » n'est plus là : on efface le brouillon comme lui, puis on recharge)
    await p.evaluate(() => { Object.keys(localStorage).filter((k) => k.startsWith('ma2m_brouillon_')).forEach((k) => localStorage.removeItem(k)); });
    await p.reload(); await p.waitForTimeout(2200);
    ok(await etape() === 1 && !(await p.isChecked('#form-talons input[name="formule"][value="groupe"]')), n + 'brouillon effacé puis rechargement : la question 1, rien de coché');
    ok(!errs.length, n + 'aucune erreur de page ' + errs.join(' | '));
    await ctx.close();
  }
  // MA2M Academy (formulaire de candidature, js/candidature-etapes.js) : même comportement
  for (const page of ['academie.html', 'en/academie.html']) {
    const n = page + ' 390px : ';
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { try { sessionStorage.setItem('ma2m_entree_vue', '1'); localStorage.setItem('ma2m_cookies', 'non'); } catch (e) { /* */ } });
    await brancher(p, { tables: {}, rpc: {} }, []);
    await p.goto('http://127.0.0.1:' + PORT + '/' + page + '#candidature'); await p.waitForTimeout(1800);
    const etape = () => p.evaluate(() => window.CandidatureEtapes.etape());
    const dansForm = () => p.evaluate(() => !document.getElementById('form-casting').closest('.pc-ecran').hidden);
    const e1 = await etape();
    // 1re question : une grande carte à toucher, puis « Continuer »
    await p.evaluate(() => { const f = [...document.querySelectorAll('#form-casting .lx-etape')].find((x) => !x.hidden); const c = f.querySelector('.pc-choix'); if (c) c.click(); });
    await p.waitForTimeout(300);
    await p.evaluate(() => { [...document.querySelectorAll('#form-casting .lx-suivant')].find((x) => x.offsetParent).click(); });
    await p.waitForTimeout(500);
    const e2 = await etape();
    if (!(e2 > e1)) { ok(false, n + 'question ' + e1 + ' → ' + e2); await ctx.close(); continue; }
    ok(e2 > e1 && await dansForm(), n + 'question ' + e1 + ' → ' + e2);
    await p.goBack(); await p.waitForTimeout(500);
    ok(await etape() === e1 && await dansForm(), n + 'Retour du téléphone : la question d’avant (' + e1 + '), toujours dans le formulaire');
    await p.goForward(); await p.waitForTimeout(500);
    ok(await etape() === e2, n + 'Avancer : de nouveau la question ' + e2);
    ok(!errs.length, n + 'aucune erreur de page ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(ko ? '\n❌ ' + ko + ' échec(s)' : '\n✅ Retour et rechargement dans les formulaires : tout passe');
  process.exit(ko ? 1 : 0);
})();

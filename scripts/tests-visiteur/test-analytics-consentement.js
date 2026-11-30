// Google Analytics et le choix des cookies (30/11/2026, décision de la propriétaire) : le programme de Google n'est
// chargé QUE si le visiteur a touché « Accepter » (js/analytics-config.js). Pas encore choisi ou « Refuser » : aucune
// demande vers Google. « Accepter » touché pendant la visite : Google arrive aussitôt.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const RACINE = require('path').resolve(__dirname, '../..');
const PORT = String(9360 + Math.floor(Math.random() * 30));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
(async () => {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT, '--bind', '127.0.0.1'], { cwd: RACINE, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch();
  for (const [cas, choix, page] of [['pas encore choisi', null, 'services.html'], ['refusé', 'non', 'services.html'], ['refusé (anglais)', 'non', 'en/contact.html'], ['accepté', 'oui', 'services.html']]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const google = [];
    await p.addInitScript((c) => { try { sessionStorage.setItem('ma2m_entree_vue', '1'); if (c) localStorage.setItem('ma2m_cookies', c); } catch (e) { /* */ } }, choix);
    await brancher(p, { tables: {}, rpc: {} }, []);
    // (les demandes vers Google sont notées puis coupées : rien ne part pour de vrai)
    await p.route(/googletagmanager\.com|google-analytics\.com/, (r) => { google.push(r.request().url()); r.abort(); });
    await p.goto('http://127.0.0.1:' + PORT + '/' + page, { waitUntil: 'load' }); await p.waitForTimeout(6000);
    if (choix === 'oui') ok(google.length > 0, cas + ' : le programme de Google est chargé');
    else ok(google.length === 0, cas + ' : aucune demande vers Google (' + google.length + ')');
    if (choix === null) {
      await p.click('#bandeau-cookies [data-cookies="oui"]'); await p.waitForTimeout(1500);
      ok(google.length > 0, cas + ' puis « Accepter » : Google arrive aussitôt');
    }
    await ctx.close();
  }
  await b.close();
  console.log(ko ? '\n❌ ' + ko + ' échec(s)' : '\n✅ Google Analytics seulement après « Accepter » : tout passe');
  process.exit(ko ? 1 : 0);
})();

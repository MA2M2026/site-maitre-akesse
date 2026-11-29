// Documents PDF de MA2M (charte commune charte-documents.css) : un fichier HTML A4 → PDF (+ aperçus JPEG des pages).
//   node outils/documents-ma2m/faire-pdf.js <document.html> <sortie.pdf> [dossier d'aperçus]
// (29/11/2026, propriétaire) Les voiles posés sur les photos (::after en transparence ou en « multiplier ») sont mal
// dessinés par certains lecteurs de PDF de téléphone, qui les affichent en ROSE. Avant l'impression, chaque photo
// voilée est donc « aplatie » : photo + voiles sont photographiés ensemble en une seule image opaque, qui remplace la
// photo, et les voiles sont retirés. Le PDF ne contient plus aucune transparence sur les photos : même rendu partout.
// (29/11/2026) le document est servi par un petit serveur local (racine du site) et non ouvert comme fichier : le
// navigateur refuse les masques d'image (« MA2M » derrière la mannequin) venus d'un fichier local.
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
const RACINE = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
function servir() {
  return new Promise((ok) => {
    const srv = http.createServer((req, rep) => {
      const f = path.join(RACINE, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!f.startsWith(RACINE) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { rep.writeHead(404); rep.end(); return; }
      rep.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(rep);
    }).listen(0, '127.0.0.1', () => ok(srv));
  });
}
const voile = (el, pseudo) => { const c = getComputedStyle(el, pseudo).content; return c && c !== 'none' && c !== 'normal'; };
(async () => {
  const [source, sortie, apercus] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 })).newPage();
  const srv = await servir();
  await p.goto('http://127.0.0.1:' + srv.address().port + '/' + path.relative(RACINE, path.resolve(source)).split(path.sep).join('/'), { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  if (apercus) {
    const pages = await p.$$('.page');
    for (let i = 0; i < pages.length; i++) await pages[i].screenshot({ path: path.join(apercus, 'page-' + (i + 1) + '.jpg'), type: 'jpeg', quality: 85 });
  }
  // pages dont la photo porte un voile : on les aplatit une par une
  const n = await p.evaluate(`(${(voileSrc) => {
    const voile = eval(voileSrc);
    document.querySelectorAll('.page').forEach((pg, i) => {
      const ph = pg.querySelector(':scope > .photo');
      // (photo voilée, ou photo composée de plusieurs calques : la couverture « MA2M », .couv-ma2m)
      if (ph && (voile(pg, '::after') || voile(pg, '::before') || voile(ph, '::after') || ph.children.length > 1)) pg.dataset.aplatir = i;
    });
    return document.querySelectorAll('[data-aplatir]').length;
  }})(${JSON.stringify(voile.toString())})`);
  for (let k = 0; k < n; k++) {
    const pg = (await p.$$('[data-aplatir]'))[k];
    // 1) on cache tout sauf la photo (et ses voiles), on photographie la page entière
    await pg.evaluate((el) => { el.querySelectorAll(':scope > :not(.photo)').forEach((c) => { c.dataset.vis = c.style.visibility; c.style.visibility = 'hidden'; }); });
    const img = await pg.screenshot({ type: 'jpeg', quality: 92 });
    // 2) l'image remplace la photo, posée sur toute la page, et les voiles disparaissent
    await pg.evaluate((el, data) => {
      el.querySelectorAll(':scope > :not(.photo)').forEach((c) => { c.style.visibility = c.dataset.vis || ''; });
      const ph = el.querySelector(':scope > .photo');
      ph.style.cssText = 'position:absolute;inset:0;width:auto;height:auto';
      ph.innerHTML = '<img alt="" style="width:100%;height:100%;object-fit:fill;display:block;filter:none;position:static" src="data:image/jpeg;base64,' + data + '">';
      el.classList.add('aplati');
    }, img.toString('base64'));
  }
  if (n) await p.addStyleTag({ content: '.aplati::after, .aplati::before, .aplati > .photo::after, .aplati > .photo::before { content: none !important; display: none !important; }' });
  await p.waitForTimeout(300);
  await p.pdf({ path: sortie, format: 'A4', printBackground: true, preferCSSPageSize: true });
  await b.close(); srv.close();
  console.log(n + ' page(s) aplatie(s)');
})();

// Images d'aperçu des liens partagés (WhatsApp, Facebook…), au format VERTICAL 1080 × 1350 (01/12/2026, choix de la
// propriétaire après un essai réel dans WhatsApp : l'image verticale s'affiche en grand). Chaque aperçu est pris
// directement de la NOUVELLE couverture des pages (photo, grand « MA2M », titre en capitales) : il suit donc le site.
//  - les pages qui ont une couverture (id="couverture") : leur propre couverture ;
//  - les autres pages : la couverture de leur rubrique (celle dont elles prennent la photo de fond, assets/fonds/fond-*.webp),
//    avec le titre de la page elle-même.
// Logo en haut, adresse du site en bas. Rendu par Chromium sur une copie locale du site (sans réseau), enregistré dans
// assets/apercus/<langue>-<page>.jpg.
//   node scripts/apercus/generer.js            (toutes les pages)
//   node scripts/apercus/generer.js contact    (une seule page)
// Après un changement : augmenter le numéro ?v= des og:image (VERSION ci-dessous, pages et middleware.js), sinon
// WhatsApp et Facebook gardent l'ancienne image en mémoire.
const fs = require('node:fs'); const path = require('node:path'); const http = require('node:http');
const { chromium } = require('playwright');
const RACINE = path.resolve(__dirname, '../..');
const VERSION = 3, LARGEUR = 1080, HAUTEUR = 1350, ECHELLE = 2.5;   // (page vue à 432 × 540, comme sur un téléphone)
// pages sans couverture : la rubrique dont elles prennent la photo de fond
const RUBRIQUE_DU_FOND = { talons: 'cours-talons', academie: 'academie', integrer: 'integrer-agence', representation: 'representation' };
// l'accueil : sa couverture change chaque jour avec les photos de la base (jamais une photo de mannequin au hasard dans
// un aperçu) : la couverture d'« Intégrer l'agence », avec le nom de l'agence
const ACCUEIL = { source: 'integrer-agence', fr: '<small>Agence de mannequins · Abidjan</small>Maître Akesse<br>Model Management', en: '<small>Model agency · Abidjan</small>Maître Akesse<br>Model Management' };
const PAGES = ['index', 'cours-talons', 'integrer-agence', 'candidature', 'academie', 'representation', 'inscription-mannequin', 'contact',
  'actualites', 'evenements', 'agenda', 'mannequin', 'mannequins', 'parcours', 'partenaires', 'qui-sommes-nous', 'selection', 'services'];

async function titreDe(p) {
  return p.evaluate(() => {
    const couv = document.querySelector('#couverture .pc-rubrique');
    if (couv) return couv.innerHTML;
    const h1 = document.querySelector('main h1') || document.querySelector('h1');
    if (!h1) return '';
    const propre = (t) => t.replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();
    const avant = h1.previousElementSibling, sur = avant && avant.textContent.trim().length < 60 && !/\//.test(avant.textContent) ? propre(avant.textContent).replace(/^[—–-]\s*/, '') : '';
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    // (les retours à la ligne du titre sont gardés)
    return (sur ? '<small>' + esc(sur) + '</small>' : '') + h1.innerText.split('\n').map((l) => esc(propre(l))).filter(Boolean).join('<br>');
  });
}

async function principal() {
  const seules = process.argv.slice(2);
  // petit serveur de fichiers en Node (pas de programme extérieur lancé : remarque SonarCloud S4036 du 01/12/2026)
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
    '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
  const srv = http.createServer((req, res) => {
    const f = path.join(RACINE, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(RACINE + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: LARGEUR / ECHELLE, height: HAUTEUR / ECHELLE }, deviceScaleFactor: ECHELLE, bypassCSP: true });
    await ctx.addInitScript(() => { try { localStorage.setItem('ma2m_cookies', 'non'); sessionStorage.setItem('ma2m_entree_vue', '1'); } catch (e) { /* */ } });
    const p = await ctx.newPage();
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());   // (aucun réseau : seulement la copie locale)
    for (const langue of ['fr', 'en']) {
      for (const page of PAGES.filter((x) => !seules.length || seules.includes(x))) {
        const prefixe = langue === 'en' ? '/en/' : '/';
        await p.goto('http://127.0.0.1:' + port + prefixe + page + '.html', { waitUntil: 'load' }); await p.waitForTimeout(1200);
        let titre = page === 'index' ? ACCUEIL[langue] : await titreDe(p);
        let source = page;
        if (page === 'index') {
          source = ACCUEIL.source;
          await p.goto('http://127.0.0.1:' + port + prefixe + source + '.html', { waitUntil: 'load' });
        } else if (!(await p.$('#couverture'))) {
          const fond = await p.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage);
          const m = /fond-([a-z0-9-]+)\./.exec(fond || '');
          source = RUBRIQUE_DU_FOND[m && m[1]];
          if (!source) { source = 'integrer-agence'; console.warn('⚠ ' + langue + '/' + page + ' : fond inconnu (' + (m ? m[1] : 'aucun') + '), couverture d’« Intégrer l’agence » par défaut'); }
          await p.goto('http://127.0.0.1:' + port + prefixe + source + '.html', { waitUntil: 'load' });
        }
        await p.waitForTimeout(2200);
        if (!(await p.$('#couverture'))) throw new Error(langue + '/' + page + ' : la page « ' + source + ' » n’a pas de couverture (#couverture)');
        await p.evaluate(({ titre, H }) => {
          document.querySelectorAll('header, .site-header, .site-header-v2, #bandeau-cookies, .pc-continuer, .pc-progres, nav, .wa-flottant, .bouton-whatsapp').forEach((e) => { e.style.display = 'none'; });
          window.scrollTo(0, 0);
          const c = document.getElementById('couverture');
          c.style.position = 'fixed'; c.style.inset = '0'; c.style.height = H + 'px'; c.style.zIndex = '9998';
          const h = c.querySelector('.pc-rubrique'); if (h && titre) h.innerHTML = titre;
          const st = document.createElement('style');
          st.textContent = '#ap-logo{position:fixed!important;left:24px!important;top:22px!important;width:110px!important;height:auto!important;max-width:none!important;z-index:9999!important;margin:0!important}' +
            '#ap-url{position:fixed!important;left:24px!important;bottom:18px!important;right:auto!important;top:auto!important;width:auto!important;font:600 9px/1 Montserrat,sans-serif!important;letter-spacing:.28em!important;color:#fff!important;text-shadow:0 1px 8px rgba(0,0,0,.7)!important;z-index:9999!important;white-space:nowrap!important}' +
            '#couverture .pc-bas{padding-bottom:40px!important}';
          document.head.appendChild(st);
          const d = document.createElement('div');
          d.innerHTML = '<img id="ap-logo" src="/assets/logo-header.png" alt=""><div id="ap-url">MAITREAKESSEMODELMANAGEMENT.COM</div>';
          c.appendChild(d);
        }, { titre, H: HAUTEUR / ECHELLE });
        await p.waitForTimeout(700);
        const sortie = path.join(RACINE, 'assets/apercus', langue + '-' + page + '.jpg');
        await p.screenshot({ path: sortie, type: 'jpeg', quality: 86 });
        console.log('✓ ' + path.relative(RACINE, sortie) + (source !== page ? '  (couverture de « ' + source + ' »)' : ''));
      }
    }
  } finally { await b.close(); srv.close(); }
}
module.exports = { PAGES, VERSION, LARGEUR, HAUTEUR };
if (require.main === module) principal().catch((e) => { console.error(e); process.exit(1); });

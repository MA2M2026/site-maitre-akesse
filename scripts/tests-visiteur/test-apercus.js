// Aperçus des liens partagés (WhatsApp, Facebook…), demande de la propriétaire du 14/10/2026 :
// chaque page publique a SA propre image (assets/apercus/, faite par scripts/apercus/generer.js),
// (01/12/2026, choix de la propriétaire) au format VERTICAL 1080 × 1350, prise de la nouvelle couverture et qui montre le
// nom de la page. Vérifie les balises og: de chaque page.
const fs = require('fs'); const path = require('path');
const racine = path.resolve(__dirname, '../..');
let ko = 0; const ok = (c, m) => { if (!c) { ko++; console.log('❌ ÉCHEC ' + m); } };
const { PAGES, LARGEUR, HAUTEUR } = require('../apercus/generer.js'); // même liste que le programme qui fait les images
const fichiers = PAGES.flatMap((page) => [page + '.html', 'en/' + page + '.html']);
const vues = new Set();
// dimensions d'un JPEG (marqueur SOF)
function taille(buf) {
  for (let i = 2; i + 9 < buf.length;) {
    const m = buf[i + 1], l = buf.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + l;
  }
  return [0, 0];
}
for (const f of fichiers) {
  const html = fs.readFileSync(path.join(racine, f), 'utf8');
  const image = (html.match(/<meta property="og:image" content="https:\/\/www\.maitreakessemodelmanagement\.com\/(assets\/apercus\/[a-z-]+\.jpg)\?v=\d+">/) || [])[1];
  ok(image, f + ' : image d’aperçu propre à la page');
  if (!image) continue;
  const attendu = (f.startsWith('en/') ? 'en-' : 'fr-') + path.basename(f, '.html') + '.jpg';
  ok(path.basename(image) === attendu, f + ' : image ' + image + ' (attendu ' + attendu + ')');
  ok(!vues.has(image), f + ' : image déjà utilisée par une autre page'); vues.add(image);
  const chemin = path.join(racine, image);
  ok(fs.existsSync(chemin), f + ' : fichier ' + image + ' présent');
  if (fs.existsSync(chemin)) { const [l, h] = taille(fs.readFileSync(chemin)); ok(l === LARGEUR && h === HAUTEUR, f + ' : ' + LARGEUR + ' × ' + HAUTEUR + ' (' + l + ' × ' + h + ')'); }
  ok(html.includes('og:image:width" content="' + LARGEUR + '"') && html.includes('og:image:height" content="' + HAUTEUR + '"'), f + ' : dimensions annoncées');
  const ogComplet = (html.match(/<meta property="og:image" content="([^"]*)">/) || [])[1];
  const twitter = (html.match(/<meta name="twitter:image" content="([^"]*)">/) || [])[1];
  ok(!twitter || twitter === ogComplet, f + ' : twitter:image identique à og:image');
  ok(/og:image:alt" content="[^"]+"/.test(html), f + ' : texte de l’image (og:image:alt)');
  ok(/og:title" content="[^"]+"/.test(html) && /og:description" content="[^"]+"/.test(html), f + ' : titre et description');
}
console.log((ko ? '❌ ÉCHEC' : '✓') + ' aperçus des liens : ' + fichiers.length + ' pages vérifiées' + (ko ? ', ' + ko + ' problème(s)' : ', chacune avec sa propre image verticale ' + LARGEUR + ' × ' + HAUTEUR));
if (ko) process.exitCode = 1;

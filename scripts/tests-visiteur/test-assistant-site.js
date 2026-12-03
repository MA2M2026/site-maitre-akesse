const assert = require('node:assert/strict');
const contexteSite = require('../../api/_assistant-site');

const origine = 'https://www.maitreakessemodelmanagement.com';
const pages = {
  '/sitemap.xml': '<urlset>' + [
    '/contact', '/academie', '/candidature', '/book/awa-kone', '/admin/', '/app/',
    '/actualites?actu=abc'
  ].map((page) => '<url><loc>' + origine + page + '</loc></url>').join('') +
    '<url><loc>https://ailleurs.example/academie</loc></url></urlset>',
  '/contact': '<main><p>Riviera Faya &amp; Abidjan</p><form><p>Texte formulaire</p></form></main>',
  '/academie': '<main><p>Cours le dimanche</p><script>Texte interne</script></main>',
  '/candidature': '<script type="application/json" id="page-donnees">{"projets":[{"nom":"Défilé de décembre","lieu":"Abidjan"}]}</script><main>Postuler</main>',
  '/mannequins': '<script id="book-donnees" type="application/json">' + JSON.stringify({ profils: [
    { slug: 'awa-kone', full_name: 'Awa Koné', category: 'femme', height_cm: 175, clothing_size: '38', chest_cm: 86 },
    { slug: 'autre-profil', full_name: 'Autre profil', category: 'homme', height_cm: 175, clothing_size: '38' },
    { slug: 'osiris-n-goran', full_name: 'OSIRIS N’GORAN', category: 'homme', height_cm: 186, city: 'Abidjan', chest_cm: 100 },
    { slug: 'profil-masculin', full_name: 'Profil masculin', category: 'homme', height_cm: 185 },
    { slug: 'profil-feminin', full_name: 'Profil féminin', category: 'femme', height_cm: 185 }
  ] }) + '</script><main>Book public</main>',
  '/book/awa-kone': '<main>Profil publié d’Awa Koné</main>',
  '/actualites?actu=abc': '<main>Actualité publiée</main>'
};
const demandes = [];
global.fetch = async (url, options) => {
  assert.equal(url.origin, origine);
  assert.equal(options.redirect, 'error');
  const chemin = url.pathname + url.search;
  demandes.push(chemin);
  return new Response(pages[chemin] || '', {
    status: pages[chemin] ? 200 : 404,
    headers: { 'content-type': url.pathname.endsWith('.xml') ? 'application/xml' : 'text/html' }
  });
};

(async () => {
  let extrait = await contexteSite('Où êtes-vous ?', '/admin/');
  assert.match(extrait, /Riviera Faya & Abidjan/);
  assert.doesNotMatch(extrait, /Texte formulaire/);
  extrait = await contexteSite('Formation et casting', '/academie.html');
  assert.match(extrait, /Cours le dimanche/);
  assert.match(extrait, /MA2M-Academy-Documentation\.pdf/);
  assert.match(extrait, /MA2M-Casting-Documentation\.pdf/);
  assert.doesNotMatch(extrait, /MA2M-Academy-Frais-de-formation\.pdf/);
  assert.match(extrait, /Défilé de décembre/);
  assert.doesNotMatch(extrait, /Texte interne/);
  extrait = await contexteSite('Awa Koné', '/app/');
  assert.match(extrait, /Profil publié d’Awa Koné/);
  extrait = await contexteSite('Cet article', '/actualites?actu=abc');
  assert.match(extrait, /Actualité publiée/);
  assert.ok(!demandes.includes('/admin/') && !demandes.includes('/app/'));
  assert.equal(demandes.filter((url) => url === '/sitemap.xml').length, 1);
  const resultats = await contexteSite.chercherMannequins('Une fille de 1m75, taille 38', []);
  assert.deepEqual(resultats.profils.map((profil) => profil.lien), [origine + '/book/awa-kone']);
  assert.equal(resultats.profils[0].poitrine, 86);
  assert.deepEqual((await contexteSite.chercherMannequins('Une femme de 180 cm', [])).profils, []);
  const osiris = await contexteSite.chercherMannequins('Informations sur Osiris', []);
  assert.equal(osiris.profils[0].lien, origine + '/book/osiris-n-goran');
  assert.equal(osiris.profils[0].poitrine, 100);
  const relance = await contexteSite.chercherMannequins('Envoie-moi sa fiche', ['Parle-moi d’Osiris']);
  assert.equal(relance.profils[0].lien, origine + '/book/osiris-n-goran');
  assert.equal(await contexteSite.chercherMannequins('Envoie-moi sa fiche', ['Quels sont les cours de l’Academy ?']), null);
  const inconnue = await contexteSite.chercherMannequins('Je veux sa fiche de Xavier', ['Parle-moi d’Osiris']);
  assert.equal(inconnue.type, 'precision');
  const exacts = await contexteSite.chercherMannequins('Je cherche des mannequins hommes de 1m85', []);
  assert.deepEqual(exacts.profils.map((profil) => profil.lien), [origine + '/book/profil-masculin']);
  const minimum = await contexteSite.chercherMannequins('Hommes de 1m85 ou plus', []);
  assert.deepEqual(minimum.profils.map((profil) => profil.lien), [origine + '/book/osiris-n-goran', origine + '/book/profil-masculin']);
  console.log('Sources, fiche d’Osiris, relance, taille exacte et taille minimale vérifiées.');
})().catch((erreur) => { console.error(erreur); process.exitCode = 1; });

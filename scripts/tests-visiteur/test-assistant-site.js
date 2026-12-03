const assert = require('node:assert/strict');
const contexteSite = require('../../api/_assistant-site');

const origine = 'https://www.maitreakessemodelmanagement.com';
const pages = {
  '/sitemap.xml': '<urlset>' + [
    '/contact', '/academie', '/candidature', '/book/awa-kone', '/admin/', '/app/',
    '/actualites?actu=abc'
  ].map((page) => '<url><loc>' + origine + page + '</loc></url>').join('') +
    '<url><loc>https://ailleurs.example/academie</loc></url></urlset>',
  '/integrer-agence': '<main><p>Parcours pour rejoindre l’agence</p></main>',
  '/representation': '<main><p>Gestion de carrière</p></main>',
  '/cours-talons': '<main><p>Atelier Talons et Élégance</p></main>',
  '/selection': '<main><p>Envoyer la sélection et le brief</p></main>',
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
  const sujetsPrecedents = ['Un casting pour un défilé', 'Vos prestations et votre contact',
    'Des formations à l’Academy et des cours en talons', 'Je cherche des mannequins'];
  for (const [question, source] of [
    ['Pour rejoindre l’agence', '/integrer-agence'],
    ['Comment réserver un mannequin ?', '/selection'],
    ['Comment fonctionne la représentation ?', '/representation'],
    ['Je veux prendre des cours de talons', '/cours-talons'],
    ['Quelles formations propose l’Academy ?', '/academie'],
    ['Est-ce que le casting de décembre est ouvert ?', '/candidature']
  ]) {
    const sources = await contexteSite(question, '/contact', sujetsPrecedents);
    assert.equal(JSON.parse(sources.split('\n')[0]).source, origine + source, question);
  }
  const relanceAtelier = await contexteSite('Et ensuite ?', '/contact', ['Comment réserver un mannequin ?', 'Je veux prendre des cours de talons']);
  assert.equal(JSON.parse(relanceAtelier.split('\n')[0]).source, origine + '/cours-talons');

  process.env.SUPABASE_SERVICE_ROLE_KEY = 'simulation';
  process.env.GEMINI_API_KEY = 'simulation';
  const chat = require('../../api/_chat');
  const lirePageSimulee = global.fetch;
  const appelsGemini = [];
  global.fetch = async (url, options) => {
    const adresse = new URL(url);
    if (adresse.pathname.endsWith('/assistant_conversations')) return { ok: true };
    if (adresse.hostname === 'generativelanguage.googleapis.com') {
      appelsGemini.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Réponse simulée.' }] } }] }) };
    }
    return lirePageSimulee(url, options);
  };
  async function envoyer(message, history = [], page = '/') {
    let reponse;
    await chat({ method: 'POST', body: { message, history, page } }, {
      setHeader() {},
      status(code) { assert.equal(code, 200); return this; },
      json(contenu) { reponse = contenu; }
    });
    return reponse.reply;
  }
  const formation = [{ role: 'user', text: 'Quelles formations propose MA2M Academy ?' }];
  const clarification = await envoyer('Comment passer au casting ?', formation);
  assert.match(clarification, /rejoindre l’agence.*événement précis/);
  assert.equal(await envoyer('Est-ce qu’il y a un casting disponible ?'), clarification);
  assert.match(await envoyer('Are there any open castings?', [], '/en/'), /join the agency.*specific event/);
  assert.equal(await envoyer('Bonjour !'), 'Bonjour ! Comment puis-je vous aider ?');
  assert.equal(await envoyer('C’est bien ça, tu réponds bien'), 'Avec plaisir !');
  assert.match(await envoyer('Je veux postuler à un casting'), /rejoindre l’agence.*événement précis/);
  assert.equal(appelsGemini.length, 0);

  const conversation = [...formation, { role: 'user', text: 'Comment passer au casting ?' },
    { role: 'assistant', text: clarification }];
  for (const suite of ['Pour intégrer l’agence', 'Pour un événement précis']) {
    await envoyer(suite, conversation);
    assert.equal(appelsGemini.at(-1).contents.at(-2).parts[0].text, clarification);
    assert.equal(appelsGemini.at(-1).contents.at(-1).parts[0].text, suite);
  }
  await envoyer('Comment passer au casting ?', [{ role: 'user', text: 'Je veux intégrer votre agence.' }]);
  assert.equal(appelsGemini.length, 3);
  console.log('Clarification des castings et poursuite des deux conversations vérifiées avec services simulés.');
  console.log('Sources, fiche d’Osiris, relance, taille exacte et taille minimale vérifiées.');
})().catch((erreur) => { console.error(erreur); process.exitCode = 1; });

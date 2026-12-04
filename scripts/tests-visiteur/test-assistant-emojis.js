// Vérifie le moteur partagé sans appel à Gemini ni écriture en base.
const assert = require('node:assert/strict');
const { genererReponse } = require('../../api/_chat');

async function verifier() {
  process.env.GEMINI_API_KEY = 'simulation';
  const historique = [{ role: 'assistant', text: 'Que pensez-vous de notre proposition ?' }];
  const cas = [
    ['😭😭', /écoute/],
    ['😡😡😡', /contrarié/],
    ['🤣🤣🤣😭😭😭😭', /^😄$/u],
    ['😍😍', /^🙏$/u],
    ['😁😁', /^😊$/u]
  ];
  global.fetch = async (url, options) => {
    assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
    const demande = JSON.parse(options.body);
    assert.deepEqual(demande.contents[0].parts, [{ text: historique[0].text }]);
    assert.match(demande.systemInstruction.parts[0].text, /uniquement des émojis/);
    return new Response(null, { status: 429 });
  };
  for (const canal of ['site', 'whatsapp']) {
    for (const [message, attendu] of cas) {
      const r = await genererReponse(message, historique, '/', canal, { consignes: [] });
      assert.match(r.reply, attendu);
    }
  }
  global.fetch = async () => { throw new Error('Une réaction sensible seule ne doit pas être confiée au modèle.'); };
  const incident = [{ role: 'assistant', text: 'Je vois des messages d’erreur dans votre capture.' }];
  for (const canal of ['site', 'whatsapp']) {
    for (const emoji of ['😭', '😡']) {
      const contextuel = await genererReponse(emoji, incident, '/', canal, { consignes: [] });
      assert.match(contextuel.reply, /à propos de l’erreur/);
      assert.equal(contextuel.sticker, null);
    }
  }
  const larmes = await genererReponse('😭', historique, '/en/', 'site', { consignes: [] });
  assert.match(larmes.reply, /How should I read that/);
  global.fetch = async (_url, options) => {
    const demande = JSON.parse(options.body);
    assert.match(demande.systemInstruction.parts[0].text, /vérifié la résolution d’un incident sans preuve/);
    assert.ok(demande.contents.at(-1).parts.some((partie) => partie.inlineData));
    return Response.json({ candidates: [{ content: { parts: [
      { text: JSON.stringify({ reply: 'La capture montre une erreur lors de votre essai.', rechercheBook: '' }) }
    ] } }] });
  };
  const capture = await genererReponse('[Pièce jointe du visiteur]', historique, '/', 'site', {
    consignes: [], media: { mimeType: 'image/png', data: 'AA==' }
  });
  assert.match(capture.reply, /montre une erreur/);
  console.log('Émojis vérifiés sur les deux canaux, avec et sans réponse exploitable de Gemini.');
}

verifier().catch((erreur) => { console.error(erreur); process.exitCode = 1; });

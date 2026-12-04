const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { Readable } = require('node:stream');
const webhook = require('../../api/_whatsapp-assistant');

const compte = '1408354257517667';
const numero = '1476896322163373';
const contact = '2250100000000';
const contactSansZero = '225100000000';
let destinataireAttendu = contact;
let numerosAdmin = [];
const identifiantMeta = '22512345678';
const secret = 'secret-test';
Object.assign(process.env, {
  WHATSAPP_ASSISTANT_APP_SECRET: secret,
  WHATSAPP_ASSISTANT_VERIFY_TOKEN: 'verification-test',
  WHATSAPP_ASSISTANT_WABA_ID: compte,
  WHATSAPP_ASSISTANT_PHONE_NUMBER_ID: numero,
  WHATSAPP_ASSISTANT_MODE: 'pilot',
  WHATSAPP_ASSISTANT_PILOT_NUMBERS: contact,
  WHATSAPP_ASSISTANT_ACCESS_TOKEN: 'jeton-test',
  SUPABASE_SERVICE_ROLE_KEY: 'base-test'
});

const receptions = new Set();
const diagnostics = new Set();
let envois = 0, historiques = 0, simulerCoupure = false;
let pause = false, revision = 0, pausePendantGeneration = false, ancienHistorique = [];
global.fetch = async (url, options) => {
  const u = new URL(url);
  const corps = options.body && JSON.parse(options.body);
  if (u.pathname.endsWith('/assistant_whatsapp_receptions')) {
    if (options.method === 'POST') {
      if (receptions.has(corps.message_id)) return Response.json([]);
      receptions.add(corps.message_id);
      return Response.json([corps]);
    }
    assert.equal(options.method, 'PATCH');
    return new Response(null, { status: 204 });
  }
  if (u.pathname.endsWith('/assistant_whatsapp_pilote')) return Response.json(numerosAdmin);
  if (u.pathname.endsWith('/assistant_whatsapp_diagnostic')) {
    for (const ligne of corps) {
      assert.deepEqual(Object.keys(ligne), ['etape', 'dernier_le']);
      diagnostics.add(ligne.etape);
    }
    return new Response(null, { status: 201 });
  }
  if (u.pathname.endsWith('/assistant_whatsapp_reprises')) {
    return Response.json([{ pause, modifie_le: String(revision) }]);
  }
  if (u.pathname.endsWith('/rpc/assistant_whatsapp_echo')) {
    assert.equal(corps.p_texte, 'Je vais reprendre votre dossier.');
    pause = true;
    revision++;
    return new Response(null, { status: 204 });
  }
  if (u.pathname.endsWith('/rpc/assistant_whatsapp_memoire')) {
    if (!ancienHistorique.length) return Response.json({});
    return Response.json({ relation: 'Client habituel', consignes: ['Répondre avec tact.'],
      passe: [{ contenu: 'Le dossier de casting a déjà été reçu.' }] });
  }
  if (u.hostname === 'www.maitreakessemodelmanagement.com') return new Response('', { status: 404 });
  if (u.hostname === 'generativelanguage.googleapis.com') {
    const instruction = corps.systemInstruction.parts[0].text;
    assert.match(instruction, /Client habituel/);
    assert.match(instruction, /Le dossier de casting a déjà été reçu/);
    assert.match(instruction, /Répondre avec tact/);
    assert.match(JSON.stringify(corps.contents), /Réponse précédente de l’équipe MA2M/);
    if (pausePendantGeneration) { pause = true; revision++; }
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ reply: 'Bonjour, nous avons déjà reçu votre dossier.', rechercheBook: '' }) }] } }] });
  }
  if (u.pathname.endsWith('/assistant_conversations')) {
    if (options.method !== 'POST') return Response.json(ancienHistorique);
    historiques++;
    assert.match(corps[0].session_id, /^wa_[a-f0-9]{64}$/);
    return new Response(null, { status: 201 });
  }
  assert.equal(u.hostname, 'graph.facebook.com');
  assert.equal(options.headers.Authorization, 'Bearer jeton-test');
  assert.equal(corps.to, destinataireAttendu);
  assert.match(corps.text.body, /Bonjour/);
  envois++;
  if (simulerCoupure) throw new Error('coupure simulée après envoi');
  return Response.json({ messages: [{ id: 'wamid.sortant' }] });
};

function charge({ id = 'wamid.entrant', from = contact, phone = numero, champ = 'messages', type = 'text', texte = 'Bonjour' } = {}) {
  return JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: compte, changes: [{ field: champ,
    value: { messaging_product: 'whatsapp', metadata: { phone_number_id: phone },
      messages: [{ id, from, type, timestamp: String(Math.floor(Date.now() / 1000)), text: { body: texte } }] }
  }] }] });
}

async function appeler(methode, { corps, signature, query } = {}) {
  const req = Object.assign(Readable.from(corps ? [corps] : []), {
    method: methode, query, headers: { 'x-hub-signature-256': signature }
  });
  const res = { setHeader() {}, status(code) { this.code = code; return this; },
    json() {}, send(texte) { this.texte = texte; }, end() {} };
  await webhook(req, res);
  return res;
}
const signer = corps => 'sha256=' + createHmac('sha256', secret).update(corps).digest('hex');
const poster = corps => appeler('POST', { corps, signature: signer(corps) });

(async () => {
  const query = { 'hub.mode': 'subscribe', 'hub.verify_token': 'verification-test', 'hub.challenge': '123' };
  assert.equal((await appeler('GET', { query })).texte, '123');
  assert.equal((await appeler('GET', { query: { ...query, 'hub.verify_token': 'autre' } })).code, 403);
  assert.equal((await appeler('POST', { corps: charge(), signature: 'fausse' })).code, 401);
  delete process.env.WHATSAPP_ASSISTANT_MODE;
  delete process.env.WHATSAPP_ASSISTANT_PILOT_NUMBERS;
  assert.equal((await poster(charge())).code, 200);
  assert.equal(receptions.size, 0);
  assert.equal(envois, 0);
  process.env.WHATSAPP_ASSISTANT_MODE = 'pilot';
  process.env.WHATSAPP_ASSISTANT_PILOT_NUMBERS = contact;
  for (const test of [{ phone: '123' }, { from: '2250100000001' }, { champ: 'smb_message_echoes' }, { type: 'image' }]) {
    assert.equal((await poster(charge(test))).code, 200);
  }
  assert.equal(envois, 0);
  assert.ok((await Promise.all([poster(charge()), poster(charge())])).every(r => r.code === 200));
  assert.equal(envois, 1);
  assert.equal(historiques, 1);
  simulerCoupure = true;
  assert.equal((await poster(charge({ id: 'wamid.incertain' }))).code, 200);
  assert.equal((await poster(charge({ id: 'wamid.incertain' }))).code, 200);
  assert.equal(envois, 2);
  assert.equal(historiques, 1);
  simulerCoupure = false;
  const echo = JSON.parse(charge({ champ: 'smb_message_echoes' }));
  const valeur = echo.entry[0].changes[0].value;
  valeur.metadata.display_phone_number = '2250545656687';
  valeur.message_echoes = [{ id: 'wamid.humain', from: '2250545656687', to: contact,
    timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: 'Je vais reprendre votre dossier.' } }];
  assert.equal((await poster(JSON.stringify(echo))).code, 200);
  assert.equal((await poster(charge({ id: 'wamid.pause' }))).code, 200);
  assert.equal(envois, 2);
  assert.equal(historiques, 2);

  pause = false;
  revision++;
  process.env.GEMINI_API_KEY = 'gemini-simulation';
  ancienHistorique = [{ role: 'model', origine: 'equipe_whatsapp', contenu: 'Nous avons bien reçu votre dossier.' }];
  pausePendantGeneration = true;
  assert.equal((await poster(charge({ id: 'wamid.pause-generation', texte: 'Et ensuite, pour mon dossier ?' }))).code, 200);
  assert.equal(envois, 2);
  pause = false;
  revision++;
  pausePendantGeneration = false;
  assert.equal((await poster(charge({ id: 'wamid.reprise', texte: 'Et ensuite, pour mon dossier ?' }))).code, 200);
  assert.equal(envois, 3);
  for (const etape of ['pilote_absent', 'numero_filtre', 'hors_pilote', 'message_admis']) {
    assert.ok(diagnostics.has(etape), etape);
  }
  delete process.env.WHATSAPP_ASSISTANT_MODE;
  numerosAdmin = [{ numero: contact }];
  await poster(charge({ id: 'wamid.autre-operateur', from: '225500000000' }));
  await poster(charge({ id: 'wamid.ancien-format', from: '22500000000' }));
  assert.equal(envois, 3);
  destinataireAttendu = contactSansZero;
  assert.equal((await poster(charge({ id: 'wamid.sans-zero', from: contactSansZero }))).code, 200);
  assert.equal(envois, 4);
  numerosAdmin = [{ numero: contact, identifiant_meta: identifiantMeta }];
  await poster(charge({ id: 'wamid.autre-identifiant-meta', from: '22512345679' }));
  await poster(charge({ id: 'wamid.ancien-numero', from: contact }));
  assert.equal(envois, 4);
  destinataireAttendu = identifiantMeta;
  await poster(charge({ id: 'wamid.compte-associe', from: identifiantMeta }));
  assert.equal(envois, 5);
  console.log('Webhook signé, pilote, doublons, échos et coupure Meta vérifiés en simulation.');
})().catch(e => { console.error(e); process.exitCode = 1; });

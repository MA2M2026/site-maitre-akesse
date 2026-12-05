'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { envoyerPilote, soumettreModeles } = require('../../api/_notifications-whatsapp');

test('le pilote exige un consentement, réserve un seul envoi et distingue livraison et acceptation', async (t) => {
  const modele = 'ma2m_candidature_retenue';
  const env = {
    WHATSAPP_ASSISTANT_ACCESS_TOKEN: 'jeton-fictif',
    WHATSAPP_ASSISTANT_WABA_ID: '123',
    WHATSAPP_ASSISTANT_PHONE_NUMBER_ID: '456',
    WHATSAPP_NOTIFICATIONS_NUMERO_TEST: '+2250700000000',
    WHATSAPP_NOTIFICATIONS_CONSENTEMENT_TEST: 'oui'
  };
  let envoi, appelsMeta = 0, creations = 0, livraison = [], delaiDepasse = false;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const cible = new URL(url);
    if (cible.pathname.endsWith('/message_templates')) {
      if (options.method === 'POST') {
        creations++;
        assert.equal(JSON.parse(options.body).category, 'UTILITY');
        return Response.json({ status: 'PENDING' });
      }
      return Response.json({ data: [modele, 'ma2m_convocation'].map((name) => ({ name, language: 'fr', category: 'UTILITY', status: 'APPROVED' })) });
    }
    if (cible.pathname.endsWith('/messages')) {
      appelsMeta++;
      const corps = JSON.parse(options.body);
      assert.equal(corps.to, '2250700000000');
      assert.equal(corps.type, 'template');
      if (delaiDepasse) throw new Error('Délai Meta dépassé');
      return Response.json({ messages: [{ id: 'wamid.pilote' }] });
    }
    if (cible.pathname.endsWith('/assistant_whatsapp_livraison')) return Response.json(livraison);
    assert.ok(cible.pathname.endsWith('/notifications_whatsapp_envois'));
    if (options.method === 'POST') {
      if (envoi) return Response.json([]);
      envoi = { ...JSON.parse(options.body), etat: 'en_cours' };
      return Response.json([envoi]);
    }
    if (options.method === 'PATCH') {
      Object.assign(envoi, JSON.parse(options.body));
      return new Response(null, { status: 204 });
    }
    return Response.json([envoi]);
  });

  await assert.rejects(envoyerPilote(modele, { ...env, WHATSAPP_NOTIFICATIONS_CONSENTEMENT_TEST: 'non' }), /consentement/);
  assert.equal((await soumettreModeles(env)).length, 4);
  assert.equal(creations, 2);
  const essais = await Promise.all([envoyerPilote(modele, env), envoyerPilote(modele, env)]);
  assert.equal(appelsMeta, 1);
  assert.ok(essais.some((essai) => essai.etat === 'accepte' && essai.livraison.length === 0));
  livraison = [{ statut: 'delivered' }];
  assert.deepEqual((await envoyerPilote(modele, env)).livraison, livraison);
  assert.equal(appelsMeta, 1);
  envoi = null;
  delaiDepasse = true;
  assert.equal((await envoyerPilote('ma2m_convocation', env)).etat, 'incertain');
  assert.equal((await envoyerPilote('ma2m_convocation', env)).etat, 'incertain');
  assert.equal(appelsMeta, 2);
});

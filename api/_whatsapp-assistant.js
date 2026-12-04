const { createHash, createHmac, timingSafeEqual } = require('node:crypto');
const { SUPABASE_URL, cleService, enTetesService, lireCorpsBrut } = require('./_commun');
const { genererReponse } = require('./_chat');

function egal(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

async function base(chemin, options = {}) {
  const rep = await fetch(SUPABASE_URL + '/rest/v1/' + chemin, {
    ...options,
    signal: AbortSignal.timeout(4000),
    headers: { ...enTetesService(), 'Content-Type': 'application/json', ...options.headers }
  });
  if (!rep.ok) throw new Error('Base WhatsApp indisponible');
  return rep;
}

async function traiterMessage(message, config) {
  const id = encodeURIComponent(message.id);
  const evenement = 'assistant_whatsapp_receptions?message_id=eq.' + id;
  const reservation = await base('assistant_whatsapp_receptions?on_conflict=message_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify({ message_id: message.id })
  });
  if (!(await reservation.json()).length) return;

  const session = 'wa_' + createHash('sha256').update(config.phoneId + ':' + message.from).digest('hex');
  const texte = message.text.body.trim().slice(0, 8000);
  let envoiCommence = false;
  try {
    const historique = await base('assistant_conversations?session_id=eq.' + session +
      '&select=role,contenu&order=cree_le.desc,id.desc&limit=12');
    const history = (await historique.json()).reverse().map(e => ({ role: e.role, text: e.contenu }));
    const { reply, resultats } = await genererReponse(texte, history, '/', 'whatsapp');
    if (!reply) throw new Error('Réponse WhatsApp indisponible');

    const adresses = (resultats?.profils || []).map(p => p.nom + ' : ' + p.lien);
    const contenu = [reply, ...adresses].join('\n').slice(0, 4096);
    // Une coupure réseau après le début de l’envoi ne prouve pas que Meta l’a refusé.
    // Laisser la réservation en base évite de renvoyer le même message.
    envoiCommence = true;
    const resultat = await fetch('https://graph.facebook.com/' + config.version + '/' + config.phoneId + '/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(6000),
      headers: { Authorization: 'Bearer ' + config.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp', to: message.from, type: 'text',
        context: { message_id: message.id },
        text: { body: contenu, preview_url: false }
      })
    });
    if (!resultat.ok) {
      const erreur = await resultat.json().catch(() => ({}));
      console.warn('WhatsApp Assistant : envoi refusé', resultat.status, Number(erreur.error?.code) || 0);
      await base(evenement, { method: 'PATCH', body: JSON.stringify({ etat: 'refuse' }) });
      return;
    }
    const recu = await resultat.json();
    const idSortant = recu.messages?.[0]?.id;
    if (typeof idSortant !== 'string') throw new Error('Envoi WhatsApp sans identifiant');
    await base(evenement, {
      method: 'PATCH', body: JSON.stringify({ etat: 'envoye', reponse_id: idSortant })
    });
    const date = Date.now();
    await base('assistant_conversations', {
      method: 'POST',
      body: JSON.stringify([
        { session_id: session, role: 'user', contenu: texte, cree_le: new Date(date).toISOString() },
        { session_id: session, role: 'model', contenu, cree_le: new Date(date + 1).toISOString() }
      ])
    });
  } catch (_) {
    if (envoiCommence) {
      console.warn('WhatsApp Assistant : vérifier le résultat de l’envoi ou son historique');
      return;
    }
    await base(evenement, { method: 'DELETE' });
    throw new Error('Traitement WhatsApp à réessayer');
  }
}

module.exports = async function whatsappAssistant(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const env = process.env;
  const q = req.query || {};
  if (req.method === 'GET') {
    const valide = env.WHATSAPP_ASSISTANT_VERIFY_TOKEN && q['hub.mode'] === 'subscribe'
      && egal(q['hub.verify_token'], env.WHATSAPP_ASSISTANT_VERIFY_TOKEN)
      && typeof q['hub.challenge'] === 'string' && /^\d{1,40}$/.test(q['hub.challenge']);
    return valide ? res.status(200).send(q['hub.challenge']) : res.status(403).end();
  }
  if (req.method !== 'POST') return res.status(405).end();

  const secret = env.WHATSAPP_ASSISTANT_APP_SECRET;
  if (!secret) return res.status(503).end();
  const brut = await lireCorpsBrut(req);
  const signature = 'sha256=' + createHmac('sha256', secret).update(brut).digest('hex');
  if (!brut.length || !egal(req.headers['x-hub-signature-256'], signature)) return res.status(401).end();

  let corps;
  try { corps = JSON.parse(brut.toString('utf8')); } catch (_) { return res.status(400).end(); }
  if (corps?.object !== 'whatsapp_business_account' || !Array.isArray(corps.entry)) return res.status(400).end();

  const config = {
    phoneId: env.WHATSAPP_ASSISTANT_PHONE_NUMBER_ID,
    token: env.WHATSAPP_ASSISTANT_ACCESS_TOKEN,
    version: env.WHATSAPP_ASSISTANT_GRAPH_VERSION || 'v25.0'
  };
  const waba = env.WHATSAPP_ASSISTANT_WABA_ID;
  const mode = env.WHATSAPP_ASSISTANT_MODE;
  if (mode !== 'pilot' && mode !== 'live') return res.status(200).json({ ok: true });
  if (!/^\d+$/.test(config.phoneId || '') || !/^\d+$/.test(waba || '')
      || !/^v\d+\.\d+$/.test(config.version) || !config.token || !cleService()) return res.status(503).end();
  const autorises = new Set((env.WHATSAPP_ASSISTANT_PILOT_NUMBERS || '').split(',').map(n => n.trim()));
  try {
    for (const entree of corps.entry) {
      if (entree?.id !== waba || !Array.isArray(entree.changes)) continue;
      for (const changement of entree.changes) {
        const v = changement?.value;
        if (changement?.field !== 'messages' || v?.metadata?.phone_number_id !== config.phoneId
          || v.messaging_product !== 'whatsapp' || !Array.isArray(v.messages)) continue;
        for (const m of v.messages) {
          if (m?.type !== 'text' || typeof m.text?.body !== 'string' || !m.text.body.trim()
            || typeof m.id !== 'string' || !/^wamid\.[\w+=/-]{1,240}$/.test(m.id)
            || typeof m.from !== 'string' || !/^[1-9]\d{7,14}$/.test(m.from)
            || m.from === String(v.metadata.display_phone_number || '').replace(/\D/g, '')
            || (mode === 'pilot' && !autorises.has(m.from))) continue;
          const age = Date.now() / 1000 - Number(m.timestamp);
          if (!Number.isFinite(age) || age < -300 || age >= 23 * 3600) continue;
          await traiterMessage(m, config);
        }
      }
    }
  } catch (_) {
    console.warn('WhatsApp Assistant : traitement temporairement indisponible');
    return res.status(503).end();
  }
  return res.status(200).json({ ok: true });
};

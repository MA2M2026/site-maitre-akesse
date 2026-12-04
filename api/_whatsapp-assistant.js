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

function sessionWhatsApp(phoneId, numero) {
  return 'wa_' + createHash('sha256').update(phoneId + ':' + numero).digest('hex');
}

function identifiantMessage(id) {
  return typeof id === 'string' && /^wamid\.[\w+=/-]{1,240}$/.test(id);
}

function numeroValide(numero) {
  return typeof numero === 'string' && /^[1-9]\d{7,14}$/.test(numero);
}

function numeroPourPilote(numero) {
  return numero.replace(/^225([157]\d{8})$/, '2250$1');
}

async function reglagesWhatsApp() {
  const resultat = await base('assistant_whatsapp_reglage?select=whatsapp_actif,whatsapp_public&limit=1');
  const reglages = (await resultat.json())[0];
  const env = process.env.WHATSAPP_ASSISTANT_MODE;
  const mode = env === 'off' ? 'off' : reglages?.whatsapp_public ? 'live' : env === 'pilot' ? 'pilot' : undefined;
  return { actif: reglages?.whatsapp_actif === true && mode !== 'off', mode };
}

async function lirePilote() {
  const resultat = await base('assistant_whatsapp_pilote?select=numero,identifiant_meta&limit=1');
  return (await resultat.json())[0];
}

function correspondAuPilote(pilote, expediteur) {
  if (!pilote) return false;
  if (pilote.identifiant_meta) return pilote.identifiant_meta === expediteur;
  return numeroPourPilote(pilote.numero) === numeroPourPilote(expediteur);
}

function numeroConversation(numero, pilote, mode) {
  if (correspondAuPilote(pilote, numero)) return numeroPourPilote(pilote.numero);
  return mode === 'live' ? numero : numeroPourPilote(numero);
}

async function etatReprise(session) {
  const resultat = await base('assistant_whatsapp_reprise_active?session_id=eq.' + session + '&select=pause,modifie_le,expire_le');
  return (await resultat.json())[0];
}

async function enregistrerEchange(session, date, texte, contenu) {
  const lignes = [{ session_id: session, role: 'user', contenu: texte, cree_le: new Date(date).toISOString() }];
  if (contenu) lignes.push({ session_id: session, role: 'model', contenu, cree_le: new Date(date + 1).toISOString() });
  await base('assistant_conversations', { method: 'POST', body: JSON.stringify(lignes) });
}

const TYPES_MEDIA = new Set(['image/jpeg', 'image/png', 'image/webp', 'video/mp4']);
const TAILLE_MEDIA_MAX = 2_000_000;

function contenuEntrant(message) {
  if (message?.type === 'text' && typeof message.text?.body === 'string') {
    return { texte: message.text.body.trim() };
  }
  if (message?.type === 'reaction' && typeof message.reaction?.emoji === 'string' &&
      message.reaction.emoji.length <= 64 && /\p{Extended_Pictographic}/u.test(message.reaction.emoji) &&
      identifiantMessage(message.reaction.message_id)) {
    return { texte: 'Réaction du client à un message de la discussion : ' + message.reaction.emoji, reaction: true };
  }
  if (['image', 'sticker', 'video'].includes(message?.type)) {
    const media = message[message.type];
    if (typeof media?.id === 'string' && /^\d{5,30}$/.test(media.id)) {
      const legende = typeof media.caption === 'string' ? media.caption.trim().slice(0, 7800) : '';
      return { texte: 'Le client a envoyé un média (' + message.type + ').' + (legende ? ' Légende : ' + legende : ''),
        mediaId: media.id };
    }
  }
  return null;
}

async function lireMediaWhatsApp(id, config) {
  if (!id) return null;
  const headers = { Authorization: 'Bearer ' + config.token };
  try {
    const metadata = await fetch('https://graph.facebook.com/' + config.version + '/' + id +
      '?phone_number_id=' + config.phoneId, { headers, redirect: 'error', signal: AbortSignal.timeout(2500) });
    if (!metadata.ok) return null;
    const { url, mime_type: mimeType, file_size: taille } = await metadata.json();
    if (!TYPES_MEDIA.has(mimeType) || !Number.isSafeInteger(Number(taille)) || Number(taille) <= 0 ||
        Number(taille) > TAILLE_MEDIA_MAX) return null;
    const adresse = new URL(url);
    if (adresse.protocol !== 'https:' || adresse.port || adresse.username || adresse.password ||
        !['lookaside.fbsbx.com', 'lookaside.facebook.com'].includes(adresse.hostname)) return null;
    const reponse = await fetch(adresse, { headers, redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!reponse.ok || !reponse.body) return null;
    const lecteur = reponse.body.getReader();
    const morceaux = [];
    let total = 0;
    while (true) {
      const { done, value } = await lecteur.read();
      if (done) break;
      total += value.byteLength;
      if (total > TAILLE_MEDIA_MAX) {
        await lecteur.cancel();
        return null;
      }
      morceaux.push(Buffer.from(value));
    }
    return total ? { mimeType, data: Buffer.concat(morceaux).toString('base64') } : null;
  } catch {
    return null;
  }
}

async function importerHistoriquePilote(valeur, pilote, phoneId) {
  if (!pilote?.identifiant_meta || !Array.isArray(valeur.history)) return;
  const agence = String(valeur.metadata.display_phone_number || '').replace(/\D/g, '');
  if (!numeroValide(agence)) return;
  const messages = [];
  let erreur = null;
  for (const lot of valeur.history) {
    const code = Number(lot?.errors?.[0]?.code);
    if (Number.isSafeInteger(code) && code > 0 && code <= 2147483647) erreur = code;
    for (const fil of Array.isArray(lot?.threads) ? lot.threads : []) {
      if (fil?.id !== pilote.identifiant_meta || !Array.isArray(fil.messages)) continue;
      for (const message of fil.messages) {
        const equipe = message?.from === agence;
        if (!identifiantMessage(message?.id) || message.type !== 'text' ||
            typeof message.text?.body !== 'string' || !message.text.body.trim() ||
            (!equipe && message.from !== pilote.identifiant_meta) ||
            (equipe && message.to !== pilote.identifiant_meta)) continue;
        const date = Number(message.timestamp) * 1000;
        if (!Number.isFinite(date) || date < Date.now() - 181 * 86400000 || date > Date.now() + 300000) continue;
        messages.push({ id: message.id, contenu: message.text.body.trim().slice(0,8000),
          cree_le: new Date(date).toISOString(), equipe });
      }
    }
  }
  const session = sessionWhatsApp(phoneId, numeroPourPilote(pilote.numero));
  for (let debut = 0; debut < Math.max(1, messages.length); debut += 100) {
    await base('rpc/assistant_whatsapp_historique_importer', {
      method: 'POST', body: JSON.stringify({ p_identifiant: pilote.identifiant_meta,
        p_session: session, p_messages: messages.slice(debut,debut+100), p_erreur: erreur })
    });
  }
}

async function enregistrerAttente(session, message, texte) {
  await base('rpc/assistant_whatsapp_mettre_en_attente', {
    method: 'POST',
    body: JSON.stringify({ p_session: session, p_message: message.id, p_expediteur: message.from,
      p_texte: texte, p_media_id: message.mediaId ?? null, p_recu: new Date(Number(message.timestamp) * 1000).toISOString() })
  });
}

async function terminerAttente(attente, revision) {
  if (revision) {
    const resultat = await base('rpc/assistant_whatsapp_attente_terminer', {
      method: 'POST', body: JSON.stringify({ p_session: attente.session_id, p_bail: attente.bail, p_revision: revision })
    });
    return (await resultat.json()) === true;
  }
  const resultat = await base('assistant_whatsapp_attente?session_id=eq.' + attente.session_id +
    '&bail=eq.' + attente.bail, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
  return (await resultat.json()).length === 1;
}

async function traiterMessage(message, config, numeroSession, attente) {
  const id = encodeURIComponent(message.id);
  const evenement = 'assistant_whatsapp_receptions?message_id=eq.' + id;
  if (!attente) {
    const reservation = await base('assistant_whatsapp_receptions?on_conflict=message_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify({ message_id: message.id })
    });
    if (!(await reservation.json()).length) return;
  }

  const session = sessionWhatsApp(config.phoneId, numeroSession);
  const date = Date.now();
  const texte = message.text.body.trim().slice(0, 8000);
  let envoiCommence = false;
  try {
    const avant = await etatReprise(session);
    if (avant?.pause || (!attente && avant?.expire_le && Number(message.timestamp) * 1000 < Date.parse(avant.expire_le))) {
      if (!attente) {
        if (avant?.expire_le && !message.reaction && config.mode !== 'pilot') await enregistrerAttente(session, message, texte);
        else await enregistrerEchange(session, date, texte);
      }
      return;
    }
    if (!attente && !message.reaction && avant?.expire_le) {
      const existante = await base('assistant_whatsapp_attente?session_id=eq.' + session + '&select=session_id&limit=1');
      if ((await existante.json()).length) {
        await enregistrerAttente(session, message, texte);
        return;
      }
    }
    const historique = await base('assistant_conversations?session_id=eq.' + session +
      '&select=role,contenu,origine&order=cree_le.desc,id.desc&limit=12');
    const history = (await historique.json()).reverse().map(e => ({ role: e.role, text: e.origine === 'equipe_whatsapp' ? 'Réponse précédente de l’équipe MA2M : ' + e.contenu : e.contenu }));
    const contexte = await base('rpc/assistant_whatsapp_memoire', {
      method: 'POST', body: JSON.stringify({ p_session: session, p_question: texte })
    });
    const memoire = await contexte.json();
    const autreCanal = await base('rpc/assistant_memoire_autre_canal', {
      method: 'POST', body: JSON.stringify({ p_session: session, p_question: texte })
    }).then(r => r.json()).catch(() => []);
    const media = await lireMediaWhatsApp(message.mediaId, config);
    const { reply, resultats, sansReponse } = await genererReponse(texte, history, '/', 'whatsapp',
      { ...memoire, autreCanal, repriseDifferee: Boolean(attente), media, mediaIndisponible: Boolean(message.mediaId && !media),
        reaction: Boolean(message.reaction) });
    if (!reply && !sansReponse) throw new Error('Réponse WhatsApp indisponible');

    const adresses = (resultats?.profils || []).map(p => p.nom + ' : ' + p.lien);
    const contenu = [reply, ...adresses].join('\n').slice(0, 4096);
    const maintenant = await etatReprise(session);
    if (maintenant?.pause || maintenant?.modifie_le !== avant?.modifie_le) {
      if (!attente) {
        if (maintenant?.expire_le && !message.reaction && config.mode !== 'pilot') await enregistrerAttente(session, message, texte);
        else await enregistrerEchange(session, date, texte);
      }
      return;
    }
    if (config.piloteDepuisAdmin) {
      const pilote = await lirePilote();
      if (!correspondAuPilote(pilote, message.from) || numeroPourPilote(pilote.numero) !== numeroSession) return;
    }
    const disponibilite = await reglagesWhatsApp();
    if (!disponibilite.actif || (config.mode === 'live' && disponibilite.mode !== 'live')) return;
    if (attente && (!maintenant?.modifie_le || !(await terminerAttente(attente, maintenant.modifie_le)))) return;
    if (sansReponse) {
      if (!attente) await enregistrerEchange(session, date, texte);
      return;
    }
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
    if (attente) {
      await base('assistant_conversations', { method: 'POST', body: JSON.stringify({
        session_id: session, role: 'model', contenu, cree_le: new Date().toISOString()
      }) });
    } else await enregistrerEchange(session, date, texte, contenu);
  } catch (_) {
    if (envoiCommence) {
      console.warn('WhatsApp Assistant : vérifier le résultat de l’envoi ou son historique');
      return;
    }
    if (!attente) await base(evenement, { method: 'DELETE' });
    throw new Error('Traitement WhatsApp à réessayer');
  }
}

async function traiterReveil(req, res) {
  const env = process.env;
  const cle = req.headers['x-ma2m-reveil'];
  if (typeof cle !== 'string' || !/^[a-f0-9]{64}$/.test(cle)) return res.status(401).end();
  if (!cleService() || !env.WHATSAPP_ASSISTANT_ACCESS_TOKEN ||
    !/^\d+$/.test(env.WHATSAPP_ASSISTANT_PHONE_NUMBER_ID || '') ||
    env.WHATSAPP_ASSISTANT_MODE === 'off') return res.status(204).end();
  try {
    const { actif, mode } = await reglagesWhatsApp();
    if (!actif || mode === 'pilot') return res.status(204).end();
    const resultat = await base('rpc/assistant_whatsapp_attente_prendre', {
      method: 'POST', body: JSON.stringify({ p_cle: cle })
    });
    const [attente] = await resultat.json();
    if (!attente) return res.status(204).end();
    const config = {
      phoneId: env.WHATSAPP_ASSISTANT_PHONE_NUMBER_ID,
      token: env.WHATSAPP_ASSISTANT_ACCESS_TOKEN,
      version: env.WHATSAPP_ASSISTANT_GRAPH_VERSION || 'v25.0',
      mode, piloteDepuisAdmin: mode !== 'live'
    };
    const pilote = await lirePilote();
    const numeroSession = numeroConversation(attente.expediteur, pilote, mode);
    if ((config.piloteDepuisAdmin && !correspondAuPilote(pilote, attente.expediteur)) ||
        sessionWhatsApp(config.phoneId, numeroSession) !== attente.session_id) {
      await terminerAttente(attente);
      return res.status(204).end();
    }
    await traiterMessage({ id: attente.message_id, from: attente.expediteur,
      timestamp: Date.parse(attente.recu_le) / 1000, mediaId: attente.media_id, text: { body: attente.texte } }, config, numeroSession, attente);
    return res.status(204).end();
  } catch {
    return res.status(503).end();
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
  if (q.tache === 'reprise') return traiterReveil(req, res);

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
  if (env.WHATSAPP_ASSISTANT_MODE === 'off' || !cleService()) return res.status(200).json({ ok: true });
  if (!/^\d+$/.test(config.phoneId || '') || !/^\d+$/.test(waba || '')
      || !/^v\d+\.\d+$/.test(config.version) || !config.token) return res.status(503).end();
  const etapes = new Set();
  const tracer = (etape) => {
    etapes.add(etape);
  };
  try {
    const { actif, mode } = await reglagesWhatsApp();
    config.mode = mode;
    config.piloteDepuisAdmin = mode !== 'live' && mode !== 'pilot';
    const autorises = new Set(mode === 'pilot'
      ? (env.WHATSAPP_ASSISTANT_PILOT_NUMBERS || '').split(',').map(n => n.trim()).filter(numeroValide).map(numeroPourPilote)
      : []);
    const pilote = mode === 'pilot' ? null : await lirePilote();
    const autorise = numero => config.piloteDepuisAdmin
      ? correspondAuPilote(pilote, numero)
      : mode === 'live' || autorises.has(numeroPourPilote(numero));
    const numeroSession = numero => numeroConversation(numero, pilote, mode);
    if (mode !== 'live' && !pilote && !autorises.size) {
      tracer('pilote_absent');
      return res.status(200).json({ ok: true });
    }
    for (const entree of corps.entry) {
      if (!Array.isArray(entree?.changes)) continue;
      if (entree.id !== waba) {
        if (entree.changes.some(c => c?.field === 'messages' && c.value?.messages?.length)) tracer('compte_filtre');
        continue;
      }
      for (const changement of entree.changes) {
        const v = changement?.value;
        if (v?.metadata?.phone_number_id !== config.phoneId || v.messaging_product !== 'whatsapp') {
          if (changement?.field === 'messages' && v?.messages?.length) tracer('numero_filtre');
          continue;
        }
        if (changement.field === 'history') {
          if (config.piloteDepuisAdmin) await importerHistoriquePilote(v, pilote, config.phoneId);
          continue;
        }
        if (changement.field === 'smb_message_echoes' && Array.isArray(v.message_echoes)) {
          const agence = String(v.metadata.display_phone_number || '').replace(/\D/g, '');
          for (const echo of v.message_echoes) {
            const date = Number(echo?.timestamp) * 1000;
            if (!identifiantMessage(echo?.id) || !numeroValide(echo.to) || !agence || echo.from !== agence
              || !Number.isFinite(date) || date <= 0 || date > Date.now() + 300000
              || !autorise(echo.to)) continue;
            await base('rpc/assistant_whatsapp_echo', { method: 'POST', body: JSON.stringify({
              p_session: sessionWhatsApp(config.phoneId, numeroSession(echo.to)),
              p_message: echo.id, p_texte: echo.type === 'text' && typeof echo.text?.body === 'string' ? echo.text.body.slice(0, 8000) : null,
              p_date: new Date(date).toISOString()
            }) });
          }
          continue;
        }
        if (changement.field !== 'messages') continue;
        if (Array.isArray(v.statuses)) {
          const statuts = v.statuses.flatMap((s) => {
            const date = Number(s?.timestamp) * 1000;
            if (!identifiantMessage(s?.id) || !['sent', 'delivered', 'read', 'failed'].includes(s.status)
              || !numeroValide(s.recipient_id) || !autorise(s.recipient_id)
              || !Number.isFinite(date) || date < Date.now() - 30 * 86400000 || date > Date.now() + 300000) return [];
            const code = Number(s.errors?.[0]?.code);
            return [{ reponse_id: s.id, statut: s.status, signale_le: new Date(date).toISOString(),
              erreur: Number.isSafeInteger(code) && code > 0 && code <= 2147483647 ? code : null }];
          });
          if (statuts.length) await base('assistant_whatsapp_livraison?on_conflict=reponse_id,statut', {
            method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
            body: JSON.stringify(statuts)
          });
        }
        if (!actif || !Array.isArray(v.messages)) continue;
        for (const m of v.messages) {
          const contenu = contenuEntrant(m);
          if (!contenu?.texte || !identifiantMessage(m.id) || !numeroValide(m.from)
            || numeroPourPilote(m.from) === numeroPourPilote(String(v.metadata.display_phone_number || '').replace(/\D/g, ''))) {
            tracer('message_non_eligible');
            continue;
          }
          const age = Date.now() / 1000 - Number(m.timestamp);
          if (!Number.isFinite(age) || age < -300 || age >= 23 * 3600) {
            tracer('message_perime');
            continue;
          }
          if (!autorise(m.from)) {
            tracer('hors_pilote');
            continue;
          }
          if (m.type === 'text' && /^(?:MA2M-LIEN-[a-f0-9]{32}|MA2M-DISSOCIER)$/.test(contenu.texte)) {
            const empreinte = contenu.texte === 'MA2M-DISSOCIER' ? null : createHash('sha256').update(contenu.texte).digest('hex');
            await base('rpc/assistant_liaison_whatsapp', { method: 'POST', body: JSON.stringify({
              p_session: sessionWhatsApp(config.phoneId, numeroSession(m.from)),
              p_empreinte_code: empreinte, p_fin: m.from.slice(-4), p_message: m.id
            }) });
            continue;
          }
          tracer('message_admis');
          await traiterMessage({ id: m.id, from: m.from, timestamp: m.timestamp,
            mediaId: contenu.mediaId, reaction: contenu.reaction, text: { body: contenu.texte } }, config, numeroSession(m.from));
        }
      }
    }
  } catch (_) {
    tracer('erreur_traitement');
    console.warn('WhatsApp Assistant : traitement temporairement indisponible');
    return res.status(503).end();
  } finally {
    if (etapes.size) {
      const date = new Date().toISOString();
      await base('assistant_whatsapp_diagnostic?on_conflict=etape', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([...etapes].map(etape => ({ etape, dernier_le: date })))
      }).catch(() => console.warn('WhatsApp Assistant : diagnostic indisponible'));
    }
  }
  return res.status(200).json({ ok: true });
};

module.exports.verifierCoexistence = async function verifierCoexistence() {
  const { WHATSAPP_ASSISTANT_ACCESS_TOKEN: token, WHATSAPP_ASSISTANT_PHONE_NUMBER_ID: phoneId,
    WHATSAPP_ASSISTANT_GRAPH_VERSION: version = 'v25.0' } = process.env;
  if (!token || !/^\d+$/.test(phoneId || '') || !/^v\d+\.\d+$/.test(version)) {
    return { error: 'Configuration Meta incomplète.' };
  }
  try {
    const url = new URL('https://graph.facebook.com/' + version + '/' + phoneId);
    url.searchParams.set('fields', 'id,is_on_biz_app,platform_type');
    const rep = await fetch(url, {
      headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(7000)
    });
    const data = await rep.json();
    if (!rep.ok) return { error: 'Meta a refusé la lecture (HTTP ' + rep.status + ', code ' + (Number(data.error?.code) || 0) + ').' };
    if (data.id !== phoneId) return { error: 'Meta a renvoyé un autre numéro.' };
    return { sur_application: data.is_on_biz_app === true ? true : data.is_on_biz_app === false ? false : null,
      sur_api: data.platform_type === 'CLOUD_API' };
  } catch (_) {
    return { error: 'Impossible de vérifier la coexistence auprès de Meta.' };
  }
};

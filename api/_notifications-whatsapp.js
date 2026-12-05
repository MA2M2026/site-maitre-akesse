'use strict';

const { SUPABASE_URL, enTetesService } = require('./_commun');

// Chaque modèle correspond à une opération précise. Aucun texte d’e-mail
// ni donnée libre provenant du navigateur n’est envoyé à Meta.
const modeles = Object.freeze({
  ma2m_candidature_retenue: 'Votre candidature auprès de Maître Akesse Model Management a été retenue. Les prochaines étapes vous seront communiquées par notre équipe.',
  ma2m_candidature_refusee: 'Après examen de votre candidature, Maître Akesse Model Management vous informe qu’elle n’a pas été retenue pour cette sélection.',
  ma2m_convocation: 'Maître Akesse Model Management vous a adressé une convocation concernant votre dossier. Consultez le message de convocation pour connaître les modalités.',
  ma2m_confirmation: 'Maître Akesse Model Management vous confirme la prise en compte de votre confirmation pour cette convocation.'
});
const langue = 'fr';

async function graph(chemin, options = {}, env = process.env) {
  const { WHATSAPP_ASSISTANT_ACCESS_TOKEN: token, WHATSAPP_ASSISTANT_GRAPH_VERSION: version = 'v25.0' } = env;
  if (!token || !/^v\d+\.\d+$/.test(version)) throw new Error('Configuration Meta indisponible.');
  const rep = await fetch('https://graph.facebook.com/' + version + '/' + chemin, {
    ...options,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(8000)
  });
  const data = await rep.json().catch(() => null);
  return { ok: rep.ok, http: rep.status, code: Number.isInteger(data?.error?.code) ? data.error.code : null, data };
}

function identifiant(env, cle) {
  if (!/^\d+$/.test(env[cle] || '')) throw new Error('Identifiant Meta indisponible.');
  return env[cle];
}

async function lireModeles(env) {
  const waba = identifiant(env, 'WHATSAPP_ASSISTANT_WABA_ID');
  const modelesTrouves = [];
  let apres;
  do {
    const params = new URLSearchParams({ fields: 'name,language,status,category', limit: '100' });
    if (apres) params.set('after', apres);
    const rep = await graph(waba + '/message_templates?' + params, {}, env);
    if (!rep.ok || !Array.isArray(rep.data?.data)) {
      throw new Error('Lecture des modèles refusée (' + rep.http + ', code ' + (rep.code ?? 'absent') + ').');
    }
    modelesTrouves.push(...rep.data.data.filter((m) => Object.hasOwn(modeles, m.name) && m.language === langue));
    apres = rep.data.paging?.next ? rep.data.paging.cursors?.after : null;
  } while (apres);
  return modelesTrouves;
}

async function soumettreModeles(env = process.env) {
  const existants = await lireModeles(env);
  const waba = identifiant(env, 'WHATSAPP_ASSISTANT_WABA_ID');
  return Promise.all(Object.entries(modeles).map(async ([name, text]) => {
    const existant = existants.find((m) => m.name === name);
    if (existant) return existant;
    const rep = await graph(waba + '/message_templates', {
      method: 'POST',
      body: JSON.stringify({ name, language: langue, category: 'UTILITY', components: [{ type: 'BODY', text }] })
    }, env);
    return { name, status: rep.data?.status ?? null, category: rep.data?.category ?? null, http: rep.http, code: rep.code };
  }));
}

async function controleCompte(env = process.env) {
  const waba = identifiant(env, 'WHATSAPP_ASSISTANT_WABA_ID');
  const phoneId = identifiant(env, 'WHATSAPP_ASSISTANT_PHONE_NUMBER_ID');
  const [compte, financement, numero] = await Promise.all([
    graph(waba + '?fields=status,whatsapp_business_manager_messaging_limit', {}, env),
    graph(waba + '?fields=primary_funding_id', {}, env),
    graph(phoneId + '?fields=platform_type,quality_rating', {}, env)
  ]);
  return {
    compte: compte.ok ? compte.data?.status ?? null : null,
    plafond: compte.ok ? compte.data?.whatsapp_business_manager_messaging_limit ?? null : null,
    financement: financement.ok && typeof financement.data?.primary_funding_id === 'string' && financement.data.primary_funding_id !== '0',
    financement_lisible: financement.ok && Object.hasOwn(financement.data || {}, 'primary_funding_id'),
    numero: numero.ok ? numero.data?.platform_type ?? null : null,
    qualite: numero.ok ? numero.data?.quality_rating ?? null : null,
    erreurs: [compte, financement, numero].filter((r) => !r.ok).map(({ http, code }) => ({ http, code }))
  };
}

async function base(chemin, options = {}) {
  const rep = await fetch(SUPABASE_URL + '/rest/v1/' + chemin, {
    ...options, headers: { ...enTetesService(), 'Content-Type': 'application/json', ...options.headers },
    signal: AbortSignal.timeout(8000)
  });
  if (!rep.ok) throw new Error('Journal des notifications inaccessible (HTTP ' + rep.status + ').');
  return rep.status === 204 ? null : rep.json();
}

async function envoyerPilote(modele, env = process.env) {
  const numero = env.WHATSAPP_NOTIFICATIONS_NUMERO_TEST;
  if (!/^\+?[1-9]\d{7,14}$/.test(numero || '') || env.WHATSAPP_NOTIFICATIONS_CONSENTEMENT_TEST !== 'oui') {
    throw new Error('Renseignez le numéro de test international et confirmez son consentement.');
  }
  if (!Object.hasOwn(modeles, modele)) throw new Error('Modèle de notification inconnu.');
  const phoneId = identifiant(env, 'WHATSAPP_ASSISTANT_PHONE_NUMBER_ID');
  const approuve = (await lireModeles(env)).some((m) => m.name === modele && m.status === 'APPROVED' && m.category === 'UTILITY');
  if (!approuve) throw new Error('Modèle Utility en français en attente d’approbation ou indisponible.');
  return envoyer({ reference: 'pilote:' + modele, modele, numero }, phoneId, env);
}

async function traiterAutomatiques(rpc, env = process.env) {
  const validates = await rpc('notifications_whatsapp_activer_modeles', {});
  if (!validates.length) return;
  const approuves = (await lireModeles(env)).filter((m) => validates.includes(m.name) && m.status === 'APPROVED' && m.category === 'UTILITY').map((m) => m.name);
  if (!approuves.length) return;
  const phoneId = identifiant(env, 'WHATSAPP_ASSISTANT_PHONE_NUMBER_ID');
  const [envoi] = await rpc('notifications_whatsapp_prendre', { p_modeles: approuves });
  if (!envoi) return;
  const optIn = await base('notifications_whatsapp_consentements?select=actif&actif=is.true&numero=eq.' + encodeURIComponent(envoi.numero));
  if (optIn.length) await envoyer(envoi, phoneId, env);
  else await rpc('notifications_whatsapp_annuler', { p_reference: envoi.reference });
}

async function consentement({ numero, preuve, actif, acteur }, rpc) {
  if (typeof numero !== 'string' || numero.length > 40 || typeof preuve !== 'string' ||
      !preuve.trim() || preuve.length > 500 || typeof actif !== 'boolean') {
    throw new Error('Indiquez le numéro et la trace de l’accord ou de son retrait.');
  }
  const normalise = await rpc('notifications_whatsapp_numero', { p_telephone: numero });
  if (!normalise) throw new Error('Indiquez un numéro au format international.');
  await base('notifications_whatsapp_consentements?on_conflict=numero', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ numero: normalise, preuve: preuve.trim(), actif, acteur, modifie_le: new Date().toISOString() })
  });
  return { ok: true };
}

async function envoyer({ reference, modele, numero }, phoneId, env) {
  const chemin = 'notifications_whatsapp_envois';
  const reserve = await base(chemin + '?on_conflict=reference', {
    method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify({ reference, modele })
  });
  if (!reserve.length) return bilan(reference);

  let resultat;
  try {
    const rep = await graph(phoneId + '/messages', {
      method: 'POST',
      body: JSON.stringify({
        messaging_product: 'whatsapp', recipient_type: 'individual', to: numero.replace(/^\+/, ''),
        type: 'template', template: { name: modele, language: { code: langue } }
      })
    }, env);
    const id = rep.data?.messages?.[0]?.id;
    if (rep.ok && typeof id === 'string' && id.startsWith('wamid.')) {
      resultat = { etat: 'accepte', reponse_id: id };
    } else {
      resultat = { etat: rep.http >= 400 && rep.http < 500 && rep.code ? 'refuse' : 'incertain', erreur: rep.code };
    }
  } catch (_) {
    resultat = { etat: 'incertain' };
  }
  // Une interruption entre l’envoi et cette écriture conserve la réservation.
  // Aucun renvoi automatique lorsque Meta a pu accepter le premier appel.
  await base(chemin + '?reference=eq.' + encodeURIComponent(reference), {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(resultat)
  });
  return bilan(reference);
}

async function bilan(reference) {
  const [envoi] = await base('notifications_whatsapp_envois?select=etat,reponse_id,erreur,cree_le&reference=eq.' + encodeURIComponent(reference));
  if (!envoi) return { etat: 'absent' };
  const { reponse_id: id, ...resultat } = envoi;
  if (id) {
    const statuts = await base('assistant_whatsapp_livraison?select=statut,signale_le,erreur&reponse_id=eq.' + encodeURIComponent(id) + '&order=signale_le.asc');
    resultat.livraison = statuts;
  }
  return resultat;
}

module.exports = { bilan, consentement, controleCompte, envoyerPilote, lireModeles, soumettreModeles, traiterAutomatiques };

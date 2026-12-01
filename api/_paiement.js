// Paiement en ligne (30/11/2026, MA2M Payment System, PLAN-PAIEMENTS-GENIUSPAY.md).
// (01/12/2026) PAS une fonction Vercel à part : l'offre gratuite en refuse une 13e (12 au plus, le middleware compris ;
// aperçus bloqués le 30/11). Le « _ » la sort du compte ; l'adresse /api/paiement est renvoyée vers api/portail.js
// (vercel.json, « rewrites » : /api/portail?service=paiement), qui appelle ce fichier. Même adresse pour tous.
// Trois usages :
//   POST /api/paiement            { action: 'creer', mois, moyen }   mannequin connectée → lien de paiement sécurisé
//   POST /api/paiement            { action: 'etat', reference }       page de retour : où en est mon paiement ?
//   POST /api/paiement?avis=geniuspay                                  avis (webhook) de GeniusPay
// Règle d'or : le navigateur ne valide jamais rien. Le prix vient de la base ; un paiement n'est validé que par la base
// (pay_confirmer), sur la réponse que le SERVEUR obtient lui-même de GeniusPay avec la clé secrète : même un avis
// parfaitement imité ne peut rien valider (il ne fait que déclencher cette vérification).
// Base : supabase-paiements-en-ligne.sql. Prestataire : api/_geniuspay.js (seul fichier propre à GeniusPay).
const { SUPABASE_URL, enTetesService, corpsDe, debutRequete, verifierUtilisateur, limiteDebit, lireCorpsBrut, noterAuJournal, extraireIp } = require('./_commun.js');
const GP = require('./_geniuspay.js');

// Adresses de retour après paiement : l'application des mannequins (ou l'aperçu Vercel en mode test)
const RETOUR_DEFAUT = 'https://mannequin.maitreakessemodelmanagement.com';
function baseRetour(req, env) {
  const hote = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (/^(mannequin|www)\.maitreakessemodelmanagement\.com$/.test(hote)) return 'https://' + hote;
  if (env === 'sandbox' && /^[a-z0-9-]+\.vercel\.app$/.test(hote)) return 'https://' + hote;
  return RETOUR_DEFAUT;
}

// (01/12/2026) cours de talons (page publique du site, sans compte) : retour sur le site, en français ou en anglais
const SITE_DEFAUT = 'https://www.maitreakessemodelmanagement.com';
function baseRetourSite(req, env) {
  const hote = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (hote === 'www.maitreakessemodelmanagement.com') return 'https://' + hote;
  if (env === 'sandbox' && /^[a-z0-9-]+\.vercel\.app$/.test(hote)) return 'https://' + hote;
  return SITE_DEFAUT;
}

// Appel d'une fonction de la base avec la clé serveur ; erreur lisible (phrase de la base) sinon
async function rpc(nom, parametres) {
  const rep = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + nom, {
    method: 'POST', headers: { ...enTetesService(), 'Content-Type': 'application/json' }, body: JSON.stringify(parametres)
  });
  const corps = await rep.json().catch(() => null);
  if (!rep.ok) {
    const e = new Error((corps && corps.message) || 'Base injoignable.');
    e.base = rep.status === 400 && corps && corps.code === 'P0001';   // phrase écrite pour la mannequin (raise exception)
    throw e;
  }
  return corps;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const nomMois = (iso) => { const [a, m] = String(iso).split('-'); return (MOIS[Number(m) - 1] || '') + ' ' + a; };
const REF_MA2M = /^MA2M-\d{4}-[0-9A-F]{10}$/;

async function creer(req, res) {
  const debut = debutRequete(req, res, true); if (!debut) return;
  const utilisateur = await verifierUtilisateur(debut.jeton);
  if (!utilisateur) { res.status(401).json({ error: 'Session expirée : reconnectez-vous.' }); return; }
  if (await limiteDebit(res, 'paiement', utilisateur.id, 10)) return;
  const c = GP.config();
  if (!c.pret) { res.status(503).json({ error: 'Le paiement en ligne n’est pas encore ouvert : payez par Wave comme d’habitude.' }); return; }
  const mois = String(debut.corps.mois || ''), moyen = String(debut.corps.moyen || '');
  if (!/^\d{4}-\d{2}-01$/.test(mois) || !Object.prototype.hasOwnProperty.call(GP.METHODES, moyen)) { res.status(400).json({ error: 'Demande incomplète.' }); return; }
  let prep;
  try { prep = await rpc('pay_mensualite_preparer', { p_user: utilisateur.id, p_mois: mois, p_moyen: moyen, p_env: c.env }); }
  catch (e) { res.status(e.base ? 400 : 502).json({ error: e.base ? e.message : 'Service momentanément indisponible : réessayez dans un instant.' }); return; }
  if (prep.lien) { res.status(200).json({ lien: prep.lien, reference: prep.reference, reprise: true }); return; }
  const base = baseRetour(req, c.env) + '/app/mes-paiements.html?paiement=' + encodeURIComponent(prep.reference);
  try {
    const p = await GP.creerPaiement({
      reference: prep.reference, montant: prep.montant, moyen,
      description: 'MA2M Academy — mensualité de ' + nomMois(prep.mois),
      client: { nom: prep.nom, telephone: prep.telephone, email: prep.email },
      retourSucces: base, retourEchec: base + '&retour=echec'
    });
    if (p.environnement && p.environnement !== c.env) throw new Error('GeniusPay : environnement ' + p.environnement + ' au lieu de ' + c.env);
    if (Number.isFinite(p.montant) && p.montant !== prep.montant) throw new Error('GeniusPay : montant ' + p.montant + ' au lieu de ' + prep.montant);
    await rpc('pay_lien_enregistrer', { p_reference: prep.reference, p_ref_externe: p.refExterne, p_lien: p.lien, p_expire: p.expire });
    res.status(200).json({ lien: p.lien, reference: prep.reference, reprise: false });
  } catch (e) {
    await rpc('pay_creation_echouee', { p_reference: prep.reference, p_motif: String(e.message).slice(0, 200) }).catch(() => {});
    await noterAuJournal('Paiement en ligne : création GeniusPay refusée — ' + String(e.message).slice(0, 200), 'paiement', '/api/paiement');
    res.status(502).json({ error: 'Le paiement en ligne ne répond pas pour l’instant : réessayez dans un instant, ou payez par Wave.' });
  }
}

// ---------- (01/12/2026, décision de la propriétaire, choix A) paiement en ligne des COURS DE TALONS ----------
// La page publique enregistre d'abord le dossier (« paiement en cours », invisible pour l'agence), puis demande ici le
// lien de paiement ; la personne choisit son moyen (Wave, Orange Money, MTN, Moov, carte) sur la page de GeniusPay.
// Pas de compte : la demande désigne l'inscription par son identifiant (juste après l'envoi, « paiement en cours »
// seulement), par son lien personnel (jeton, envoyé par l'agence pour « Paiera plus tard ») ou par la référence d'un
// paiement non abouti (« Réessayer »). La base vérifie tout (supabase-paiement-talons.sql) ; le prix vient d'elle.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const { FORMULES_TALONS } = require('./_commun.js');
async function talonsPayer(req, res) {
  const debut = debutRequete(req, res, false); if (!debut) return;
  const corps = debut.corps;
  if (await limiteDebit(res, 'paiement-talons', extraireIp(req) || 'ip', 10)) return;
  const c = GP.config();
  const inscription = UUID.test(String(corps.inscription || '')) ? String(corps.inscription) : null;
  if (!c.pret) {
    // (relecture) le dossier « paiement en cours » qui vient d'arriver passe aussitôt « Paiera plus tard » (visible)
    if (inscription) await rpc('pay_talons_abandonner', { p_inscription: inscription }).catch(() => null);
    res.status(503).json({ error: 'Le paiement en ligne n’est pas encore ouvert.', ferme: true }); return;
  }
  const jeton = /^[0-9a-f]{36}$/.test(String(corps.jeton || '')) ? String(corps.jeton) : null;
  const reference = REF_MA2M.test(String(corps.reference || '')) ? String(corps.reference) : null;
  if (!inscription && !jeton && !reference) { res.status(400).json({ error: 'Lien de paiement invalide : demandez-en un nouveau à l’agence.' }); return; }
  let prep;
  try { prep = await rpc('pay_talons_preparer', { p_inscription: inscription, p_jeton: inscription ? null : jeton, p_reference: inscription || jeton ? null : reference, p_env: c.env }); }
  catch (e) { res.status(e.base ? 400 : 502).json({ error: e.base ? e.message : 'Service momentanément indisponible : réessayez dans un instant.' }); return; }
  if (prep.lien) { res.status(200).json({ lien: prep.lien, reference: prep.reference, reprise: true }); return; }
  const base = baseRetourSite(req, c.env) + (corps.langue === 'en' ? '/en' : '') + '/cours-talons.html?paiement=' + encodeURIComponent(prep.reference);
  const detail = (FORMULES_TALONS[prep.formule] || '') + (prep.formule === 'groupe' ? '' : ', ' + prep.nb_seances + ' séance' + (prep.nb_seances > 1 ? 's' : ''));
  try {
    const p = await GP.creerPaiement({
      reference: prep.reference, montant: prep.montant, moyen: null,   // (la personne choisit sur la page de GeniusPay)
      description: 'MA2M Academy — Atelier Talons & Élégance' + (detail ? ' (' + detail + ')' : ''),
      client: { nom: prep.nom, telephone: prep.telephone },
      retourSucces: base, retourEchec: base + '&retour=echec'
    });
    if (p.environnement && p.environnement !== c.env) throw new Error('GeniusPay : environnement ' + p.environnement + ' au lieu de ' + c.env);
    if (Number.isFinite(p.montant) && p.montant !== prep.montant) throw new Error('GeniusPay : montant ' + p.montant + ' au lieu de ' + prep.montant);
    await rpc('pay_lien_enregistrer', { p_reference: prep.reference, p_ref_externe: p.refExterne, p_lien: p.lien, p_expire: p.expire });
    res.status(200).json({ lien: p.lien, reference: prep.reference, reprise: false });
  } catch (e) {
    // (le dossier « paiement en cours » passe « Paiera plus tard » : l'agence le voit et relance)
    await rpc('pay_creation_echouee', { p_reference: prep.reference, p_motif: String(e.message).slice(0, 200) }).catch(() => {});
    await noterAuJournal('Paiement en ligne (cours de talons) : création GeniusPay refusée — ' + String(e.message).slice(0, 200), 'paiement', '/api/paiement');
    res.status(502).json({ error: 'Le paiement en ligne ne répond pas pour l’instant.', reference: prep.reference });
  }
}
// Où en est le paiement ? (page de retour : la référence seule ; rien de personnel n'est renvoyé)
async function talonsEtat(req, res) {
  const debut = debutRequete(req, res, false); if (!debut) return;
  if (await limiteDebit(res, 'paiement-talons-etat', extraireIp(req) || 'ip', 30)) return;
  const reference = String(debut.corps.reference || '');
  if (!REF_MA2M.test(reference)) { res.status(400).json({ error: 'Référence invalide.' }); return; }
  try {
    let e = await rpc('pay_talons_etat', { p_reference: reference });
    if (!e) { res.status(404).json({ error: 'Paiement introuvable.' }); return; }
    if (e.statut === 'en_attente' && e.ref_externe && GP.config().pret) {
      await reverifier(e.ref_externe, reference).catch(() => null);   // GeniusPay muet : on garde « en attente »
      e = await rpc('pay_talons_etat', { p_reference: reference });
    }
    res.status(200).json({ statut: e.statut, montant: e.montant, inscrite: !!e.inscrite, reference: e.reference });
  } catch (err) { res.status(502).json({ error: 'Service momentanément indisponible : réessayez dans un instant.' }); }
}

// ---------- (01/12/2026, demande de la propriétaire) paiement en ligne de l'INSCRIPTION des nouvelles mannequins ----------
// Appelé par api/code-protege.js (type « inscription-payer-en-ligne »), APRÈS ses protections contre les essais de codes.
// Rien n'est enregistré ni consommé avant le paiement : la base vérifie tout par un essai à blanc du chemin habituel, puis
// garde les informations en attente (supabase-paiement-talons.sql, étape C). Renvoie { ok, lien, reference } ou
// { codeInvalide } (compté comme essai raté) ou { statut, corps } (réponse à donner telle quelle).
const PAGES_INSCRIPTION = { site: '/inscription-mannequin.html', en: '/en/inscription-mannequin.html', app: '/app/inscription-mannequin.html' };
async function inscriptionPreparer(req, { code, naissance, infos, page }) {
  const c = GP.config();
  if (!c.pret) return { statut: 503, corps: { error: 'ferme', message: 'Le paiement en ligne n’est pas encore ouvert.' } };
  let prep;
  try { prep = await rpc('pay_inscription_preparer', { p_code: code, p_naissance: naissance, p_infos: infos, p_env: c.env }); }
  catch (e) {
    if (/code_invalide_ou_deja_utilise/.test(e.message)) return { codeInvalide: true };
    return e.base ? { statut: 400, corps: { error: 'dossier', message: e.message } } : { statut: 502, corps: { error: 'Service momentanément indisponible : réessayez dans un instant.' } };
  }
  if (prep.lien) return { ok: true, lien: prep.lien, reference: prep.reference };
  const chemin = PAGES_INSCRIPTION[page] || PAGES_INSCRIPTION.site;
  const base = (page === 'app' ? baseRetour(req, c.env) : baseRetourSite(req, c.env)) + chemin + '?paiement=' + encodeURIComponent(prep.reference);
  try {
    const p = await GP.creerPaiement({
      reference: prep.reference, montant: prep.montant, moyen: null,
      description: 'MA2M Academy — inscription et 1er mois de formation',
      client: { nom: prep.nom, telephone: prep.telephone }, retourSucces: base, retourEchec: base + '&retour=echec'
    });
    if (p.environnement && p.environnement !== c.env) throw new Error('GeniusPay : environnement ' + p.environnement + ' au lieu de ' + c.env);
    if (Number.isFinite(p.montant) && p.montant !== prep.montant) throw new Error('GeniusPay : montant ' + p.montant + ' au lieu de ' + prep.montant);
    await rpc('pay_lien_enregistrer', { p_reference: prep.reference, p_ref_externe: p.refExterne, p_lien: p.lien, p_expire: p.expire });
    return { ok: true, lien: p.lien, reference: prep.reference };
  } catch (e) {
    await rpc('pay_creation_echouee', { p_reference: prep.reference, p_motif: String(e.message).slice(0, 200) }).catch(() => {});
    await noterAuJournal('Paiement en ligne (inscription) : création GeniusPay refusée — ' + String(e.message).slice(0, 200), 'paiement', '/api/code-protege');
    return { statut: 502, corps: { error: 'Le paiement en ligne ne répond pas pour l’instant : réessayez dans un instant.' } };
  }
}
// Où en est le paiement de l'inscription ? (page de retour : la référence seule ; rien de personnel n'est renvoyé)
async function inscriptionEtat(req, res) {
  const debut = debutRequete(req, res, false); if (!debut) return;
  if (await limiteDebit(res, 'paiement-inscription-etat', extraireIp(req) || 'ip', 30)) return;
  const reference = String(debut.corps.reference || '');
  if (!REF_MA2M.test(reference)) { res.status(400).json({ error: 'Référence invalide.' }); return; }
  try {
    let e = await rpc('pay_inscription_etat', { p_reference: reference });
    if (!e) { res.status(404).json({ error: 'Paiement introuvable.' }); return; }
    if (e.statut === 'en_attente' && e.ref_externe && GP.config().pret) {
      await reverifier(e.ref_externe, reference).catch(() => null);
      e = await rpc('pay_inscription_etat', { p_reference: reference });
    }
    res.status(200).json({ statut: e.statut, montant: e.montant, inscrite: !!e.inscrite, reference: e.reference });
  } catch (err) { res.status(502).json({ error: 'Service momentanément indisponible : réessayez dans un instant.' }); }
}

// Le matin (tâche du serveur, api/portail.js) : paiements restés « en attente » revérifiés auprès de GeniusPay, puis
// dossiers de talons abandonnés rendus visibles (« Paiera plus tard »). Jamais bloquant pour le reste de la tâche.
async function verifierLeMatin() {
  const bilan = { verifies: 0, abandonnes: 0, inscriptionsEffacees: 0 };
  // (relecture) au plus ~1 minute de vérifications : la tâche du matin a d'autres choses à faire
  const fin = Date.now() + 60000;
  const liste = GP.config().pret ? await rpc('pay_a_verifier', { p_limite: 30 }).catch(() => []) : [];
  for (const t of liste || []) {
    if (Date.now() > fin) break;
    if (t.environnement !== GP.config().env) continue;
    if (await reverifier(t.ref_externe, t.reference).then(() => true, () => false)) bilan.verifies++;
  }
  // (même sans clés : un dossier « paiement en cours » ne reste jamais caché)
  bilan.abandonnes = await rpc('pay_talons_nettoyer', {}).catch(() => 0) || 0;
  // (inscriptions : informations en attente effacées après 26 h)
  bilan.inscriptionsEffacees = await rpc('pay_inscriptions_nettoyer', {}).catch(() => 0) || 0;
  return bilan;
}

// Revérifier un paiement auprès de GeniusPay et transmettre la réponse à la base (source « verification »)
async function reverifier(refExterne, referenceAttendue) {
  const p = await GP.lirePaiement(refExterne);
  if (p.referenceMa2m && p.referenceMa2m !== referenceAttendue) throw new Error('Référence MA2M différente chez GeniusPay.');
  return rpc('pay_confirmer', {
    p_reference: referenceAttendue, p_ref_externe: p.refExterne, p_statut: p.statut, p_montant: p.montant, p_devise: p.devise,
    p_env: p.environnement, p_frais: p.frais, p_net: p.net, p_source: 'verification', p_evenement: null, p_livraison: null, p_signature_ok: null
  });
}

async function etat(req, res) {
  const debut = debutRequete(req, res, true); if (!debut) return;
  const utilisateur = await verifierUtilisateur(debut.jeton);
  if (!utilisateur) { res.status(401).json({ error: 'Session expirée : reconnectez-vous.' }); return; }
  if (await limiteDebit(res, 'paiement-etat', utilisateur.id, 30)) return;
  const reference = String(debut.corps.reference || '');
  if (!REF_MA2M.test(reference)) { res.status(400).json({ error: 'Référence invalide.' }); return; }
  try {
    let e = await rpc('pay_etat', { p_user: utilisateur.id, p_reference: reference });
    if (!e) { res.status(404).json({ error: 'Paiement introuvable.' }); return; }
    if ((e.statut === 'en_attente') && e.ref_externe && GP.config().pret) {
      await reverifier(e.ref_externe, reference).catch(() => null);   // GeniusPay muet : on garde « en attente »
      e = await rpc('pay_etat', { p_user: utilisateur.id, p_reference: reference });
    }
    res.status(200).json({ statut: e.statut, montant: e.montant, mois: e.mois, moyen: e.moyen, recu: e.recu, reference: e.reference });
  } catch (err) { res.status(502).json({ error: 'Service momentanément indisponible : réessayez dans un instant.' }); }
}

async function avis(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Méthode non autorisée.' }); return; }
  const brut = await lireCorpsBrut(req);
  let corps = null;
  try { corps = JSON.parse(brut.toString('utf8')); } catch (e) { corps = req.body && typeof req.body === 'object' ? req.body : null; }
  if (!corps || typeof corps !== 'object') { res.status(400).json({ error: 'Avis illisible.' }); return; }
  const donnees = corps.data && typeof corps.data === 'object' ? corps.data : {};
  const meta = donnees.metadata && typeof donnees.metadata === 'object' ? donnees.metadata : {};
  const reference = typeof meta.ma2m_reference === 'string' ? meta.ma2m_reference.slice(0, 40) : '';
  const evenement = String(req.headers['x-webhook-event'] || corps.event || '').slice(0, 60);
  const livraison = String(req.headers['x-webhook-delivery'] || corps.id || '').slice(0, 120) || null;
  const authentique = GP.avisAuthentique(brut.length ? brut : JSON.stringify(corps), req.headers);
  if (!authentique) {
    // noté au journal (sans effet sur le paiement), puis refusé
    await rpc('pay_confirmer', { p_reference: reference, p_ref_externe: null, p_statut: String(donnees.status || ''), p_montant: null, p_devise: null,
      p_env: null, p_frais: null, p_net: null, p_source: 'webhook', p_evenement: evenement, p_livraison: livraison, p_signature_ok: false }).catch(() => {});
    res.status(401).json({ error: 'Signature invalide.' });
    return;
  }
  if (evenement === 'webhook.test' || !REF_MA2M.test(reference) || !donnees.reference) { res.status(200).json({ ok: true, ignore: true }); return; }
  try {
    // la vérité vient de GeniusPay interrogé par le serveur, pas du contenu de l'avis
    const p = await GP.lirePaiement(String(donnees.reference));
    if (p.referenceMa2m && p.referenceMa2m !== reference) { res.status(200).json({ ok: false }); return; }
    const r = await rpc('pay_confirmer', {
      p_reference: reference, p_ref_externe: p.refExterne, p_statut: p.statut, p_montant: p.montant, p_devise: p.devise,
      p_env: p.environnement, p_frais: p.frais, p_net: p.net, p_source: 'webhook', p_evenement: evenement, p_livraison: livraison, p_signature_ok: true
    });
    res.status(200).json({ ok: !!(r && r.ok) });
  } catch (e) {
    res.status(502).json({ error: 'Vérification impossible pour l’instant.' });   // GeniusPay renverra l'avis
  }
}

module.exports = async function handler(req, res) {
  const q = req.query || {};
  if (q.avis === 'geniuspay') { await avis(req, res); return; }
  const action = req.method === 'POST' ? corpsDe(req).action : null;
  if (action === 'creer') { await creer(req, res); return; }
  if (action === 'etat') { await etat(req, res); return; }
  if (action === 'talons_payer') { await talonsPayer(req, res); return; }
  if (action === 'talons_etat') { await talonsEtat(req, res); return; }
  if (action === 'inscription_etat') { await inscriptionEtat(req, res); return; }
  res.status(req.method === 'POST' ? 400 : 405).json({ error: req.method === 'POST' ? 'Action inconnue.' : 'Méthode non autorisée.' });
};
module.exports.reverifier = reverifier;
module.exports.verifierLeMatin = verifierLeMatin;
module.exports.inscriptionPreparer = inscriptionPreparer;

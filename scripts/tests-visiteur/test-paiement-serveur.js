// Paiement en ligne GeniusPay (30/11/2026, api/paiement.js + api/_geniuspay.js), SANS rien envoyer pour de vrai :
// GeniusPay et la base sont SIMULÉS. La logique de la base (doublons, montants, droits) est essayée à part, sur une
// vraie base PostgreSQL locale : scripts/essais-sql/lancer.sh.
//  - créer : le prix vient de la base (un montant envoyé par le navigateur est ignoré), lien GeniusPay, reprise sans
//    second paiement, refus de la base lisible, GeniusPay qui renvoie un autre montant → rien d'enregistré ;
//  - avis : signature (contenu brut ou réécrit comme PHP), horodatage de moins de 5 min, et la vérité vient de
//    GeniusPay interrogé par le serveur (jamais du contenu de l'avis) ; faux avis noté puis refusé ;
//  - état : un paiement « en attente » est revérifié auprès de GeniusPay.
const crypto = require('crypto');
const { Readable } = require('stream');
process.env.SUPABASE_SERVICE_ROLE_KEY = 'cle-essai';
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
const SECRET_AVIS = 'whsec_essai';
const reponse = () => { const r = { code: 200, entetes: {}, corps: null }; r.setHeader = (k, v) => { r.entetes[k] = v; }; r.status = (c) => { r.code = c; return { json: (o) => { r.corps = o; } }; }; return r; };
const requete = (corps, entetes, query, brut) => {
  const flux = Readable.from(brut !== undefined ? [Buffer.from(brut)] : []);
  return Object.assign(flux, { method: 'POST', headers: Object.assign({ host: 'mannequin.maitreakessemodelmanagement.com' }, entetes || {}), query: query || {}, body: corps });
};

// ---- monde simulé ----
let journal, geniusPay, base;
function monde() {
  journal = [];
  geniusPay = { creer: (c) => ({ success: true, data: { id: 1, reference: 'MTX-ESSAI00001', amount: c.amount, currency: 'XOF', status: 'pending', checkout_url: 'https://geniuspay.ci/checkout/MTX-ESSAI00001', environment: 'sandbox', expires_at: '2026-12-01T20:00:00Z', metadata: c.metadata } }),
    lire: (ref) => ({ success: true, data: { reference: ref, amount: 10000, currency: 'XOF', fees: 550, net_amount: 9450, status: 'completed', environment: 'sandbox', metadata: { ma2m_reference: 'MA2M-2611-ABCDEF0123' } } }) };
  base = { pay_mensualite_preparer: () => ({ reference: 'MA2M-2611-ABCDEF0123', montant: 10000, lien: null, nom: 'KONÉ AWA', telephone: '07 01 02 03 04', email: null, mois: '2026-11-01' }),
    pay_lien_enregistrer: () => null, pay_creation_echouee: () => null, pay_confirmer: () => ({ ok: true, statut: 'reussi' }),
    pay_etat: () => ({ reference: 'MA2M-2611-ABCDEF0123', statut: 'reussi', montant: 10000, mois: '2026-11-01', moyen: 'orange_money', recu: 'REC-2026-00001', ref_externe: 'MTX-ESSAI00001' }),
    limiter_soumissions_publiques_ip: () => true };
}
global.fetch = async (u, o) => {
  o = o || {}; const corps = o.body ? JSON.parse(o.body) : null;
  journal.push([u, corps, o.headers || {}]);
  const rep = (statut, j) => ({ ok: statut < 400, status: statut, json: async () => j });
  if (u.endsWith('/auth/v1/user')) return (o.headers.Authorization === 'Bearer jeton-awa') ? rep(200, { id: 'u-awa' }) : rep(401, {});
  if (u.includes('/rest/v1/journal_erreurs')) return rep(201, null);
  const m = u.match(/\/rest\/v1\/rpc\/(\w+)$/);
  if (m) { const f = base[m[1]]; if (!f) return rep(404, {}); try { return rep(200, f(corps)); } catch (e) { return rep(400, { code: 'P0001', message: e.message }); } }
  if (u === 'https://geniuspay.ci/api/v1/merchant/payments' && o.method === 'POST') return rep(201, geniusPay.creer(corps));
  const g = u.match(/^https:\/\/geniuspay\.ci\/api\/v1\/merchant\/payments\/([\w-]+)$/);
  if (g) return rep(200, geniusPay.lire(g[1]));
  throw new Error('appel inattendu ' + u);
};
const appelsRpc = (nom) => journal.filter((j) => j[0].endsWith('/rpc/' + nom)).map((j) => j[1]);
const appelsGp = () => journal.filter((j) => j[0].startsWith('https://geniuspay.ci/'));
const signer = (texte, t) => crypto.createHmac('sha256', SECRET_AVIS).update(t + '.' + texte).digest('hex');

(async () => {
  const paiement = require('../../api/_paiement.js');
  const lancer = async (req) => { const res = reponse(); await paiement(req, res); return res; };

  // 0. pas encore configuré (aucune clé GeniusPay) : rien ne part, message clair
  monde();
  let res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'orange_money' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 503 && /pas encore ouvert/.test(res.corps.error) && !appelsGp().length, 'clés absentes : « pas encore ouvert », rien n’est envoyé à GeniusPay');

  // 0 bis (01/12/2026) l'adresse /api/paiement passe par api/portail.js (offre gratuite Vercel : 12 fonctions au plus,
  // le middleware compris) : la réécriture existe dans vercel.json et le portail confie bien la demande au paiement
  { const regles = JSON.parse(require('fs').readFileSync(require('path').resolve(__dirname, '../../vercel.json'), 'utf8')).rewrites || [];
    ok(regles.some((r) => r.source === '/api/paiement' && r.destination === '/api/portail?service=paiement'), 'vercel.json : /api/paiement renvoyé vers /api/portail?service=paiement');
    const fonctions = require('fs').readdirSync(require('path').resolve(__dirname, '../../api')).filter((f) => f.endsWith('.js') && !f.startsWith('_')).length + 1;
    ok(fonctions <= 12, 'offre gratuite Vercel : ' + fonctions + ' fonctions serveur (middleware compris), 12 au plus');
    monde(); const portail = require('../../api/portail.js'); const r = reponse();
    await portail(requete({ action: 'creer', mois: '2026-11-01', moyen: 'orange_money' }, { authorization: 'Bearer jeton-awa' }, { service: 'paiement' }), r);
    ok(r.code === 503 && /pas encore ouvert/.test(r.corps.error), 'le portail confie /api/paiement au code du paiement (même réponse)'); }
  process.env.GENIUSPAY_API_KEY = 'pk_sandbox_essai'; process.env.GENIUSPAY_API_SECRET = 'sk_sandbox_essai';
  process.env.GENIUSPAY_WEBHOOK_SECRET = SECRET_AVIS; process.env.GENIUSPAY_ENV = 'sandbox';

  // 1. créer : prix de la base, montant du navigateur ignoré
  monde();
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'orange_money', montant: 5 }, { authorization: 'Bearer jeton-awa' }));
  const envoi = appelsGp()[0];
  ok(res.code === 200 && res.corps.lien === 'https://geniuspay.ci/checkout/MTX-ESSAI00001' && res.corps.reference === 'MA2M-2611-ABCDEF0123', 'créer : lien GeniusPay renvoyé');
  ok(envoi && envoi[1].amount === 10000 && envoi[1].currency === 'XOF' && envoi[1].payment_method === 'orange_money', 'GeniusPay reçoit le prix de la BASE (10 000), pas les 5 F envoyés par le navigateur');
  ok(envoi && envoi[2]['X-API-Secret'] === 'sk_sandbox_essai' && envoi[2]['X-API-Key'] === 'pk_sandbox_essai', 'clés envoyées dans les en-têtes, côté serveur seulement');
  ok(envoi && envoi[1].metadata.ma2m_reference === 'MA2M-2611-ABCDEF0123' && envoi[1].success_url === 'https://mannequin.maitreakessemodelmanagement.com/app/mes-paiements.html?paiement=MA2M-2611-ABCDEF0123'
    && /&retour=echec$/.test(envoi[1].error_url) && /mensualité de novembre 2026/.test(envoi[1].description), 'référence MA2M, adresses de retour et description « mensualité de novembre 2026 »');
  ok(envoi && envoi[1].customer && envoi[1].customer.name === 'KONÉ AWA' && envoi[1].customer.phone === '0701020304' && !('email' in envoi[1].customer), 'client : nom et téléphone (sans e-mail vide)');
  const prep = appelsRpc('pay_mensualite_preparer')[0];
  ok(prep && prep.p_user === 'u-awa' && prep.p_mois === '2026-11-01' && prep.p_moyen === 'orange_money' && prep.p_env === 'sandbox' && !('p_montant' in prep), 'base : compte vérifié par le serveur, mois, moyen, mode test — aucun montant');
  ok(appelsRpc('pay_lien_enregistrer')[0] && appelsRpc('pay_lien_enregistrer')[0].p_ref_externe === 'MTX-ESSAI00001', 'lien et référence GeniusPay enregistrés');

  // 2. reprise : la base redonne le lien, GeniusPay n'est pas rappelé
  monde(); base.pay_mensualite_preparer = () => ({ reference: 'MA2M-2611-ABCDEF0123', montant: 10000, lien: 'https://geniuspay.ci/checkout/MTX-ESSAI00001', reprise: true });
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'orange_money' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 200 && res.corps.reprise === true && !appelsGp().length, 'reprise (double clic, retour plus tard) : même lien, aucun second paiement');

  // 3. refus de la base : phrase lisible
  monde(); base.pay_mensualite_preparer = () => { throw new Error('Ce mois est déjà payé ou en cours de vérification.'); };
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'wave' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 400 && /déjà payé/.test(res.corps.error) && !appelsGp().length, 'mois déjà payé : refus lisible, GeniusPay pas appelé');

  // 4. GeniusPay renvoie un autre montant : rien d'enregistré, tentative close
  monde(); geniusPay.creer = (c) => ({ success: true, data: { reference: 'MTX-ESSAI00002', amount: 100, currency: 'XOF', checkout_url: 'https://geniuspay.ci/checkout/MTX-ESSAI00002', environment: 'sandbox' } });
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'wave' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 502 && !appelsRpc('pay_lien_enregistrer').length && /montant 100/.test(appelsRpc('pay_creation_echouee')[0].p_motif), 'GeniusPay annonce 100 F au lieu de 10 000 : lien refusé, tentative close');
  monde(); geniusPay.creer = () => ({ success: true, data: { reference: 'MTX-ESSAI00003', amount: 10000, checkout_url: 'https://geniuspay.ci/checkout/MTX-ESSAI00003', environment: 'live' } });
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'wave' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 502 && !appelsRpc('pay_lien_enregistrer').length, 'paiement « réel » créé en mode test : refusé');
  monde(); geniusPay.creer = () => ({ success: false, message: 'Erreur interne' });
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'wave' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 502 && /payez par Wave/.test(res.corps.error) && appelsRpc('pay_creation_echouee').length === 1, 'GeniusPay en panne : message « réessayez ou payez par Wave »');

  // 5. sans connexion, demande incomplète, moyen non prévu
  monde();
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'wave' }, {}));
  ok(res.code === 401 && !appelsRpc('pay_mensualite_preparer').length, 'sans connexion : refusé');
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'wave' }, { authorization: 'Bearer faux' }));
  ok(res.code === 401, 'jeton invalide : refusé');
  res = await lancer(requete({ action: 'creer', mois: 'novembre', moyen: 'wave' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 400, 'mois mal écrit : refusé');
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'virement' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 400 && !appelsRpc('pay_mensualite_preparer').length, 'virement : pas de paiement en ligne');
  monde(); base.limiter_soumissions_publiques_ip = () => false;
  res = await lancer(requete({ action: 'creer', mois: '2026-11-01', moyen: 'wave' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 429 && !appelsGp().length, 'trop de clics en une minute : 429, rien n’est créé');

  // 6. avis GeniusPay
  const maintenant = Math.floor(Date.now() / 1000);
  const avisCorps = { id: '550e8400-e29b-41d4-a716-446655440000', event: 'payment.success', timestamp: maintenant,
    data: { reference: 'MTX-ESSAI00001', amount: 1, currency: 'XOF', status: 'completed', provider: 'orange', customer_name: 'Koné Awa', metadata: { ma2m_reference: 'MA2M-2611-ABCDEF0123', note: 'https://exemple/é' } }, environment: 'sandbox' };
  const brut = JSON.stringify(avisCorps);
  monde();
  res = await lancer(requete(undefined, { 'x-webhook-signature': signer(brut, maintenant), 'x-webhook-timestamp': String(maintenant), 'x-webhook-event': 'payment.success', 'x-webhook-delivery': 'liv-1' }, { avis: 'geniuspay' }, brut));
  let conf = appelsRpc('pay_confirmer')[0];
  ok(res.code === 200 && res.corps.ok === true, 'avis authentique : accepté');
  ok(appelsGp().length === 1 && appelsGp()[0][0].endsWith('/payments/MTX-ESSAI00001'), 'le serveur redemande le paiement à GeniusPay');
  ok(conf && conf.p_montant === 10000 && conf.p_statut === 'completed' && conf.p_env === 'sandbox' && conf.p_frais === 550 && conf.p_signature_ok === true && conf.p_livraison === 'liv-1' && conf.p_reference === 'MA2M-2611-ABCDEF0123',
    'la base reçoit le montant LU chez GeniusPay (10 000), pas celui écrit dans l’avis (1 F)');
  // signature calculée comme PHP (json_encode : « \/ » et é) : acceptée aussi
  monde();
  const t2 = maintenant;
  const signaturePhp = crypto.createHmac('sha256', SECRET_AVIS).update(t2 + '.' + brut.replace(/\//g, '\\/').replace(/é/g, '\\u00e9')).digest('hex');
  res = await lancer(requete(undefined, { 'x-webhook-signature': signaturePhp, 'x-webhook-timestamp': String(t2) }, { avis: 'geniuspay' }, brut));
  ok(res.code === 200 && appelsRpc('pay_confirmer').length === 1 && appelsRpc('pay_confirmer')[0].p_livraison === avisCorps.id, 'signature « façon PHP » acceptée ; sans en-tête de livraison, l’identifiant de l’avis sert');
  // faux avis
  monde();
  res = await lancer(requete(undefined, { 'x-webhook-signature': signer(brut, maintenant).replace(/^./, (c) => (c === 'a' ? 'b' : 'a')), 'x-webhook-timestamp': String(maintenant) }, { avis: 'geniuspay' }, brut));
  conf = appelsRpc('pay_confirmer')[0];
  ok(res.code === 401 && !appelsGp().length && conf && conf.p_signature_ok === false && conf.p_montant === null, 'faux avis : refusé (401), noté au journal sans effet, GeniusPay pas interrogé');
  monde();
  res = await lancer(requete(undefined, { 'x-webhook-signature': signer(brut, maintenant - 600), 'x-webhook-timestamp': String(maintenant - 600) }, { avis: 'geniuspay' }, brut));
  ok(res.code === 401 && !appelsGp().length, 'avis de plus de 5 minutes (rejoué) : refusé');
  monde();
  res = await lancer(requete(undefined, { 'x-webhook-timestamp': String(maintenant) }, { avis: 'geniuspay' }, brut));
  ok(res.code === 401, 'avis sans signature : refusé');
  monde(); delete process.env.GENIUSPAY_WEBHOOK_SECRET;
  res = await lancer(requete(undefined, { 'x-webhook-signature': signer(brut, maintenant), 'x-webhook-timestamp': String(maintenant) }, { avis: 'geniuspay' }, brut));
  ok(res.code === 401 && !appelsGp().length, 'secret des avis pas encore configuré : tout avis refusé');
  process.env.GENIUSPAY_WEBHOOK_SECRET = SECRET_AVIS;
  // GeniusPay dit qu'il s'agit d'un autre paiement MA2M que celui de l'avis
  monde(); geniusPay.lire = (ref) => ({ success: true, data: { reference: ref, amount: 10000, currency: 'XOF', status: 'completed', environment: 'sandbox', metadata: { ma2m_reference: 'MA2M-2611-0000000000' } } });
  res = await lancer(requete(undefined, { 'x-webhook-signature': signer(brut, maintenant), 'x-webhook-timestamp': String(maintenant) }, { avis: 'geniuspay' }, brut));
  ok(res.code === 200 && !appelsRpc('pay_confirmer').length, 'avis dont le paiement GeniusPay appartient à une autre référence : rien de validé');
  // GeniusPay injoignable : 502, il renverra l'avis
  monde(); geniusPay.lire = () => ({ success: false });
  res = await lancer(requete(undefined, { 'x-webhook-signature': signer(brut, maintenant), 'x-webhook-timestamp': String(maintenant) }, { avis: 'geniuspay' }, brut));
  ok(res.code === 502 && !appelsRpc('pay_confirmer').length, 'vérification impossible : 502 (GeniusPay renverra l’avis), rien de validé');
  // avis de test du tableau de bord GeniusPay
  monde();
  const test = JSON.stringify({ event: 'webhook.test', data: {} });
  res = await lancer(requete(undefined, { 'x-webhook-signature': signer(test, maintenant), 'x-webhook-timestamp': String(maintenant), 'x-webhook-event': 'webhook.test' }, { avis: 'geniuspay' }, test));
  ok(res.code === 200 && res.corps.ignore && !appelsGp().length, 'bouton « Tester un webhook » de GeniusPay : répond OK');

  // 7. état (page de retour)
  monde(); let etape = 0;
  base.pay_etat = () => (etape++ === 0 ? { reference: 'MA2M-2611-ABCDEF0123', statut: 'en_attente', ref_externe: 'MTX-ESSAI00001', montant: 10000 }
    : { reference: 'MA2M-2611-ABCDEF0123', statut: 'reussi', recu: 'REC-2026-00001', montant: 10000, mois: '2026-11-01', moyen: 'orange_money', ref_externe: 'MTX-ESSAI00001' });
  res = await lancer(requete({ action: 'etat', reference: 'MA2M-2611-ABCDEF0123' }, { authorization: 'Bearer jeton-awa' }));
  conf = appelsRpc('pay_confirmer')[0];
  ok(res.code === 200 && res.corps.statut === 'reussi' && res.corps.recu === 'REC-2026-00001' && !('ref_externe' in res.corps), 'retour sur le site : en attente → revérifié auprès de GeniusPay → payé, numéro du reçu');
  ok(conf && conf.p_source === 'verification' && conf.p_montant === 10000, 'revérification : montant lu chez GeniusPay');
  monde(); base.pay_etat = () => null;
  res = await lancer(requete({ action: 'etat', reference: 'MA2M-2611-ABCDEF0123' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 404, 'paiement d’une autre personne : introuvable');
  res = await lancer(requete({ action: 'etat', reference: "x' or 1=1" }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 400, 'référence trafiquée : refusée');

  // 8. divers
  monde();
  res = await lancer(Object.assign(requete({ action: 'creer' }), { method: 'GET' }));
  ok(res.code === 405, 'GET : refusé');
  res = await lancer(requete({ action: 'payer-gratuitement' }, { authorization: 'Bearer jeton-awa' }));
  ok(res.code === 400, 'action inconnue : refusée');
  // ---- (01/12/2026) cours de talons : sans compte, le prix vient de la base, la personne choisit son moyen chez GeniusPay ----
  const UUID_T = '00000000-0000-0000-0000-0000000e0002';
  const talons = () => { base.pay_talons_abandonner = () => true; base.pay_talons_preparer = (c) => { base.dernierePrep = c; return { reference: 'MA2M-2612-ABCDEF0456', montant: 30000, lien: null, reprise: false, nom: 'Koné Awa', telephone: '07 01 02 03 04', formule: 'groupe', nb_seances: 4, nb_mois: 1 }; }; };
  monde(); talons();
  res = await lancer(requete({ action: 'talons_payer', inscription: UUID_T, langue: 'fr', montant: 5 }, { host: 'www.maitreakessemodelmanagement.com' }));
  let envoiT = appelsGp()[0];
  ok(res.code === 200 && res.corps.lien === 'https://geniuspay.ci/checkout/MTX-ESSAI00001' && res.corps.reference === 'MA2M-2612-ABCDEF0456', 'talons : lien GeniusPay renvoyé, sans compte');
  ok(base.dernierePrep && base.dernierePrep.p_inscription === UUID_T && base.dernierePrep.p_jeton === null && base.dernierePrep.p_reference === null && base.dernierePrep.p_env === 'sandbox', 'talons : la base retrouve l’inscription par son identifiant');
  ok(envoiT && envoiT[1].amount === 30000 && !('payment_method' in envoiT[1]) && envoiT[1].metadata.ma2m_reference === 'MA2M-2612-ABCDEF0456', 'talons : prix de la BASE (30 000, pas les 5 F du navigateur), aucun moyen imposé (choix sur la page GeniusPay)');
  ok(envoiT && envoiT[1].success_url === 'https://www.maitreakessemodelmanagement.com/cours-talons.html?paiement=MA2M-2612-ABCDEF0456' && /&retour=echec$/.test(envoiT[1].error_url) && /Atelier Talons/.test(envoiT[1].description), 'talons : retour sur la page des cours de talons du site');
  ok(appelsRpc('pay_lien_enregistrer')[0] && appelsRpc('pay_lien_enregistrer')[0].p_ref_externe === 'MTX-ESSAI00001', 'talons : lien enregistré');
  monde(); talons();
  res = await lancer(requete({ action: 'talons_payer', jeton: 'b'.repeat(36), langue: 'en' }, { host: 'www.maitreakessemodelmanagement.com' }));
  envoiT = appelsGp()[0];
  ok(res.code === 200 && base.dernierePrep.p_jeton === 'b'.repeat(36) && base.dernierePrep.p_inscription === null && /\/en\/cours-talons\.html\?paiement=/.test(envoiT[1].success_url), 'talons : lien personnel (jeton), retour sur la page anglaise');
  monde(); talons();
  res = await lancer(requete({ action: 'talons_payer', inscription: 'pas-un-uuid' }));
  ok(res.code === 400 && !appelsGp().length, 'talons : demande invalide refusée, rien chez GeniusPay');
  monde(); talons(); base.pay_talons_preparer = () => { throw new Error('Cette inscription est déjà payée. Merci !'); };
  res = await lancer(requete({ action: 'talons_payer', jeton: 'b'.repeat(36) }));
  ok(res.code === 400 && /déjà payée/.test(res.corps.error) && !appelsGp().length, 'talons : inscription déjà payée → phrase de la base, aucun paiement');
  monde(); talons(); geniusPay.creer = () => ({ success: false, message: 'panne' });
  res = await lancer(requete({ action: 'talons_payer', inscription: UUID_T }));
  ok(res.code === 502 && res.corps.reference === 'MA2M-2612-ABCDEF0456' && appelsRpc('pay_creation_echouee').length === 1, 'talons : GeniusPay en panne → le dossier passe « plus tard » (pay_creation_echouee), « Réessayer » possible');
  monde(); talons(); base.pay_talons_etat = () => ({ reference: 'MA2M-2612-ABCDEF0456', statut: 'reussi', montant: 30000, inscrite: true, ref_externe: 'MTX-ESSAI00001' });
  res = await lancer(requete({ action: 'talons_etat', reference: 'MA2M-2612-ABCDEF0456' }));
  ok(res.code === 200 && res.corps.statut === 'reussi' && res.corps.inscrite === true && !('nom' in res.corps), 'talons : état « réussi », rien de personnel renvoyé');
  let lectures = 0; monde(); talons(); base.pay_talons_etat = () => ({ reference: 'MA2M-2612-ABCDEF0456', statut: ++lectures < 2 ? 'en_attente' : 'reussi', montant: 30000, inscrite: lectures >= 2, ref_externe: 'MTX-ESSAI00001' });
  geniusPay.lire = (ref) => ({ success: true, data: { reference: ref, amount: 30000, currency: 'XOF', status: 'completed', environment: 'sandbox', metadata: { ma2m_reference: 'MA2M-2612-ABCDEF0456' } } });
  res = await lancer(requete({ action: 'talons_etat', reference: 'MA2M-2612-ABCDEF0456' }));
  ok(res.code === 200 && res.corps.statut === 'reussi' && appelsRpc('pay_confirmer')[0] && appelsRpc('pay_confirmer')[0].p_source === 'verification', 'talons : en attente → le serveur revérifie lui-même auprès de GeniusPay');
  monde(); talons();
  res = await lancer(requete({ action: 'talons_etat', reference: 'pas-une-ref' }));
  ok(res.code === 400, 'talons : référence invalide refusée');
  // le matin : paiements en attente revérifiés, dossiers abandonnés rendus visibles
  monde(); base.pay_a_verifier = () => [{ reference: 'MA2M-2612-ABCDEF0456', ref_externe: 'MTX-ESSAI00001', environnement: 'sandbox' }, { reference: 'MA2M-2612-ABCDEF0789', ref_externe: 'MTX-AUTRE', environnement: 'live' }];
  base.pay_talons_nettoyer = () => 2;
  geniusPay.lire = (ref) => ({ success: true, data: { reference: ref, amount: 30000, currency: 'XOF', status: 'completed', environment: 'sandbox', metadata: { ma2m_reference: 'MA2M-2612-ABCDEF0456' } } });
  const bilan = await paiement.verifierLeMatin();
  ok(bilan.verifies === 1 && bilan.abandonnes === 2 && appelsRpc('pay_confirmer').length === 1, 'le matin : 1 paiement revérifié (l’autre environnement laissé), 2 dossiers abandonnés rendus visibles');
  delete process.env.GENIUSPAY_API_KEY;
  monde(); talons();
  res = await lancer(requete({ action: 'talons_payer', inscription: UUID_T }));
  ok(res.code === 503 && res.corps.ferme === true && !appelsGp().length && appelsRpc('pay_talons_abandonner')[0] && appelsRpc('pay_talons_abandonner')[0].p_inscription === UUID_T,
    'talons : clés absentes → « pas encore ouvert », rien chez GeniusPay, le dossier est rendu visible à l’agence aussitôt');
  monde(); base.pay_talons_nettoyer = () => 1;
  const sansCles = await paiement.verifierLeMatin();
  ok(sansCles.verifies === 0 && sansCles.abandonnes === 1 && !appelsGp().length, 'le matin, clés absentes : rien chez GeniusPay, mais les dossiers abandonnés sont rendus visibles');
  process.env.GENIUSPAY_API_KEY = 'pk_sandbox_essai';

  // ---- (01/12/2026) inscription d'une nouvelle mannequin : par api/code-protege.js (protections du code), rien avant le paiement ----
  const codeProtege = require('../../api/code-protege.js');
  const inscription = () => { Object.assign(base, { connexion_verifier_blocage: () => [], connexion_enregistrer_succes: () => null,
    connexion_enregistrer_echec: () => { base.echecs = (base.echecs || 0) + 1; return [{ bloque: false, essais_restants: 2 }]; },
    pay_inscription_preparer: (c) => { base.prepInsc = c; return { reference: 'MA2M-2612-ABCDEF0888', montant: 25000, lien: null, nom: 'TRAORÉ BINTOU', telephone: '0909090909' }; } }); };
  const demanderInsc = async (corps, entetes) => { const r = reponse(); await codeProtege(requete(Object.assign({ type: 'inscription-payer-en-ligne', code: 'MA2M-ADULTE', naissance: '2001-03-04', tel4: '0909',
    infos: { full_name: 'Traoré Bintou', telephone: '0909090909', reglement: 'accepte', moyen: 'wave', numero_payeur: '0101' }, page: 'site', montant: 5 }, corps), entetes), r); return r; };
  monde(); inscription();
  res = await demanderInsc({}, { host: 'www.maitreakessemodelmanagement.com' });
  let envoiI = appelsGp()[0];
  ok(res.code === 200 && res.corps.lien === 'https://geniuspay.ci/checkout/MTX-ESSAI00001' && res.corps.reference === 'MA2M-2612-ABCDEF0888', 'inscription : lien GeniusPay renvoyé par le serveur du code');
  ok(base.prepInsc && base.prepInsc.p_code === 'MA2M-ADULTE' && base.prepInsc.p_naissance === '2001-03-04' && base.prepInsc.p_infos.tel4 === '0909' && !('moyen' in base.prepInsc.p_infos) && !('numero_payeur' in base.prepInsc.p_infos),
    'inscription : la base reçoit code, date, 4 chiffres et informations (sans moyen ni numéro)');
  ok(envoiI && envoiI[1].amount === 25000 && !('payment_method' in envoiI[1]) && envoiI[1].success_url === 'https://www.maitreakessemodelmanagement.com/inscription-mannequin.html?paiement=MA2M-2612-ABCDEF0888',
    'inscription : prix de la BASE (25 000, pas les 5 F envoyés), aucun moyen imposé, retour sur la page d’inscription du site');
  monde(); inscription();
  res = await demanderInsc({ page: 'app' }, { host: 'mannequin.maitreakessemodelmanagement.com' });
  ok(res.code === 200 && appelsGp()[0][1].success_url === 'https://mannequin.maitreakessemodelmanagement.com/app/inscription-mannequin.html?paiement=MA2M-2612-ABCDEF0888', 'inscription depuis l’application : retour dans l’application');
  monde(); inscription(); base.pay_inscription_preparer = () => { throw new Error('code_invalide_ou_deja_utilise'); };
  res = await demanderInsc({});
  ok(res.code === 401 && res.corps.error === 'refuse' && base.echecs === 1 && !appelsGp().length, 'inscription : mauvais code → refusé ET compté comme essai raté (protection contre les essais au hasard)');
  monde(); inscription(); base.pay_inscription_preparer = () => { throw new Error('Le règlement doit être accepté.'); };
  res = await demanderInsc({});
  ok(res.code === 400 && res.corps.error === 'dossier' && /règlement/.test(res.corps.message) && !base.echecs, 'inscription : dossier incomplet → message, pas compté comme essai raté');
  monde(); inscription(); geniusPay.creer = () => ({ success: false, message: 'panne' });
  res = await demanderInsc({});
  ok(res.code === 502 && appelsRpc('pay_creation_echouee').length === 1, 'inscription : GeniusPay en panne → tentative close, message « ne répond pas »');
  monde(); base.pay_inscription_etat = () => ({ reference: 'MA2M-2612-ABCDEF0888', statut: 'reussi', montant: 25000, inscrite: true, ref_externe: 'MTX-ESSAI00001' });
  res = await lancer(requete({ action: 'inscription_etat', reference: 'MA2M-2612-ABCDEF0888' }));
  ok(res.code === 200 && res.corps.statut === 'reussi' && res.corps.inscrite === true && !('nom' in res.corps), 'inscription : état « réussi », rien de personnel renvoyé');
  delete process.env.GENIUSPAY_API_KEY;
  monde(); inscription();
  res = await demanderInsc({});
  ok(res.code === 503 && res.corps.error === 'ferme' && !base.prepInsc && !appelsGp().length, 'inscription : clés absentes → « pas encore ouvert », rien n’est préparé');
  process.env.GENIUSPAY_API_KEY = 'pk_sandbox_essai';

  const wa = require('../../api/whatsapp-webhook.js');
  ok(typeof wa === 'function', 'webhook WhatsApp : se charge toujours (lecture brute désormais partagée)');

  console.log(ko ? '\n❌ ' + ko + ' échec(s)' : '\nTout est bon.');
  process.exit(ko ? 1 : 0);
})();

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
  const wa = require('../../api/whatsapp-webhook.js');
  ok(typeof wa === 'function', 'webhook WhatsApp : se charge toujours (lecture brute désormais partagée)');

  console.log(ko ? '\n❌ ' + ko + ' échec(s)' : '\nTout est bon.');
  process.exit(ko ? 1 : 0);
})();

// Prestataire de paiement GeniusPay (30/11/2026, MA2M Payment System — PLAN-PAIEMENTS-GENIUSPAY.md).
// TOUT ce qui est propre à GeniusPay est ici, et seulement ici : changer de prestataire un jour = écrire un autre
// fichier avec les mêmes trois fonctions (creerPaiement, lirePaiement, avisAuthentique), sans toucher aux tables
// ni aux écrans. Nom en « _ » : pas une fonction Vercel (limite de 12 sur l'offre gratuite).
//
// Uniquement ce que la documentation officielle décrit (https://geniuspay.ci/docs/api, lue le 30/11/2026) :
//  - adresse : https://geniuspay.ci/api/v1/merchant ; en-têtes X-API-Key (clé publique) et X-API-Secret (clé secrète) ;
//  - POST /payments { amount (XOF, min 200), currency, payment_method?, description, customer, success_url,
//    error_url, metadata } → data.reference (« MTX-… »), data.checkout_url / payment_url, data.expires_at (24 h) ;
//  - GET /payments/{reference} → data.status (pending, processing, completed, failed, cancelled, refunded, expired),
//    amount, currency, fees, net_amount, environment (« sandbox » / « live »), metadata ;
//  - avis (webhook) : en-têtes X-Webhook-Signature = HMAC-SHA256(timestamp + "." + contenu, secret whsec_…),
//    X-Webhook-Timestamp (refusé au-delà de 5 min), X-Webhook-Event, X-Webhook-Delivery (facultatif).
// Clés : variables Vercel GENIUSPAY_API_KEY, GENIUSPAY_API_SECRET, GENIUSPAY_WEBHOOK_SECRET, GENIUSPAY_ENV
// (« sandbox » ou « live ») — jamais dans le code, jamais envoyées au navigateur.
const crypto = require('crypto');

const ADRESSE = 'https://geniuspay.ci/api/v1/merchant';
const DELAI_AVIS_S = 300;

function config() {
  const env = process.env.GENIUSPAY_ENV === 'live' ? 'live' : 'sandbox';
  const cle = process.env.GENIUSPAY_API_KEY, secret = process.env.GENIUSPAY_API_SECRET;
  return { env, pret: !!(cle && secret), cle, secret, secretAvis: process.env.GENIUSPAY_WEBHOOK_SECRET || '' };
}

// Moyen choisi sur la tuile du site → paramètre « payment_method » de GeniusPay (tableau « Codes de paiement » de la
// documentation : wave, orange_money, mtn_money, moov_money, card…)
const METHODES = { wave: 'wave', orange_money: 'orange_money', mtn_money: 'mtn_money', moov_money: 'moov_money', carte: 'card' };

async function appeler(chemin, options) {
  const c = config();
  const rep = await fetch(ADRESSE + chemin, Object.assign({}, options, {
    headers: { 'X-API-Key': c.cle, 'X-API-Secret': c.secret, 'Content-Type': 'application/json', Accept: 'application/json' },
    signal: AbortSignal.timeout(15000)
  }));
  const corps = await rep.json().catch(() => ({}));
  if (!rep.ok || !corps || corps.success === false || !corps.data) {
    const e = new Error('GeniusPay ' + rep.status + ' : ' + String((corps && (corps.message || corps.error || corps.detail)) || 'réponse inattendue').slice(0, 160));
    e.statut = rep.status;
    throw e;
  }
  return corps.data;
}

// Paiement lu chez GeniusPay, en forme commune (rien d'autre n'est gardé : ni numéro de carte, ni code)
function enFormeCommune(d) {
  return {
    refExterne: String(d.reference || ''),
    statut: String(d.status || ''),
    montant: Number(d.amount),
    devise: String(d.currency || 'XOF').toUpperCase(),
    frais: d.fees == null ? null : Number(d.fees),
    net: d.net_amount == null ? null : Number(d.net_amount),
    environnement: d.environment === 'live' ? 'live' : (d.environment === 'sandbox' ? 'sandbox' : null),
    referenceMa2m: d.metadata && typeof d.metadata.ma2m_reference === 'string' ? d.metadata.ma2m_reference : null,
    lien: d.checkout_url || d.payment_url || null,
    expire: d.expires_at || null
  };
}

// Créer le paiement chez GeniusPay ; client : { nom, telephone, email } (facultatifs) ; retours : adresses https
async function creerPaiement({ reference, montant, moyen, description, client, retourSucces, retourEchec }) {
  const corps = {
    amount: montant, currency: 'XOF', description: String(description || '').slice(0, 500),
    success_url: retourSucces, error_url: retourEchec,
    metadata: { ma2m_reference: reference }
  };
  if (METHODES[moyen]) corps.payment_method = METHODES[moyen];
  const c = {};
  if (client && client.nom) c.name = String(client.nom).slice(0, 120);
  if (client && client.telephone) c.phone = String(client.telephone).replace(/[^\d+]/g, '').slice(0, 20);
  if (client && client.email) c.email = String(client.email).slice(0, 160);
  if (Object.keys(c).length) { c.country = 'CI'; corps.customer = c; }
  const p = enFormeCommune(await appeler('/payments', { method: 'POST', body: JSON.stringify(corps) }));
  if (!p.refExterne || !p.lien || !/^https:\/\//.test(p.lien)) throw new Error('GeniusPay : lien de paiement absent.');
  return p;
}

async function lirePaiement(refExterne) {
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(String(refExterne || ''))) throw new Error('Référence GeniusPay invalide.');
  return enFormeCommune(await appeler('/payments/' + encodeURIComponent(refExterne), { method: 'GET' }));
}

// JSON réécrit comme le fait PHP (json_encode) : « / » → « \/ » et lettres accentuées → \uXXXX. L'exemple officiel
// signe json_encode($payload) ; le guide des SDK signe le contenu brut : les deux sont acceptés.
function jsonPhp(objet) {
  return JSON.stringify(objet).replace(/\//g, '\\/').replace(/[\u007f-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}
function egal(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}
// Avis authentique ? (signature avec le secret whsec_ et horodatage de moins de 5 minutes) ; brut : Buffer reçu
function avisAuthentique(brut, entetes, maintenantS) {
  const secret = config().secretAvis;
  const signature = String(entetes['x-webhook-signature'] || '').replace(/^sha256=/, '').toLowerCase();
  const horodatage = String(entetes['x-webhook-timestamp'] || '');
  if (!secret || !signature || !/^\d{9,11}$/.test(horodatage)) return false;
  if (Math.abs((maintenantS || Math.floor(Date.now() / 1000)) - Number(horodatage)) > DELAI_AVIS_S) return false;
  const signer = (texte) => crypto.createHmac('sha256', secret).update(horodatage + '.' + texte).digest('hex');
  const texte = Buffer.isBuffer(brut) ? brut.toString('utf8') : String(brut || '');
  if (egal(signer(texte), signature)) return true;
  try { return egal(signer(jsonPhp(JSON.parse(texte))), signature); } catch (e) { return false; }
}

module.exports = { config, creerPaiement, lirePaiement, avisAuthentique, jsonPhp, METHODES };

// Contrôle en lecture seule. Les valeurs doivent être injectées par un coffre de secrets.
const token = process.env.WHATSAPP_ASSISTANT_ACCESS_TOKEN;
const compte = process.env.WHATSAPP_ASSISTANT_WABA_ID || '1408354257517667';
const numero = process.env.WHATSAPP_ASSISTANT_PHONE_NUMBER_ID || '1476896322163373';
const version = process.env.WHATSAPP_ASSISTANT_GRAPH_VERSION || 'v25.0';

async function consulter(chemin) {
  const r = await fetch('https://graph.facebook.com/' + version + '/' + chemin, {
    headers: { Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(10000)
  });
  const data = await r.json();
  if (!r.ok) throw new Error('Meta HTTP ' + r.status + ' / code ' + (Number(data.error?.code) || 0));
  return data;
}

(async () => {
  if (!token) throw new Error('Jeton absent dans l’environnement de test.');
  if (!/^\d+$/.test(compte) || !/^\d+$/.test(numero) || !/^v\d+\.\d+$/.test(version)) {
    throw new Error('Identifiants ou version non valides.');
  }
  const waba = await consulter(compte + '?fields=id');
  if (waba.id !== compte) throw new Error('Compte WhatsApp inattendu.');
  let apres;
  const curseurs = new Set();
  do {
    const page = await consulter(compte + '/phone_numbers?fields=id,display_phone_number,verified_name&limit=100'
      + (apres ? '&after=' + encodeURIComponent(apres) : ''));
    const telephone = page.data?.find(p => p.id === numero);
    if (telephone) {
      console.log('Compte et numéro accessibles dans Meta.', {
        nom: telephone.verified_name, numero: telephone.display_phone_number
      });
      return;
    }
    apres = page.paging?.next && page.paging?.cursors?.after;
    if (apres && curseurs.has(apres)) break;
    curseurs.add(apres);
  } while (apres);
  throw new Error('Le numéro attendu ne figure pas dans ce compte.');
})().catch(e => {
  console.error(e instanceof Error && /^(?:Meta HTTP|Jeton absent|Identifiants|Compte WhatsApp|Le numéro)/.test(e.message)
    ? e.message : 'Impossible de joindre Meta.');
  process.exitCode = 1;
});

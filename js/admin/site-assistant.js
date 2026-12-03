(function () {
  'use strict';
  const P = window.Portail;
  if (!P || !P.espaces.site) return;
  const rubrique = 'b2-assistant';
  const adresse = '#/site/' + rubrique;
  const pas = 25;
  const E = P.esc;

  function coordonnees(valeur) {
    try {
      const contact = JSON.parse(valeur);
      return { nom: typeof contact?.nom === 'string' ? contact.nom : '',
        numero: typeof contact?.whatsapp === 'string' ? numeroWhatsApp(contact.whatsapp) : '' };
    } catch (_) {
      return { nom: '', numero: /^[+0-9 .()-]+$/.test(valeur || '') ? numeroWhatsApp(valeur) : '' };
    }
  }

  function lienWa(numero) {
    return /^[1-9]\d{7,14}$/.test(numero) && (!numero.startsWith('225') || /^225\d{10}$/.test(numero))
      ? '<a class="btn btn--principal" target="_blank" rel="noopener noreferrer" href="https://wa.me/' + numero + '">WhatsApp +' + numero + '</a>'
      : '';
  }

  function boutonSupprimer(session, message = '') {
    if (P.moi?.role !== 'principal') return '';
    return ' <button type="button" class="btn" data-action="assistant-supprimer" data-session="' +
      E(session) + '" data-message="' + E(message) + '">' +
      (message ? 'Supprimer ce message' : 'Supprimer la discussion') + '</button>';
  }

  P.actions['assistant-supprimer'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    const id = el.dataset.message || null;
    const texte = id ? 'Supprimer définitivement ce message ?'
      : 'Supprimer définitivement toute la discussion et les coordonnées de rappel associées ?';
    if (!confirm(texte)) return;
    el.disabled = true;
    try {
      const nombre = await P.bd(sb.rpc('assistant_supprimer', { p_session: el.dataset.session, p_message: id }));
      P.message(nombre ? (id ? 'Message supprimé.' : 'Discussion supprimée.') : 'Cet élément n’existe plus.');
      if (!id && location.hash !== adresse) location.hash = adresse;
      else await P.afficher();
    } catch (erreur) {
      el.disabled = false;
      P.message('Suppression impossible : ' + P.erreurTexte(erreur));
    }
  };

  async function liste(debut) {
    const sessions = await P.bd(sb.rpc('assistant_sessions', { p_offset: debut }));
    const cartes = sessions.map((session) => {
      const contact = coordonnees(session.contact_client);
      return '<article class="carte"><h2>' + E(contact.nom || 'Visiteur sans nom') + '</h2><p class="doux">' +
        E(P.dateEtHeure(session.derniere_activite)) + ' · ' + E(session.messages) + ' message(s)</p>' +
        '<a class="btn" href="' + adresse + '/session-' + E(encodeURIComponent(session.session_id)) + '">Lire la discussion</a> ' +
        lienWa(contact.numero) + boutonSupprimer(session.session_id) + '</article>';
    }).join('');
    return P.entete('Assistant MA2M') +
      (cartes || '<div class="carte vide">Aucune discussion enregistrée sur cette page.</div>') +
      '<nav aria-label="Pages de discussions">' +
      (debut ? '<a class="btn" href="' + adresse + '/page-' + (debut - pas) + '">Page précédente</a> ' : '') +
      (sessions.length === pas ? '<a class="btn" href="' + adresse + '/page-' + (debut + pas) + '">Page suivante</a>' : '') + '</nav>';
  }

  async function discussion(session, debut) {
    const [messages, rappels] = await Promise.all([
      P.bd(sb.from('assistant_conversations').select('id,role,contenu,cree_le').eq('session_id', session)
        .order('cree_le').order('id').range(debut, debut + 99)),
      P.bd(sb.from('assistant_escalades').select('contact_client').eq('session_id', session)
        .not('contact_client', 'is', null).order('cree_le', { ascending: false }).order('id', { ascending: false }).limit(1))
    ]);
    const contact = coordonnees(rappels[0]?.contact_client);
    const lien = adresse + '/session-' + E(encodeURIComponent(session));
    return P.entete(contact.nom || 'Discussion de l’assistant') +
      '<p><a class="btn" href="' + adresse + '">← Toutes les discussions</a> ' + lienWa(contact.numero) + boutonSupprimer(session) + '</p>' +
      (messages.map((message) => '<article class="carte"><h2>' + (message.role === 'user' ? E(contact.nom || 'Visiteur') : 'Assistant MA2M') +
        '</h2><p class="doux">' + E(P.dateEtHeure(message.cree_le)) + '</p><p>' + E(message.contenu).replace(/\n/g, '<br>') + '</p>' + boutonSupprimer(session, message.id) + '</article>').join('')
        || '<div class="carte vide">Aucun message sur cette page.</div>') +
      '<nav aria-label="Pages de messages">' +
      (debut ? '<a class="btn" href="' + lien + '/page-' + (debut - 100) + '">Messages précédents</a> ' : '') +
      (messages.length === 100 ? '<a class="btn" href="' + lien + '/page-' + (debut + 100) + '">Messages suivants</a>' : '') + '</nav>';
  }

  P.espaces.site.pages[rubrique] = async (args = []) => {
    const [premier, second] = args;
    try {
      const session = /^session-([a-zA-Z0-9_-]{1,120})$/.exec(premier || '')?.[1];
      const debut = Number(/^page-(\d{1,7})$/.exec((session ? second : premier) || '')?.[1] || 0);
      return session ? await discussion(session, debut) : await liste(debut);
    } catch (_) {
      return P.entete('Assistant MA2M') + '<div class="carte vide">Impossible de charger les échanges. Vérifiez que l’accès aux conversations est activé.</div>';
    }
  };
})();

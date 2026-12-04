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

  const sessionWhatsApp = (session) => /^wa_[a-f0-9]{64}$/.test(session);

  P.actions['assistant-whatsapp-reprise'] = async (el) => {
    if (P.moi?.role !== 'principal' || !sessionWhatsApp(el.dataset.session)) return;
    const pause = el.dataset.pause === 'true';
    el.disabled = true;
    try {
      await P.bd(sb.rpc('assistant_whatsapp_reprise', { p_session: el.dataset.session, p_pause: pause }));
      P.message(pause ? 'L’équipe a la main sur cette discussion.' : 'L’assistant peut répondre au prochain message.');
      await P.afficher();
    } catch (erreur) {
      el.disabled = false;
      P.message('Modification impossible : ' + P.erreurTexte(erreur));
    }
  };

  P.actions['assistant-whatsapp-memoire'] = async (el) => {
    if (P.moi?.role !== 'principal' || !sessionWhatsApp(el.dataset.session)) return;
    const action = el.dataset.operation;
    const carte = el.closest('.carte');
    const texte = action === 'relation' ? carte.querySelector('#assistant-whatsapp-note').value
      : action === 'ajouter' ? carte.querySelector('#assistant-whatsapp-consigne').value.trim() : null;
    if (action === 'ajouter' && !texte) return;
    el.disabled = true;
    try {
      await P.bd(sb.rpc('assistant_whatsapp_gerer_memoire', {
        p_session: el.dataset.session, p_action: action, p_texte: texte, p_id: Number(el.dataset.id) || null
      }));
      P.message('Modification enregistrée.');
      await P.afficher();
    } catch (erreur) {
      el.disabled = false;
      P.message('Modification impossible : ' + P.erreurTexte(erreur));
    }
  };

  async function commandesWhatsApp(session) {
    if (!sessionWhatsApp(session) || P.moi?.role !== 'principal') return '';
    const [pause, memoire] = await Promise.all([
      P.bd(sb.rpc('assistant_whatsapp_reprise', { p_session: session })),
      P.bd(sb.rpc('assistant_whatsapp_gerer_memoire', { p_session: session }))
    ]);
    const contexte = ' data-session="' + E(session) + '"';
    const action = ' data-action="assistant-whatsapp-memoire"' + contexte;
    return '<section class="carte"><h2>Prise en charge WhatsApp</h2><p>' +
      (pause ? 'L’équipe a la main.' : 'L’assistant est autorisé pour cette discussion, selon le mode global.') +
      '</p><button type="button" class="btn" data-action="assistant-whatsapp-reprise"' + contexte +
      ' data-pause="' + !pause + '">' + (pause ? 'Rendre la main à l’assistant' : 'Prendre la main') + '</button></section>' +
      '<section class="carte"><h2>Suivi de la relation</h2><label for="assistant-whatsapp-note">Informations vérifiées pour cette discussion</label>' +
      '<textarea id="assistant-whatsapp-note" maxlength="1000" rows="3">' + E(memoire.relation) + '</textarea>' +
      '<button type="button" class="btn"' + action + ' data-operation="relation">Enregistrer la note</button></section>' +
      '<section class="carte"><h2>Consignes WhatsApp</h2><p>Une consigne validée ici s’applique aux discussions WhatsApp.</p>' +
      '<label for="assistant-whatsapp-consigne">Nouvelle consigne validée</label>' +
      '<textarea id="assistant-whatsapp-consigne" maxlength="1000" rows="3"></textarea>' +
      '<button type="button" class="btn"' + action + ' data-operation="ajouter">Publier la consigne</button>' +
      (memoire.consignes || []).map(c => '<p>' + E(c.texte) + ' <button type="button" class="btn"' + action +
        ' data-operation="retirer" data-id="' + E(c.id) + '">Retirer</button></p>').join('') + '</section>';
  }

  P.actions['assistant-whatsapp-coexistence'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    el.disabled = true;
    try {
      const resultat = await P.serveur('assistant_whatsapp_coexistence', {});
      P.message(resultat.sur_application === true && resultat.sur_api
        ? 'Meta confirme la coexistence avec l’application WhatsApp Business.'
        : 'Meta ne confirme pas la coexistence pour ce numéro.');
    } catch (erreur) {
      P.message('Vérification impossible : ' + P.erreurTexte(erreur));
    } finally {
      el.disabled = false;
    }
  };

  P.actions['assistant-whatsapp-pilote'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    const actif = el.dataset.arreter !== 'true';
    const numero = actif ? el.closest('.carte').querySelector('#assistant-numero-pilote').value.replace(/[+ .()-]/g, '') : '';
    if (actif && !numero) return;
    el.disabled = true;
    try {
      await P.bd(sb.rpc('assistant_whatsapp_gerer_pilote', { p_numero: numero }));
      P.message(actif ? 'Pilote enregistré pour ce numéro uniquement.' : 'Pilote arrêté.');
      await P.afficher();
    } catch (erreur) {
      el.disabled = false;
      P.message('Pilote non modifié : ' + P.erreurTexte(erreur));
    }
  };

  async function cartePilote() {
    if (P.moi?.role !== 'principal') return '';
    const numero = await P.bd(sb.rpc('assistant_whatsapp_gerer_pilote'));
    return '<section class="carte"><h2>Essai privé sur WhatsApp</h2>' +
      '<button type="button" class="btn" data-action="assistant-whatsapp-coexistence">Vérifier la coexistence dans Meta</button>' +
      '<p>' + (numero ? 'Pilote configuré pour +' + E(numero) : 'Aucun numéro pilote configuré.') + '</p>' +
      '<label for="assistant-numero-pilote">Numéro de test avec indicatif international</label>' +
      '<input type="tel" id="assistant-numero-pilote" maxlength="24">' +
      ' <button type="button" class="btn" data-action="assistant-whatsapp-pilote">Autoriser ce numéro</button>' +
      (numero ? ' <button type="button" class="btn" data-action="assistant-whatsapp-pilote" data-arreter="true">Arrêter le pilote</button>' : '') +
      '</section>';
  }

  async function liste(debut) {
    const [sessions, pilote] = await Promise.all([P.bd(sb.rpc('assistant_sessions', { p_offset: debut })), cartePilote()]);
    const cartes = sessions.map((session) => {
      const contact = coordonnees(session.contact_client);
      return '<article class="carte"><h2>' + E(contact.nom || (sessionWhatsApp(session.session_id) ? 'Discussion WhatsApp' : 'Visiteur sans nom')) + '</h2><p class="doux">' +
        E(P.dateEtHeure(session.derniere_activite)) + ' · ' + E(session.messages) + ' message(s)</p>' +
        '<a class="btn" href="' + adresse + '/session-' + E(encodeURIComponent(session.session_id)) + '">Lire la discussion</a> ' +
        lienWa(contact.numero) + boutonSupprimer(session.session_id) + '</article>';
    }).join('');
    return P.entete('Assistant MA2M') + pilote +
      (cartes || '<div class="carte vide">Aucune discussion enregistrée sur cette page.</div>') +
      '<nav aria-label="Pages de discussions">' +
      (debut ? '<a class="btn" href="' + adresse + '/page-' + (debut - pas) + '">Page précédente</a> ' : '') +
      (sessions.length === pas ? '<a class="btn" href="' + adresse + '/page-' + (debut + pas) + '">Page suivante</a>' : '') + '</nav>';
  }

  async function discussion(session, debut) {
    const [messages, rappels, commandes] = await Promise.all([
      P.bd(sb.from('assistant_conversations').select(sessionWhatsApp(session) ? 'id,role,contenu,cree_le,origine' : 'id,role,contenu,cree_le').eq('session_id', session)
        .order('cree_le').order('id').range(debut, debut + 99)),
      P.bd(sb.from('assistant_escalades').select('contact_client').eq('session_id', session)
        .not('contact_client', 'is', null).order('cree_le', { ascending: false }).order('id', { ascending: false }).limit(1)),
      commandesWhatsApp(session)
    ]);
    const contact = coordonnees(rappels[0]?.contact_client);
    const lien = adresse + '/session-' + E(encodeURIComponent(session));
    return P.entete(contact.nom || 'Discussion de l’assistant') +
      '<p><a class="btn" href="' + adresse + '">← Toutes les discussions</a> ' + lienWa(contact.numero) + boutonSupprimer(session) + '</p>' + commandes +
      (messages.map((message) => '<article class="carte"><h2>' + (message.role === 'user' ? E(contact.nom || 'Visiteur') : message.origine === 'equipe_whatsapp' ? 'Équipe MA2M' : 'Assistant MA2M') +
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

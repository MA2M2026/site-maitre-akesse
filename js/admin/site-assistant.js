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
      '<button type="button" class="btn"' + action + ' data-operation="relation">Enregistrer la note</button></section>';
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

  P.actions['assistant-whatsapp-delai'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    const minutes = el.closest('.carte').querySelector('#assistant-delai-pilote').valueAsNumber;
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) {
      P.message('Saisissez un délai entre 1 et 120 minutes.');
      return;
    }
    el.disabled = true;
    try {
      await P.bd(sb.rpc('assistant_whatsapp_delai', { p_minutes: minutes }));
      P.message('Délai de reprise enregistré.');
    } catch (erreur) {
      P.message('Délai non enregistré : ' + P.erreurTexte(erreur));
    } finally {
      el.disabled = false;
    }
  };

  P.actions['assistant-disponibilite'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    el.disabled = true;
    try {
      const zone = el.closest('.carte');
      await P.bd(sb.rpc('assistant_regler_disponibilite', {
        p_site: zone.querySelector('#assistant-site-actif').checked,
        p_whatsapp: zone.querySelector('#assistant-whatsapp-actif').checked
      }));
      P.message('Disponibilité enregistrée.');
    } catch (erreur) {
      P.message('Disponibilité non enregistrée : ' + P.erreurTexte(erreur));
    } finally {
      el.disabled = false;
    }
  };

  P.actions['assistant-whatsapp-historique'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    el.disabled = true;
    try {
      await P.bd(sb.rpc('assistant_whatsapp_historique_etat', { p_autoriser: true }));
      P.message('Réception de l’historique pilote autorisée pendant 30 minutes.');
      await P.afficher();
    } catch (erreur) {
      el.disabled = false;
      P.message('Essai d’historique indisponible : ' + P.erreurTexte(erreur));
    }
  };

  async function cartePilote() {
    if (P.moi?.role !== 'principal') return '';
    const [numero, delai, bilan, disponibilite, historique, whatsAppPublic] = await Promise.all([
      P.bd(sb.rpc('assistant_whatsapp_gerer_pilote')),
      P.bd(sb.rpc('assistant_whatsapp_delai')),
      P.bd(sb.rpc('assistant_whatsapp_bilan_livraison')),
      P.bd(sb.rpc('assistant_regler_disponibilite')),
      P.bd(sb.rpc('assistant_whatsapp_historique_etat')),
      P.bd(sb.rpc('assistant_whatsapp_public_etat'))
    ]);
    return '<section class="carte"><h2>WhatsApp</h2>' +
      '<p>' + (whatsAppPublic ? 'Mode public' : 'Mode pilote') + '</p>' +
      '<button type="button" class="btn" data-action="assistant-whatsapp-coexistence">Vérifier la coexistence dans Meta</button>' +
      '<p>' + (numero ? 'Compte pilote conservé : +' + E(numero) : 'Aucun numéro pilote configuré.') + '</p>' +
      (whatsAppPublic ? '' : '<label for="assistant-numero-pilote">Numéro de test avec indicatif international</label>' +
      '<input type="tel" id="assistant-numero-pilote" maxlength="24">' +
      ' <button type="button" class="btn" data-action="assistant-whatsapp-pilote">Autoriser ce numéro</button>' +
      (numero ? ' <button type="button" class="btn" data-action="assistant-whatsapp-pilote" data-arreter="true">Arrêter le pilote</button>' : '')) +
      '<p><label for="assistant-delai-pilote">Délai de reprise après une intervention (en minutes)</label>' +
      '<input type="number" min="1" max="120" step="1" id="assistant-delai-pilote" value="' + E(delai) + '">' +
      ' <button type="button" class="btn" data-action="assistant-whatsapp-delai">Enregistrer le délai</button></p>' +
      '<fieldset><legend>Réponses automatiques</legend>' +
      '<label><input id="assistant-site-actif" type="checkbox"' + (disponibilite.site ? ' checked' : '') + '> Site</label> ' +
      '<label><input id="assistant-whatsapp-actif" type="checkbox"' + (disponibilite.whatsapp ? ' checked' : '') + '> WhatsApp selon le mode autorisé</label> ' +
      '<button type="button" class="btn" data-action="assistant-disponibilite">Enregistrer la disponibilité</button></fieldset>' +
      '<p>Livraisons des sept derniers jours · ' + E(bilan.recues) + ' confirmées · ' +
      E(bilan.en_attente) + ' à confirmer · ' + E(bilan.echecs) + ' échecs</p>' +
      (numero && !whatsAppPublic ? '<p>' + (historique?.dernier_lot_le
        ? E(historique.messages_importes) + ' anciens messages pilotes importés' +
          (historique.erreur_meta ? ' · code Meta ' + E(historique.erreur_meta) : '')
        : 'Aucun lot historique reçu pour le pilote.') + '</p>' +
        '<button type="button" class="btn" data-action="assistant-whatsapp-historique">' +
        (historique?.actif ? 'Prolonger la réception de l’historique pilote' : 'Autoriser la réception de l’historique pilote') +
        '</button>' : '') +
      '</section>';
  }

  P.actions['assistant-apprentissage'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    const p_action = el.dataset.operation;
    const p_texte = el.closest('[data-apprentissage]')?.querySelector('textarea')?.value.trim() || null;
    el.disabled = true;
    try {
      await P.bd(sb.rpc('assistant_administrer_apprentissage', {
        p_action, p_texte, p_id: Number(el.dataset.id) || null, p_message: el.dataset.message || null
      }));
      P.message('Modification enregistrée.');
      await P.afficher();
    } catch (erreur) {
      P.message('Modification impossible : ' + P.erreurTexte(erreur));
      el.disabled = false;
    }
  };

  const boutonApprentissage = (operation, libelle, attributs = '') =>
    '<button type="button" class="btn" data-action="assistant-apprentissage" data-operation="' +
    operation + '"' + attributs + '>' + libelle + '</button>';

  async function carteApprentissage() {
    if (P.moi?.role !== 'principal') return '';
    const donnees = await P.bd(sb.rpc('assistant_administrer_apprentissage'));
    return '<section class="carte"><h2>Consignes du site et de WhatsApp</h2>' +
      '<div data-apprentissage><label for="assistant-proposition-generale">Proposer une consigne</label>' +
      '<textarea id="assistant-proposition-generale" maxlength="1000"></textarea>' +
      boutonApprentissage('proposer', 'Enregistrer pour validation') + '</div>' +
      donnees.propositions.map(p => '<div data-apprentissage><label for="assistant-proposition-' + E(p.id) +
        '">Consigne à valider</label><textarea id="assistant-proposition-' + E(p.id) + '" maxlength="1000">' +
        E(p.texte) + '</textarea>' + boutonApprentissage('valider', 'Valider et appliquer', ' data-id="' + E(p.id) + '"') +
        ' ' + boutonApprentissage('ecarter', 'Écarter', ' data-id="' + E(p.id) + '"') + '</div>').join('') +
      donnees.consignes.map(c => '<p>' + E(c.texte) + ' ' +
        boutonApprentissage('retirer', 'Retirer', ' data-id="' + E(c.id) + '"') + '</p>').join('') + '</section>';
  }

  function correctionDepuisMessage(message) {
    if (P.moi?.role !== 'principal' || message.role !== 'model') return '';
    return '<details data-apprentissage><summary>Proposer une correction</summary><label for="assistant-correction-' +
      E(message.id) + '">Règle proposée pour les prochains échanges</label><textarea id="assistant-correction-' +
      E(message.id) + '" maxlength="1000"></textarea>' + boutonApprentissage('proposer', 'Enregistrer pour validation',
        ' data-message="' + E(message.id) + '"') + '</details>';
  }

  async function liste(debut) {
    const [sessions, pilote, apprentissage] = await Promise.all([
      P.bd(sb.rpc('assistant_sessions', { p_offset: debut })), cartePilote(), carteApprentissage()
    ]);
    const cartes = sessions.map((session) => {
      const contact = coordonnees(session.contact_client);
      return '<article class="carte"><h2>' + E(contact.nom || (sessionWhatsApp(session.session_id) ? 'Discussion WhatsApp' : 'Visiteur sans nom')) + '</h2><p class="doux">' +
        E(P.dateEtHeure(session.derniere_activite)) + ' · ' + E(session.messages) + ' message(s)</p>' +
        '<a class="btn" href="' + adresse + '/session-' + E(encodeURIComponent(session.session_id)) + '">Lire la discussion</a> ' +
        lienWa(contact.numero) + boutonSupprimer(session.session_id) + '</article>';
    }).join('');
    return P.entete('Assistant MA2M') + pilote + apprentissage +
      (cartes || '<div class="carte vide">Aucune discussion enregistrée sur cette page.</div>') +
      '<nav aria-label="Pages de discussions">' +
      (debut ? '<a class="btn" href="' + adresse + '/page-' + (debut - pas) + '">Page précédente</a> ' : '') +
      (sessions.length === pas ? '<a class="btn" href="' + adresse + '/page-' + (debut + pas) + '">Page suivante</a>' : '') + '</nav>';
  }

  P.actions['assistant-relais-site'] = async (el) => {
    if (P.moi?.role !== 'principal') return;
    const parametres = { p_session: el.dataset.session };
    if (el.dataset.pause !== undefined) parametres.p_pause = el.dataset.pause === 'true';
    else {
      parametres.p_texte = el.closest('.carte').querySelector('textarea').value.trim();
      if (!parametres.p_texte) return;
    }
    el.disabled = true;
    try {
      await P.bd(sb.rpc('assistant_site_equipe', parametres));
      await P.afficher();
    } catch (erreur) {
      P.message('Action impossible : ' + P.erreurTexte(erreur));
      el.disabled = false;
    }
  };

  async function commandesSite(session) {
    if (P.moi?.role !== 'principal' || !/^ma2m_[0-9]+_[a-f0-9]{32}$/.test(session)) return '';
    const etat = await P.bd(sb.rpc('assistant_site_equipe', { p_session: session }));
    if (!etat) return '';
    const action = ' data-action="assistant-relais-site" data-session="' + E(session) + '"';
    return '<section class="carte"><h2>Prise en charge sur le site</h2><button type="button" class="btn"' +
      action + ' data-pause="' + !etat.pause + '">' + (etat.pause ? 'Rendre la main à l’assistant' : 'Prendre la main') +
      '</button>' + (etat.pause && !etat.permanente
        ? '<button type="button" class="btn"' + action + ' data-pause="true">Maintenir la pause manuellement</button>' : '') +
      '<label for="assistant-site-reponse">Réponse de l’équipe</label>' +
      '<textarea id="assistant-site-reponse" maxlength="8000"></textarea><button type="button" class="btn"' +
      action + '>Envoyer et prendre la main</button></section>';
  }

  async function discussion(session, debut) {
    const [messages, rappels, commandes] = await Promise.all([
      P.bd(sb.from('assistant_conversations').select('id,role,contenu,cree_le,origine').eq('session_id', session)
        .order('cree_le').order('id').range(debut, debut + 99)),
      P.bd(sb.from('assistant_escalades').select('contact_client').eq('session_id', session)
        .not('contact_client', 'is', null).order('cree_le', { ascending: false }).order('id', { ascending: false }).limit(1)),
      sessionWhatsApp(session) ? commandesWhatsApp(session) : commandesSite(session)
    ]);
    const contact = coordonnees(rappels[0]?.contact_client);
    const lien = adresse + '/session-' + E(encodeURIComponent(session));
    return P.entete(contact.nom || 'Discussion de l’assistant') +
      '<p><a class="btn" href="' + adresse + '">← Toutes les discussions</a> ' + lienWa(contact.numero) + boutonSupprimer(session) + '</p>' + commandes +
      (messages.map((message) => '<article class="carte"><h2>' + (message.role === 'user' ? E(contact.nom || 'Visiteur') : ['equipe_whatsapp', 'equipe_site'].includes(message.origine) ? 'Équipe MA2M' : 'Assistant MA2M') +
        '</h2><p class="doux">' + E(P.dateEtHeure(message.cree_le)) + '</p><p>' + E(message.contenu).replace(/\n/g, '<br>') + '</p>' + boutonSupprimer(session, message.id) + correctionDepuisMessage(message) + '</article>').join('')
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

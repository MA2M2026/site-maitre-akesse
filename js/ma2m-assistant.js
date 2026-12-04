(function () {
  if (window.__MA2M_SMART_ASSISTANT_LOADED__) return;
  window.__MA2M_SMART_ASSISTANT_LOADED__ = true;

  const anglais = document.documentElement.lang.startsWith('en');
  const choisir = (fr, en) => anglais ? en : fr;
  const titre = choisir('Assistant MA2M', 'MA2M Assistant');
  const accueil = choisir(
    'Bonjour ! Comment puis-je vous aider ?',
    'Hello! How can I help?'
  );
  const parametres = new URLSearchParams(location.search);
  const demandeDirecte = parametres.get('discussion') === 'ma2m';
  const pageSource = new URL(location.pathname, location.origin);
  for (const cle of ['actu', 'evenement']) {
    if (parametres.has(cle)) pageSource.searchParams.set(cle, parametres.get(cle));
  }
  const questions = [
    { route: /mannequin|selection|services|book/, fr: 'Réserver un mannequin', en: 'Book a model',
      questionFr: 'Comment puis-je réserver un mannequin pour mon projet ?', questionEn: 'How can I book a model for my project?' },
    { route: /academie|parcours/, fr: 'Se former au mannequinat', en: 'Model training',
      questionFr: 'Quelles formations propose MA2M Academy ?', questionEn: 'What training does MA2M Academy offer?' },
    { route: /candidature/, fr: 'Les castings', en: 'Casting calls',
      questionFr: 'Y a-t-il un casting ouvert en ce moment ?', questionEn: 'Are there any open casting calls right now?' },
    { route: /cours-talons/, fr: 'Les cours de talons', en: 'Heels workshops',
      questionFr: 'Comment se passent les cours de talons ?', questionEn: 'How do the heels workshops work?' },
    { route: /representation|integrer-agence/, fr: 'Intégrer l’agence', en: 'Join the agency',
      questionFr: 'Quel parcours choisir pour intégrer l’agence ?', questionEn: 'Which route should I take to join the agency?' }
  ];
  const questionDePage = questions.find((question) => question.route.test(pageSource.pathname));
  const questionsAccueil = [...new Set([questionDePage, ...questions].filter(Boolean))].slice(0, 3);
  const cleSession = 'ma2m_assistant_conversation_v2';

  const identifiant = taille => Array.from(crypto.getRandomValues(new Uint8Array(taille)),
    octet => octet.toString(16).padStart(2, '0')).join('');

  function lireConversation(nouvelle = false) {
    if (!nouvelle) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(cleSession));
        if (saved && typeof saved.id === 'string' && Array.isArray(saved.messages)) return saved;
      } catch (_) { /* Stockage indisponible. */ }
    }
    return {
      id: 'ma2m_' + Date.now() + '_' + identifiant(16),
      jetonRelais: identifiant(32),
      messages: []
    };
  }

  let conversation = lireConversation(demandeDirecte);

  function enregistrerConversation() {
    try {
      sessionStorage.setItem(cleSession, JSON.stringify(conversation));
    } catch (_) { /* La discussion reste disponible dans la page. */ }
  }

  if (demandeDirecte) {
    enregistrerConversation();
    const adresse = new URL(location.href);
    adresse.searchParams.delete('discussion');
    window.history.replaceState(window.history.state, '', adresse);
  }

  let isSending = false;

  const chatIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
    <path d="M5 18.5 2.8 21v-5.7A8.5 8.5 0 1 1 12 20.5c-2.2 0-4.2-.7-5.7-2H5Z"/>
    <path d="M8 11.5h8m-8 3h5" stroke-linecap="round"/>
  </svg>`;

  const launcher = document.createElement('button');
  launcher.id = 'ma2m-assistant-launcher';
  launcher.type = 'button';
  launcher.setAttribute('data-bouton-libre', '');
  launcher.setAttribute('aria-controls', 'ma2m-assistant-panel');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.innerHTML = `${chatIcon}<span>${titre}</span>`;

  const panel = document.createElement('section');
  panel.id = 'ma2m-assistant-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'ma2m-assistant-title');
  panel.innerHTML = `
    <header class="ma2m-header">
      <span class="ma2m-emblem" aria-hidden="true">MA2M</span>
      <h2 class="ma2m-title" id="ma2m-assistant-title">${titre}</h2>
      <button type="button" class="ma2m-icon ma2m-options" data-bouton-libre aria-expanded="false" aria-controls="ma2m-options" aria-label="${choisir('Options de la discussion', 'Chat options')}">⋮</button>
      <button type="button" class="ma2m-icon ma2m-close" data-bouton-libre aria-label="${choisir('Fermer la discussion', 'Close chat')}">&times;</button>
      <div class="ma2m-menu" id="ma2m-options" hidden>
        <button type="button" class="ma2m-agent" data-bouton-libre aria-controls="ma2m-contact-dialog" aria-haspopup="dialog">${choisir('Parler à un agent', 'Talk to an agent')}</button>
        <a href="${choisir('/politique-confidentialite', '/en/politique-confidentialite')}">${choisir('Confidentialité', 'Privacy')}</a>
      </div>
    </header>
    <div class="ma2m-messages" id="ma2m-messages" role="log" aria-label="Messages"></div>
    <div class="ma2m-composer">
      <div class="ma2m-attachment" hidden><span></span><button type="button" class="ma2m-icon ma2m-remove-file" data-bouton-libre aria-label="${choisir('Retirer la pièce jointe', 'Remove attachment')}">&times;</button></div>
      <div class="ma2m-emojis" id="ma2m-emojis" aria-label="${choisir('Émojis', 'Emoji')}" hidden></div>
      <form class="ma2m-form" id="ma2m-form">
        <input id="ma2m-media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4" hidden>
        <button type="button" class="ma2m-icon ma2m-attach" data-bouton-libre aria-label="${choisir('Joindre un fichier', 'Attach a file')}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m9 13 6-6a2 2 0 0 1 3 3l-8 8a4 4 0 0 1-6-6l9-9"/></svg>
        </button>
        <textarea rows="1" class="ma2m-input" id="ma2m-input" placeholder="${choisir('Votre message…', 'Your message…')}" aria-label="${choisir('Votre message', 'Your message')}" autocomplete="off" maxlength="8000"></textarea>
        <button type="button" class="ma2m-icon ma2m-emoji" data-bouton-libre aria-expanded="false" aria-controls="ma2m-emojis" aria-label="${choisir('Ajouter un émoji', 'Add emoji')}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0M9 9h.01M15 9h.01"/></svg>
        </button>
        <button type="submit" class="ma2m-icon ma2m-send" id="ma2m-send" data-bouton-libre aria-label="${choisir('Envoyer le message', 'Send message')}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 15-7-5 15-3-7-7-1Zm7 1 8-8"/></svg>
        </button>
      </form>
      <p class="ma2m-confidentialite">${choisir('Échanges consultables par l’équipe MA2M.', 'Chat may be reviewed by the MA2M team.')} <a href="${choisir('/politique-confidentialite', '/en/politique-confidentialite')}">${choisir('Confidentialité', 'Privacy')}</a></p>
    </div>
    <dialog class="ma2m-contact-dialog" id="ma2m-contact-dialog" aria-labelledby="ma2m-rappel-title">
      <form class="ma2m-contact-box" id="ma2m-contact-box">
        <div class="ma2m-contact-title" id="ma2m-rappel-title">${choisir('Souhaitez-vous qu’un responsable vous recontacte ?', 'Would you like someone from our team to contact you?')}</div>
        <div class="ma2m-contact-row">
          <input type="text" class="ma2m-contact-input" id="ma2m-contact-name" placeholder="${choisir('Votre nom', 'Your name')}" aria-label="${choisir('Votre nom', 'Your name')}" autocomplete="name" required maxlength="120" />
          <input type="tel" class="ma2m-contact-input" id="ma2m-contact-phone" placeholder="${choisir('Numéro WhatsApp', 'WhatsApp number')}" aria-label="${choisir('Numéro WhatsApp', 'WhatsApp number')}" autocomplete="tel" required maxlength="35" />
        </div>
        <p class="ma2m-contact-etat">${choisir('La demande part automatiquement quand les deux champs sont complets.', 'Your request is sent automatically when both fields are complete.')}</p>
        <button type="submit" class="ma2m-rappel" data-bouton-libre hidden>${choisir('Réessayer', 'Try again')}</button>
        <button type="button" class="ma2m-rappel ma2m-rappel-fermer" data-bouton-libre>${choisir('Annuler', 'Cancel')}</button>
        <p class="ma2m-contact-etat" role="status"></p>
      </form>
    </dialog>
    <p class="ma2m-contact-etat ma2m-rappel-confirmation" role="status"></p>
  `;

  document.body.appendChild(launcher);
  document.body.appendChild(panel);

  const messagesEl = panel.querySelector('#ma2m-messages');
  const contactDialog = panel.querySelector('#ma2m-contact-dialog');
  const confirmationRappel = panel.querySelector('.ma2m-rappel-confirmation');
  const contactBoxEl = panel.querySelector('#ma2m-contact-box');
  const agentBtn = panel.querySelector('.ma2m-agent');
  const contactNameEl = panel.querySelector('#ma2m-contact-name');
  const contactPhoneEl = panel.querySelector('#ma2m-contact-phone');
  const rappelFermer = contactBoxEl.querySelector('.ma2m-rappel-fermer');
  const rappelReessayer = contactBoxEl.querySelector('button[type="submit"]');
  const etatRappel = contactBoxEl.querySelector('[role="status"]');
  let delaiRappel;
  let rappelEnCours = false;
  const formEl = panel.querySelector('#ma2m-form');
  const inputEl = panel.querySelector('#ma2m-input');
  const sendBtnEl = panel.querySelector('#ma2m-send');
  const closeBtnEl = panel.querySelector('.ma2m-close');

  function lienPublic(adresse) {
    try {
      const url = new URL(adresse);
      if (url.href === 'https://wa.me/2250545656687') return url;
      const hote = url.hostname.replace(/^www\./, '');
      if (url.protocol !== 'https:' || hote !== 'maitreakessemodelmanagement.com' || url.port || url.username || url.password) return null;
      if (url.search || url.hash) return null;
      const page = url.pathname.replace(/^\/en(?=\/)/, '');
      if (/^\/(cours-talons|candidature|academie|representation|integrer-agence|mannequins|selection|contact|services|plaquette)\/?$/.test(page)
        || /^\/book\/[a-z0-9-]{1,120}$/.test(page)
        || /^\/assets\/documents\/MA2M-(?:Academy|Atelier-Talons|Casting|Integrer-Agence|Representation)-Documentation\.pdf$/.test(page)
        || page === '/assets/documents/MA2M-Plaquette-entreprises.pdf') return url;
    } catch (_) { /* Adresse sans lien. */ }
    return null;
  }

  function ajouterLien(conteneur, url, libelle) {
    const lien = document.createElement('a');
    lien.href = url.href;
    lien.textContent = libelle;
    conteneur.appendChild(lien);
  }

  function appendMessage(role, text, profils = [], sticker) {
    const suivre = role === 'user' || messagesEl.scrollHeight - messagesEl.clientHeight - messagesEl.scrollTop < 100;
    const div = document.createElement('div');
    div.className = `ma2m-msg ${role === 'user' ? 'user' : 'bot'}`;
    if (role === 'assistant' && ['sourire', 'merci'].includes(sticker)) {
      const image = document.createElement('img');
      image.src = '/assets/stickers/' + sticker + '.webp';
      image.alt = sticker === 'sourire' ? choisir('Sticker sourire', 'Smile sticker') : choisir('Sticker merci', 'Thank you sticker');
      image.width = 96;
      image.height = 96;
      div.classList.add('ma2m-sticker');
      div.append(image);
    } else if (role === 'equipe') {
      const auteur = document.createElement('strong');
      auteur.textContent = choisir('Équipe MA2M', 'MA2M team');
      div.append(auteur, document.createElement('br'), document.createTextNode(text));
    } else if (role === 'user') {
      div.textContent = text;
    } else {
      const message = text.replace(/^([ \t]*)\*+[ \t]+/gm, '$1• ').replace(/\*+/g, '');
      let debut = 0;
      for (const trouve of message.matchAll(/https:\/\/[^\s<>"()[\]]+/g)) {
        const adresse = trouve[0].replace(/[.,;:!?]+$/, '');
        const url = lienPublic(adresse);
        if (!url) continue;
        div.append(message.slice(debut, trouve.index));
        ajouterLien(div, url, url.hostname === 'wa.me' ? choisir('Écrire sur WhatsApp', 'Message us on WhatsApp')
          : choisir('Ouvrir la page', 'Open the page'));
        debut = trouve.index + adresse.length;
      }
      div.append(message.slice(debut));
      for (const profil of Array.isArray(profils) ? profils.slice(0, 12) : []) {
        const url = lienPublic(profil?.lien);
        if (!url || !/^\/(?:en\/)?book\//.test(url.pathname) || typeof profil.nom !== 'string') continue;
        const carte = document.createElement('div');
        carte.className = 'ma2m-profil';
        const taille = Number(profil.taille);
        ajouterLien(carte, url, profil.nom + (taille > 0 ? ' · ' + taille + ' cm' : ''));
        div.appendChild(carte);
      }
    }
    messagesEl.appendChild(div);
    if (suivre) messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function afficherSuggestions() {
    const suggestions = document.createElement('div');
    suggestions.className = 'ma2m-suggestions';
    suggestions.setAttribute('role', 'group');
    suggestions.setAttribute('aria-label', choisir('Questions pour commencer', 'Questions to get started'));
    for (const question of questionsAccueil) {
      const bouton = document.createElement('button');
      bouton.type = 'button';
      bouton.setAttribute('data-bouton-libre', '');
      bouton.textContent = choisir(question.fr, question.en);
      bouton.addEventListener('click', () => {
        inputEl.value = choisir(question.questionFr, question.questionEn);
        ajusterSaisie();
        inputEl.focus();
      });
      suggestions.appendChild(bouton);
    }
    messagesEl.appendChild(suggestions);
  }

  agentBtn.addEventListener('click', () => {
    contactDialog.showModal();
    contactNameEl.focus();
  });
  rappelFermer.addEventListener('click', () => { contactDialog.close(); menuBtn.focus(); });
  contactDialog.addEventListener('cancel', (event) => {
    if (rappelEnCours) event.preventDefault();
  });
  contactDialog.addEventListener('close', () => {
    clearTimeout(delaiRappel);
    if (!panel.hidden) menuBtn.focus();
  });

  function afficherConversation() {
    messagesEl.replaceChildren();
    appendMessage('bot', accueil);
    if (!conversation.messages.length) afficherSuggestions();
    for (const message of conversation.messages) {
      appendMessage(message.role, message.text, message.profils, message.sticker);
    }
    agentBtn.hidden = !!conversation.contactEnvoye;
  }

  afficherConversation();
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || isSending) return;
    conversation = lireConversation();
    afficherConversation();
  });

  function ajouterAuFil(role, text, profils, sticker) {
    appendMessage(role, text, profils, sticker);
    conversation.messages.push({ role, text, profils, sticker });
    conversation.messages = conversation.messages.slice(-24);
    enregistrerConversation();
  }

  const menuBtn = panel.querySelector('.ma2m-options');
  const menu = panel.querySelector('#ma2m-options');
  const emojiBtn = panel.querySelector('.ma2m-emoji');
  const emojis = panel.querySelector('#ma2m-emojis');
  const champMedia = panel.querySelector('#ma2m-media');
  const fichierChoisi = panel.querySelector('.ma2m-attachment');
  function basculer(bouton, contenu, ouvert) {
    contenu.hidden = !ouvert;
    bouton.setAttribute('aria-expanded', String(ouvert));
  }

  function ajusterSaisie() {
    inputEl.style.height = '';
    inputEl.style.height = Math.min(inputEl.scrollHeight + 2, 108) + 'px';
  }
  inputEl.addEventListener('input', ajusterSaisie);
  menuBtn.addEventListener('click', () => basculer(menuBtn, menu, menu.hidden));
  agentBtn.addEventListener('click', () => basculer(menuBtn, menu, false));
  emojiBtn.addEventListener('click', () => basculer(emojiBtn, emojis, emojis.hidden));
  for (const [symbole, libelle] of [['😊','Sourire'],['😂','Rire'],['❤️','Cœur'],['👍','Pouce levé'],['🙏','Merci'],['✨','Étoiles'],['🙂','Sourire léger'],['👋','Salut']]) {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'ma2m-icon';
    bouton.textContent = symbole;
    bouton.setAttribute('aria-label', libelle);
    bouton.addEventListener('click', () => {
      if (inputEl.value.length + symbole.length <= inputEl.maxLength) {
        inputEl.setRangeText(symbole, inputEl.selectionStart, inputEl.selectionEnd, 'end');
      }
      basculer(emojiBtn, emojis, false);
      inputEl.focus();
      ajusterSaisie();
    });
    emojis.append(bouton);
  }
  panel.querySelector('.ma2m-attach').addEventListener('click', () => champMedia.click());
  function afficherPieceJointe() {
    fichierChoisi.hidden = !champMedia.files.length;
    fichierChoisi.querySelector('span').textContent = champMedia.files[0]?.name || '';
  }
  champMedia.addEventListener('change', afficherPieceJointe);
  panel.querySelector('.ma2m-remove-file').addEventListener('click', () => {
    champMedia.value = '';
    afficherPieceJointe();
    inputEl.focus();
  });

  const vue = window.visualViewport;
  function ajusterFenetre() {
    if (!vue) return;
    panel.style.setProperty('--chat-hauteur-vue', vue.height + 'px');
    panel.style.setProperty('--chat-clavier', Math.max(0, window.innerHeight - vue.height - vue.offsetTop) + 'px');
  }
  vue?.addEventListener('resize', ajusterFenetre);
  vue?.addEventListener('scroll', ajusterFenetre);
  ajusterFenetre();

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', String(open));
    if (open) {
      ajusterFenetre();
      ajusterSaisie();
      closeBtnEl.focus();
      messagesEl.scrollTop = messagesEl.scrollHeight;
    } else {
      basculer(menuBtn, menu, false);
      basculer(emojiBtn, emojis, false);
      launcher.focus();
    }
  }

  launcher.addEventListener('click', () => setOpen(panel.hidden));
  closeBtnEl.addEventListener('click', () => setOpen(false));
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !contactDialog.open) {
      event.stopPropagation();
      if (!menu.hidden) { basculer(menuBtn, menu, false); menuBtn.focus(); }
      else if (!emojis.hidden) { basculer(emojiBtn, emojis, false); emojiBtn.focus(); }
      else setOpen(false);
    }
  });

  if (demandeDirecte) setOpen(true);

  function rappelComplet(internationalTermine = false) {
    const brut = contactPhoneEl.value.trim();
    if (!contactBoxEl.checkValidity() || !contactNameEl.value.trim() || !/^[+0-9 .()-]+$/.test(brut)) return false;
    const chiffres = brut.replace(/\D/g, '').replace(/^00/, '');
    if (/^0[157]\d{8}$/.test(chiffres) || /^2250[157]\d{8}$/.test(chiffres)) return true;
    return internationalTermine && /^(?:\+|00)/.test(brut) &&
      /^(?!225)[1-9]\d{7,14}$/.test(chiffres);
  }

  function verifierRappel(internationalTermine = false) {
    clearTimeout(delaiRappel);
    rappelReessayer.hidden = true;
    etatRappel.textContent = '';
    if (rappelComplet(internationalTermine)) {
      delaiRappel = setTimeout(() => {
        if (contactDialog.open && rappelComplet(internationalTermine)) void envoyerRappel();
      }, 750);
    } else if (internationalTermine && contactPhoneEl.value.trim()) {
      etatRappel.textContent = choisir('Saisissez les 10 chiffres du numéro ivoirien ou un numéro international complet.', 'Enter all 10 digits of the Ivorian number or a full international number.');
    }
  }

  async function envoyerRappel() {
    if (rappelEnCours || !contactDialog.open || !rappelComplet(true)) return;
    clearTimeout(delaiRappel);
    rappelEnCours = true;
    rappelReessayer.hidden = true;
    rappelFermer.disabled = true;
    contactNameEl.readOnly = true;
    contactPhoneEl.readOnly = true;
    etatRappel.textContent = choisir('Envoi de la demande…', 'Sending your request…');
    try {
      const reponse = await fetch('/api/chat', {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'rappel',
          sessionId: conversation.id,
          contact: { name: contactNameEl.value, phone: contactPhoneEl.value }
        })
      });
      if (reponse.status === 400) {
        etatRappel.textContent = choisir('Indiquez votre nom et un numéro WhatsApp complet, avec l’indicatif si besoin.', 'Enter your name and full WhatsApp number, including the country code if needed.');
        return;
      }
      if (!reponse.ok) throw new Error('Échec du rappel');
      conversation.contactEnvoye = true;
      enregistrerConversation();
      contactBoxEl.reset();
      etatRappel.textContent = '';
      contactDialog.close();
      agentBtn.hidden = true;
      confirmationRappel.textContent = choisir('Votre demande a été transmise à l’équipe MA2M.', 'Your request has been sent to the MA2M team.');
    } catch (_) {
      rappelReessayer.hidden = false;
      etatRappel.textContent = choisir('La demande n’a pas abouti. Vous pouvez réessayer.', 'The request could not be sent. Please try again.');
    } finally {
      rappelEnCours = false;
      rappelFermer.disabled = false;
      contactNameEl.readOnly = false;
      contactPhoneEl.readOnly = false;
    }
  }

  contactBoxEl.addEventListener('input', () => verifierRappel());
  contactPhoneEl.addEventListener('change', () => verifierRappel(true));

  contactBoxEl.addEventListener('submit', (event) => {
    event.preventDefault();
    void envoyerRappel();
  });

  let lectureEquipe = false;
  window.setInterval(async () => {
    if (lectureEquipe || isSending || !conversation.jetonRelais || !conversation.messages.length ||
        document.hidden || panel.hidden) return;
    lectureEquipe = true;
    const session = conversation.id;
    try {
      const rep = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(5000), body: JSON.stringify({ action: 'relais', sessionId: session,
          jetonRelais: conversation.jetonRelais, apres: conversation.dernierMessageEquipe || null }) });
      if (!rep.ok || conversation.id !== session) return;
      const { messages } = await rep.json();
      for (const message of messages || []) {
        conversation.dernierMessageEquipe = message.id;
        ajouterAuFil(message.origine === 'assistant_site_differe' ? 'assistant' : 'equipe', message.contenu);
      }
    } catch { /* La prochaine lecture reprendra au dernier message reçu. */ }
    finally { lectureEquipe = false; }
  }, 12000);

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSending) return;

    const text = inputEl.value.trim();
    const fichier = champMedia.files[0];
    if (!text && !fichier) return;
    if (fichier && (fichier.size > 2_000_000 || !['image/jpeg', 'image/png', 'image/webp', 'video/mp4'].includes(fichier.type))) {
      appendMessage('bot', choisir('Pièce jointe non reconnue ou supérieure à 2 Mo.', 'Unsupported attachment or file larger than 2 MB.'));
      return;
    }

    isSending = true;
    inputEl.focus();
    sendBtnEl.disabled = true;
    inputEl.value = '';
    ajusterSaisie();
    basculer(emojiBtn, emojis, false);

    const messagesPrecedents = conversation.messages.slice(-12);
    messagesEl.querySelector('.ma2m-suggestions')?.remove();
    ajouterAuFil('user', fichier ? [text, choisir('[Pièce jointe]', '[Attachment]')].filter(Boolean).join('\n') : text);

    if (fichier) {
      const apercu = document.createElement(fichier.type.startsWith('image/') ? 'img' : 'video');
      const url = URL.createObjectURL(fichier);
      apercu.className = 'ma2m-media-apercu';
      apercu.setAttribute('aria-label', fichier.name);
      if (apercu.tagName === 'IMG') apercu.alt = fichier.name;
      else { apercu.controls = true; apercu.playsInline = true; }
      apercu.src = url;
      if (apercu.tagName === 'IMG') apercu.addEventListener('load', () => URL.revokeObjectURL(url), { once: true });
      window.addEventListener('pagehide', () => URL.revokeObjectURL(url), { once: true });
      messagesEl.lastElementChild?.append(apercu);
    }

    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'ma2m-msg bot';
    loadingDiv.textContent = '…';
    loadingDiv.setAttribute('role', 'status');
    loadingDiv.setAttribute('aria-label', choisir('Réponse en cours', 'Reply in progress'));
    messagesEl.appendChild(loadingDiv);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    try {
      const media = fichier ? await new Promise((resolve, reject) => {
        const lecteur = new FileReader();
        lecteur.onload = () => resolve({ mimeType: fichier.type, data: String(lecteur.result).split(',')[1] });
        lecteur.onerror = reject;
        lecteur.readAsDataURL(fichier);
      }) : undefined;
      champMedia.value = '';
      afficherPieceJointe();
      const response = await fetch('/api/chat', {
        signal: AbortSignal.timeout(35000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          media,
          page: pageSource.pathname + pageSource.search,
          history: messagesPrecedents,
          sessionId: conversation.id,
          jetonRelais: conversation.jetonRelais
        })
      });

      const data = await response.json();
      loadingDiv.remove();

      if (data.priseEnCharge) {
        appendMessage('bot', choisir('Votre message a été transmis à l’équipe.', 'Your message was sent to the team.'));
      } else if (!response.ok || !data.reply) {
        appendMessage(
          'bot',
          (!anglais && data.error) || choisir('Une erreur temporaire est survenue. Veuillez réessayer.', 'Something went wrong. Please try again.')
        );
      } else {
        ajouterAuFil('assistant', data.reply, data.profils, data.sticker);
        if (data.historiqueEnregistre === false) {
          appendMessage('bot', choisir(
            'Cet échange n’a pas pu être enregistré dans l’historique de l’agence.',
            'This exchange could not be saved in the agency’s history.'
          ));
        }
      }
    } catch (erreur) {
      loadingDiv.remove();
      if (!inputEl.value) inputEl.value = text;
      appendMessage(
        'bot',
        erreur.name === 'TimeoutError'
          ? choisir('La réponse prend trop de temps. Votre message est prêt à être renvoyé.', 'The reply is taking too long. Your message is ready to send again.')
          : choisir('Impossible de joindre le service. Vérifiez votre connexion et réessayez.', 'Could not reach the service. Check your connection and try again.')
      );
    } finally {
      isSending = false;
      sendBtnEl.disabled = false;
    }
  });
})();

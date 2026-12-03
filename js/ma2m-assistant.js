(function () {
  if (window.__MA2M_SMART_ASSISTANT_LOADED__) return;
  window.__MA2M_SMART_ASSISTANT_LOADED__ = true;

  const anglais = document.documentElement.lang.startsWith('en');
  const choisir = (fr, en) => anglais ? en : fr;
  const titre = choisir('Assistant MA2M', 'MA2M Assistant');
  const accueil = choisir(
    'Bonjour et bienvenue chez Maître Akesse Model Management. Comment puis-je vous accompagner aujourd’hui (formation, casting, ateliers ou renseignements) ?',
    'Welcome to Maître Akesse Model Management. How can I help with training, casting, workshops or other questions?'
  );
  const demandeDirecte = new URLSearchParams(location.search).get('discussion') === 'ma2m';
  const cleSession = 'ma2m_assistant_conversation_v2';

  function lireConversation(nouvelle = false) {
    if (!nouvelle) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(cleSession));
        if (saved && typeof saved.id === 'string' && Array.isArray(saved.messages)) return saved;
      } catch (_) { /* Stockage indisponible. */ }
    }
    return {
      id: 'ma2m_' + Date.now() + '_' + Math.random().toString(36).slice(2, 12),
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
      <div class="ma2m-heading">
        <p class="ma2m-subtitle">MAÎTRE AKESSE · ABIDJAN</p>
        <h2 class="ma2m-title" id="ma2m-assistant-title">${titre}</h2>
      </div>
      <button type="button" class="ma2m-close" data-bouton-libre aria-label="${choisir('Fermer la discussion', 'Close chat')}">&times;</button>
    </header>
    <div class="ma2m-messages" id="ma2m-messages" role="log" aria-label="Messages"></div>
    <div class="ma2m-contact-box" id="ma2m-contact-box" hidden>
      <div class="ma2m-contact-title">${choisir('Souhaitez-vous qu’un responsable vous recontacte ?', 'Would you like someone from our team to contact you?')}</div>
      <div class="ma2m-contact-row">
        <input type="text" class="ma2m-contact-input" id="ma2m-contact-name" placeholder="${choisir('Votre nom', 'Your name')}" aria-label="${choisir('Votre nom', 'Your name')}" autocomplete="name" />
        <input type="text" class="ma2m-contact-input" id="ma2m-contact-phone" placeholder="${choisir('WhatsApp ou e-mail', 'WhatsApp or email')}" aria-label="${choisir('Téléphone, WhatsApp ou e-mail', 'Phone, WhatsApp or email')}" />
      </div>
    </div>
    <form class="ma2m-form" id="ma2m-form">
      <input type="text" class="ma2m-input" id="ma2m-input" placeholder="${choisir('Écrivez votre message…', 'Type your message…')}" aria-label="${choisir('Votre message', 'Your message')}" autocomplete="off" required />
      <button type="submit" class="ma2m-send" id="ma2m-send" data-bouton-libre aria-label="${choisir('Envoyer le message', 'Send message')}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m5 12 15-7-5 15-3-7-7-1Zm7 1 8-8"/>
        </svg>
      </button>
    </form>
  `;

  document.body.appendChild(launcher);
  document.body.appendChild(panel);

  const messagesEl = panel.querySelector('#ma2m-messages');
  const contactBoxEl = panel.querySelector('#ma2m-contact-box');
  const contactNameEl = panel.querySelector('#ma2m-contact-name');
  const contactPhoneEl = panel.querySelector('#ma2m-contact-phone');
  const formEl = panel.querySelector('#ma2m-form');
  const inputEl = panel.querySelector('#ma2m-input');
  const sendBtnEl = panel.querySelector('#ma2m-send');
  const closeBtnEl = panel.querySelector('.ma2m-close');

  function appendMessage(role, text) {
    const div = document.createElement('div');
    div.className = `ma2m-msg ${role === 'user' ? 'user' : 'bot'}`;
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function afficherConversation() {
    messagesEl.replaceChildren();
    appendMessage('bot', accueil);
    for (const message of conversation.messages) {
      appendMessage(message.role, message.text);
    }
    contactBoxEl.hidden = !conversation.escalated;
  }

  afficherConversation();
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || isSending) return;
    conversation = lireConversation();
    afficherConversation();
  });

  function ajouterAuFil(role, text) {
    appendMessage(role, text);
    conversation.messages.push({ role, text });
    conversation.messages = conversation.messages.slice(-24);
    enregistrerConversation();
  }

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', String(open));
    if (open) {
      closeBtnEl.focus();
      messagesEl.scrollTop = messagesEl.scrollHeight;
    } else {
      launcher.focus();
    }
  }

  launcher.addEventListener('click', () => setOpen(panel.hidden));
  closeBtnEl.addEventListener('click', () => setOpen(false));
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    }
  });

  if (demandeDirecte) setOpen(true);

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSending) return;

    const text = inputEl.value.trim();
    if (!text) return;

    const contactName = contactNameEl.value.trim();
    const contactPhone = contactPhoneEl.value.trim();
    const contact =
      contactName || contactPhone
        ? {
            name: contactName || null,
            phone: contactPhone || null
          }
        : null;

    isSending = true;
    inputEl.focus();
    sendBtnEl.disabled = true;
    inputEl.value = '';

    const messagesPrecedents = conversation.messages.slice(-12);
    ajouterAuFil('user', text);

    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'ma2m-msg bot';
    loadingDiv.textContent = choisir('Réponse en cours…', 'Waiting for a reply…');
    messagesEl.appendChild(loadingDiv);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messagesPrecedents,
          sessionId: conversation.id,
          contact
        })
      });

      const data = await response.json();
      loadingDiv.remove();

      if (!response.ok || !data.reply) {
        appendMessage(
          'bot',
          (!anglais && data.error) || choisir('Une erreur temporaire est survenue. Veuillez réessayer.', 'Something went wrong. Please try again.')
        );
      } else {
        if (data.escalated) {
          conversation.escalated = true;
          contactBoxEl.hidden = false;
        }
        ajouterAuFil('assistant', data.reply);
      }
    } catch (_) {
      loadingDiv.remove();
      appendMessage(
        'bot',
        choisir('Impossible de joindre le service. Vérifiez votre connexion et réessayez.', 'Could not reach the service. Check your connection and try again.')
      );
    } finally {
      isSending = false;
      sendBtnEl.disabled = false;
    }
  });
})();

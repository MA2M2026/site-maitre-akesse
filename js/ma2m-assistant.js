(function () {
  if (window.__MA2M_SMART_ASSISTANT_LOADED__) return;
  window.__MA2M_SMART_ASSISTANT_LOADED__ = true;

  const STORAGE_KEY = 'ma2m_smart_assistant_session_v1';

  function getOrCreateSessionId() {
    try {
      const existing = localStorage.getItem(STORAGE_KEY);
      if (existing) return existing;
      const created = 'ma2m_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      localStorage.setItem(STORAGE_KEY, created);
      return created;
    } catch (_) {
      return 'ma2m_' + Date.now();
    }
  }

  const sessionId = getOrCreateSessionId();
  const history = [];
  let isSending = false;

  const style = document.createElement('style');
  style.textContent = `
    #ma2m-assistant-launcher {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 99999;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 12px 18px;
      border: none;
      border-radius: 999px;
      background: #111111;
      color: #ffffff;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.02em;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.25);
      cursor: pointer;
    }
    #ma2m-assistant-launcher:hover {
      background: #262626;
    }
    #ma2m-assistant-panel {
      position: fixed;
      right: 20px;
      bottom: 84px;
      z-index: 99999;
      width: min(380px, calc(100vw - 32px));
      max-height: min(560px, calc(100vh - 110px));
      display: none;
      flex-direction: column;
      overflow: hidden;
      border-radius: 16px;
      background: #ffffff;
      color: #111111;
      border: 1px solid #e5e7eb;
      box-shadow: 0 18px 45px rgba(0, 0, 0, 0.22);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    #ma2m-assistant-panel.open {
      display: flex;
    }
    .ma2m-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 16px;
      background: #111111;
      color: #ffffff;
    }
    .ma2m-title {
      font-size: 14px;
      font-weight: 700;
      margin: 0;
    }
    .ma2m-subtitle {
      font-size: 11px;
      color: #d1d5db;
      margin: 2px 0 0;
    }
    .ma2m-close {
      background: transparent;
      border: none;
      color: #ffffff;
      font-size: 20px;
      line-height: 1;
      cursor: pointer;
      padding: 4px 8px;
    }
    .ma2m-messages {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: #f9fafb;
    }
    .ma2m-msg {
      max-width: 85%;
      padding: 10px 12px;
      border-radius: 12px;
      font-size: 13.5px;
      line-height: 1.45;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .ma2m-msg.user {
      align-self: flex-end;
      background: #111111;
      color: #ffffff;
    }
    .ma2m-msg.bot {
      align-self: flex-start;
      background: #ffffff;
      color: #111111;
      border: 1px solid #e5e7eb;
    }
    .ma2m-contact-box {
      padding: 10px 14px;
      background: #fffbeb;
      border-top: 1px solid #fde68a;
      display: none;
      flex-direction: column;
      gap: 6px;
    }
    .ma2m-contact-box.visible {
      display: flex;
    }
    .ma2m-contact-title {
      font-size: 12px;
      font-weight: 600;
      color: #92400e;
    }
    .ma2m-contact-row {
      display: flex;
      gap: 6px;
    }
    .ma2m-contact-input {
      flex: 1;
      min-width: 0;
      padding: 7px 9px;
      font-size: 12px;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      background: #ffffff;
    }
    .ma2m-form {
      display: flex;
      gap: 8px;
      padding: 10px 12px;
      background: #ffffff;
      border-top: 1px solid #e5e7eb;
    }
    .ma2m-input {
      flex: 1;
      min-width: 0;
      padding: 9px 11px;
      font-size: 13.5px;
      border: 1px solid #d1d5db;
      border-radius: 10px;
      outline: none;
    }
    .ma2m-input:focus {
      border-color: #111111;
    }
    .ma2m-send {
      padding: 0 14px;
      border: none;
      border-radius: 10px;
      background: #111111;
      color: #ffffff;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .ma2m-send:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `;
  document.head.appendChild(style);

  const launcher = document.createElement('button');
  launcher.id = 'ma2m-assistant-launcher';
  launcher.type = 'button';
  launcher.setAttribute('aria-label', 'Ouvrir MA2M SMART ASSISTANT');
  launcher.innerHTML = '<span>MA2M SMART ASSISTANT</span>';

  const panel = document.createElement('section');
  panel.id = 'ma2m-assistant-panel';
  panel.setAttribute('aria-label', 'Assistant virtuel MA2M');
  panel.innerHTML = `
    <div class="ma2m-header">
      <div>
        <h2 class="ma2m-title">MA2M SMART ASSISTANT</h2>
        <p class="ma2m-subtitle">Maître Akesse Model Management • Abidjan</p>
      </div>
      <button type="button" class="ma2m-close" aria-label="Fermer">&times;</button>
    </div>
    <div class="ma2m-messages" id="ma2m-messages"></div>
    <div class="ma2m-contact-box" id="ma2m-contact-box">
      <div class="ma2m-contact-title">Souhaitez-vous qu'un responsable vous recontacte ?</div>
      <div class="ma2m-contact-row">
        <input type="text" class="ma2m-contact-input" id="ma2m-contact-name" placeholder="Votre nom" />
        <input type="text" class="ma2m-contact-input" id="ma2m-contact-phone" placeholder="Téléphone / WhatsApp ou email" />
      </div>
    </div>
    <form class="ma2m-form" id="ma2m-form">
      <input type="text" class="ma2m-input" id="ma2m-input" placeholder="Écrivez votre message..." autocomplete="off" required />
      <button type="submit" class="ma2m-send" id="ma2m-send">Envoyer</button>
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

  appendMessage(
    'bot',
    'Bonjour et bienvenue chez Maître Akesse Model Management. Comment puis-je vous accompagner aujourd’hui (formation, casting, ateliers ou renseignements) ?'
  );

  launcher.addEventListener('click', () => {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) {
      inputEl.focus();
    }
  });

  closeBtnEl.addEventListener('click', () => {
    panel.classList.remove('open');
  });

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
    sendBtnEl.disabled = true;
    inputEl.value = '';

    appendMessage('user', text);
    history.push({ role: 'user', text });

    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'ma2m-msg bot';
    loadingDiv.textContent = 'Réponse en cours...';
    messagesEl.appendChild(loadingDiv);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: history.slice(-12),
          sessionId,
          contact
        })
      });

      const data = await response.json();
      loadingDiv.remove();

      if (!response.ok || !data.reply) {
        appendMessage(
          'bot',
          data.error || 'Une erreur temporaire est survenue. Veuillez réessayer dans un instant.'
        );
      } else {
        appendMessage('bot', data.reply);
        history.push({ role: 'assistant', text: data.reply });

        if (data.escalated) {
          contactBoxEl.classList.add('visible');
        }
      }
    } catch (_) {
      loadingDiv.remove();
      appendMessage(
        'bot',
        'Impossible de joindre le service pour le moment. Veuillez vérifier votre connexion et réessayer.'
      );
    } finally {
      isSending = false;
      sendBtnEl.disabled = false;
      inputEl.focus();
    }
  });
})();

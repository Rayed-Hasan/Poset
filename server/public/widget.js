/**
 * Velora App - Public Web Ingestion Node
 * Deploy this script on external websites to render the chat widget.
 *
 * Usage:
 * <script src="https://api.velora.app/widget.js" data-velora-id="YOUR_BOT_ID"></script>
 */

(function () {
  // 1. Core Configuration & Setup
  const scriptTag = document.currentScript || document.querySelector('script[src*="widget.js"]');
  if (!scriptTag) {
    console.error('[Velora] Script tag not found. Cannot initialize widget.');
    return;
  }

  const botId = scriptTag.getAttribute('data-velora-id');
  if (!botId) {
    console.error('[Velora] data-velora-id attribute is missing. Cannot initialize widget.');
    return;
  }

  // Use the host of the script tag to determine the API base URL
  const scriptUrl = new URL(scriptTag.src);
  const API_BASE = scriptUrl.origin;
  
  // State
  let visitorId = localStorage.getItem('velora_vid');
  if (!visitorId) {
    visitorId = 'v_' + Math.random().toString(36).substring(2, 11) + Date.now();
    localStorage.setItem('velora_vid', visitorId);
  }
  
  let conversationId = localStorage.getItem(`velora_cid_${botId}`);
  let botConfig = null;
  let isOpen = false;

  // 2. Inject CSS
  const styles = `
    #velora-widget-container {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 999999;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    
    #velora-launcher {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: #111111;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 8px 24px rgba(0,0,0,0.15);
      transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s;
      border: 1px solid rgba(255,255,255,0.1);
    }
    
    #velora-launcher:hover {
      transform: scale(1.05);
      box-shadow: 0 12px 28px rgba(0,0,0,0.2);
    }

    #velora-launcher svg {
      width: 28px;
      height: 28px;
      transition: transform 0.3s;
    }

    #velora-window {
      position: absolute;
      bottom: 80px;
      right: 0;
      width: 380px;
      height: 600px;
      max-height: calc(100vh - 120px);
      background: #FAFAFA;
      border-radius: 20px;
      box-shadow: 0 12px 48px rgba(0,0,0,0.12);
      border: 1px solid rgba(0,0,0,0.08);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      opacity: 0;
      pointer-events: none;
      transform: translateY(20px) scale(0.95);
      transform-origin: bottom right;
      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }

    #velora-window.v-open {
      opacity: 1;
      pointer-events: all;
      transform: translateY(0) scale(1);
    }

    .v-header {
      background: #ffffff;
      padding: 16px 20px;
      border-bottom: 1px solid rgba(0,0,0,0.06);
      display: flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
    }

    .v-avatar {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: #111111;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 18px;
    }

    .v-header-info {
      flex: 1;
    }

    .v-bot-name {
      font-size: 15px;
      font-weight: 700;
      color: #111111;
      margin: 0 0 2px 0;
    }

    .v-bot-status {
      font-size: 12px;
      color: #737373;
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
    }

    .v-status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #10B981;
    }

    .v-chat-area {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .v-message {
      display: flex;
      flex-direction: column;
      max-width: 85%;
      animation: v-msg-in 0.3s ease-out forwards;
    }

    @keyframes v-msg-in {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .v-message.v-bot {
      align-self: flex-start;
    }

    .v-message.v-user {
      align-self: flex-end;
    }

    .v-bubble {
      padding: 12px 16px;
      font-size: 14px;
      line-height: 1.5;
      font-weight: 500;
    }

    .v-bot .v-bubble {
      background: #ffffff;
      color: #111111;
      border: 1px solid rgba(0,0,0,0.06);
      border-radius: 16px 16px 16px 4px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.02);
    }

    .v-user .v-bubble {
      background: #111111;
      color: #ffffff;
      border-radius: 16px 16px 4px 16px;
    }

    .v-input-area {
      padding: 16px;
      background: #ffffff;
      border-top: 1px solid rgba(0,0,0,0.06);
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .v-input {
      flex: 1;
      border: none;
      background: #F5F5F5;
      padding: 12px 16px;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 500;
      color: #111111;
      outline: none;
      transition: background 0.2s;
    }

    .v-input:focus {
      background: #EAEAEA;
    }

    .v-send-btn {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: #111111;
      color: white;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.2s;
    }

    .v-send-btn:hover {
      transform: scale(1.05);
    }
      
    .v-send-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
      transform: none;
    }

    .v-typing {
      display: flex;
      gap: 4px;
      padding: 14px 16px;
      align-items: center;
    }

    .v-typing-dot {
      width: 6px;
      height: 6px;
      background: #A3A3A3;
      border-radius: 50%;
      animation: v-bounce 1.4s infinite ease-in-out both;
    }

    .v-typing-dot:nth-child(1) { animation-delay: -0.32s; }
    .v-typing-dot:nth-child(2) { animation-delay: -0.16s; }

    @keyframes v-bounce {
      0%, 80%, 100% { transform: scale(0); }
      40% { transform: scale(1); }
    }
      
    @media (max-width: 480px) {
      #velora-window {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: 100%;
        max-height: none;
        border-radius: 0;
      }
    }
  `;

  const styleEl = document.createElement('style');
  styleEl.innerHTML = styles;
  document.head.appendChild(styleEl);

  // 3. Render DOM
  const container = document.createElement('div');
  container.id = 'velora-widget-container';

  const windowEl = document.createElement('div');
  windowEl.id = 'velora-window';
  windowEl.innerHTML = `
    <div class="v-header">
      <div class="v-avatar" id="v-bot-avatar">🤖</div>
      <div class="v-header-info">
        <h3 class="v-bot-name" id="v-bot-name-text">AI Agent</h3>
        <p class="v-bot-status"><span class="v-status-dot"></span> Replies instantly</p>
      </div>
    </div>
    <div class="v-chat-area" id="v-chat-area"></div>
    <div class="v-input-area">
      <input type="text" class="v-input" id="v-input" placeholder="Type your message..." />
      <button class="v-send-btn" id="v-send-btn" disabled>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
      </button>
    </div>
  `;

  const launcherEl = document.createElement('div');
  launcherEl.id = 'velora-launcher';
  launcherEl.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
    </svg>
  `;

  container.appendChild(windowEl);
  container.appendChild(launcherEl);
  document.body.appendChild(container);

  // Elements
  const chatArea = document.getElementById('v-chat-area');
  const inputEl = document.getElementById('v-input');
  const sendBtn = document.getElementById('v-send-btn');
  const nameEl = document.getElementById('v-bot-name-text');
  const avatarEl = document.getElementById('v-bot-avatar');

  // 4. Logic & Handlers
  function toggleWidget() {
    isOpen = !isOpen;
    if (isOpen) {
      windowEl.classList.add('v-open');
      launcherEl.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
      inputEl.focus();
    } else {
      windowEl.classList.remove('v-open');
      launcherEl.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>`;
    }
  }

  function appendMessage(text, sender) {
    const msgEl = document.createElement('div');
    msgEl.className = \`v-message v-\${sender}\`;
    msgEl.innerHTML = \`<div class="v-bubble">\${text}</div>\`;
    chatArea.appendChild(msgEl);
    chatArea.scrollTop = chatArea.scrollHeight;
  }

  function showTyping() {
    const typingEl = document.createElement('div');
    typingEl.id = 'v-typing';
    typingEl.className = 'v-message v-bot';
    typingEl.innerHTML = \`
      <div class="v-bubble v-typing">
        <div class="v-typing-dot"></div>
        <div class="v-typing-dot"></div>
        <div class="v-typing-dot"></div>
      </div>
    \`;
    chatArea.appendChild(typingEl);
    chatArea.scrollTop = chatArea.scrollHeight;
  }

  function hideTyping() {
    const typingEl = document.getElementById('v-typing');
    if (typingEl) typingEl.remove();
  }

  async function sendMessage() {
    const text = inputEl.value.trim();
    if (!text) return;

    // UI Updates
    inputEl.value = '';
    sendBtn.disabled = true;
    appendMessage(text, 'user');
    showTyping();

    try {
      const res = await fetch(\`\${API_BASE}/api/widget/message\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bot_id: botId,
          visitor_id: visitorId,
          message: text,
          conversation_id: conversationId
        })
      });

      const data = await res.json();
      hideTyping();

      if (!res.ok) {
        if (res.status === 429) {
          appendMessage("You're sending messages too quickly. Please slow down.", 'bot');
        } else {
          appendMessage("Sorry, I'm having trouble connecting right now.", 'bot');
        }
        return;
      }

      // Save conversation ID
      if (data.data?.conversation_id) {
        conversationId = data.data.conversation_id;
        localStorage.setItem(\`velora_cid_\${botId}\`, conversationId);
      }

      appendMessage(data.data?.reply || "Done.", 'bot');
    } catch (err) {
      console.error(err);
      hideTyping();
      appendMessage("Connection error. Please try again.", 'bot');
    } finally {
      sendBtn.disabled = false;
      inputEl.focus();
    }
  }

  // Bind Events
  launcherEl.addEventListener('click', toggleWidget);
  
  sendBtn.addEventListener('click', sendMessage);
  
  inputEl.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
  });
  
  inputEl.addEventListener('input', () => {
    sendBtn.disabled = inputEl.value.trim().length === 0;
  });

  // 5. Initialize Config
  async function initWidget() {
    try {
      const res = await fetch(\`\${API_BASE}/api/widget/config?bot_id=\${botId}\`);
      if (res.ok) {
        botConfig = await res.json();
        if (botConfig.data) {
          if (botConfig.data.name) nameEl.textContent = botConfig.data.name;
          if (botConfig.data.name) {
            avatarEl.textContent = botConfig.data.name.substring(0,2).toUpperCase();
            avatarEl.style.background = '#111111'; // can be customized from config later
          }
          appendMessage(botConfig.data.greeting || "Hi! How can I help you today?", 'bot');
        }
      }
    } catch (err) {
      console.error('[Velora] Failed to load config:', err);
      // Fallback
      appendMessage("Hi! How can I help you today?", 'bot');
    }
  }

  initWidget();

})();

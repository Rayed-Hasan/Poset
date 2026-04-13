/* eslint-disable no-var, no-undef */
/* =============================================================================
 * Velora Web Chat Widget
 * Version 2.0.0
 * Usage: <script src="https://your-domain.com/widget.js" data-bot-key="YOUR_KEY"></script>
 * ============================================================================= */
(function (window, document) {
  "use strict";

  // --- Config ---
  var script = document.currentScript || (function () {
    var scripts = document.getElementsByTagName("script");
    return scripts[scripts.length - 1];
  })();

  var BOT_API_KEY = script.getAttribute("data-bot-key");
  var API_BASE = script.getAttribute("data-api-url") || (script.src.replace("/widget.js", ""));
  var WIDGET_COLOR = script.getAttribute("data-color") || "#0A0A0A";
  var GREETING = script.getAttribute("data-greeting") || "Hello! How can I help you today?";

  if (!BOT_API_KEY) {
    if (window.console && window.console.warn) {
      window.console.warn("[Velora Widget] Missing data-bot-key attribute. Widget will not load.");
    }
    return;
  }

  // --- Visitor ID persistence ---
  var VISITOR_KEY = "velora_visitor_" + BOT_API_KEY.slice(0, 8);
  var visitorId = localStorage.getItem(VISITOR_KEY) || null;

  function getOrCreateVisitorId() {
    if (!visitorId) {
      visitorId = "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(VISITOR_KEY, visitorId);
    }
    return visitorId;
  }

  // --- Conversation history ---
  var conversationHistory = [];

  // --- API call ---
  function sendMessage(message, onDone, onError) {
    fetch(API_BASE + "/api/widget/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bot-api-key": BOT_API_KEY,
      },
      body: JSON.stringify({
        message: message,
        visitor_id: getOrCreateVisitorId(),
        conversation_history: conversationHistory.slice(-10),
      }),
    })
      .then(function (res) {
        if (!res.ok) throw new Error("API error " + res.status);
        return res.json();
      })
      .then(function (data) {
        var reply = data.data && data.data.reply ? data.data.reply : "I'm sorry, I couldn't process that.";
        onDone(reply);
      })
      .catch(function () {
        onError("Something went wrong. Please try again.");
      });
  }

  // --- DOM / Shadow DOM ---
  var host = document.createElement("div");
  host.id = "velora-widget-host";
  host.style.cssText = "position:fixed;bottom:24px;right:24px;z-index:2147483647;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;";
  document.body.appendChild(host);

  var shadow = host.attachShadow({ mode: "open" });

  var style = document.createElement("style");
  style.textContent = [
    "*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }",
    "#launcher { width: 56px; height: 56px; border-radius: 50%; background: " + WIDGET_COLOR + "; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 20px rgba(0,0,0,0.2); transition: transform 0.2s, box-shadow 0.2s; }",
    "#launcher:hover { transform: scale(1.05); box-shadow: 0 6px 28px rgba(0,0,0,0.3); }",
    "#launcher::before { content: ''; position: absolute; width: 56px; height: 56px; border-radius: 50%; border: 2px solid " + WIDGET_COLOR + "; animation: pulse 2.5s ease-out infinite; }",
    "@keyframes pulse { 0% { transform: scale(1); opacity: 0.6; } 100% { transform: scale(1.8); opacity: 0; } }",
    "#window { position: absolute; bottom: 68px; right: 0; width: 360px; background: #FFFFFF; border-radius: 20px; box-shadow: 0 8px 40px rgba(0,0,0,0.16), 0 2px 8px rgba(0,0,0,0.08); overflow: hidden; display: none; flex-direction: column; max-height: 520px; border: 1px solid rgba(0,0,0,0.08); }",
    "#window.open { display: flex; animation: slideUp 0.25s ease-out; }",
    "@keyframes slideUp { from { opacity: 0; transform: translateY(12px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }",
    "#header { background: " + WIDGET_COLOR + "; padding: 16px 18px; display: flex; align-items: center; gap: 12px; flex-shrink: 0; }",
    "#header .avatar { width: 36px; height: 36px; border-radius: 50%; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; font-size: 16px; }",
    "#header .info .name { font-size: 14px; font-weight: 700; color: #fff; }",
    "#header .info .status { font-size: 11px; color: rgba(255,255,255,0.7); display: flex; align-items: center; gap: 5px; margin-top: 2px; }",
    "#header .info .status::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #4ade80; }",
    "#messages { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }",
    "#messages::-webkit-scrollbar { width: 4px; }",
    "#messages::-webkit-scrollbar-thumb { background: #E5E5E5; border-radius: 4px; }",
    ".msg { max-width: 82%; padding: 10px 14px; border-radius: 16px; font-size: 13.5px; line-height: 1.55; word-break: break-word; }",
    ".msg.bot { align-self: flex-start; background: #F5F5F5; color: #0A0A0A; border-bottom-left-radius: 4px; }",
    ".msg.user { align-self: flex-end; background: " + WIDGET_COLOR + "; color: #FFFFFF; border-bottom-right-radius: 4px; }",
    ".typing { align-self: flex-start; background: #F5F5F5; padding: 10px 16px; border-radius: 16px; border-bottom-left-radius: 4px; display: flex; gap: 5px; align-items: center; }",
    ".typing span { width: 6px; height: 6px; border-radius: 50%; background: #9CA3AF; animation: bounce 1.2s ease-in-out infinite; }",
    ".typing span:nth-child(2) { animation-delay: 0.15s; }",
    ".typing span:nth-child(3) { animation-delay: 0.3s; }",
    "@keyframes bounce { 0%, 80%, 100% { transform: translateY(0); } 40% { transform: translateY(-6px); } }",
    "#input-area { border-top: 1px solid #F0F0F0; padding: 12px; display: flex; gap: 8px; align-items: flex-end; flex-shrink: 0; }",
    "#input { flex: 1; border: 1px solid #E5E5E5; border-radius: 12px; padding: 10px 14px; font-size: 13.5px; font-family: inherit; resize: none; max-height: 96px; outline: none; color: #0A0A0A; transition: border-color 0.15s; line-height: 1.4; }",
    "#input:focus { border-color: " + WIDGET_COLOR + "; }",
    "#send { width: 38px; height: 38px; border-radius: 10px; background: " + WIDGET_COLOR + "; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: opacity 0.2s; }",
    "#send:disabled { opacity: 0.4; cursor: not-allowed; }",
    "#send svg { fill: #fff; }",
    "#branding { text-align: center; padding: 8px; font-size: 10.5px; color: #9CA3AF; }",
    "#branding a { color: #9CA3AF; text-decoration: none; }",
    "#branding a:hover { color: #0A0A0A; }",
    "@media (max-width: 480px) { #velora-widget-host { right: 14px !important; bottom: 14px !important; } #window { width: min(92vw, 360px); max-height: min(78vh, 520px); } }"
  ].join("\n");

  shadow.appendChild(style);

  var container = document.createElement("div");
  container.innerHTML = [
    '<div id="window">',
    '  <div id="header">',
    '    <div class="avatar">&#129302;</div>',
    '    <div class="info">',
    '      <div class="name">AI Assistant</div>',
    '      <div class="status">Online now</div>',
    "    </div>",
    "  </div>",
    '  <div id="messages"></div>',
    '  <div id="input-area">',
    '    <textarea id="input" rows="1" placeholder="Type a message..." maxlength="1000"></textarea>',
    '    <button id="send" aria-label="Send">',
    '      <svg width="16" height="16" viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>',
    "    </button>",
    "  </div>",
    '  <div id="branding"><a href="https://velora.ai" target="_blank" rel="noopener">Powered by Velora</a></div>',
    "</div>",
    '<button id="launcher" aria-label="Open chat">',
    '  <svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>',
    "</button>",
  ].join("");
  shadow.appendChild(container);

  var win = shadow.getElementById("window");
  var launcher = shadow.getElementById("launcher");
  var messages = shadow.getElementById("messages");
  var input = shadow.getElementById("input");
  var send = shadow.getElementById("send");
  var isOpen = false;
  var isSending = false;

  function addMessage(text, role) {
    var div = document.createElement("div");
    div.className = "msg " + role;
    div.textContent = text;
    messages.appendChild(div);
    scrollToBottom();
  }

  function showTyping() {
    var div = document.createElement("div");
    div.className = "typing";
    div.id = "typing-indicator";
    div.innerHTML = "<span></span><span></span><span></span>";
    messages.appendChild(div);
    scrollToBottom();
  }

  function hideTyping() {
    var t = shadow.getElementById("typing-indicator");
    if (t && t.parentNode) {
      t.parentNode.removeChild(t);
    }
  }

  function scrollToBottom() {
    messages.scrollTop = messages.scrollHeight;
  }

  function autoResizeInput() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 96) + "px";
  }

  function openChat() {
    isOpen = true;
    win.classList.add("open");
    launcher.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
    if (messages.children.length === 0) {
      addMessage(GREETING, "bot");
    }
    setTimeout(function () { input.focus(); }, 100);
  }

  function closeChat() {
    isOpen = false;
    win.classList.remove("open");
    launcher.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>';
  }

  function handleSend() {
    var text = input.value.replace(/^\s+|\s+$/g, "");
    if (!text || isSending) return;

    isSending = true;
    send.disabled = true;
    input.value = "";
    input.style.height = "auto";

    addMessage(text, "user");
    conversationHistory.push({ role: "user", content: text });

    showTyping();

    sendMessage(
      text,
      function (reply) {
        hideTyping();
        addMessage(reply, "bot");
        conversationHistory.push({ role: "assistant", content: reply });
        isSending = false;
        send.disabled = false;
      },
      function (errMsg) {
        hideTyping();
        addMessage(errMsg, "bot");
        isSending = false;
        send.disabled = false;
      }
    );
  }

  launcher.addEventListener("click", function () {
    if (isOpen) closeChat();
    else openChat();
  });

  send.addEventListener("click", handleSend);

  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  input.addEventListener("input", autoResizeInput);

})(window, document);

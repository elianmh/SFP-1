// chat.js — South Florida Patio chat widget
// Requires user name + email/phone before first message.
// Topic-guards messages to patio/outdoor subjects.

const PATIO_KEYWORDS = [
  'patio','pergola','outdoor','kitchen','gazebo','backyard','roof','shade',
  'structure','cover','deck','price','cost','quote','estimate','install',
  'design','material','aluminum','wood','size','space','florida','miami',
  'permit','hoa','contract','timeline','color','model','package','bioclimatic',
  'louver','awning','screen','enclosure','pool','grill','bbq','project',
  'build','construction','service','product','order','warranty','maintenance',
  'repair','south florida','sfp','kokomo','canopy','trellis','carport',
  'help','question','info','interested','available','how much','how long'
];

function isOnTopic(text) {
  const lower = text.toLowerCase();
  return PATIO_KEYWORDS.some(kw => lower.includes(kw));
}

let chatModal, chatMessages, chatInput;
let isChatOpen  = false;
let sessionId   = null;
let userInfo    = null;
let waitingForInfo = true;

export function initChat() {
  // Restore session from localStorage
  const saved = localStorage.getItem('sfp_chat_session');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      sessionId  = parsed.sessionId;
      userInfo   = parsed.userInfo;
      waitingForInfo = false;
    } catch { /* ignore */ }
  }

  injectChatUI();

  document.getElementById('chat-toggle-btn').addEventListener('click', toggleChat);
  document.getElementById('chat-close-btn').addEventListener('click', closeChat);
  document.getElementById('chat-send-btn').addEventListener('click', handleSend);
  document.getElementById('chat-input-field').addEventListener('keypress', e => {
    if (e.key === 'Enter') handleSend();
  });
  document.getElementById('chat-info-submit').addEventListener('click', submitUserInfo);
  document.getElementById('chat-info-name').addEventListener('keypress', e => { if (e.key === 'Enter') document.getElementById('chat-info-email').focus(); });
  document.getElementById('chat-info-email').addEventListener('keypress', e => { if (e.key === 'Enter') submitUserInfo(); });
}

function injectChatUI() {
  const html = `
    <style>
      /* Subtle, always-on "breathing" motion so the chat button stays
         noticeable without being distracting — active on every page,
         independent of any modal/drawer state. */
      @keyframes chatBreathe {
        0%, 100% { transform: scale(1); }
        50%      { transform: scale(1.07); }
      }
      #chat-toggle-btn {
        animation: chatBreathe 2.8s ease-in-out infinite;
      }
      #chat-toggle-btn:hover {
        animation-play-state: paused;
      }
    </style>
    <button id="chat-toggle-btn" style="position:fixed;bottom:22px;right:22px;width:58px;height:58px;border-radius:50%;background:transparent;border:none;box-shadow:none;z-index:9999;display:flex;align-items:center;justify-content:center;transition:transform 0.25s ease;" aria-label="Open chat">
      <img src="/images/chat-icon.png" alt="" width="52" height="52" style="pointer-events:none;filter:drop-shadow(0 4px 10px rgba(0,0,0,0.35));" />
    </button>

    <div id="ai-chat-window" style="position:fixed;bottom:92px;right:22px;width:340px;max-width:calc(100vw - 32px);background:var(--color-bg-card,#fff);border:1px solid var(--color-border,#e5e7eb);border-radius:14px;display:none;flex-direction:column;z-index:9999;box-shadow:0 12px 36px rgba(0,0,0,0.18);overflow:hidden;">

      <div style="background:var(--color-bg-secondary,#111);padding:14px 18px;border-bottom:1px solid var(--color-border,#e5e7eb);display:flex;justify-content:space-between;align-items:center;">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="width:9px;height:9px;background:#22c55e;border-radius:50%;box-shadow:0 0 6px #22c55e;"></div>
          <span style="font-size:0.9rem;font-weight:600;color:var(--color-text-primary,#fff);">South Florida Patio</span>
        </div>
        <button id="chat-close-btn" style="background:none;border:none;color:var(--color-text-muted,#9ca3af);font-size:1.4rem;line-height:1;padding:0 2px;">&times;</button>
      </div>

      <div id="chat-info-panel" style="padding:20px 18px;display:flex;flex-direction:column;gap:10px;">
        <p style="font-size:0.84rem;color:var(--color-text-muted,#6b7280);line-height:1.5;margin-bottom:4px;">Before we start, please introduce yourself:</p>
        <input id="chat-info-name" placeholder="Your name *" style="padding:9px 12px;border:1px solid var(--color-border,#e5e7eb);border-radius:8px;background:var(--color-bg-primary,#fff);color:var(--color-text-primary,#111);font-size:0.85rem;outline:none;" />
        <input id="chat-info-email" type="email" placeholder="Email *" style="padding:9px 12px;border:1px solid var(--color-border,#e5e7eb);border-radius:8px;background:var(--color-bg-primary,#fff);color:var(--color-text-primary,#111);font-size:0.85rem;outline:none;" />
        <input id="chat-info-phone" type="tel" placeholder="Phone (optional)" style="padding:9px 12px;border:1px solid var(--color-border,#e5e7eb);border-radius:8px;background:var(--color-bg-primary,#fff);color:var(--color-text-primary,#111);font-size:0.85rem;outline:none;" />
        <p id="chat-info-error" style="color:#dc2626;font-size:0.78rem;display:none;"></p>
        <button id="chat-info-submit" style="background:var(--color-gold,#FD9A32);border:none;border-radius:8px;padding:10px;font-size:0.85rem;font-weight:600;color:#000;">Start Chat →</button>
      </div>

      <div id="chat-messages-panel" style="display:none;flex-direction:column;flex:1;">
        <div id="chat-messages" style="flex:1;padding:16px;overflow-y:auto;max-height:320px;display:flex;flex-direction:column;gap:10px;font-size:0.85rem;"></div>
        <div style="padding:12px 14px;border-top:1px solid var(--color-border,#e5e7eb);display:flex;gap:8px;background:var(--color-bg-secondary,#111);">
          <input type="text" id="chat-input-field" placeholder="Ask about our pergolas, patio covers…" style="flex:1;background:var(--color-bg-primary,rgba(255,255,255,0.08));border:1px solid var(--color-border,rgba(255,255,255,0.12));border-radius:20px;padding:9px 14px;color:var(--color-text-primary,#fff);font-size:0.83rem;outline:none;" />
          <button id="chat-send-btn" style="background:var(--color-gold,#FD9A32);border:none;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
          </button>
        </div>
      </div>

    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
  chatModal    = document.getElementById('ai-chat-window');
  chatMessages = document.getElementById('chat-messages');
  chatInput    = document.getElementById('chat-input-field');

  // If session already exists, skip info panel
  if (!waitingForInfo) showMessagesPanel();
}

function showMessagesPanel() {
  document.getElementById('chat-info-panel').style.display    = 'none';
  document.getElementById('chat-messages-panel').style.display = 'flex';
  waitingForInfo = false;
}

function toggleChat() {
  isChatOpen = !isChatOpen;
  chatModal.style.display = isChatOpen ? 'flex' : 'none';
  if (isChatOpen && !waitingForInfo) chatInput.focus();
  if (isChatOpen && waitingForInfo)  document.getElementById('chat-info-name').focus();
}

function closeChat() {
  isChatOpen = false;
  chatModal.style.display = 'none';
}

async function submitUserInfo() {
  const name  = document.getElementById('chat-info-name').value.trim();
  const email = document.getElementById('chat-info-email').value.trim();
  const phone = document.getElementById('chat-info-phone').value.trim();
  const errEl = document.getElementById('chat-info-error');

  if (!name) { errEl.textContent = 'Please enter your name.'; errEl.style.display = 'block'; return; }
  if (!email) { errEl.textContent = 'Please enter your email.'; errEl.style.display = 'block'; return; }
  errEl.style.display = 'none';

  const btn = document.getElementById('chat-info-submit');
  btn.textContent = 'Starting…'; btn.disabled = true;

  try {
    const res = await fetch('/api/chat/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, phone: phone || undefined }),
    });
    const data = await res.json();
    if (!res.ok) { errEl.textContent = data.error || 'Could not start chat.'; errEl.style.display = 'block'; return; }

    sessionId = data.sessionId;
    userInfo  = { name, email, phone };
    localStorage.setItem('sfp_chat_session', JSON.stringify({ sessionId, userInfo }));

    showMessagesPanel();
    appendMessage(data.welcome, 'bot');
    chatInput.focus();
  } catch {
    errEl.textContent = 'Connection error. Please try again.';
    errEl.style.display = 'block';
  } finally {
    btn.textContent = 'Start Chat →'; btn.disabled = false;
  }
}

function appendMessage(text, sender) {
  const div = document.createElement('div');
  div.style.lineHeight = '1.5';
  div.style.maxWidth   = '82%';
  div.style.padding    = '9px 13px';
  div.style.borderRadius = sender === 'user' ? '14px 14px 3px 14px' : '14px 14px 14px 3px';
  div.style.alignSelf    = sender === 'user' ? 'flex-end' : 'flex-start';
  div.style.background   = sender === 'user' ? 'var(--color-gold,#FD9A32)' : 'var(--color-bg-primary,rgba(255,255,255,0.08))';
  div.style.color        = sender === 'user' ? '#000' : 'var(--color-text-primary,#fff)';
  if (sender !== 'user') div.style.border = '1px solid var(--color-border,rgba(255,255,255,0.10))';
  div.textContent = text;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function showTyping() {
  const div = document.createElement('div');
  div.id = 'chat-typing';
  div.style.alignSelf  = 'flex-start';
  div.style.color      = 'var(--color-text-muted,#9ca3af)';
  div.style.fontSize   = '0.78rem';
  div.style.padding    = '4px 6px';
  div.textContent = '●●●';
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function handleSend() {
  const text = chatInput.value.trim();
  if (!text || !sessionId) return;

  if (!isOnTopic(text)) {
    appendMessage(text, 'user');
    chatInput.value = '';
    appendMessage("I'm here to help with South Florida Patio products and services — pergolas, patio covers, outdoor kitchens, etc. Could you ask something related to those? 😊", 'bot');
    return;
  }

  appendMessage(text, 'user');
  chatInput.value = '';
  showTyping();

  try {
    const res = await fetch('/api/chat/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, content: text }),
    });
    const data = await res.json();
    document.getElementById('chat-typing')?.remove();
    appendMessage(data.reply || "Thanks for your message! Our team will follow up shortly.", 'bot');
  } catch {
    document.getElementById('chat-typing')?.remove();
    appendMessage("Sorry, I'm having trouble connecting. Please call us at (786) 905-3545.", 'bot');
  }
}

document.addEventListener('DOMContentLoaded', initChat);

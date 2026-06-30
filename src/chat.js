// chat.js - UI and Front-End Stub for LLM Chat Assistant

let chatModal;
let chatMessages;
let chatInput;
let isChatOpen = false;

export function initChat() {
  injectChatUI();

  document.getElementById('chat-toggle-btn').addEventListener('click', toggleChat);
  document.getElementById('chat-close-btn').addEventListener('click', closeChat);
  document.getElementById('chat-send-btn').addEventListener('click', handleSend);
  document.getElementById('chat-input-field').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSend();
  });
}

function injectChatUI() {
  const chatHTML = `
    <!-- Floating Chat Toggle -->
    <button id="chat-toggle-btn" style="position: fixed; bottom: 20px; right: 20px; width: 60px; height: 60px; border-radius: 50%; background: var(--color-gold); border: none; box-shadow: 0 4px 15px rgba(0,0,0,0.3); z-index: 9999; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.3s ease;">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
    </button>

    <!-- Chat Modal -->
    <div id="ai-chat-window" style="position: fixed; bottom: 90px; right: 20px; width: 350px; height: 500px; background: var(--color-bg-card); border: 1px solid var(--color-border); border-radius: 12px; display: none; flex-direction: column; z-index: 9999; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      
      <!-- Chat Header -->
      <div style="background: var(--color-bg-secondary); padding: 15px 20px; border-bottom: 1px solid var(--color-border); display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div style="width: 10px; height: 10px; background: #3A7D44; border-radius: 50%; box-shadow: 0 0 5px #3A7D44;"></div>
          <span style="font-family: var(--font-display); font-size: 16px; font-weight: 500;">AI Assistant</span>
        </div>
        <button id="chat-close-btn" style="background: none; border: none; color: var(--color-text-muted); font-size: 1.5rem; cursor: pointer;">&times;</button>
      </div>

      <!-- Messages Area -->
      <div id="chat-messages" style="flex: 1; padding: 20px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; font-family: var(--font-body); font-size: 14px;">
        <div style="align-self: flex-start; background: var(--color-bg-primary); padding: 10px 15px; border-radius: 12px 12px 12px 0; border: 1px solid var(--color-border); max-width: 85%; line-height: 1.5;">
          Hello! I'm the South Florida Patio AI Assistant. I can help you with our design packages, KoKoMo grills, or our engineering process. What are you looking for today?
        </div>
      </div>

      <!-- Input Area -->
      <div style="padding: 15px; border-top: 1px solid var(--color-border); background: var(--color-bg-secondary); display: flex; gap: 10px;">
        <input type="text" id="chat-input-field" placeholder="Ask me anything..." style="flex: 1; background: var(--color-bg-primary); border: 1px solid var(--color-border); border-radius: 20px; padding: 10px 15px; color: var(--color-text-primary); outline: none;">
        <button id="chat-send-btn" style="background: var(--color-gold); border: none; width: 40px; height: 40px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </div>

    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', chatHTML);
  chatModal = document.getElementById('ai-chat-window');
  chatMessages = document.getElementById('chat-messages');
  chatInput = document.getElementById('chat-input-field');
}

function toggleChat() {
  isChatOpen = !isChatOpen;
  chatModal.style.display = isChatOpen ? 'flex' : 'none';
  if (isChatOpen) chatInput.focus();
}

function closeChat() {
  isChatOpen = false;
  chatModal.style.display = 'none';
}

function appendMessage(text, sender) {
  const div = document.createElement('div');
  div.style.padding = '10px 15px';
  div.style.maxWidth = '85%';
  div.style.lineHeight = '1.5';
  
  if (sender === 'user') {
    div.style.alignSelf = 'flex-end';
    div.style.background = 'var(--color-gold)';
    div.style.color = '#000';
    div.style.borderRadius = '12px 12px 0 12px';
  } else {
    div.style.alignSelf = 'flex-start';
    div.style.background = 'var(--color-bg-primary)';
    div.style.border = '1px solid var(--color-border)';
    div.style.borderRadius = '12px 12px 12px 0';
  }
  
  div.textContent = text;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function handleSend() {
  const text = chatInput.value.trim();
  if (!text) return;

  // Append user message
  appendMessage(text, 'user');
  chatInput.value = '';

  // Show typing indicator
  const typingDiv = document.createElement('div');
  typingDiv.id = 'typing-indicator';
  typingDiv.style.alignSelf = 'flex-start';
  typingDiv.style.color = 'var(--color-text-muted)';
  typingDiv.style.fontSize = '12px';
  typingDiv.style.padding = '5px 10px';
  typingDiv.textContent = 'Typing...';
  chatMessages.appendChild(typingDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  // CALL BACKEND LLM STUB
  try {
    const aiResponse = await fetchAIResponse(text);
    typingDiv.remove();
    appendMessage(aiResponse, 'ai');
  } catch (error) {
    typingDiv.remove();
    appendMessage("I'm sorry, I'm having trouble connecting to the knowledge base right now.", 'ai');
  }
}

// ==========================================
// AI BACKEND CONNECTOR STUB
// ==========================================
async function fetchAIResponse(userMessage) {
  // TO-DO: When moving to Replit, replace this fake delay and response
  // with a real fetch('/api/chat', { method: 'POST', body: JSON.stringify({message: userMessage}) })
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve("This is a placeholder response. To enable real AI answers, connect your OpenAI or LangChain endpoint here. The AI will be able to read /api/catalog.json to assist the user!");
    }, 1500);
  });
}

document.addEventListener('DOMContentLoaded', initChat);

// ============ КОНФИГУРАЦИЯ ============
const API_URL = window.location.origin + '/api';
const WS_URL = `ws://${window.location.host}`;

// ============ СОСТОЯНИЕ ПРИЛОЖЕНИЯ ============
const state = {
  user: null,
  token: localStorage.getItem('token'),
  currentChatId: null,
  chats: [],
  messages: [],
  ws: null,
  typingTimeout: null,
};

// ============ DOM ЭЛЕМЕНТЫ ============
const elements = {
  // Контейнеры
  authContainer: document.getElementById('auth-container'),
  chatContainer: document.getElementById('chat-container'),
  
  // Авторизация
  loginForm: document.getElementById('login-form'),
  registerForm: document.getElementById('register-form'),
  loginEmail: document.getElementById('login-email'),
  loginPassword: document.getElementById('login-password'),
  registerUsername: document.getElementById('register-username'),
  registerEmail: document.getElementById('register-email'),
  registerPassword: document.getElementById('register-password'),
  authError: document.getElementById('auth-error'),
  tabs: document.querySelectorAll('.tab'),
  
  // Основной интерфейс
  userName: document.getElementById('user-name'),
  userAvatar: document.getElementById('user-avatar'),
  logoutBtn: document.getElementById('logout-btn'),
  newChatBtn: document.getElementById('new-chat-btn'),
  searchChats: document.getElementById('search-chats'),
  chatsList: document.getElementById('chats-list'),
  
  // Чат
  emptyState: document.getElementById('empty-state'),
  activeChat: document.getElementById('active-chat'),
  chatName: document.getElementById('chat-name'),
  chatMembers: document.getElementById('chat-members'),
  chatMembersBtn: document.getElementById('chat-members-btn'),
  editChatBtn: document.getElementById('edit-chat-btn'),
  deleteChatBtn: document.getElementById('delete-chat-btn'),
  messagesContainer: document.getElementById('messages-container'),
  typingIndicator: document.getElementById('typing-indicator'),
  messageForm: document.getElementById('message-form'),
  messageInput: document.getElementById('message-input'),
  
  // Модальные окна
  createChatModal: document.getElementById('create-chat-modal'),
  createChatForm: document.getElementById('create-chat-form'),
  chatNameInput: document.getElementById('chat-name-input'),
  
  editChatModal: document.getElementById('edit-chat-modal'),
  editChatForm: document.getElementById('edit-chat-form'),
  editChatName: document.getElementById('edit-chat-name'),
  
  membersModal: document.getElementById('members-modal'),
  membersList: document.getElementById('members-list'),
  searchUsersInput: document.getElementById('search-users-input'),
  searchUsersResults: document.getElementById('search-users-results'),
  
  editMessageModal: document.getElementById('edit-message-modal'),
  editMessageForm: document.getElementById('edit-message-form'),
  editMessageText: document.getElementById('edit-message-text'),
  
  confirmModal: document.getElementById('confirm-modal'),
  confirmTitle: document.getElementById('confirm-title'),
  confirmMessage: document.getElementById('confirm-message'),
  confirmBtn: document.getElementById('confirm-btn'),
  
  notifications: document.getElementById('notifications'),
};

// ============ API ФУНКЦИИ ============
async function apiRequest(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Произошла ошибка');
    }

    return data;
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
}

// ============ АУТЕНТИФИКАЦИЯ ============
async function register(username, email, password) {
  const data = await apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, email, password }),
  });

  state.token = data.data.token;
  state.user = data.data.user;
  localStorage.setItem('token', state.token);

  return data;
}

async function login(email, password) {
  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  state.token = data.data.token;
  state.user = data.data.user;
  localStorage.setItem('token', state.token);

  return data;
}

async function getProfile() {
  const data = await apiRequest('/auth/me');
  state.user = data.data;
  return data.data;
}

function logout() {
  state.token = null;
  state.user = null;
  state.currentChatId = null;
  state.chats = [];
  state.messages = [];
  localStorage.removeItem('token');

  if (state.ws) {
    state.ws.close();
    state.ws = null;
  }

  showAuth();
}

// ============ WEBSOCKET ============
function connectWebSocket() {
  if (state.ws) {
    state.ws.close();
  }

  state.ws = new WebSocket(`${WS_URL}?token=${state.token}`);

  state.ws.onopen = () => {
    console.log('WebSocket подключён');
    showNotification('Подключено к серверу', 'success');
  };

  state.ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    handleWebSocketMessage(message);
  };

  state.ws.onclose = () => {
    console.log('WebSocket отключён');
    // Переподключение через 3 секунды
    setTimeout(() => {
      if (state.token) {
        connectWebSocket();
      }
    }, 3000);
  };

  state.ws.onerror = (error) => {
    console.error('WebSocket ошибка:', error);
  };
}

function handleWebSocketMessage(message) {
  const { type, data } = message;

  switch (type) {
    case 'CONNECTED':
      console.log('WS Connected:', data);
      break;

    case 'NEW_MESSAGE':
      if (data.chat_id === state.currentChatId) {
        state.messages.push(data);
        renderMessages();
        scrollToBottom();
      }
      // Обновляем превью в списке чатов
      updateChatPreview(data.chat_id, data.text);
      break;

    case 'MESSAGE_UPDATED':
      if (data.chat_id === state.currentChatId) {
        const index = state.messages.findIndex(m => m.id === data.id);
        if (index !== -1) {
          state.messages[index] = data;
          renderMessages();
        }
      }
      break;

    case 'MESSAGE_DELETED':
      if (data.chat_id === state.currentChatId) {
        state.messages = state.messages.filter(m => m.id !== data.id);
        renderMessages();
      }
      break;

    case 'CHAT_CREATED':
      // Проверяем, что чата ещё нет в списке (избегаем дублирования)
      if (!state.chats.find(c => c.id === data.id)) {
        state.chats.unshift(data);
        renderChats();
      }
      break;

    case 'CHAT_UPDATED':
      const chatIndex = state.chats.findIndex(c => c.id === data.id);
      if (chatIndex !== -1) {
        state.chats[chatIndex] = { ...state.chats[chatIndex], ...data };
        renderChats();
        if (state.currentChatId === data.id) {
          elements.chatName.textContent = data.name;
        }
      }
      break;

    case 'CHAT_DELETED':
      state.chats = state.chats.filter(c => c.id !== data.id);
      renderChats();
      if (state.currentChatId === data.id) {
        state.currentChatId = null;
        showEmptyState();
      }
      break;

    case 'ADDED_TO_CHAT':
      state.chats.unshift(data);
      renderChats();
      showNotification(`Вы добавлены в чат "${data.name}"`, 'info');
      break;

    case 'REMOVED_FROM_CHAT':
      state.chats = state.chats.filter(c => c.id !== data.chat_id);
      renderChats();
      if (state.currentChatId === data.chat_id) {
        state.currentChatId = null;
        showEmptyState();
      }
      showNotification('Вы удалены из чата', 'warning');
      break;

    case 'MEMBER_ADDED':
    case 'MEMBER_REMOVED':
      if (state.currentChatId === data.chat_id) {
        loadChatMembers(data.chat_id);
      }
      break;

    case 'USER_TYPING':
      if (data.chatId === state.currentChatId && data.userId !== state.user.id) {
        showTypingIndicator(data.userId);
      }
      break;

    case 'USER_STOP_TYPING':
      if (data.chatId === state.currentChatId) {
        hideTypingIndicator();
      }
      break;

    case 'JOINED_CHAT':
      console.log('Присоединились к чату:', data.chatId);
      break;

    case 'ERROR':
      showNotification(data.message, 'error');
      break;
  }
}

function sendWSMessage(type, data) {
  if (state.ws && state.ws.readyState === WebSocket.OPEN) {
    state.ws.send(JSON.stringify({ type, data }));
  }
}

function joinChat(chatId) {
  sendWSMessage('JOIN_CHAT', { chatId });
}

function leaveChat() {
  sendWSMessage('LEAVE_CHAT', {});
}

// ============ ЧАТЫ ============
async function loadChats() {
  try {
    const data = await apiRequest('/chats');
    state.chats = data.data;
    renderChats();
  } catch (error) {
    showNotification('Ошибка загрузки чатов', 'error');
  }
}

async function createChat(name) {
  try {
    const data = await apiRequest('/chats', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    
    state.chats.unshift(data.data);
    renderChats();
    selectChat(data.data.id);
    showNotification('Чат создан', 'success');
    
    return data.data;
  } catch (error) {
    showNotification(error.message, 'error');
    throw error;
  }
}

async function updateChat(chatId, name) {
  try {
    const data = await apiRequest(`/chats/${chatId}`, {
      method: 'PUT',
      body: JSON.stringify({ name }),
    });

    const index = state.chats.findIndex(c => c.id === chatId);
    if (index !== -1) {
      state.chats[index] = { ...state.chats[index], ...data.data };
      renderChats();
    }

    if (state.currentChatId === chatId) {
      elements.chatName.textContent = data.data.name;
    }

    showNotification('Чат обновлён', 'success');
    return data.data;
  } catch (error) {
    showNotification(error.message, 'error');
    throw error;
  }
}

async function deleteChat(chatId) {
  try {
    await apiRequest(`/chats/${chatId}`, { method: 'DELETE' });

    state.chats = state.chats.filter(c => c.id !== chatId);
    renderChats();

    if (state.currentChatId === chatId) {
      state.currentChatId = null;
      showEmptyState();
    }

    showNotification('Чат удалён', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
    throw error;
  }
}

async function selectChat(chatId) {
  if (state.currentChatId) {
    leaveChat();
  }

  state.currentChatId = chatId;
  joinChat(chatId);

  // Обновляем UI
  document.querySelectorAll('.chat-item').forEach(item => {
    item.classList.toggle('active', parseInt(item.dataset.chatId) === chatId);
  });

  const chat = state.chats.find(c => c.id === chatId);
  if (chat) {
    elements.chatName.textContent = chat.name;
    elements.chatMembers.textContent = `${chat.members?.length || 1} участник(ов)`;
  }

  showActiveChat();
  await loadMessages(chatId);
}

function updateChatPreview(chatId, text) {
  const chatItem = document.querySelector(`.chat-item[data-chat-id="${chatId}"]`);
  if (chatItem) {
    const preview = chatItem.querySelector('.chat-preview');
    if (preview) {
      preview.textContent = text.substring(0, 50) + (text.length > 50 ? '...' : '');
    }
  }
}

// ============ СООБЩЕНИЯ ============
async function loadMessages(chatId) {
  try {
    elements.messagesContainer.innerHTML = '<div class="loading">Загрузка сообщений...</div>';
    
    const data = await apiRequest(`/messages/chat/${chatId}`);
    state.messages = data.data.messages;
    renderMessages();
    scrollToBottom();
  } catch (error) {
    elements.messagesContainer.innerHTML = '<div class="error">Ошибка загрузки сообщений</div>';
    showNotification('Ошибка загрузки сообщений', 'error');
  }
}

async function sendMessage(text) {
  try {
    const data = await apiRequest('/messages', {
      method: 'POST',
      body: JSON.stringify({ text, chat_id: state.currentChatId }),
    });

    // Сообщение придёт через WebSocket, но добавим его сразу для отзывчивости
    if (!state.messages.find(m => m.id === data.data.id)) {
      state.messages.push(data.data);
      renderMessages();
      scrollToBottom();
    }

    return data.data;
  } catch (error) {
    showNotification(error.message, 'error');
    throw error;
  }
}

async function updateMessage(messageId, text) {
  try {
    const data = await apiRequest(`/messages/${messageId}`, {
      method: 'PUT',
      body: JSON.stringify({ text }),
    });

    const index = state.messages.findIndex(m => m.id === messageId);
    if (index !== -1) {
      state.messages[index] = data.data;
      renderMessages();
    }

    showNotification('Сообщение обновлено', 'success');
    return data.data;
  } catch (error) {
    showNotification(error.message, 'error');
    throw error;
  }
}

async function deleteMessage(messageId) {
  try {
    await apiRequest(`/messages/${messageId}`, { method: 'DELETE' });

    state.messages = state.messages.filter(m => m.id !== messageId);
    renderMessages();

    showNotification('Сообщение удалено', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
    throw error;
  }
}

// ============ УЧАСТНИКИ ============
async function loadChatMembers(chatId) {
  try {
    const data = await apiRequest(`/chats/${chatId}/members`);
    return data.data;
  } catch (error) {
    showNotification('Ошибка загрузки участников', 'error');
    return [];
  }
}

async function searchUsers(query) {
  try {
    const data = await apiRequest(`/auth/users/search?q=${encodeURIComponent(query)}`);
    return data.data;
  } catch (error) {
    return [];
  }
}

async function addMember(chatId, userId) {
  try {
    const data = await apiRequest(`/chats/${chatId}/members`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId }),
    });

    showNotification('Участник добавлен', 'success');
    return data.data;
  } catch (error) {
    showNotification(error.message, 'error');
    throw error;
  }
}

async function removeMember(chatId, userId) {
  try {
    const data = await apiRequest(`/chats/${chatId}/members/${userId}`, {
      method: 'DELETE',
    });

    showNotification('Участник удалён', 'success');
    return data.data;
  } catch (error) {
    showNotification(error.message, 'error');
    throw error;
  }
}

// ============ РЕНДЕРИНГ ============
function renderChats() {
  if (state.chats.length === 0) {
    elements.chatsList.innerHTML = `
      <div class="empty-chats">
        <p>Нет чатов</p>
        <p>Создайте новый чат!</p>
      </div>
    `;
    return;
  }

  elements.chatsList.innerHTML = state.chats.map(chat => `
    <div class="chat-item ${chat.id === state.currentChatId ? 'active' : ''}" data-chat-id="${chat.id}">
      <div class="chat-avatar">${chat.name.charAt(0).toUpperCase()}</div>
      <div class="chat-details">
        <div class="chat-title">${escapeHtml(chat.name)}</div>
        <div class="chat-preview">${escapeHtml(chat.last_message || 'Нет сообщений')}</div>
      </div>
      <div class="chat-meta">
        <div class="chat-time">${formatDate(chat.last_message_at || chat.created_at)}</div>
        ${chat.message_count > 0 ? `<div class="chat-unread">${chat.message_count}</div>` : ''}
      </div>
    </div>
  `).join('');

  // Добавляем обработчики кликов
  document.querySelectorAll('.chat-item').forEach(item => {
    item.addEventListener('click', () => {
      selectChat(parseInt(item.dataset.chatId));
    });
  });
}

function renderMessages() {
  if (state.messages.length === 0) {
    elements.messagesContainer.innerHTML = `
      <div class="empty-messages">
        <p>Нет сообщений</p>
        <p>Начните общение!</p>
      </div>
    `;
    return;
  }

  elements.messagesContainer.innerHTML = state.messages.map(message => {
    const isOwn = message.user_id === state.user.id;
    const isEdited = message.updated_at !== message.created_at;

    return `
      <div class="message ${isOwn ? 'own' : 'other'}" data-message-id="${message.id}">
        <div class="message-content">
          ${!isOwn ? `<div class="message-sender">${escapeHtml(message.username)}</div>` : ''}
          <div class="message-text">${escapeHtml(message.text)}</div>
          <div class="message-meta">
            <span class="message-time">${formatTime(message.created_at)}</span>
            ${isEdited ? '<span class="message-edited">(изменено)</span>' : ''}
            ${isOwn ? `
              <div class="message-actions">
                <button onclick="openEditMessageModal(${message.id})" title="Редактировать">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                </button>
                <button onclick="confirmDeleteMessage(${message.id})" title="Удалить">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                  </svg>
                </button>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderMembers(members, ownerId) {
  if (!members || members.length === 0) {
    elements.membersList.innerHTML = '<div class="loading">Нет участников</div>';
    return;
  }

  elements.membersList.innerHTML = members.map(member => {
    const isOwner = member.id === ownerId;
    const isMe = member.id === state.user.id;

    return `
      <div class="member-item" data-user-id="${member.id}">
        <div class="member-avatar">${member.username.charAt(0).toUpperCase()}</div>
        <div class="member-info">
          <div class="member-name">${escapeHtml(member.username)} ${isMe ? '(Вы)' : ''}</div>
          <div class="member-email">${escapeHtml(member.email)}</div>
        </div>
        ${isOwner ? '<span class="member-badge">Владелец</span>' : ''}
        ${!isOwner && state.user.id === ownerId && !isMe ? `
          <button class="btn-icon" onclick="confirmRemoveMember(${member.id}, '${escapeHtml(member.username)}')" title="Удалить">✖️</button>
        ` : ''}
      </div>
    `;
  }).join('');
}

function renderSearchResults(users) {
  if (!users || users.length === 0) {
    elements.searchUsersResults.innerHTML = '<div class="search-result-item">Пользователи не найдены</div>';
    return;
  }

  elements.searchUsersResults.innerHTML = users.map(user => `
    <div class="search-result-item" data-user-id="${user.id}" onclick="addMemberToChat(${user.id})">
      <div class="member-avatar">${user.username.charAt(0).toUpperCase()}</div>
      <div class="member-info">
        <div class="member-name">${escapeHtml(user.username)}</div>
        <div class="member-email">${escapeHtml(user.email)}</div>
      </div>
    </div>
  `).join('');
}

// ============ UI ФУНКЦИИ ============
function showAuth() {
  elements.authContainer.classList.remove('hidden');
  elements.chatContainer.classList.add('hidden');
}

function showChat() {
  elements.authContainer.classList.add('hidden');
  elements.chatContainer.classList.remove('hidden');
  
  // Обновляем информацию о пользователе
  if (state.user) {
    elements.userName.textContent = state.user.username;
    elements.userAvatar.textContent = state.user.username.charAt(0).toUpperCase();
  }
}

function showEmptyState() {
  elements.emptyState.classList.remove('hidden');
  elements.activeChat.classList.add('hidden');
}

function showActiveChat() {
  elements.emptyState.classList.add('hidden');
  elements.activeChat.classList.remove('hidden');
}

function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  
  elements.notifications.appendChild(notification);
  
  setTimeout(() => {
    notification.remove();
  }, 4000);
}

function showTypingIndicator(userId) {
  elements.typingIndicator.classList.remove('hidden');
  clearTimeout(state.typingHideTimeout);
  state.typingHideTimeout = setTimeout(hideTypingIndicator, 3000);
}

function hideTypingIndicator() {
  elements.typingIndicator.classList.add('hidden');
}

function scrollToBottom() {
  elements.messagesContainer.scrollTop = elements.messagesContainer.scrollHeight;
}

// ============ МОДАЛЬНЫЕ ОКНА ============
function openModal(modal) {
  modal.classList.remove('hidden');
}

function closeModal(modal) {
  modal.classList.add('hidden');
}

function closeAllModals() {
  document.querySelectorAll('.modal').forEach(modal => {
    modal.classList.add('hidden');
  });
}

function openCreateChatModal() {
  elements.chatNameInput.value = '';
  openModal(elements.createChatModal);
  elements.chatNameInput.focus();
}

function openEditChatModal() {
  const chat = state.chats.find(c => c.id === state.currentChatId);
  if (chat) {
    elements.editChatName.value = chat.name;
    openModal(elements.editChatModal);
    elements.editChatName.focus();
  }
}

async function openMembersModal() {
  openModal(elements.membersModal);
  elements.membersList.innerHTML = '<div class="loading">Загрузка...</div>';
  
  const chat = state.chats.find(c => c.id === state.currentChatId);
  const members = await loadChatMembers(state.currentChatId);
  renderMembers(members, chat?.user_id);
}

window.openEditMessageModal = function(messageId) {
  const message = state.messages.find(m => m.id === messageId);
  if (message) {
    elements.editMessageText.value = message.text;
    elements.editMessageForm.dataset.messageId = messageId;
    openModal(elements.editMessageModal);
    elements.editMessageText.focus();
  }
};

window.confirmDeleteMessage = function(messageId) {
  elements.confirmTitle.textContent = 'Удалить сообщение';
  elements.confirmMessage.textContent = 'Вы уверены, что хотите удалить это сообщение?';
  elements.confirmBtn.onclick = async () => {
    await deleteMessage(messageId);
    closeModal(elements.confirmModal);
  };
  openModal(elements.confirmModal);
};

function confirmDeleteChat() {
  const chat = state.chats.find(c => c.id === state.currentChatId);
  if (!chat) return;

  elements.confirmTitle.textContent = 'Удалить чат';
  elements.confirmMessage.textContent = `Вы уверены, что хотите удалить чат "${chat.name}"? Все сообщения будут удалены.`;
  elements.confirmBtn.onclick = async () => {
    await deleteChat(state.currentChatId);
    closeModal(elements.confirmModal);
  };
  openModal(elements.confirmModal);
}

window.confirmRemoveMember = function(userId, username) {
  elements.confirmTitle.textContent = 'Удалить участника';
  elements.confirmMessage.textContent = `Вы уверены, что хотите удалить ${username} из чата?`;
  elements.confirmBtn.onclick = async () => {
    await removeMember(state.currentChatId, userId);
    const members = await loadChatMembers(state.currentChatId);
    const chat = state.chats.find(c => c.id === state.currentChatId);
    renderMembers(members, chat?.user_id);
    closeModal(elements.confirmModal);
  };
  openModal(elements.confirmModal);
};

window.addMemberToChat = async function(userId) {
  try {
    await addMember(state.currentChatId, userId);
    elements.searchUsersInput.value = '';
    elements.searchUsersResults.classList.add('hidden');
    const members = await loadChatMembers(state.currentChatId);
    const chat = state.chats.find(c => c.id === state.currentChatId);
    renderMembers(members, chat?.user_id);
  } catch (error) {
    // Ошибка уже показана
  }
};

// ============ ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ============
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now - date;
  
  if (diff < 86400000) { // Меньше суток
    return formatTime(dateStr);
  } else if (diff < 604800000) { // Меньше недели
    return date.toLocaleDateString('ru-RU', { weekday: 'short' });
  } else {
    return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  }
}

function formatTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('ru-RU', { 
    hour: '2-digit', 
    minute: '2-digit' 
  });
}

// ============ ОБРАБОТЧИКИ СОБЫТИЙ ============
function initEventListeners() {
  // Табы авторизации
  elements.tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      elements.tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      if (tab.dataset.tab === 'login') {
        elements.loginForm.classList.remove('hidden');
        elements.registerForm.classList.add('hidden');
      } else {
        elements.loginForm.classList.add('hidden');
        elements.registerForm.classList.remove('hidden');
      }
      
      elements.authError.classList.add('hidden');
    });
  });

  // Форма входа
  elements.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    elements.authError.classList.add('hidden');
    
    try {
      await login(elements.loginEmail.value, elements.loginPassword.value);
      await initApp();
    } catch (error) {
      elements.authError.textContent = error.message;
      elements.authError.classList.remove('hidden');
    }
  });

  // Форма регистрации
  elements.registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    elements.authError.classList.add('hidden');
    
    try {
      await register(
        elements.registerUsername.value,
        elements.registerEmail.value,
        elements.registerPassword.value
      );
      await initApp();
    } catch (error) {
      elements.authError.textContent = error.message;
      elements.authError.classList.remove('hidden');
    }
  });

  // Выход
  elements.logoutBtn.addEventListener('click', logout);

  // Новый чат
  elements.newChatBtn.addEventListener('click', openCreateChatModal);

  // Поиск чатов
  elements.searchChats.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    document.querySelectorAll('.chat-item').forEach(item => {
      const title = item.querySelector('.chat-title').textContent.toLowerCase();
      item.style.display = title.includes(query) ? 'flex' : 'none';
    });
  });

  // Форма создания чата
  elements.createChatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await createChat(elements.chatNameInput.value);
    closeModal(elements.createChatModal);
  });

  // Редактирование чата
  elements.editChatBtn.addEventListener('click', openEditChatModal);
  
  elements.editChatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await updateChat(state.currentChatId, elements.editChatName.value);
    closeModal(elements.editChatModal);
  });

  // Удаление чата
  elements.deleteChatBtn.addEventListener('click', confirmDeleteChat);

  // Участники чата
  elements.chatMembersBtn.addEventListener('click', openMembersModal);

  // Поиск пользователей для добавления
  let searchTimeout;
  elements.searchUsersInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    const query = e.target.value.trim();
    
    if (query.length < 2) {
      elements.searchUsersResults.classList.add('hidden');
      return;
    }
    
    searchTimeout = setTimeout(async () => {
      const users = await searchUsers(query);
      elements.searchUsersResults.classList.remove('hidden');
      renderSearchResults(users);
    }, 300);
  });

  // Редактирование сообщения
  elements.editMessageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const messageId = parseInt(elements.editMessageForm.dataset.messageId);
    await updateMessage(messageId, elements.editMessageText.value);
    closeModal(elements.editMessageModal);
  });

  // Отправка сообщения
  elements.messageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = elements.messageInput.value.trim();
    
    if (!text) return;
    
    elements.messageInput.value = '';
    await sendMessage(text);
  });

  // Индикатор печати
  elements.messageInput.addEventListener('input', () => {
    sendWSMessage('TYPING', {});
    
    clearTimeout(state.typingTimeout);
    state.typingTimeout = setTimeout(() => {
      sendWSMessage('STOP_TYPING', {});
    }, 1000);
  });

  // Закрытие модальных окон
  document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
    btn.addEventListener('click', closeAllModals);
  });

  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeAllModals();
      }
    });
  });

  // Закрытие по Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllModals();
    }
  });
}

// ============ ИНИЦИАЛИЗАЦИЯ ============
async function initApp() {
  try {
    await getProfile();
    showChat();
    connectWebSocket();
    await loadChats();
    showEmptyState();
  } catch (error) {
    console.error('Init error:', error);
    logout();
  }
}

// Запуск приложения
document.addEventListener('DOMContentLoaded', async () => {
  initEventListeners();
  
  if (state.token) {
    await initApp();
  } else {
    showAuth();
  }
});

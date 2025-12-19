import chatService from "../services/chatService.js";
import { asyncHandler } from "../middleware/errorHandler.js";

/**
 * @desc    Создание нового чата
 * @route   POST /api/chats
 * @access  Private
 */
export const createChat = asyncHandler(async (req, res) => {
  const { name } = req.body;
  const user_id = req.user.id;

  const chat = await chatService.createChat({ name, user_id });

  // Отправляем WebSocket уведомление
  broadcastToUser(req, user_id, {
    type: "CHAT_CREATED",
    data: chat,
  });

  res.status(201).json({
    success: true,
    message: "Чат создан",
    data: chat,
  });
});

/**
 * @desc    Получение всех чатов пользователя
 * @route   GET /api/chats
 * @access  Private
 */
export const getChats = asyncHandler(async (req, res) => {
  const chats = await chatService.getUserChats(req.user.id);

  res.status(200).json({
    success: true,
    data: chats,
  });
});

/**
 * @desc    Получение чата по ID
 * @route   GET /api/chats/:id
 * @access  Private
 */
export const getChat = asyncHandler(async (req, res) => {
  const chat = await chatService.getChatById(req.params.id);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: "Чат не найден",
    });
  }

  // Проверяем доступ
  const hasAccess = await chatService.isMember(chat.id, req.user.id);
  if (!hasAccess) {
    return res.status(403).json({
      success: false,
      message: "У вас нет доступа к этому чату",
    });
  }

  res.status(200).json({
    success: true,
    data: chat,
  });
});

/**
 * @desc    Обновление чата
 * @route   PUT /api/chats/:id
 * @access  Private (только владелец)
 */
export const updateChat = asyncHandler(async (req, res) => {
  const chatId = req.params.id;
  const { name } = req.body;

  const chat = await chatService.getChatById(chatId);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: "Чат не найден",
    });
  }

  // Только владелец может обновлять чат
  if (chat.user_id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: "Только владелец может редактировать чат",
    });
  }

  const updatedChat = await chatService.updateChat(chatId, { name });

  // Уведомляем участников чата
  broadcastToChat(req, chatId, {
    type: "CHAT_UPDATED",
    data: updatedChat,
  });

  res.status(200).json({
    success: true,
    message: "Чат обновлён",
    data: updatedChat,
  });
});

/**
 * @desc    Удаление чата
 * @route   DELETE /api/chats/:id
 * @access  Private (только владелец)
 */
export const deleteChat = asyncHandler(async (req, res) => {
  const chatId = req.params.id;

  const chat = await chatService.getChatById(chatId);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: "Чат не найден",
    });
  }

  // Только владелец может удалить чат
  if (chat.user_id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: "Только владелец может удалить чат",
    });
  }

  // Уведомляем участников перед удалением
  broadcastToChat(req, chatId, {
    type: "CHAT_DELETED",
    data: { id: chatId },
  });

  await chatService.deleteChat(chatId);

  res.status(200).json({
    success: true,
    message: "Чат удалён",
    data: { id: chatId },
  });
});

/**
 * @desc    Добавление участника в чат
 * @route   POST /api/chats/:id/members
 * @access  Private (только владелец)
 */
export const addMember = asyncHandler(async (req, res) => {
  const chatId = req.params.id;
  const { user_id } = req.body;

  const chat = await chatService.getChatById(chatId);

  if (!chat) {
    return res.status(404).json({
      success: false,
      message: "Чат не найден",
    });
  }

  // Только владелец может добавлять участников
  if (chat.user_id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: "Только владелец может добавлять участников",
    });
  }

  const members = await chatService.addMember(chatId, user_id);

  // Уведомляем нового участника
  broadcastToUser(req, user_id, {
    type: "ADDED_TO_CHAT",
    data: await chatService.getChatById(chatId),
  });

  // Уведомляем всех участников чата
  broadcastToChat(req, chatId, {
    type: "MEMBER_ADDED",
    data: { chat_id: chatId, members },
  });

  res.status(200).json({
    success: true,
    message: "Участник добавлен",
    data: members,
  });
});

/**
 * @desc    Удаление участника из чата
 * @route   DELETE /api/chats/:id/members/:userId
 * @access  Private (владелец или сам участник)
 */
export const removeMember = asyncHandler(async (req, res) => {
  const chatId = req.params.id;
  const userId = parseInt(req.params.userId);

  const members = await chatService.removeMember(chatId, userId, req.user.id);

  // Уведомляем удалённого участника
  broadcastToUser(req, userId, {
    type: "REMOVED_FROM_CHAT",
    data: { chat_id: chatId },
  });

  // Уведомляем остальных участников
  broadcastToChat(req, chatId, {
    type: "MEMBER_REMOVED",
    data: { chat_id: chatId, user_id: userId, members },
  });

  res.status(200).json({
    success: true,
    message: "Участник удалён",
    data: members,
  });
});

/**
 * @desc    Получение участников чата
 * @route   GET /api/chats/:id/members
 * @access  Private
 */
export const getMembers = asyncHandler(async (req, res) => {
  const chatId = req.params.id;

  const hasAccess = await chatService.isMember(chatId, req.user.id);
  if (!hasAccess) {
    return res.status(403).json({
      success: false,
      message: "У вас нет доступа к этому чату",
    });
  }

  const members = await chatService.getChatMembers(chatId);

  res.status(200).json({
    success: true,
    data: members,
  });
});

// Вспомогательные функции для WebSocket
function broadcastToChat(req, chatId, message) {
  const wss = req.app.get("wss");
  if (wss) {
    wss.clients.forEach((client) => {
      if (client.readyState === 1 && client.chatId === chatId) {
        client.send(JSON.stringify(message));
      }
    });
  }
}

function broadcastToUser(req, userId, message) {
  const wss = req.app.get("wss");
  if (wss) {
    wss.clients.forEach((client) => {
      if (client.readyState === 1 && client.userId === userId) {
        client.send(JSON.stringify(message));
      }
    });
  }
}

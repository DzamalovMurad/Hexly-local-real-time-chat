import messageService from "../services/messageService.js";
import chatService from "../services/chatService.js";
import { asyncHandler } from "../middleware/errorHandler.js";

/**
 * @desc    Создание нового сообщения
 * @route   POST /api/messages
 * @access  Private
 */
export const createMessage = asyncHandler(async (req, res) => {
  const { text, chat_id } = req.body;
  const user_id = req.user.id;

  // Проверяем доступ к чату
  const hasAccess = await chatService.isMember(chat_id, user_id);
  if (!hasAccess) {
    return res.status(403).json({
      success: false,
      message: "У вас нет доступа к этому чату",
    });
  }

  const message = await messageService.createMessage({ text, chat_id, user_id });

  // Отправляем сообщение всем участникам чата через WebSocket
  broadcastToChat(req, chat_id, {
    type: "NEW_MESSAGE",
    data: message,
  });

  res.status(201).json({
    success: true,
    message: "Сообщение отправлено",
    data: message,
  });
});

/**
 * @desc    Получение сообщений чата
 * @route   GET /api/messages/chat/:chatId
 * @access  Private
 */
export const getChatMessages = asyncHandler(async (req, res) => {
  const chatId = req.params.chatId;
  const { limit = 50, offset = 0, order = "ASC" } = req.query;

  // Проверяем доступ к чату
  const hasAccess = await chatService.isMember(chatId, req.user.id);
  if (!hasAccess) {
    return res.status(403).json({
      success: false,
      message: "У вас нет доступа к этому чату",
    });
  }

  const result = await messageService.getChatMessages(chatId, {
    limit: parseInt(limit),
    offset: parseInt(offset),
    order,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

/**
 * @desc    Получение сообщения по ID
 * @route   GET /api/messages/:id
 * @access  Private
 */
export const getMessage = asyncHandler(async (req, res) => {
  const message = await messageService.getMessageById(req.params.id);

  if (!message) {
    return res.status(404).json({
      success: false,
      message: "Сообщение не найдено",
    });
  }

  // Проверяем доступ к чату
  const hasAccess = await chatService.isMember(message.chat_id, req.user.id);
  if (!hasAccess) {
    return res.status(403).json({
      success: false,
      message: "У вас нет доступа к этому сообщению",
    });
  }

  res.status(200).json({
    success: true,
    data: message,
  });
});

/**
 * @desc    Обновление сообщения
 * @route   PUT /api/messages/:id
 * @access  Private (только автор)
 */
export const updateMessage = asyncHandler(async (req, res) => {
  const messageId = req.params.id;
  const { text } = req.body;

  const message = await messageService.getMessageById(messageId);

  if (!message) {
    return res.status(404).json({
      success: false,
      message: "Сообщение не найдено",
    });
  }

  // Только автор может редактировать сообщение
  if (message.user_id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: "Вы можете редактировать только свои сообщения",
    });
  }

  const updatedMessage = await messageService.updateMessage(messageId, { text });

  // Уведомляем участников чата об обновлении
  broadcastToChat(req, message.chat_id, {
    type: "MESSAGE_UPDATED",
    data: updatedMessage,
  });

  res.status(200).json({
    success: true,
    message: "Сообщение обновлено",
    data: updatedMessage,
  });
});

/**
 * @desc    Удаление сообщения
 * @route   DELETE /api/messages/:id
 * @access  Private (только автор)
 */
export const deleteMessage = asyncHandler(async (req, res) => {
  const messageId = req.params.id;

  const message = await messageService.getMessageById(messageId);

  if (!message) {
    return res.status(404).json({
      success: false,
      message: "Сообщение не найдено",
    });
  }

  // Только автор может удалить сообщение
  if (message.user_id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: "Вы можете удалять только свои сообщения",
    });
  }

  const chatId = message.chat_id;
  await messageService.deleteMessage(messageId);

  // Уведомляем участников чата об удалении
  broadcastToChat(req, chatId, {
    type: "MESSAGE_DELETED",
    data: { id: messageId, chat_id: chatId },
  });

  res.status(200).json({
    success: true,
    message: "Сообщение удалено",
    data: { id: messageId },
  });
});

/**
 * @desc    Поиск сообщений в чате
 * @route   GET /api/messages/chat/:chatId/search?q=query
 * @access  Private
 */
export const searchMessages = asyncHandler(async (req, res) => {
  const chatId = req.params.chatId;
  const { q } = req.query;

  if (!q || q.length < 2) {
    return res.status(400).json({
      success: false,
      message: "Поисковый запрос должен содержать минимум 2 символа",
    });
  }

  // Проверяем доступ к чату
  const hasAccess = await chatService.isMember(chatId, req.user.id);
  if (!hasAccess) {
    return res.status(403).json({
      success: false,
      message: "У вас нет доступа к этому чату",
    });
  }

  const messages = await messageService.searchMessages(chatId, q);

  res.status(200).json({
    success: true,
    data: messages,
  });
});

// Вспомогательная функция для WebSocket broadcast
function broadcastToChat(req, chatId, message) {
  const wss = req.app.get("wss");
  if (wss) {
    wss.clients.forEach((client) => {
      if (client.readyState === 1 && client.chatId === parseInt(chatId)) {
        client.send(JSON.stringify(message));
      }
    });
  }
}

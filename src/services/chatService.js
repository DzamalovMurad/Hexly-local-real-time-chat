import { db } from "../config/db.js";

/**
 * Сервис для работы с чатами
 */
class ChatService {
  /**
   * Создание нового чата
   */
  async createChat({ name, user_id }) {
    const result = await db.runAsync(
      "INSERT INTO chats (name, user_id) VALUES (?, ?)",
      [name, user_id]
    );

    const chatId = result.lastID;

    // Добавляем создателя как участника чата
    await db.runAsync(
      "INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)",
      [chatId, user_id]
    );

    return this.getChatById(chatId);
  }

  /**
   * Получение чата по ID
   */
  async getChatById(chatId) {
    const chat = await db.getAsync(
      `SELECT c.*, u.username as owner_username, u.email as owner_email
       FROM chats c
       JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`,
      [chatId]
    );

    if (chat) {
      // Получаем участников чата
      chat.members = await this.getChatMembers(chatId);
    }

    return chat;
  }

  /**
   * Получение всех чатов пользователя
   */
  async getUserChats(userId) {
    const chats = await db.allAsync(
      `SELECT DISTINCT c.*, u.username as owner_username,
              (SELECT COUNT(*) FROM messages WHERE chat_id = c.id) as message_count,
              (SELECT text FROM messages WHERE chat_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
              (SELECT created_at FROM messages WHERE chat_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_at
       FROM chats c
       JOIN users u ON c.user_id = u.id
       LEFT JOIN chat_members cm ON c.id = cm.chat_id
       WHERE c.user_id = ? OR cm.user_id = ?
       ORDER BY COALESCE(last_message_at, c.created_at) DESC`,
      [userId, userId]
    );

    return chats;
  }

  /**
   * Обновление чата
   */
  async updateChat(chatId, { name }) {
    await db.runAsync(
      "UPDATE chats SET name = ? WHERE id = ?",
      [name, chatId]
    );

    return this.getChatById(chatId);
  }

  /**
   * Удаление чата
   */
  async deleteChat(chatId) {
    // Удаляем все сообщения чата
    await db.runAsync("DELETE FROM messages WHERE chat_id = ?", [chatId]);

    // Удаляем всех участников
    await db.runAsync("DELETE FROM chat_members WHERE chat_id = ?", [chatId]);

    // Удаляем сам чат
    await db.runAsync("DELETE FROM chats WHERE id = ?", [chatId]);

    return { id: chatId, deleted: true };
  }

  /**
   * Получение участников чата
   */
  async getChatMembers(chatId) {
    const members = await db.allAsync(
      `SELECT u.id, u.email, u.username, cm.joined_at
       FROM chat_members cm
       JOIN users u ON cm.user_id = u.id
       WHERE cm.chat_id = ?`,
      [chatId]
    );

    return members;
  }

  /**
   * Добавление участника в чат
   */
  async addMember(chatId, userId) {
    // Проверяем, не является ли пользователь уже участником
    const existing = await db.getAsync(
      "SELECT * FROM chat_members WHERE chat_id = ? AND user_id = ?",
      [chatId, userId]
    );

    if (existing) {
      throw { statusCode: 400, message: "Пользователь уже является участником чата" };
    }

    // Проверяем существование пользователя
    const user = await db.getAsync("SELECT id FROM users WHERE id = ?", [userId]);

    if (!user) {
      throw { statusCode: 404, message: "Пользователь не найден" };
    }

    await db.runAsync(
      "INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)",
      [chatId, userId]
    );

    return this.getChatMembers(chatId);
  }

  /**
   * Удаление участника из чата
   */
  async removeMember(chatId, userId, requesterId) {
    const chat = await db.getAsync("SELECT user_id FROM chats WHERE id = ?", [chatId]);

    // Владелец не может быть удалён
    if (chat.user_id === userId) {
      throw { statusCode: 400, message: "Невозможно удалить владельца чата" };
    }

    // Только владелец может удалять участников
    if (chat.user_id !== requesterId && requesterId !== userId) {
      throw { statusCode: 403, message: "Только владелец чата может удалять участников" };
    }

    await db.runAsync(
      "DELETE FROM chat_members WHERE chat_id = ? AND user_id = ?",
      [chatId, userId]
    );

    return this.getChatMembers(chatId);
  }

  /**
   * Проверка, является ли пользователь участником чата
   */
  async isMember(chatId, userId) {
    const chat = await db.getAsync("SELECT user_id FROM chats WHERE id = ?", [chatId]);

    if (chat && chat.user_id === userId) {
      return true;
    }

    const member = await db.getAsync(
      "SELECT * FROM chat_members WHERE chat_id = ? AND user_id = ?",
      [chatId, userId]
    );

    return !!member;
  }
}

export default new ChatService();

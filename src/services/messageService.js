import { db } from "../config/db.js";

/**
 * Сервис для работы с сообщениями
 */
class MessageService {
  /**
   * Создание нового сообщения
   */
  async createMessage({ text, chat_id, user_id }) {
    const result = await db.runAsync(
      "INSERT INTO messages (text, chat_id, user_id) VALUES (?, ?, ?)",
      [text, chat_id, user_id]
    );

    const messageId = result.lastID;
    return this.getMessageById(messageId);
  }

  /**
   * Получение сообщения по ID
   */
  async getMessageById(messageId) {
    const message = await db.getAsync(
      `SELECT m.*, u.username, u.email
       FROM messages m
       JOIN users u ON m.user_id = u.id
       WHERE m.id = ?`,
      [messageId]
    );

    return message;
  }

  /**
   * Получение всех сообщений чата
   */
  async getChatMessages(chatId, options = {}) {
    const { limit = 50, offset = 0, order = "ASC" } = options;

    const messages = await db.allAsync(
      `SELECT m.*, u.username, u.email
       FROM messages m
       JOIN users u ON m.user_id = u.id
       WHERE m.chat_id = ?
       ORDER BY m.created_at ${order === "DESC" ? "DESC" : "ASC"}
       LIMIT ? OFFSET ?`,
      [chatId, limit, offset]
    );

    // Получаем общее количество сообщений
    const countResult = await db.getAsync(
      "SELECT COUNT(*) as total FROM messages WHERE chat_id = ?",
      [chatId]
    );

    return {
      messages,
      total: countResult.total,
      limit,
      offset,
      hasMore: offset + messages.length < countResult.total,
    };
  }

  /**
   * Обновление сообщения
   */
  async updateMessage(messageId, { text }) {
    await db.runAsync(
      "UPDATE messages SET text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [text, messageId]
    );

    return this.getMessageById(messageId);
  }

  /**
   * Удаление сообщения
   */
  async deleteMessage(messageId) {
    const message = await this.getMessageById(messageId);

    if (!message) {
      throw { statusCode: 404, message: "Сообщение не найдено" };
    }

    await db.runAsync("DELETE FROM messages WHERE id = ?", [messageId]);

    return { id: messageId, chat_id: message.chat_id, deleted: true };
  }

  /**
   * Получение последних сообщений чата
   */
  async getLatestMessages(chatId, limit = 20) {
    const messages = await db.allAsync(
      `SELECT m.*, u.username, u.email
       FROM messages m
       JOIN users u ON m.user_id = u.id
       WHERE m.chat_id = ?
       ORDER BY m.created_at DESC
       LIMIT ?`,
      [chatId, limit]
    );

    // Возвращаем в хронологическом порядке
    return messages.reverse();
  }

  /**
   * Поиск сообщений в чате
   */
  async searchMessages(chatId, query) {
    const messages = await db.allAsync(
      `SELECT m.*, u.username, u.email
       FROM messages m
       JOIN users u ON m.user_id = u.id
       WHERE m.chat_id = ? AND m.text LIKE ?
       ORDER BY m.created_at DESC
       LIMIT 50`,
      [chatId, `%${query}%`]
    );

    return messages;
  }
}

export default new MessageService();

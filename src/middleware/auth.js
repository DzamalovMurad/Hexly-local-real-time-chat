import { verifyToken } from "../utils/jwt.js";
import { db } from "../config/db.js";

/**
 * Middleware для защиты маршрутов - проверка JWT токена
 */
export const protect = async (req, res, next) => {
  try {
    let token;

    // Проверяем наличие токена в заголовке Authorization
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    // Если токен не найден
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Необходима авторизация. Пожалуйста, войдите в систему",
      });
    }

    try {
      // Верификация токена
      const decoded = verifyToken(token);

      // Проверяем, существует ли пользователь
      const user = await db.getAsync(
        "SELECT id, email, username, created_at FROM users WHERE id = ?",
        [decoded.id]
      );

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Пользователь не найден",
        });
      }

      // Добавляем пользователя в request
      req.user = user;
      next();
    } catch (jwtError) {
      if (jwtError.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          message: "Срок действия токена истёк. Пожалуйста, войдите снова",
        });
      }

      if (jwtError.name === "JsonWebTokenError") {
        return res.status(401).json({
          success: false,
          message: "Недействительный токен",
        });
      }

      throw jwtError;
    }
  } catch (error) {
    console.error("Ошибка аутентификации:", error);
    return res.status(500).json({
      success: false,
      message: "Ошибка сервера при аутентификации",
    });
  }
};

/**
 * Middleware для проверки владельца ресурса
 * @param {string} resourceType - Тип ресурса ('chat' или 'message')
 */
export const checkOwnership = (resourceType) => {
  return async (req, res, next) => {
    try {
      const resourceId = req.params.id;
      const userId = req.user.id;

      let query;
      let resource;

      if (resourceType === "chat") {
        query = "SELECT * FROM chats WHERE id = ?";
        resource = await db.getAsync(query, [resourceId]);

        if (!resource) {
          return res.status(404).json({
            success: false,
            message: "Чат не найден",
          });
        }

        // Проверяем, является ли пользователь владельцем или участником
        const isMember = await db.getAsync(
          "SELECT * FROM chat_members WHERE chat_id = ? AND user_id = ?",
          [resourceId, userId]
        );

        if (resource.user_id !== userId && !isMember) {
          return res.status(403).json({
            success: false,
            message: "У вас нет доступа к этому чату",
          });
        }
      } else if (resourceType === "message") {
        query = "SELECT * FROM messages WHERE id = ?";
        resource = await db.getAsync(query, [resourceId]);

        if (!resource) {
          return res.status(404).json({
            success: false,
            message: "Сообщение не найдено",
          });
        }

        if (resource.user_id !== userId) {
          return res.status(403).json({
            success: false,
            message: "Вы можете редактировать только свои сообщения",
          });
        }
      }

      // Добавляем ресурс в request для использования в контроллере
      req.resource = resource;
      next();
    } catch (error) {
      console.error("Ошибка проверки владельца:", error);
      return res.status(500).json({
        success: false,
        message: "Ошибка сервера при проверке прав доступа",
      });
    }
  };
};

/**
 * Middleware для проверки доступа к чату (владелец или участник)
 */
export const checkChatAccess = async (req, res, next) => {
  try {
    const chatId = req.params.chatId || req.body.chat_id;
    const userId = req.user.id;

    if (!chatId) {
      return res.status(400).json({
        success: false,
        message: "ID чата не указан",
      });
    }

    const chat = await db.getAsync("SELECT * FROM chats WHERE id = ?", [chatId]);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Чат не найден",
      });
    }

    // Проверяем, является ли пользователь владельцем или участником
    const isMember = await db.getAsync(
      "SELECT * FROM chat_members WHERE chat_id = ? AND user_id = ?",
      [chatId, userId]
    );

    if (chat.user_id !== userId && !isMember) {
      return res.status(403).json({
        success: false,
        message: "У вас нет доступа к этому чату",
      });
    }

    req.chat = chat;
    next();
  } catch (error) {
    console.error("Ошибка проверки доступа к чату:", error);
    return res.status(500).json({
      success: false,
      message: "Ошибка сервера при проверке доступа",
    });
  }
};

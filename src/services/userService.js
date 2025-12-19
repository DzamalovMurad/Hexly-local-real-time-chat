import bcrypt from "bcryptjs";
import { db } from "../config/db.js";
import { generateToken } from "../utils/jwt.js";

/**
 * Сервис для работы с пользователями
 */
class UserService {
  /**
   * Регистрация нового пользователя
   */
  async register({ email, password, username }) {
    // Проверяем, существует ли пользователь
    const existingUser = await db.getAsync(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );

    if (existingUser) {
      throw { statusCode: 400, message: "Пользователь с таким email уже существует" };
    }

    // Хэшируем пароль
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Создаём пользователя
    const result = await db.runAsync(
      "INSERT INTO users (email, password, username) VALUES (?, ?, ?)",
      [email, hashedPassword, username]
    );

    const userId = result.lastID;

    // Генерируем токен
    const token = generateToken({ id: userId, email });

    return {
      user: {
        id: userId,
        email,
        username,
      },
      token,
    };
  }

  /**
   * Вход пользователя
   */
  async login({ email, password }) {
    // Находим пользователя
    const user = await db.getAsync(
      "SELECT * FROM users WHERE email = ?",
      [email]
    );

    if (!user) {
      throw { statusCode: 401, message: "Неверный email или пароль" };
    }

    // Проверяем пароль
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      throw { statusCode: 401, message: "Неверный email или пароль" };
    }

    // Генерируем токен
    const token = generateToken({ id: user.id, email: user.email });

    return {
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
      },
      token,
    };
  }

  /**
   * Получение профиля пользователя
   */
  async getProfile(userId) {
    const user = await db.getAsync(
      "SELECT id, email, username, created_at FROM users WHERE id = ?",
      [userId]
    );

    if (!user) {
      throw { statusCode: 404, message: "Пользователь не найден" };
    }

    return user;
  }

  /**
   * Поиск пользователей по email или username
   */
  async searchUsers(query, currentUserId) {
    const users = await db.allAsync(
      `SELECT id, email, username, created_at FROM users 
       WHERE (email LIKE ? OR username LIKE ?) AND id != ?
       LIMIT 20`,
      [`%${query}%`, `%${query}%`, currentUserId]
    );

    return users;
  }

  /**
   * Получение пользователя по ID
   */
  async getUserById(userId) {
    const user = await db.getAsync(
      "SELECT id, email, username, created_at FROM users WHERE id = ?",
      [userId]
    );

    return user;
  }
}

export default new UserService();

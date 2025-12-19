import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || "default_secret_change_me";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

/**
 * Генерация JWT токена
 * @param {Object} payload - Данные для токена (обычно { id, email })
 * @returns {string} JWT токен
 */
export const generateToken = (payload) => {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
};

/**
 * Верификация JWT токена
 * @param {string} token - JWT токен
 * @returns {Object} Декодированные данные токена
 */
export const verifyToken = (token) => {
  return jwt.verify(token, JWT_SECRET);
};

/**
 * Декодирование токена без верификации (для отладки)
 * @param {string} token - JWT токен
 * @returns {Object} Декодированные данные
 */
export const decodeToken = (token) => {
  return jwt.decode(token);
};

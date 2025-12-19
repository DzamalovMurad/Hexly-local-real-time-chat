import Joi from "joi";

// Схема регистрации пользователя
export const registerSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .messages({
      "string.email": "Введите корректный email адрес",
      "any.required": "Email обязателен",
    }),
  password: Joi.string()
    .min(6)
    .max(128)
    .required()
    .messages({
      "string.min": "Пароль должен содержать минимум 6 символов",
      "string.max": "Пароль слишком длинный",
      "any.required": "Пароль обязателен",
    }),
  username: Joi.string()
    .min(2)
    .max(50)
    .required()
    .messages({
      "string.min": "Имя пользователя должно содержать минимум 2 символа",
      "string.max": "Имя пользователя слишком длинное",
      "any.required": "Имя пользователя обязательно",
    }),
});

// Схема входа
export const loginSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .messages({
      "string.email": "Введите корректный email адрес",
      "any.required": "Email обязателен",
    }),
  password: Joi.string()
    .required()
    .messages({
      "any.required": "Пароль обязателен",
    }),
});

// Схема создания чата
export const createChatSchema = Joi.object({
  name: Joi.string()
    .min(1)
    .max(100)
    .required()
    .messages({
      "string.min": "Название чата не может быть пустым",
      "string.max": "Название чата слишком длинное",
      "any.required": "Название чата обязательно",
    }),
});

// Схема обновления чата
export const updateChatSchema = Joi.object({
  name: Joi.string()
    .min(1)
    .max(100)
    .required()
    .messages({
      "string.min": "Название чата не может быть пустым",
      "string.max": "Название чата слишком длинное",
      "any.required": "Название чата обязательно",
    }),
});

// Схема создания сообщения
export const createMessageSchema = Joi.object({
  text: Joi.string()
    .min(1)
    .max(5000)
    .required()
    .messages({
      "string.min": "Сообщение не может быть пустым",
      "string.max": "Сообщение слишком длинное (максимум 5000 символов)",
      "any.required": "Текст сообщения обязателен",
    }),
  chat_id: Joi.number()
    .integer()
    .positive()
    .required()
    .messages({
      "number.base": "ID чата должен быть числом",
      "number.positive": "ID чата должен быть положительным",
      "any.required": "ID чата обязателен",
    }),
});

// Схема обновления сообщения
export const updateMessageSchema = Joi.object({
  text: Joi.string()
    .min(1)
    .max(5000)
    .required()
    .messages({
      "string.min": "Сообщение не может быть пустым",
      "string.max": "Сообщение слишком длинное (максимум 5000 символов)",
      "any.required": "Текст сообщения обязателен",
    }),
});

// Схема добавления участника в чат
export const addMemberSchema = Joi.object({
  user_id: Joi.number()
    .integer()
    .positive()
    .required()
    .messages({
      "number.base": "ID пользователя должен быть числом",
      "number.positive": "ID пользователя должен быть положительным",
      "any.required": "ID пользователя обязателен",
    }),
});

/**
 * Класс для создания операционных ошибок приложения
 */
export class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith("4") ? "fail" : "error";
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Middleware для обработки несуществующих маршрутов (404)
 */
export const notFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Маршрут ${req.originalUrl} не найден`,
  });
};

/**
 * Глобальный обработчик ошибок
 */
export const errorHandler = (err, req, res, next) => {
  // Устанавливаем значения по умолчанию
  err.statusCode = err.statusCode || 500;
  err.status = err.status || "error";

  // Логирование ошибки в development
  if (process.env.NODE_ENV === "development") {
    console.error("❌ Error:", err);
  }

  // Обработка специфичных ошибок
  let error = { ...err };
  error.message = err.message;

  // Ошибка SQLite - дублирование уникального поля
  if (err.message && err.message.includes("UNIQUE constraint failed")) {
    const field = err.message.split(": ")[1] || "поле";
    error = new AppError(`${field} уже существует`, 400);
  }

  // Ошибка SQLite - внешний ключ
  if (err.message && err.message.includes("FOREIGN KEY constraint failed")) {
    error = new AppError("Связанный ресурс не найден", 400);
  }

  // Ошибка валидации Joi (если не обработана middleware)
  if (err.isJoi) {
    const messages = err.details.map((d) => d.message).join(", ");
    error = new AppError(`Ошибка валидации: ${messages}`, 400);
  }

  // Ошибка JSON парсинга
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    error = new AppError("Некорректный JSON в теле запроса", 400);
  }

  // Формирование ответа
  const response = {
    success: false,
    message: error.message || "Внутренняя ошибка сервера",
  };

  // В development добавляем стек ошибки
  if (process.env.NODE_ENV === "development") {
    response.stack = err.stack;
    response.error = err;
  }

  res.status(error.statusCode || 500).json(response);
};

/**
 * Обёртка для async функций для обработки ошибок
 */
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

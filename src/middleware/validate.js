/**
 * Middleware для валидации тела запроса с использованием Joi схемы
 * @param {Joi.Schema} schema - Joi схема для валидации
 */
export const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false, // Собрать все ошибки, а не только первую
      stripUnknown: true, // Удалить неизвестные поля
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join("."),
        message: detail.message,
      }));

      return res.status(400).json({
        success: false,
        message: "Ошибка валидации",
        errors,
      });
    }

    // Заменяем body на провалидированные данные
    req.body = value;
    next();
  };
};

/**
 * Middleware для валидации параметров URL
 * @param {Joi.Schema} schema - Joi схема для валидации
 */
export const validateParams = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.params, {
      abortEarly: false,
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join("."),
        message: detail.message,
      }));

      return res.status(400).json({
        success: false,
        message: "Ошибка валидации параметров",
        errors,
      });
    }

    req.params = value;
    next();
  };
};

/**
 * Middleware для валидации query параметров
 * @param {Joi.Schema} schema - Joi схема для валидации
 */
export const validateQuery = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join("."),
        message: detail.message,
      }));

      return res.status(400).json({
        success: false,
        message: "Ошибка валидации query параметров",
        errors,
      });
    }

    req.query = value;
    next();
  };
};

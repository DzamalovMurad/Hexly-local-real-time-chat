import userService from "../services/userService.js";
import { asyncHandler } from "../middleware/errorHandler.js";

/**
 * @desc    Регистрация нового пользователя
 * @route   POST /api/auth/register
 * @access  Public
 */
export const register = asyncHandler(async (req, res) => {
  const { email, password, username } = req.body;

  const result = await userService.register({ email, password, username });

  res.status(201).json({
    success: true,
    message: "Регистрация успешна",
    data: result,
  });
});

/**
 * @desc    Вход пользователя
 * @route   POST /api/auth/login
 * @access  Public
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const result = await userService.login({ email, password });

  res.status(200).json({
    success: true,
    message: "Вход выполнен успешно",
    data: result,
  });
});

/**
 * @desc    Получение профиля текущего пользователя
 * @route   GET /api/auth/me
 * @access  Private
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await userService.getProfile(req.user.id);

  res.status(200).json({
    success: true,
    data: user,
  });
});

/**
 * @desc    Поиск пользователей
 * @route   GET /api/auth/users/search?q=query
 * @access  Private
 */
export const searchUsers = asyncHandler(async (req, res) => {
  const { q } = req.query;

  if (!q || q.length < 2) {
    return res.status(400).json({
      success: false,
      message: "Поисковый запрос должен содержать минимум 2 символа",
    });
  }

  const users = await userService.searchUsers(q, req.user.id);

  res.status(200).json({
    success: true,
    data: users,
  });
});

/**
 * @desc    Выход (клиентская операция, сервер не хранит токены)
 * @route   POST /api/auth/logout
 * @access  Private
 */
export const logout = asyncHandler(async (req, res) => {
  // JWT stateless - просто подтверждаем выход
  // Клиент должен удалить токен из localStorage
  res.status(200).json({
    success: true,
    message: "Выход выполнен успешно",
  });
});

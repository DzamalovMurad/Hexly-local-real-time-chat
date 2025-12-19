import express from "express";
import cors from "cors";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

// Импорт конфигурации и middleware
import { db, initDatabase } from "./config/db.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import { verifyToken } from "./utils/jwt.js";
import chatService from "./services/chatService.js";

// Импорт маршрутов
import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chat.js";
import messageRoutes from "./routes/message.js";

// Загрузка переменных окружения
dotenv.config();

// Определение __dirname для ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Инициализация Express
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Статические файлы (фронтенд)
app.use(express.static(join(__dirname, "../public")));

// API маршруты
app.use("/api/auth", authRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/messages", messageRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Сервер работает",
    timestamp: new Date().toISOString(),
  });
});

// Обработка ошибок
app.use(notFound);
app.use(errorHandler);

// Создание HTTP сервера
const server = createServer(app);

// Инициализация WebSocket сервера
const wss = new WebSocketServer({ server });

// Сохраняем wss в app для использования в контроллерах
app.set("wss", wss);

// Хранилище подключений
const clients = new Map();

// Обработка WebSocket подключений
wss.on("connection", async (ws, req) => {
  console.log("🔌 Новое WebSocket подключение");

  // Получаем токен из query параметров
  const url = new URL(req.url, `http://${req.headers.host}`);
  const token = url.searchParams.get("token");

  if (!token) {
    ws.close(4001, "Токен авторизации не предоставлен");
    return;
  }

  try {
    // Верифицируем токен
    const decoded = verifyToken(token);
    ws.userId = decoded.id;
    ws.isAlive = true;

    // Сохраняем подключение
    if (!clients.has(decoded.id)) {
      clients.set(decoded.id, new Set());
    }
    clients.get(decoded.id).add(ws);

    console.log(`✅ Пользователь ${decoded.id} подключён`);

    // Отправляем подтверждение подключения
    ws.send(JSON.stringify({
      type: "CONNECTED",
      data: { userId: decoded.id, message: "Успешное подключение к WebSocket" },
    }));

    // Обработка входящих сообщений
    ws.on("message", async (data) => {
      try {
        const message = JSON.parse(data.toString());
        await handleWebSocketMessage(ws, message);
      } catch (error) {
        console.error("Ошибка обработки сообщения:", error);
        ws.send(JSON.stringify({
          type: "ERROR",
          data: { message: "Ошибка обработки сообщения" },
        }));
      }
    });

    // Пинг для поддержания соединения
    ws.on("pong", () => {
      ws.isAlive = true;
    });

    // Обработка закрытия соединения
    ws.on("close", () => {
      console.log(`❌ Пользователь ${ws.userId} отключён`);
      if (clients.has(ws.userId)) {
        clients.get(ws.userId).delete(ws);
        if (clients.get(ws.userId).size === 0) {
          clients.delete(ws.userId);
        }
      }
    });

    // Обработка ошибок
    ws.on("error", (error) => {
      console.error("WebSocket ошибка:", error);
    });

  } catch (error) {
    console.error("Ошибка авторизации WebSocket:", error);
    ws.close(4002, "Недействительный токен");
  }
});

// Обработчик сообщений WebSocket
async function handleWebSocketMessage(ws, message) {
  const { type, data } = message;

  switch (type) {
    case "JOIN_CHAT":
      // Присоединение к чату
      if (data.chatId) {
        const hasAccess = await chatService.isMember(data.chatId, ws.userId);
        if (hasAccess) {
          ws.chatId = data.chatId;
          ws.send(JSON.stringify({
            type: "JOINED_CHAT",
            data: { chatId: data.chatId },
          }));
          console.log(`Пользователь ${ws.userId} присоединился к чату ${data.chatId}`);
        } else {
          ws.send(JSON.stringify({
            type: "ERROR",
            data: { message: "Нет доступа к чату" },
          }));
        }
      }
      break;

    case "LEAVE_CHAT":
      // Выход из чата
      ws.chatId = null;
      ws.send(JSON.stringify({
        type: "LEFT_CHAT",
        data: { message: "Вы покинули чат" },
      }));
      break;

    case "TYPING":
      // Уведомление о печати
      if (ws.chatId) {
        broadcastToChat(ws.chatId, {
          type: "USER_TYPING",
          data: { userId: ws.userId, chatId: ws.chatId },
        }, ws);
      }
      break;

    case "STOP_TYPING":
      // Уведомление о прекращении печати
      if (ws.chatId) {
        broadcastToChat(ws.chatId, {
          type: "USER_STOP_TYPING",
          data: { userId: ws.userId, chatId: ws.chatId },
        }, ws);
      }
      break;

    case "PING":
      ws.send(JSON.stringify({ type: "PONG" }));
      break;

    default:
      ws.send(JSON.stringify({
        type: "ERROR",
        data: { message: `Неизвестный тип сообщения: ${type}` },
      }));
  }
}

// Функция для отправки сообщения всем участникам чата
function broadcastToChat(chatId, message, excludeWs = null) {
  wss.clients.forEach((client) => {
    if (
      client.readyState === 1 &&
      client.chatId === parseInt(chatId) &&
      client !== excludeWs
    ) {
      client.send(JSON.stringify(message));
    }
  });
}

// Функция для отправки сообщения конкретному пользователю
function sendToUser(userId, message) {
  if (clients.has(userId)) {
    clients.get(userId).forEach((client) => {
      if (client.readyState === 1) {
        client.send(JSON.stringify(message));
      }
    });
  }
}

// Интервал проверки живых соединений
const pingInterval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      return ws.terminate();
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on("close", () => {
  clearInterval(pingInterval);
});

// Экспорт функций для использования в контроллерах
export { broadcastToChat, sendToUser };

// Запуск сервера
const startServer = async () => {
  try {
    // Инициализация базы данных
    await initDatabase();

    // Запуск HTTP + WebSocket сервера
    server.listen(PORT, () => {
      console.log(`
╔════════════════════════════════════════════════════════╗
║                                                        ║
║   🚀 Сервер запущен на http://localhost:${PORT}          ║
║   📡 WebSocket доступен на ws://localhost:${PORT}        ║
║                                                        ║
║   API эндпоинты:                                       ║
║   • POST /api/auth/register - Регистрация              ║
║   • POST /api/auth/login    - Вход                     ║
║   • GET  /api/auth/me       - Профиль                  ║
║   • GET  /api/chats         - Список чатов             ║
║   • POST /api/chats         - Создать чат              ║
║   • GET  /api/messages/chat/:id - Сообщения чата       ║
║   • POST /api/messages      - Отправить сообщение      ║
║                                                        ║
╚════════════════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error("Ошибка запуска сервера:", error);
    process.exit(1);
  }
};

// Обработка завершения процесса
process.on("SIGINT", () => {
  console.log("\n🛑 Завершение работы сервера...");
  wss.close();
  server.close();
  db.close();
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\n🛑 Завершение работы сервера...");
  wss.close();
  server.close();
  db.close();
  process.exit(0);
});

startServer();

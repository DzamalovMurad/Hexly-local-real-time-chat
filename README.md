# 💬 Real-Time Chat Application

Реал-тайм чат-приложение на Express с WebSocket, CRUD и аутентификацией.

## 📋 Описание

Полнофункциональный мессенджер с поддержкой:
- Регистрации и аутентификации пользователей (JWT)
- Создания и управления чатами
- CRUD операций для сообщений
- Реал-тайм обновлений через WebSocket
- Управления участниками чатов

## 🛠 Технологии

### Backend
- **Express.js** - веб-фреймворк
- **SQLite3** - база данных
- **ws** - WebSocket сервер
- **jsonwebtoken** - JWT аутентификация
- **bcryptjs** - хеширование паролей
- **Joi** - валидация данных

### Frontend
- **HTML5/CSS3** - разметка и стили
- **Vanilla JavaScript** - клиентская логика
- **WebSocket API** - реал-тайм коммуникация

## 📁 Структура проекта

```
chat-app/
├── src/
│   ├── config/
│   │   └── db.js              # Конфигурация базы данных
│   ├── controllers/
│   │   ├── authController.js  # Контроллер аутентификации
│   │   ├── chatController.js  # Контроллер чатов
│   │   └── messageController.js # Контроллер сообщений
│   ├── middleware/
│   │   ├── auth.js           # Middleware аутентификации
│   │   ├── errorHandler.js   # Обработка ошибок
│   │   └── validate.js       # Валидация запросов
│   ├── routes/
│   │   ├── auth.js           # Маршруты аутентификации
│   │   ├── chat.js           # Маршруты чатов
│   │   └── message.js        # Маршруты сообщений
│   ├── services/
│   │   ├── userService.js    # Сервис пользователей
│   │   ├── chatService.js    # Сервис чатов
│   │   └── messageService.js # Сервис сообщений
│   ├── utils/
│   │   ├── jwt.js            # Работа с JWT
│   │   └── validators.js     # Схемы валидации Joi
│   └── server.js             # Точка входа
├── public/
│   ├── index.html            # HTML страница
│   ├── style.css             # Стили
│   └── script.js             # Клиентский JavaScript
├── .env                      # Переменные окружения
├── package.json
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## 🚀 Запуск

### Локальный запуск

1. **Установите зависимости:**
```bash
npm install
```

2. **Настройте переменные окружения:**
```bash
# Скопируйте .env.example в .env и отредактируйте при необходимости
cp .env.example .env
```

3. **Запустите сервер:**
```bash
# Production
npm start

# Development (с авто-перезагрузкой)
npm run dev
```

4. **Откройте в браузере:**
```
http://localhost:3000
```

### Запуск через Docker

```bash
# Сборка и запуск
docker-compose up --build

# Или только сборка образа
docker build -t chat-app .
docker run -p 3000:3000 chat-app
```

## 📚 API Документация

### Аутентификация

#### Регистрация
```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "Имя пользователя",
  "email": "user@example.com",
  "password": "password123"
}
```

#### Вход
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

#### Профиль пользователя
```http
GET /api/auth/me
Authorization: Bearer <token>
```

#### Поиск пользователей
```http
GET /api/auth/users/search?q=query
Authorization: Bearer <token>
```

### Чаты

#### Создать чат
```http
POST /api/chats
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Название чата"
}
```

#### Получить все чаты
```http
GET /api/chats
Authorization: Bearer <token>
```

#### Получить чат по ID
```http
GET /api/chats/:id
Authorization: Bearer <token>
```

#### Обновить чат
```http
PUT /api/chats/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Новое название"
}
```

#### Удалить чат
```http
DELETE /api/chats/:id
Authorization: Bearer <token>
```

#### Получить участников
```http
GET /api/chats/:id/members
Authorization: Bearer <token>
```

#### Добавить участника
```http
POST /api/chats/:id/members
Authorization: Bearer <token>
Content-Type: application/json

{
  "user_id": 2
}
```

#### Удалить участника
```http
DELETE /api/chats/:id/members/:userId
Authorization: Bearer <token>
```

### Сообщения

#### Отправить сообщение
```http
POST /api/messages
Authorization: Bearer <token>
Content-Type: application/json

{
  "text": "Текст сообщения",
  "chat_id": 1
}
```

#### Получить сообщения чата
```http
GET /api/messages/chat/:chatId?limit=50&offset=0&order=ASC
Authorization: Bearer <token>
```

#### Получить сообщение по ID
```http
GET /api/messages/:id
Authorization: Bearer <token>
```

#### Обновить сообщение
```http
PUT /api/messages/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "text": "Обновлённый текст"
}
```

#### Удалить сообщение
```http
DELETE /api/messages/:id
Authorization: Bearer <token>
```

#### Поиск сообщений
```http
GET /api/messages/chat/:chatId/search?q=query
Authorization: Bearer <token>
```

## 🔌 WebSocket API

### Подключение
```javascript
const ws = new WebSocket('ws://localhost:3000?token=<JWT_TOKEN>');
```

### События от клиента

| Тип | Описание | Данные |
|-----|----------|--------|
| `JOIN_CHAT` | Присоединиться к чату | `{ chatId: number }` |
| `LEAVE_CHAT` | Покинуть чат | `{}` |
| `TYPING` | Индикатор печати | `{}` |
| `STOP_TYPING` | Прекращение печати | `{}` |
| `PING` | Проверка соединения | `{}` |

### События от сервера

| Тип | Описание |
|-----|----------|
| `CONNECTED` | Успешное подключение |
| `NEW_MESSAGE` | Новое сообщение |
| `MESSAGE_UPDATED` | Сообщение обновлено |
| `MESSAGE_DELETED` | Сообщение удалено |
| `CHAT_CREATED` | Чат создан |
| `CHAT_UPDATED` | Чат обновлён |
| `CHAT_DELETED` | Чат удалён |
| `MEMBER_ADDED` | Участник добавлен |
| `MEMBER_REMOVED` | Участник удалён |
| `USER_TYPING` | Пользователь печатает |
| `USER_STOP_TYPING` | Пользователь перестал печатать |
| `ERROR` | Ошибка |

## 📊 Схема базы данных

### Users
| Поле | Тип | Описание |
|------|-----|----------|
| id | INTEGER | Primary Key |
| email | TEXT | Уникальный email |
| password | TEXT | Хэш пароля |
| username | TEXT | Имя пользователя |
| created_at | DATETIME | Дата создания |

### Chats
| Поле | Тип | Описание |
|------|-----|----------|
| id | INTEGER | Primary Key |
| name | TEXT | Название чата |
| user_id | INTEGER | ID владельца (FK) |
| created_at | DATETIME | Дата создания |

### Messages
| Поле | Тип | Описание |
|------|-----|----------|
| id | INTEGER | Primary Key |
| text | TEXT | Текст сообщения |
| chat_id | INTEGER | ID чата (FK) |
| user_id | INTEGER | ID автора (FK) |
| created_at | DATETIME | Дата создания |
| updated_at | DATETIME | Дата обновления |

### Chat_members
| Поле | Тип | Описание |
|------|-----|----------|
| id | INTEGER | Primary Key |
| chat_id | INTEGER | ID чата (FK) |
| user_id | INTEGER | ID участника (FK) |
| joined_at | DATETIME | Дата присоединения |

## ✅ Функциональность

- [x] Регистрация/вход/выход (JWT)
- [x] CRUD операции для чатов
- [x] CRUD операции для сообщений
- [x] WebSocket для реал-тайм обновлений
- [x] Авторизация: только участники видят чат
- [x] Только автор может редактировать/удалять сообщения
- [x] Только владелец может управлять чатом
- [x] Валидация данных (Joi)
- [x] Глобальная обработка ошибок
- [x] Адаптивный дизайн
- [x] Docker поддержка

## 🔒 Безопасность

- Пароли хешируются с помощью bcrypt
- JWT токены для аутентификации
- Валидация всех входящих данных
- Защита маршрутов middleware
- Проверка прав доступа к ресурсам

## 👤 Автор

Курсовой проект по ТРПО

## 📄 Лицензия

ISC

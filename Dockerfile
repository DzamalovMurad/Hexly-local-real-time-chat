# Dockerfile для чат-приложения
FROM node:20-alpine

# Создаем рабочую директорию
WORKDIR /app

# Копируем package.json для установки зависимостей
COPY package*.json ./

# Устанавливаем зависимости
RUN npm install --production

# Копируем исходный код
COPY . .

# Создаем директорию для базы данных
RUN mkdir -p /app/data

# Указываем переменные окружения по умолчанию
ENV PORT=3000
ENV NODE_ENV=production
ENV DB_PATH=/app/data/database.sqlite
ENV JWT_SECRET=change_this_secret_in_production
ENV JWT_EXPIRES_IN=7d

# Открываем порт
EXPOSE 3000

# Запускаем приложение
CMD ["npm", "start"]

# Messenger — мессенджер с чатами, звонками, стикерами и подарками

Веб-мессенджер в духе Telegram: чаты в реальном времени, аудио/видео-звонки через WebRTC,
стикеры, виртуальные подарки, загрузка файлов, онлайн-статусы.

## ⚡ Быстрый старт

**Запустить локально** (Windows): двойной клик на `start.bat` → откроется http://localhost:3000

**Захостить в интернете бесплатно**: см. [`КАК_ЗАХОСТИТЬ.md`](./КАК_ЗАХОСТИТЬ.md) (10 минут, без карты).

## Стек
- **Backend:** Node.js + Express + Socket.IO + встроенный `node:sqlite` (без нативных зависимостей)
- **Frontend:** React 18 + Vite
- **Звонки:** WebRTC (P2P) с публичными STUN-серверами Google
- **Авторизация:** username + пароль, JWT токены, bcrypt-хэши

## Возможности

- 🔐 Регистрация и вход по логину/паролю
- 👥 Поиск пользователей по username
- 💬 Приватные чаты 1-на-1 и групповые чаты
- ⚡ Реалтайм-сообщения через WebSocket
- 🟢 Онлайн-статусы и индикатор «печатает...»
- 📞 Аудио и видео звонки 1-на-1 (WebRTC P2P)
- 🎨 5 паков стикеров (классика, звери, еда, любовь, реакции)
- 🎁 12 виртуальных подарков с анимацией
- 📎 Загрузка файлов и фото (до 25 MB)
- 🌐 Адаптивный интерфейс (Telegram-подобная тёмная тема)

## Структура проекта

```
messenger/
├── server/                    # Express + Socket.IO API
│   ├── index.js              # точка входа
│   ├── db.js                 # SQLite (node:sqlite)
│   ├── auth.js               # JWT helpers
│   ├── socket.js             # сообщения + WebRTC сигналинг
│   ├── routes/
│   │   ├── auth.js           # /api/auth/*
│   │   ├── chats.js          # /api/chats/*
│   │   ├── upload.js         # /api/upload
│   │   └── catalog.js        # /api/stickers, /api/gifts
│   └── uploads/              # загруженные файлы
├── client/                    # React + Vite
│   ├── src/
│   │   ├── App.jsx           # роутинг auth/main
│   │   ├── api.js            # REST клиент
│   │   ├── socket.js         # Socket.IO клиент
│   │   ├── pages/
│   │   │   ├── Auth.jsx      # форма входа/регистрации
│   │   │   └── Main.jsx      # главный экран
│   │   └── components/
│   │       ├── Sidebar.jsx
│   │       ├── ChatWindow.jsx
│   │       ├── Composer.jsx
│   │       ├── Message.jsx
│   │       ├── StickerGiftPicker.jsx
│   │       ├── CallModal.jsx       # WebRTC peer connection
│   │       ├── ProfileModal.jsx
│   │       └── Avatar.jsx
│   └── vite.config.js
├── package.json              # root скрипты для запуска и деплоя
├── render.yaml               # конфиг для Render.com
└── README.md
```

## Локальный запуск

### Требования
- **Node.js >= 22.5** (нужен встроенный `node:sqlite`)
- npm

### Шаги

```bash
cd messenger

# 1. Установить зависимости (server + client)
npm run install:all

# 2. Запустить ОДНОВРЕМЕННО в двух терминалах:

# Терминал 1 — backend (порт 3000):
npm run dev:server

# Терминал 2 — frontend (порт 5173, с прокси на :3000):
npm run dev:client
```

Открыть http://localhost:5173

> Зарегистрируйте 2 разных аккаунта в двух разных браузерах (или в обычном + инкогнито),
> найдите друг друга через поиск, и начинайте переписку, звонки и обмен подарками.

### Production-сборка локально

```bash
npm run build         # собирает client → client/dist
npm start             # запускает server, который раздаёт client/dist на :3000
```

Открыть http://localhost:3000

## Деплой на Render.com (бесплатно)

### Способ 1: через Blueprint (render.yaml)

1. Залейте этот репозиторий на GitHub.
2. Зарегистрируйтесь на https://render.com
3. **New → Blueprint → Connect Repository** → выберите ваш репозиторий.
4. Render прочитает `render.yaml` и создаст Web Service автоматически.
5. После деплоя ваш мессенджер будет на `https://messenger-XXXX.onrender.com`.

### Способ 2: вручную

1. На render.com: **New → Web Service** → подключить репозиторий.
2. Настройки:
   - **Runtime:** Node
   - **Build Command:** `npm run render-build`
   - **Start Command:** `npm run render-start`
   - **Environment Variables:**
     - `NODE_VERSION` = `22.11.0`
     - `JWT_SECRET` = (любая длинная случайная строка)
3. Plan: **Free**
4. **Create Web Service**

### ⚠️ Важно про бесплатный тариф Render

- На **Free** плане сервис «засыпает» после 15 минут без трафика — первый запрос после
  простоя будет долгим (~30 сек).
- На Free плане **нет persistent disk**, поэтому SQLite-файл `data.db` потеряется
  при перезапуске. Это нормально для демо. Для боевой эксплуатации:
  - Либо включите платный план + persistent disk (`render.yaml` уже содержит
    закомментированный блок `disk` — раскомментируйте и поднимите plan до `starter`).
  - Либо переключите БД на managed Postgres от Render.

### Альтернативные платформы

Тот же код деплоится на:
- **Railway:** `railway up` после `railway init`
- **Fly.io:** `fly launch`, выбрать Node, добавить `/data` volume
- **VPS:** `npm run build && npm start`, проксирование nginx с HTTPS

## Тестирование

Автотест чатов и реалтайма:

```bash
# Сначала запусти сервер на :3000
cd server
node test-flow.mjs
```

Скрипт регистрирует/логинит alice и bob, открывает чат, шлёт текст/стикер/подарок,
проверяет получение в реалтайме и историю.

## Безопасность и ограничения текущего MVP

- Пароли хэшируются bcrypt (10 раундов).
- JWT токены подписаны секретом из `JWT_SECRET` (генерируется автоматически на Render).
- Загруженные файлы доступны по прямой ссылке (без проверки прав) — для production
  стоит добавить токен-доступ.
- Звонки P2P через STUN — могут не работать через симметричные NAT/корп-файрволы.
  Для полной надёжности нужен TURN-сервер (например coturn или Twilio Network Traversal).
- Чат-сообщения не шифруются end-to-end — сервер видит содержимое (как обычный мессенджер).
- В режиме production важно поставить `NODE_ENV=production` и фронтить через HTTPS.

## Лицензия

MIT — делайте что хотите.

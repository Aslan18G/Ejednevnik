# Денник — ежедневник, тренировки, тренеры и магазин

Полноценный full-stack проект: веб-приложение (React + TypeScript), два бэкенда (Node.js/Express и Python), Android-приложение на Kotlin + Java (WebView-обёртка над веб-версией) и Docker-упаковка.

## Скриншоты

| Веб-версия | Пополнение баланса и банки |
| --- | --- |
| ![Веб-версия Денник](docs/screenshots/web-planner.png) | ![Пополнение баланса](docs/screenshots/web-wallet.png) |

| Android-приложение | Кошелёк на Android |
| --- | --- |
| ![Android-приложение](docs/screenshots/android-app.png) | ![Кошелёк на Android](docs/screenshots/android-wallet.png) |

## Возможности

- Планер дня: задачи, время, категории, приоритеты, тренировки с упражнениями, заметки, тёмная/светлая тема.
- Тренеры: каталог, анкеты, продвижение, отзывы, найм, эскроу-сделки, чаты и звонки (WebSocket-сигналинг в Node-бэкенде).
- Кошелёк: баланс, бонусные рубли, пополнение через тестовый эквайринг.
- Банковские карты: сохранение реквизитов, привязанных к аккаунту; номер карты шифруется на сервере, CVV не сохраняется, полные реквизиты доступны только владельцу после входа.
- Тестовые банки: ВТБ, ТБанк, Альфа-Банк, Точка Банк, Халва Банк, СберБанк, Газпромбанк, Райффайзенбанк, Росбанк, Совкомбанк, Открытие, Почта Банк, МТС Банк, Ozon Банк, Яндекс Банк и другие.
- Магазин и реклама, заказы, поддержка, санкции компаний, уведомления, авторизация.
- Android-приложение открывает полную веб-версию в WebView: выбор адреса сервера, разрешение локальной сети, камера/микрофон, загрузка файлов.

## Стек и языки

- **TypeScript / React / Vite** — фронтенд в `src/`.
- **JavaScript / Node.js / Express / ws** — основной бэкенд в `server/` (REST + WebSocket-сигналинг).
- **Python 3 (только стандартная библиотека)** — альтернативный бэкенд в `server_py/` (REST API + статика собранного фронтенда, SQLite).
- **Kotlin + Java** — Android-приложение в `android/` (Kotlin `MainActivity`, `DennikApp`; Java `AppConfig`).
- **Docker / docker-compose** — упаковка веб-бэкенда и Python-бэкенда.

## Быстрый запуск

### Веб-версия (Node.js)

```bash
npm install
npm start          # сборка фронтенда и запуск на http://localhost:3001
```

Для разработки:

```bash
npm run dev        # Vite dev-сервер
npm run dev:api    # Node API с авто-перезапуском
```

### Python-бэкенд

```bash
python3 server_py/server.py   # http://localhost:3002
```

Переменные окружения: `PORT` (по умолчанию `3002`), `DB_PATH` (по умолчанию `server/data/planner.db`), `CARD_SECRET`.

### Docker

```bash
docker compose up --build
```

- `http://localhost:3001` — Node-бэкенд + фронтенд.
- `http://localhost:3002` — Python-бэкенд + фронтенд.

Данные сохраняются в томах `dennik-data` и `dennik-python-data`.

### Android (Android Studio)

Открыть папку `android/` в Android Studio, дождаться Gradle Sync и запустить на эмуляторе или устройстве.

Готовый debug APK после сборки:

```bash
cd android
./gradlew assembleDebug
# app/build/outputs/apk/debug/app-debug.apk
```

В приложении по умолчанию адрес `http://10.0.2.2:3001` (для эмулятора). Для телефона укажите IP компьютера в локальной сети, например `http://192.168.1.10:3001`, и разрешите доступ к локальной сети. Для отладки по USB можно использовать `adb reverse tcp:3001 tcp:3001` и адрес `http://127.0.0.1:3001`.

## Структура

```
src/            фронтенд (React + TypeScript)
public/         статические ассеты (favicon, картинки товаров)
server/         Node.js/Express бэкенд, WebSocket-сигналинг, SQLite (server/data/)
server_py/      Python-бэкенд: server.py, database.py, validators.py, seeds/
android/        Android-проект (Kotlin + Java, Gradle)
scripts/        генерация SVG-картинок товаров
Dockerfile      образ Node-бэкенда
server_py/Dockerfile  образ Python-бэкенда
docker-compose.yml    оба сервиса + тома данных
```

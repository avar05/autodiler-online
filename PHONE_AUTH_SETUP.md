# Вход по телефону: Telegram и SMS.ru

Сайт «АвтоМастер Онлайн» публикуется на Firebase Hosting: [https://avtomaster-online.web.app/](https://avtomaster-online.web.app/).

Вход по **email и паролю** по-прежнему работает только через Firebase Authentication.

Вход по **номеру +7** идёт через бесплатные Vercel Serverless Functions в каталоге `/api/`:

1. основной бесплатный канал — Telegram-бот;
2. запасной канал — SMS.ru.

После проверки кода сервер выдаёт Firebase Custom Token, а сайт вызывает `signInWithCustomToken`. Данные пользователя по-прежнему изолируются по `uid`.

Пока в `firebase-config.js` пустой `PHONE_AUTH_API_URL`, вкладка «Телефон» показывает понятное уведомление и не падает.

---

## Что понадобится

| Переменная Vercel | Зачем |
| --- | --- |
| `AUTH_SECRET` | Длинная случайная строка для HMAC-подписи кодов и challenge |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | JSON сервисного аккаунта проекта `avtomaster-online` |
| `TELEGRAM_BOT_TOKEN` | Токен бота от `@BotFather` |
| `TELEGRAM_BOT_USERNAME` | Имя бота без `@`, например `AvtoMasterAuthBot` |
| `TELEGRAM_WEBHOOK_SECRET` | Секрет webhook, латиница/цифры, без пробелов |
| `SMS_RU_API_ID` | `api_id` из кабинета [sms.ru](https://sms.ru/) |
| `ALLOWED_ORIGIN` | Необязательно: дополнительный origin через запятую |

Секреты храните только в Vercel. Не коммитьте их в GitHub.

---

## 1. Создайте Telegram-бота

1. Откройте Telegram и найдите [@BotFather](https://t.me/BotFather).
2. Отправьте `/newbot`.
3. Укажите имя, например `АвтоМастер Онлайн`.
4. Укажите username, который заканчивается на `bot`, например `AvtoMasterAuthBot`.
5. BotFather пришлёт токен вида `123456789:AA...`. Это `TELEGRAM_BOT_TOKEN`.
6. Username без `@` — это `TELEGRAM_BOT_USERNAME`.

Бот бесплатный. Пользователь открывает ссылку `https://t.me/<TELEGRAM_BOT_USERNAME>?start=login`, нажимает **Start**, затем кнопку **«Отправить мой номер для кода»**. Telegram сам подтверждает, что контакт принадлежит этому аккаунту. Бот присылает 6-значный код на 5 минут.

---

## 2. Получите ключ SMS.ru

1. Зарегистрируйтесь на [https://sms.ru/](https://sms.ru/).
2. Откройте кабинет и скопируйте **api_id**.
3. Это значение `SMS_RU_API_ID`.
4. Пополните баланс, если будете отправлять реальные SMS. Для Telegram баланс sms.ru не нужен.

Сервер вызывает:

```text
https://sms.ru/sms/send?api_id=...&to=7XXXXXXXXXX&msg=...&json=1
```

Код из SMS в ответе сайта не возвращается.

---

## 3. Создайте сервисный аккаунт Firebase

1. Откройте [Firebase Console](https://console.firebase.google.com/) и проект `avtomaster-online`.
2. Шестерёнка → **Project settings** → вкладка **Service accounts**.
3. Нажмите **Generate new private key** и сохраните JSON-файл.
4. Весь JSON одной строкой — это `FIREBASE_SERVICE_ACCOUNT_JSON`.

Сервисный аккаунт нужен только серверу на Vercel, чтобы найти или создать пользователя Firebase Auth с `phoneNumber: "+7XXXXXXXXXX"` и выдать custom token.

Вход по email/паролю, письма подтверждения и сброс пароля этот ключ не меняет. Их по-прежнему выполняет браузерный Firebase SDK.

В **Authentication → Sign-in method** должен оставаться включённым **Email/Password**. Провайдер Firebase Phone для нового входа по Telegram/SMS.ru не требуется.

В **Authentication → Settings → Authorized domains** должны быть:

- `avtomaster-online.web.app`
- `avtomaster-online.firebaseapp.com`
- `avar05.github.io`
- `localhost`

---

## 4. Придумайте секреты

`AUTH_SECRET` — случайная строка не короче 32 символов. Например, в терминале:

```bash
openssl rand -hex 32
```

`TELEGRAM_WEBHOOK_SECRET` — другая случайная строка. Telegram будет присылать её в заголовке `X-Telegram-Bot-Api-Secret-Token`.

---

## 5. Разверните API на Vercel (бесплатный тариф)

1. Откройте [https://vercel.com/](https://vercel.com/) и войдите через GitHub.
2. **Add New… → Project** и выберите репозиторий `autodiler-online`.
3. Framework Preset: **Other**. Корень проекта не меняйте.
4. Откройте **Environment Variables** и добавьте:
   - `AUTH_SECRET`
   - `FIREBASE_SERVICE_ACCOUNT_JSON`
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_BOT_USERNAME`
   - `TELEGRAM_WEBHOOK_SECRET`
   - `SMS_RU_API_ID`
5. Нажмите **Deploy**.
6. Скопируйте адрес вида `https://xxxx.vercel.app`.

Проверка:

```text
https://xxxx.vercel.app/api/health
```

Ожидаемый ответ, когда всё задано:

```json
{ "telegram": true, "sms": true, "firebaseAdmin": true }
```

Если какой-то канал ещё не настроен, соответствующее поле будет `false`.

Vercel сам подхватывает файлы из `/api/`. Отдельный Redis или база для кодов не нужны: сервер проверяет HMAC-подпись и 5-минутное окно.

---

## 6. Привяжите webhook Telegram

После деплоя один раз вызовите setWebhook. Подставьте свои значения, токен в чат и в репозиторий не публикуйте.

```bash
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -d "url=https://xxxx.vercel.app/api/auth/telegram/webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```

Проверка:

```bash
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo"
```

В ответе должен быть ваш URL Vercel и `"pending_update_count": 0` либо небольшое число.

Если позже смените домен Vercel, выполните `setWebhook` ещё раз.

---

## 7. Укажите адрес API на сайте

1. Откройте [`firebase-config.js`](firebase-config.js).
2. Объект `window.FIREBASE_CONFIG` не меняйте, если ключи Firebase уже верные.
3. Вставьте адрес Vercel:

```js
window.PHONE_AUTH_API_URL = "https://xxxx.vercel.app";
```

Без завершающего слэша.

4. Опубликуйте сайт:

```bash
firebase deploy --only hosting
```

Либо закоммитьте `firebase-config.js` и выполните деплой тем способом, которым обычно обновляете Hosting.

Сайт: [https://avtomaster-online.web.app/](https://avtomaster-online.web.app/).

---

## 8. Как пользоваться входом по телефону

1. На экране входа откройте вкладку **Телефон**.
2. Введите 10 цифр номера после `+7`.
3. **Получить код в Telegram (бесплатно)** — откроется бот. Нажмите Start, затем «Отправить мой номер для кода». Введите 6 цифр на сайте и нажмите **Войти**.
4. **Получить код по SMS** — код придёт в SMS, если настроен `SMS_RU_API_ID`.

Если аккаунта с этим номером ещё нет, сервер создаст пользователя Firebase Auth. Если номер уже есть, выполнится вход в тот же `uid`.

---

## 9. Локальная проверка

```bash
npm install
npm test
npm run lint
```

Для ручной проверки API можно задать переменные окружения и запустить любой Node-сервер Vercel (`npx vercel dev`). Сайт на `http://localhost:*` разрешён в CORS.

---

## 10. Частые проблемы

| Симптом | Что проверить |
| --- | --- |
| На вкладке «Телефон» уведомление про `PHONE_AUTH_API_URL` | В `firebase-config.js` пустая строка или сайт не переопубликован |
| `/api/health` показывает `firebaseAdmin: false` | JSON сервисного аккаунта вставлен целиком, с `project_id`, `client_email` и `private_key` |
| Бот молчит | Webhook указывает на `/api/auth/telegram/webhook`, токен верный, `TELEGRAM_WEBHOOK_SECRET` совпадает |
| Бот пишет, что вход недоступен | На Vercel не задан `AUTH_SECRET` |
| SMS не приходит | `SMS_RU_API_ID`, баланс sms.ru, номер в формате `7XXXXXXXXXX` |
| Браузер пишет про CORS | Сайт открыт с `avtomaster-online.web.app`, `firebaseapp.com`, `avar05.github.io` или `localhost` |
| Email-вход перестал работать | Не меняйте `FIREBASE_CONFIG` и не выключайте Email/Password |

После смены `PHONE_AUTH_API_URL` обновите страницу с очисткой кэша (`Ctrl+F5`).

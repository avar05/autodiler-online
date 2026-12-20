# Настройка Firebase для АвтоМастер Онлайн

Приложение работает на GitHub Pages: [https://avar05.github.io/autodiler-online/](https://avar05.github.io/autodiler-online/).  
Свой сервер не нужен: вход идёт через Firebase Authentication прямо из браузера.

Пока в `firebase-config.js` стоят заглушки, сайт открывается и показывает уведомление — без падения.

---

## 1. Создайте проект Firebase

1. Откройте [Firebase Console](https://console.firebase.google.com/).
2. Нажмите **Create a project** / **Создать проект**.
3. Укажите имя, например `autodiler-online`.
4. Google Analytics можно отключить — для входа он не нужен.
5. Дождитесь создания проекта и откройте его.

## 2. Добавьте веб-приложение и скопируйте firebaseConfig

1. На главной странице проекта нажмите значок **Web** (`</>`).
2. Задайте имя приложения, например `АвтоМастер Онлайн`.
3. Firebase Hosting включать **не нужно** — сайт уже на GitHub Pages.
4. Нажмите **Register app**.
5. Скопируйте объект `firebaseConfig`. Он выглядит так:

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  storageBucket: "your-project.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
```

Ключи Firebase для веб-приложения не являются секретом сервера: они работают в браузере. Доступ всё равно ограничивается правилами Authentication и списком разрешённых доменов.

## 3. Включите вход по email и паролю

1. В меню слева откройте **Build → Authentication**.
2. Нажмите **Get started**.
3. Вкладка **Sign-in method** → **Email/Password**.
4. Включите **Email/Password** (первый переключатель).
5. **Email link** можно не включать.
6. Сохраните.

После регистрации приложение отправит письмо для подтверждения адреса (`sendEmailVerification`). Пока почта не подтверждена, в программу войти нельзя. Письмо можно отправить повторно. Сброс пароля тоже идёт через Firebase.

Шаблоны писем можно поправить: **Authentication → Templates**. Язык писем приложение ставит в русский.

## 4. Вход по телефону

Вход по номеру `+7` больше не использует Firebase Phone Auth и reCAPTCHA.

Рабочая схема описана в [PHONE_AUTH_SETUP.md](PHONE_AUTH_SETUP.md):

- бесплатный код через Telegram-бота;
- запасной код через SMS.ru;
- сервер на Vercel выдаёт Firebase Custom Token.

Провайдер **Email/Password** должен оставаться включённым. Провайдер Firebase **Phone** для этой схемы не обязателен.

## 5. Добавьте домен GitHub Pages

1. **Authentication → Settings → Authorized domains**.
2. Нажмите **Add domain**.
3. Добавьте: `avar05.github.io`
4. Для локальной проверки обычно уже есть `localhost`. Если его нет — добавьте.

Без `avar05.github.io` вход с опубликованного сайта будет отклонён.

## 6. Вставьте конфиг в репозиторий

1. Откройте файл [`firebase-config.js`](firebase-config.js).
2. Замените все значения `YOUR_...` на поля из вашего `firebaseConfig`.
3. Сохраните файл, сделайте commit и push в `main`.
4. GitHub Pages обновит [https://avar05.github.io/autodiler-online/](https://avar05.github.io/autodiler-online/).
5. Откройте сайт в режиме инкогнито и проверьте регистрацию по email. Вход по телефону включается отдельно через PHONE_AUTH_SETUP.md.

Пример заполненного файла:

```js
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyA-example",
  authDomain: "autodiler-online.firebaseapp.com",
  projectId: "autodiler-online",
  storageBucket: "autodiler-online.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
```

## 7. Как хранятся данные нескольких пользователей

Раньше логины и пароли лежали в `localStorage` браузера (`ad_users`, `ad_current`). Это небезопасно и не разделяет пользователей между устройствами.

Теперь:

- аккаунты хранит Firebase Authentication;
- сессия восстанавливается через Firebase, без общего «текущего логина» в `localStorage`;
- локальные данные приложения пишутся в ключ `ad_data_<uid>`, где `uid` — идентификатор пользователя Firebase;
- при выходе чужие данные другого аккаунта на этом компьютере не подмешиваются.

Старые записи `ad_users` / `ad_current` больше не используются для входа. Их можно удалить в браузере: DevTools → Application → Local Storage.

Сейчас экраны программы — прототип без сохранения заказ-нарядов. Когда появится сохранение клиентов, склада и заказов, они тоже должны писаться в хранилище текущего `uid`.

## 8. Необязательно: синхронизация через Cloud Firestore

Сайт остаётся статическим и работает без Firestore. Если позже понадобится общая база на разных устройствах:

1. **Build → Firestore Database → Create database**.
2. Режим production, регион ближе к пользователям (например `europe-west`).
3. Правила — только свои документы:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

4. Подключите Firestore так же через CDN Firebase, без своего backend.

До этой миграции данные остаются локальными и изолированными по `uid`.

## 9. Частые проблемы

| Симптом | Что проверить |
| --- | --- |
| Уведомление «Firebase ещё не настроен» | В `firebase-config.js` всё ещё стоят `YOUR_...` |
| `auth/unauthorized-domain` | В Authorized domains нет `avar05.github.io` |
| Письмо не приходит | Папка «Спам», шаблон Email verification, квота Firebase |
| Не открывается вход по телефону | Заполнен ли `PHONE_AUTH_API_URL`, отвечает ли `/api/health` на Vercel |
| `auth/operation-not-allowed` | Нужный способ входа выключен в Sign-in method |
| `auth/invalid-api-key` | Конфиг скопирован не полностью |

После смены конфига обновите страницу с очисткой кэша (`Ctrl+F5`).

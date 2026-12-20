# Настройка Firebase для АвтоДилер Онлайн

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
2. Задайте имя приложения, например `АвтоДилер Онлайн`.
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

## 4. Включите вход по телефону (SMS)

1. **Authentication → Sign-in method → Phone**.
2. Включите **Phone** и сохраните.
3. Для проверки без реальных SMS откройте **Phone numbers for testing** и добавьте номер, например `+7 999 000-00-00`, с кодом `123456`.
4. Тестовый номер не отправляет SMS и не расходует квоту.

### Важно про SMS и оплату

- Реальные SMS через Firebase Phone Auth обычно требуют тариф **Blaze** (оплата по факту). На бесплатном Spark часто доступны только тестовые номера.
- В Google Cloud должен быть включён биллинг, иначе появится ошибка квоты или «операция не разрешена».
- Для России указывайте номер в формате `+7XXXXXXXXXX`. В форме уже есть удобный префикс `+7`.
- Перед отправкой SMS Firebase показывает проверку reCAPTCHA.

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
5. Откройте сайт в режиме инкогнито и проверьте регистрацию по email и вход по тестовому телефону.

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
| SMS не приходит | Включён ли Phone, тариф Blaze, тестовый номер, reCAPTCHA |
| `auth/operation-not-allowed` | Нужный способ входа выключен в Sign-in method |
| `auth/invalid-api-key` | Конфиг скопирован не полностью |

После смены конфига обновите страницу с очисткой кэша (`Ctrl+F5`).

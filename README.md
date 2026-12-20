# АвтоМастер Онлайн

Прототип программы для автосервиса. Сайт публикуется на Firebase Hosting:

https://avtomaster-online.web.app/

Зеркало на GitHub Pages:

https://avar05.github.io/autodiler-online/

## Вход

Регистрация и вход работают через Firebase Authentication:

- email и пароль, с подтверждением почты и сбросом пароля;
- телефон `+7` через Telegram-бота (бесплатно) или SMS.ru.

Пока Firebase не настроен, откройте [FIREBASE_SETUP.md](FIREBASE_SETUP.md) и проверьте `firebaseConfig` в [firebase-config.js](firebase-config.js).

Чтобы включить вход по телефону, разверните `/api` на Vercel и укажите `PHONE_AUTH_API_URL`. Пошагово: [PHONE_AUTH_SETUP.md](PHONE_AUTH_SETUP.md).

Клиенты, заказ-наряды, склад, касса и гарантии хранятся в Cloud Firestore. Как включить базу, правила и импорт из АвтоДилер: [FIRESTORE_SETUP.md](FIRESTORE_SETUP.md).

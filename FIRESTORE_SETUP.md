# Cloud Firestore для АвтоМастер Онлайн

Бизнес-данные автосервиса хранятся в Cloud Firestore проекта `avtomaster-online`.
Вход по-прежнему идёт через Firebase Authentication (email/пароль и телефон через Vercel API).

Сайт: [https://avtomaster-online.web.app/](https://avtomaster-online.web.app/)

## 1. Создайте базу

1. Откройте [Firebase Console](https://console.firebase.google.com/) → проект `avtomaster-online`.
2. **Build → Firestore Database → Create database**.
3. Режим production, регион ближе к пользователям (например `europe-west`).

## 2. Опубликуйте правила и индексы

Из корня репозитория:

```bash
npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes
```

Правила в `firestore.rules` разрешают чтение и запись только вошедшим пользователям (`request.auth != null`).
Это прототипные правила: проверьте их перед широким доступом к приложению.

Коллекции: `clients`, `workOrders`, `worksCatalog`, `partsCatalog`, `employees`, `appointments`, `payments`, `settings`.

Шаблон гарантии АКПП хранится в `settings/warranty`.

## 3. Импорт выгрузки АвтоДилер

Положите файлы в каталог (в репозиторий их не коммитьте):

- `Клиенты от 2026-12-20.xlsx`
- `Номенклатура от 2026-12-20.xlsx`
- `Работы от 2026-12-20.xlsx`
- `Реестр заказ-нарядов.xlsx`
- `orders_6m.json`

Затем:

```bash
npm install
node scripts/import-autodealer.js --dir /workspace/autodealer-export --dry-run
FIREBASE_SERVICE_ACCOUNT_JSON='...' node scripts/import-autodealer.js --dir /workspace/autodealer-export
```

Повторный запуск обновляет документы с теми же идентификаторами (`ad_client_*`, `ad_part_*`, `ad_work_*`, `ad_order_*`) и не создаёт дубликаты.
Заказ-наряды без дат `ЗН-5`…`ЗН-10` пропускаются, пока не указан `--include-undated`.

## 4. Публикация сайта

```bash
npx -y firebase-tools@latest deploy --only hosting
```

Не публикуйте сервисный аккаунт, выгрузки клиентов и финансовые файлы.

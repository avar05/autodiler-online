/**
 * ============================================================
 *  КОНФИГУРАЦИЯ FIREBASE — вставьте сюда свой firebaseConfig
 * ============================================================
 *
 *  1. Откройте https://console.firebase.google.com/
 *  2. Project settings (шестерёнка) → Your apps → Web app
 *  3. Скопируйте объект firebaseConfig
 *  4. Замените значения ниже (кавычки оставьте)
 *
 *  Подробная инструкция на русском: FIREBASE_SETUP.md
 *
 *  Пока стоят заглушки YOUR_..., приложение не падает:
 *  на экране входа появится понятное уведомление.
 */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyAXY8vIjbsAblB-2FbhxEaQVpys4pTOBnU",
  authDomain: "avtomaster-online.firebaseapp.com",
  projectId: "avtomaster-online",
  storageBucket: "avtomaster-online.firebasestorage.app",
  messagingSenderId: "535475078768",
  appId: "1:535475078768:web:b40c55aae51b3a08fcd6b5",
  measurementId: "G-VD330YQQNV"
};

/**
 * URL сервера входа по телефону (Vercel), без завершающего слэша.
 * Пример: "https://avtomaster-online-api.vercel.app"
 * Пока строка пустая, вкладка «Телефон» покажет понятное уведомление.
 * Инструкция: PHONE_AUTH_SETUP.md
 */
window.PHONE_AUTH_API_URL = "https://avtomaster-auth-api.vercel.app";

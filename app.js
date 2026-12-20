import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  signInWithCustomToken,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { startShop, stopShop } from "./js/shop.js?v=20261220-2340";

const LEGACY_KEYS = ["ad_users", "ad_current"];
const ACTION_CODE_SETTINGS = { url: "https://avtomaster-online.web.app/" };
const PENDING_RESET_KEY = "amo_pending_password_reset";
const PHONE_FLOW_KEY = "amo_phone_auth_flow";
const PHONE_FLOW_TTL_MS = 10 * 60 * 1000;

const ERROR_MESSAGES = {
  "auth/email-already-in-use": "Этот email уже зарегистрирован. Войдите или восстановите пароль.",
  "auth/invalid-email": "Некорректный email.",
  "auth/weak-password": "Пароль слишком простой. Используйте не меньше 6 символов.",
  "auth/missing-password": "Введите пароль.",
  "auth/user-not-found": "Пользователь с таким email не найден.",
  "auth/wrong-password": "Неверный пароль.",
  "auth/invalid-credential": "Неверный email или пароль.",
  "auth/invalid-login-credentials": "Неверный email или пароль.",
  "auth/user-disabled": "Этот аккаунт отключён.",
  "auth/too-many-requests": "Слишком много попыток. Подождите немного и попробуйте снова.",
  "auth/network-request-failed": "Нет соединения с сервером. Проверьте интернет.",
  "auth/operation-not-allowed": "Этот способ входа выключен в Firebase. Включите Email/Password в консоли.",
  "auth/invalid-api-key": "Неверный API-ключ Firebase. Проверьте firebase-config.js.",
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "Неверный API-ключ Firebase. Проверьте firebase-config.js.",
  "auth/app-deleted": "Приложение Firebase удалено или конфиг указан неверно.",
  "auth/unauthorized-domain": "Домен сайта не добавлен в Authorized domains Firebase.",
  "auth/invalid-phone-number": "Некорректный номер телефона. Укажите номер в формате +7XXXXXXXXXX.",
  "auth/missing-phone-number": "Введите номер телефона.",
  "auth/invalid-verification-code": "Неверный код из SMS.",
  "auth/missing-verification-code": "Введите код из SMS.",
  "auth/code-expired": "Срок действия кода истёк. Запросите новый код.",
  "auth/session-expired": "Сессия подтверждения истекла. Запросите код ещё раз.",
  "auth/captcha-check-failed": "Проверка reCAPTCHA не пройдена. Обновите страницу и попробуйте снова.",
  "auth/quota-exceeded": "Исчерпана квота SMS. Для проверки используйте тестовый номер Firebase.",
  "auth/missing-verification-id": "Сначала запросите код из SMS.",
  "auth/credential-already-in-use": "Этот номер уже привязан к другому аккаунту.",
  "auth/account-exists-with-different-credential": "Аккаунт с этими данными уже существует. Войдите другим способом.",
  "auth/requires-recent-login": "Для этого действия войдите заново.",
  "auth/internal-error": "Внутренняя ошибка Firebase. Попробуйте ещё раз.",
  "auth/timeout": "Время ожидания истекло. Попробуйте ещё раз."
};

let auth = null;
let db = null;
let firebaseReady = false;
let currentUser = null;
let resendTimer = null;
let resendLeft = 0;
let phoneAuthChannel = "";
let phoneAuthChallenge = "";
let phoneAuthPhone = "";
let phoneAuthBotUrl = "";
let phoneChannels = { telegram: false, sms: false, firebaseAdmin: false };
let pendingPasswordReset = false;
let setPasswordAutoCloseTimer = null;

function isPendingPasswordReset() {
  if (pendingPasswordReset) return true;
  try {
    return sessionStorage.getItem(PENDING_RESET_KEY) === "1";
  } catch (e) {
    return false;
  }
}

function setPendingPasswordReset(active) {
  pendingPasswordReset = !!active;
  try {
    if (pendingPasswordReset) sessionStorage.setItem(PENDING_RESET_KEY, "1");
    else sessionStorage.removeItem(PENDING_RESET_KEY);
  } catch (e) { /* sessionStorage unavailable */ }
}

function savePhoneFlow() {
  try {
    sessionStorage.setItem(PHONE_FLOW_KEY, JSON.stringify({
      channel: phoneAuthChannel,
      challenge: phoneAuthChallenge,
      phone: phoneAuthPhone,
      botUrl: phoneAuthBotUrl,
      ts: Date.now()
    }));
  } catch (e) { /* sessionStorage unavailable */ }
}

function clearPhoneFlow() {
  try {
    sessionStorage.removeItem(PHONE_FLOW_KEY);
  } catch (e) { /* sessionStorage unavailable */ }
}

function restorePhoneFlow() {
  try {
    const raw = sessionStorage.getItem(PHONE_FLOW_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.phone || !parsed.channel || (Date.now() - (parsed.ts || 0)) > PHONE_FLOW_TTL_MS) {
      clearPhoneFlow();
      return false;
    }
    phoneAuthChannel = String(parsed.channel);
    phoneAuthChallenge = String(parsed.challenge || "");
    phoneAuthPhone = String(parsed.phone);
    phoneAuthBotUrl = String(parsed.botUrl || "");
    return true;
  } catch (e) {
    clearPhoneFlow();
    return false;
  }
}

function $(id) {
  return document.getElementById(id);
}

function isFirebaseConfigured(cfg) {
  if (!cfg || typeof cfg !== "object") return false;
  const required = ["apiKey", "authDomain", "projectId", "appId"];
  return required.every((key) => {
    const value = String(cfg[key] || "").trim();
    return value && !/YOUR_|PLACEHOLDER|ВСТАВЬТЕ|ЗАМЕНИТЕ/i.test(value);
  });
}

function russianError(error) {
  if (!error) return "Произошла ошибка. Попробуйте ещё раз.";
  const code = error.code || "";
  if (ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  if (code.includes("api-key") || String(error.message || "").includes("api-key-not-valid")) {
    return "Неверный API-ключ Firebase. Проверьте firebase-config.js.";
  }
  if (String(error.message || "").includes("reCAPTCHA")) {
    return "Не удалось пройти проверку reCAPTCHA. Обновите страницу.";
  }
  return "Не удалось выполнить действие. Проверьте данные и настройки Firebase.";
}

function showMessage(id, text, kind) {
  const el = $(id);
  if (!el) return;
  el.textContent = text || "";
  el.style.display = text ? "block" : "none";
  el.classList.toggle("auth-ok", kind === "ok");
  el.classList.toggle("auth-error", kind !== "ok");
}

function hideAuthForms() {
  ["login-form", "register-form", "reset-form", "verify-form", "phone-form", "phone-code-form"].forEach((id) => {
    const el = $(id);
    if (el) el.style.display = "none";
  });
}

function showAuthScreen() {
  $("auth-screen").style.display = "flex";
  $("app").style.display = "none";
}

function showAppScreen() {
  $("auth-screen").style.display = "none";
  $("app").style.display = window.matchMedia("(max-width: 768px)").matches ? "flex" : "block";
}

function setBusy(button, busy, idleText) {
  if (!button) return;
  button.disabled = busy;
  if (busy) {
    button.dataset.idleText = button.textContent;
    button.textContent = "Подождите…";
  } else {
    button.textContent = idleText || button.dataset.idleText || button.textContent;
  }
}

function clearLegacyAuth() {
  LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
}

const SYNTHETIC_PHONE_EMAIL_DOMAIN = "@phone.avtomaster.local";
let phoneLoginMode = "password";

function isSyntheticPhoneEmail(email) {
  return typeof email === "string" && email.trim().toLowerCase().endsWith(SYNTHETIC_PHONE_EMAIL_DOMAIN);
}

function publicEmail(user) {
  return user && user.email && !isSyntheticPhoneEmail(user.email) ? user.email : "";
}

function displayName(user) {
  if (!user) return "";
  const email = publicEmail(user);
  if (email) return email;
  if (user.phoneNumber) return user.phoneNumber;
  return user.uid;
}

function verificationLabel(user) {
  if (!user) return "";
  const email = publicEmail(user);
  if (user.phoneNumber && !email) return "телефон подтверждён";
  if (email && user.emailVerified) return "email подтверждён";
  if (email) return "email не подтверждён";
  return "";
}

function enterApp(user) {
  currentUser = user;
  clearPhoneFlow();
  showAppScreen();
  document.body.classList.add("app-visible");
  $("current-user").textContent = "(" + displayName(user) + ")";
  const status = $("verify-status");
  if (status) {
    const email = publicEmail(user);
    status.textContent = verificationLabel(user);
    status.className = "verify-status " + (email && !user.emailVerified ? "bad" : "ok");
  }
  if (db) startShop(user, db);
  if (isPendingPasswordReset()) {
    openSetPasswordModal(user);
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setPhoneLoginMode(mode) {
  phoneLoginMode = mode === "code" ? "code" : "password";
  updatePhoneFormMode();
  showMessage("phone-error", "");
  showMessage("phone-ok", "");
}

function updatePhoneFormMode() {
  const resetting = isPendingPasswordReset();
  const mode = resetting ? "code" : phoneLoginMode;
  const title = $("phone-form-title");
  const subtitle = $("phone-form-subtitle");
  const modeSwitch = $("phone-mode-switch");
  const passBtnTab = $("phone-mode-password-btn");
  const codeBtnTab = $("phone-mode-code-btn");
  const passPanel = $("phone-password-panel");
  const codePanel = $("phone-code-panel");
  const nameInput = $("phone-name");
  const smsBtn = $("phone-sms-btn");
  const codeBtn = $("code-btn");
  if (title) title.textContent = resetting ? "Сброс пароля через Telegram" : "Вход по телефону";
  if (subtitle) {
    subtitle.textContent = resetting
      ? "Подтвердите номер +7 в Telegram-боте, чтобы задать новый пароль"
      : (mode === "password"
        ? "Введите номер +7 и пароль от аккаунта"
        : "Регистрация и вход по коду из Telegram или SMS");
  }
  if (modeSwitch) modeSwitch.style.display = resetting ? "none" : "flex";
  if (passBtnTab) passBtnTab.classList.toggle("active", mode === "password");
  if (codeBtnTab) codeBtnTab.classList.toggle("active", mode === "code");
  if (passPanel) passPanel.style.display = mode === "password" ? "block" : "none";
  if (codePanel) codePanel.style.display = mode === "code" ? "block" : "none";
  if (nameInput) nameInput.style.display = resetting ? "none" : "";
  if (smsBtn) smsBtn.style.display = resetting ? "none" : "";
  if (codeBtn && !codeBtn.disabled) {
    codeBtn.textContent = resetting ? "Подтвердить и задать пароль" : "Войти";
  }
}

function showLogin() {
  setPendingPasswordReset(false);
  clearPhoneFlow();
  updatePhoneFormMode();
  hideAuthForms();
  $("login-form").style.display = "block";
  showMessage("login-error", "");
  showMessage("login-ok", "");
}

function showRegister() {
  setPendingPasswordReset(false);
  clearPhoneFlow();
  updatePhoneFormMode();
  hideAuthForms();
  $("register-form").style.display = "block";
  showMessage("reg-error", "");
  showMessage("reg-ok", "");
}

function showReset() {
  hideAuthForms();
  $("reset-form").style.display = "block";
  const email = $("login-email").value.trim();
  if (email && email.includes("@")) $("reset-email").value = email;
  showMessage("reset-error", "");
  showMessage("reset-ok", "");
}

function phoneAuthBase() {
  return String(window.PHONE_AUTH_API_URL || "").trim().replace(/\/$/, "");
}

function setPhoneButtonsEnabled(enabled) {
  const passBtn = $("phone-pass-btn");
  const telegramBtn = $("phone-telegram-btn");
  const smsBtn = $("phone-sms-btn");
  if (passBtn) passBtn.disabled = !enabled;
  if (telegramBtn) telegramBtn.disabled = !enabled;
  if (smsBtn) smsBtn.disabled = !enabled;
}

async function refreshPhoneChannels() {
  const notice = $("phone-api-notice");
  const base = phoneAuthBase();
  if (!base) {
    if (notice) notice.style.display = "block";
    setPhoneButtonsEnabled(false);
    return false;
  }
  if (notice) notice.style.display = "none";
  try {
    const response = await fetch(base + "/api/health", { method: "GET" });
    const data = await response.json();
    phoneChannels = {
      telegram: !!data.telegram,
      sms: !!data.sms,
      firebaseAdmin: !!data.firebaseAdmin
    };
    if (!phoneChannels.firebaseAdmin) {
      showMessage("phone-error", "Сервер входа ещё не подключён к Firebase. Проверьте PHONE_AUTH_SETUP.md.");
      setPhoneButtonsEnabled(false);
      return false;
    }
    if ($("phone-pass-btn")) $("phone-pass-btn").disabled = false;
    if ($("phone-telegram-btn")) $("phone-telegram-btn").disabled = !phoneChannels.telegram;
    if ($("phone-sms-btn")) $("phone-sms-btn").disabled = !phoneChannels.sms;
    if (phoneLoginMode === "code" && !phoneChannels.telegram && !phoneChannels.sms) {
      showMessage("phone-error", "На сервере не настроены Telegram и SMS. Откройте PHONE_AUTH_SETUP.md.");
      return false;
    }
    return true;
  } catch (e) {
    showMessage("phone-error", "Не удалось связаться с сервером входа по телефону. Проверьте PHONE_AUTH_API_URL.");
    setPhoneButtonsEnabled(false);
    return false;
  }
}

async function showPhone(mode) {
  if (mode === "code" || mode === "password") {
    phoneLoginMode = mode;
  }
  updatePhoneFormMode();
  hideAuthForms();
  $("phone-form").style.display = "block";
  showMessage("phone-error", "");
  showMessage("phone-ok", "");
  await refreshPhoneChannels();
}

async function startTelegramPasswordReset() {
  setPendingPasswordReset(true);
  await showPhone("code");
}

function showPhoneCode() {
  updatePhoneFormMode();
  hideAuthForms();
  $("phone-code-form").style.display = "block";
  showMessage("code-error", "");
  showMessage("code-ok", "");
}

function showVerify(user) {
  hideAuthForms();
  showAuthScreen();
  $("verify-form").style.display = "block";
  $("verify-email").textContent = user.email || "";
  $("verify-status-text").textContent = user.emailVerified
    ? "Email подтверждён."
    : "Email ещё не подтверждён. Откройте письмо и перейдите по ссылке.";
  showMessage("verify-error", "");
  showMessage("verify-ok", "");
}

function requireFirebase() {
  if (firebaseReady) return true;
  $("config-notice").style.display = "block";
  return false;
}

function normalizeRuPhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("8") && digits.length === 11) digits = "7" + digits.slice(1);
  if (digits.length === 10) digits = "7" + digits;
  if (digits.length === 11 && digits.startsWith("7")) return "+" + digits;
  return null;
}

function formatPhoneLocal(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("8") || digits.startsWith("7")) digits = digits.slice(1);
  digits = digits.slice(0, 10);
  const parts = [];
  if (digits.length > 0) parts.push(digits.slice(0, 3));
  if (digits.length > 3) parts.push(digits.slice(3, 6));
  if (digits.length > 6) parts.push(digits.slice(6, 8));
  if (digits.length > 8) parts.push(digits.slice(8, 10));
  return parts.join(" ");
}

function startResendCooldown(seconds) {
  resendLeft = seconds;
  const btn = $("resend-verify-btn");
  if (resendTimer) clearInterval(resendTimer);
  const tick = () => {
    if (!btn) return;
    if (resendLeft <= 0) {
      btn.disabled = false;
      btn.textContent = "Отправить письмо ещё раз";
      clearInterval(resendTimer);
      resendTimer = null;
      return;
    }
    btn.disabled = true;
    btn.textContent = "Повторно через " + resendLeft + " с";
    resendLeft -= 1;
  };
  tick();
  resendTimer = setInterval(tick, 1000);
}

async function phoneAuthRequest(path, body) {
  const base = phoneAuthBase();
  if (!base) {
    const error = new Error("PHONE_AUTH_API_URL is empty");
    error.publicMessage = "Вход по телефону ещё не подключён. Укажите PHONE_AUTH_API_URL в firebase-config.js.";
    throw error;
  }
  let response;
  try {
    response = await fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    });
  } catch (e) {
    const error = new Error("Phone auth network error");
    error.publicMessage = "Нет соединения с сервером входа. Проверьте интернет и PHONE_AUTH_API_URL.";
    throw error;
  }
  let data = {};
  try {
    data = await response.json();
  } catch (e) {
    data = {};
  }
  if (!response.ok) {
    const error = new Error(data.error || "Phone auth failed");
    error.publicMessage = data.error || "Не удалось выполнить вход по телефону.";
    throw error;
  }
  return data;
}

function phoneAuthError(error) {
  if (error && error.publicMessage) return error.publicMessage;
  return russianError(error);
}

async function setAccountPassword({ password, email }) {
  if (!auth || !auth.currentUser) {
    const error = new Error("Not authenticated");
    error.publicMessage = "Требуется вход в аккаунт. Войдите и попробуйте снова.";
    throw error;
  }
  const base = phoneAuthBase();
  if (!base) {
    const error = new Error("PHONE_AUTH_API_URL is empty");
    error.publicMessage = "Сервер авторизации не подключён. Укажите PHONE_AUTH_API_URL в firebase-config.js.";
    throw error;
  }
  const idToken = await auth.currentUser.getIdToken(true);
  let response;
  try {
    response = await fetch(base + "/api/auth/set-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + idToken
      },
      body: JSON.stringify({
        password,
        email: email || undefined
      })
    });
  } catch (e) {
    const error = new Error("Set password network error");
    error.publicMessage = "Нет соединения с сервером. Проверьте интернет и попробуйте снова.";
    throw error;
  }
  let data = {};
  try {
    data = await response.json();
  } catch (e) {
    data = {};
  }
  if (!response.ok) {
    const error = new Error(data.error || "Set password failed");
    error.publicMessage = data.error || "Не удалось обновить пароль.";
    throw error;
  }
  try {
    await auth.currentUser.reload();
    currentUser = auth.currentUser;
    if ($("current-user")) {
      $("current-user").textContent = "(" + displayName(currentUser) + ")";
    }
  } catch (e) { /* reload is best-effort */ }
  return data;
}

function openSetPasswordModal(user) {
  const modal = $("set-password-modal");
  if (!modal) return;
  if (setPasswordAutoCloseTimer) {
    clearTimeout(setPasswordAutoCloseTimer);
    setPasswordAutoCloseTimer = null;
  }
  const subtitle = $("set-password-subtitle");
  const emailWrap = $("set-password-email-wrap");
  const emailInput = $("set-password-email");
  const email = publicEmail(user);
  if (email) {
    if (subtitle) {
      subtitle.innerHTML = "Аккаунт: <strong>" + escapeHtml(email) + "</strong>. Введите новый пароль для входа по почте или телефону.";
    }
    if (emailWrap) emailWrap.style.display = "none";
    if (emailInput) emailInput.value = "";
  } else if (user && user.phoneNumber) {
    if (subtitle) {
      subtitle.innerHTML = "Аккаунт: <strong>" + escapeHtml(user.phoneNumber) + "</strong>. Задайте пароль для входа по телефону (email можно указать по желанию).";
    }
    if (emailWrap) emailWrap.style.display = "block";
    if (emailInput) {
      emailInput.value = "";
      emailInput.placeholder = "Email (необязательно)";
    }
  } else {
    if (subtitle) {
      subtitle.textContent = "Укажите email и задайте новый пароль для входа по почте и паролю.";
    }
    if (emailWrap) emailWrap.style.display = "block";
    if (emailInput) {
      emailInput.value = "";
      emailInput.placeholder = "name@example.ru";
    }
  }
  if ($("set-password-new")) $("set-password-new").value = "";
  if ($("set-password-confirm")) $("set-password-confirm").value = "";
  showMessage("set-password-error", "");
  showMessage("set-password-ok", "");
  modal.style.display = "flex";
}

function closeSetPasswordModal() {
  if (setPasswordAutoCloseTimer) {
    clearTimeout(setPasswordAutoCloseTimer);
    setPasswordAutoCloseTimer = null;
  }
  setPendingPasswordReset(false);
  const modal = $("set-password-modal");
  if (modal) modal.style.display = "none";
}

async function doSaveResetPassword() {
  const btn = $("set-password-save-btn");
  const newPass = ($("set-password-new") && $("set-password-new").value) || "";
  const confirmPass = ($("set-password-confirm") && $("set-password-confirm").value) || "";
  const emailWrap = $("set-password-email-wrap");
  const emailVisible = emailWrap && emailWrap.style.display !== "none";
  const hasPhone = !!(auth && auth.currentUser && auth.currentUser.phoneNumber);
  const needsEmail = emailVisible && !hasPhone;
  const email = emailVisible && $("set-password-email") ? $("set-password-email").value.trim() : "";
  showMessage("set-password-error", "");
  showMessage("set-password-ok", "");
  if (needsEmail && !email) {
    showMessage("set-password-error", "Укажите email, чтобы входить по почте и паролю.");
    return;
  }
  if (!newPass.trim()) {
    showMessage("set-password-error", "Введите новый пароль.");
    return;
  }
  if (newPass.length < 6) {
    showMessage("set-password-error", "Пароль должен содержать не меньше 6 символов.");
    return;
  }
  if (newPass.length > 128) {
    showMessage("set-password-error", "Пароль слишком длинный (максимум 128 символов).");
    return;
  }
  if (newPass !== confirmPass) {
    showMessage("set-password-error", "Пароли не совпадают.");
    return;
  }
  setBusy(btn, true);
  try {
    await setAccountPassword({ password: newPass, email });
    setPendingPasswordReset(false);
    showMessage("set-password-ok", "Пароль успешно изменён! Открываем программу…", "ok");
    setPasswordAutoCloseTimer = setTimeout(() => {
      closeSetPasswordModal();
    }, 1200);
  } catch (error) {
    showMessage("set-password-error", phoneAuthError(error));
  } finally {
    setBusy(btn, false, "Сохранить новый пароль");
  }
}

async function doRegister() {
  const email = $("reg-email").value.trim();
  const pass = $("reg-pass").value;
  const pass2 = $("reg-pass2").value;
  const btn = $("reg-btn");
  showMessage("reg-error", "");
  showMessage("reg-ok", "");
  if (!requireFirebase()) {
    showMessage("reg-error", "Сначала вставьте firebaseConfig в файл firebase-config.js.");
    return;
  }
  if (!email || !pass) {
    showMessage("reg-error", "Заполните email и пароль.");
    return;
  }
  if (pass.length < 6) {
    showMessage("reg-error", "Пароль должен содержать не меньше 6 символов.");
    return;
  }
  if (pass !== pass2) {
    showMessage("reg-error", "Пароли не совпадают.");
    return;
  }
  setBusy(btn, true);
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    await sendEmailVerification(cred.user, ACTION_CODE_SETTINGS);
    showVerify(cred.user);
    showMessage("verify-ok", "Аккаунт создан. Мы отправили письмо для подтверждения email.", "ok");
    startResendCooldown(60);
  } catch (error) {
    showMessage("reg-error", russianError(error));
  } finally {
    setBusy(btn, false, "Зарегистрироваться");
  }
}

async function doLogin() {
  const loginValue = $("login-email").value.trim();
  const pass = $("login-pass").value;
  const btn = $("login-btn");
  showMessage("login-error", "");
  if (!requireFirebase()) {
    showMessage("login-error", "Сначала вставьте firebaseConfig в файл firebase-config.js.");
    return;
  }
  if (!loginValue || !pass) {
    showMessage("login-error", "Введите email или телефон и пароль.");
    return;
  }
  if (loginValue.includes("@")) {
    setBusy(btn, true);
    try {
      const cred = await signInWithEmailAndPassword(auth, loginValue, pass);
      await cred.user.reload();
      if (publicEmail(cred.user) && !cred.user.emailVerified) {
        showVerify(cred.user);
        showMessage("verify-error", "Сначала подтвердите email. Без этого вход в программу закрыт.");
      }
    } catch (error) {
      showMessage("login-error", russianError(error));
    } finally {
      setBusy(btn, false, "Войти");
    }
    return;
  }
  const phone = normalizeRuPhone(loginValue);
  if (!phone) {
    showMessage("login-error", "Введите корректный email или российский номер телефона (+7…).");
    return;
  }
  setBusy(btn, true);
  try {
    const data = await phoneAuthRequest("/api/auth/phone-password/login", { phone, password: pass });
    if (!data.customToken) {
      showMessage("login-error", "Сервер не вернул токен входа. Попробуйте ещё раз.");
      return;
    }
    await signInWithCustomToken(auth, data.customToken);
  } catch (error) {
    showMessage("login-error", phoneAuthError(error));
  } finally {
    setBusy(btn, false, "Войти");
  }
}

async function doPhonePasswordLogin() {
  const phone = normalizeRuPhone($("phone-number").value);
  const pass = $("phone-pass").value;
  const btn = $("phone-pass-btn");
  showMessage("phone-error", "");
  showMessage("phone-ok", "");
  if (!phone) {
    showMessage("phone-error", "Введите российский номер: 10 цифр после +7.");
    return;
  }
  if (!pass) {
    showMessage("phone-error", "Введите пароль.");
    return;
  }
  if (!requireFirebase()) {
    showMessage("phone-error", "Сначала вставьте firebaseConfig в файл firebase-config.js.");
    return;
  }
  setBusy(btn, true);
  try {
    const data = await phoneAuthRequest("/api/auth/phone-password/login", { phone, password: pass });
    if (!data.customToken) {
      showMessage("phone-error", "Сервер не вернул токен входа. Попробуйте ещё раз.");
      return;
    }
    await signInWithCustomToken(auth, data.customToken);
  } catch (error) {
    showMessage("phone-error", phoneAuthError(error));
  } finally {
    setBusy(btn, false, "Войти");
  }
}

async function doReset() {
  const email = $("reset-email").value.trim();
  const btn = $("reset-btn");
  showMessage("reset-error", "");
  showMessage("reset-ok", "");
  if (!requireFirebase()) {
    showMessage("reset-error", "Сначала вставьте firebaseConfig в файл firebase-config.js.");
    return;
  }
  if (!email) {
    showMessage("reset-error", "Введите email, на который регистрировались.");
    return;
  }
  setBusy(btn, true);
  try {
    await sendPasswordResetEmail(auth, email, ACTION_CODE_SETTINGS);
    showMessage("reset-ok", "Если аккаунт существует, мы отправили письмо для сброса пароля.", "ok");
  } catch (error) {
    showMessage("reset-error", russianError(error));
  } finally {
    setBusy(btn, false, "Отправить письмо");
  }
}

async function doResendVerification() {
  const user = auth.currentUser;
  if (!user) {
    showLogin();
    return;
  }
  try {
    await sendEmailVerification(user, ACTION_CODE_SETTINGS);
    showMessage("verify-ok", "Письмо отправлено повторно. Проверьте почту и папку «Спам».", "ok");
    startResendCooldown(60);
  } catch (error) {
    showMessage("verify-error", russianError(error));
  }
}

async function doCheckVerification() {
  const user = auth.currentUser;
  const btn = $("check-verify-btn");
  if (!user) {
    showLogin();
    return;
  }
  setBusy(btn, true);
  try {
    await user.reload();
    if (user.emailVerified) {
      enterApp(user);
    } else {
      $("verify-status-text").textContent = "Email ещё не подтверждён. Откройте письмо и перейдите по ссылке.";
      showMessage("verify-error", "Подтверждение пока не получено. Если письмо уже открыто, подождите несколько секунд и нажмите ещё раз.");
    }
  } catch (error) {
    showMessage("verify-error", russianError(error));
  } finally {
    setBusy(btn, false, "Я подтвердил email");
  }
}

function preparePhoneCodeScreen(phone, channel) {
  phoneAuthPhone = phone;
  phoneAuthChannel = channel;
  $("phone-code-target").textContent = phone;
  $("sms-code").value = "";
  const hint = $("phone-code-hint");
  const openBot = $("phone-open-bot");
  if (channel === "telegram") {
    hint.textContent = "Откройте Telegram, нажмите Start и кнопку «Отправить мой номер для кода». Затем введите 6 цифр из сообщения бота.";
    if (openBot) openBot.style.display = phoneAuthBotUrl ? "block" : "none";
  } else {
    hint.textContent = "Введите 6 цифр из SMS. Код действует 5 минут.";
    if (openBot) openBot.style.display = "none";
  }
  savePhoneFlow();
  showPhoneCode();
}

async function doSendTelegramCode() {
  const phone = normalizeRuPhone($("phone-number").value);
  const btn = $("phone-telegram-btn");
  showMessage("phone-error", "");
  showMessage("phone-ok", "");
  if (!phone) {
    showMessage("phone-error", "Введите российский номер: 10 цифр после +7.");
    return;
  }
  if (!requireFirebase()) {
    showMessage("phone-error", "Сначала вставьте firebaseConfig в файл firebase-config.js.");
    return;
  }
  if (!phoneAuthBase()) {
    showMessage("phone-error", "Вход по телефону ещё не подключён. Укажите PHONE_AUTH_API_URL в firebase-config.js.");
    return;
  }
  setBusy(btn, true);
  try {
    const data = await phoneAuthRequest("/api/auth/telegram/start", { phone });
    if (!data.configured || !data.botUrl) {
      showMessage("phone-error", "Telegram-бот ещё не настроен. Используйте SMS или откройте PHONE_AUTH_SETUP.md.");
      return;
    }
    phoneAuthChallenge = data.challenge || "";
    phoneAuthBotUrl = data.botUrl;
    window.open(data.botUrl, "_blank", "noopener");
    preparePhoneCodeScreen(phone, "telegram");
    showMessage("code-ok", "Откройте Telegram, получите код у бота и введите его здесь.", "ok");
  } catch (error) {
    showMessage("phone-error", phoneAuthError(error));
  } finally {
    setBusy(btn, false, "Получить код в Telegram (бесплатно)");
  }
}

async function doSendSmsCode() {
  const phone = normalizeRuPhone($("phone-number").value);
  const btn = $("phone-sms-btn");
  showMessage("phone-error", "");
  showMessage("phone-ok", "");
  if (!phone) {
    showMessage("phone-error", "Введите российский номер: 10 цифр после +7.");
    return;
  }
  if (!requireFirebase()) {
    showMessage("phone-error", "Сначала вставьте firebaseConfig в файл firebase-config.js.");
    return;
  }
  if (!phoneAuthBase()) {
    showMessage("phone-error", "Вход по телефону ещё не подключён. Укажите PHONE_AUTH_API_URL в firebase-config.js.");
    return;
  }
  setBusy(btn, true);
  try {
    const data = await phoneAuthRequest("/api/auth/sms/send", { phone });
    phoneAuthChallenge = data.challenge || "";
    phoneAuthBotUrl = "";
    preparePhoneCodeScreen(phone, "sms");
    showMessage("code-ok", "Код отправлен. Введите 6 цифр из SMS.", "ok");
  } catch (error) {
    showMessage("phone-error", phoneAuthError(error));
  } finally {
    setBusy(btn, false, "Получить код по SMS");
  }
}

async function doConfirmPhoneCode() {
  const code = $("sms-code").value.trim();
  const btn = $("code-btn");
  showMessage("code-error", "");
  showMessage("code-ok", "");
  if (!phoneAuthChannel || !phoneAuthPhone) {
    showMessage("code-error", "Сначала запросите код.");
    return;
  }
  if (!/^\d{6}$/.test(code)) {
    showMessage("code-error", "Введите 6-значный код.");
    return;
  }
  setBusy(btn, true);
  try {
    const displayName = ($("phone-name") && $("phone-name").value.trim()) || "";
    const path = phoneAuthChannel === "telegram" ? "/api/auth/telegram/verify" : "/api/auth/sms/verify";
    const payload = phoneAuthChannel === "telegram"
      ? { phone: phoneAuthPhone, code, challenge: phoneAuthChallenge, displayName }
      : { challenge: phoneAuthChallenge, code, displayName };
    const data = await phoneAuthRequest(path, payload);
    if (!data.customToken) {
      showMessage("code-error", "Сервер не вернул токен входа. Попробуйте ещё раз.");
      return;
    }
    await signInWithCustomToken(auth, data.customToken);
    phoneAuthChannel = "";
    phoneAuthChallenge = "";
  } catch (error) {
    showMessage("code-error", phoneAuthError(error));
  } finally {
    setBusy(btn, false, "Войти");
  }
}

async function logout() {
  try {
    if (auth) await signOut(auth);
  } catch (e) { /* session already closed */ }
  currentUser = null;
  stopShop();
  document.body.classList.remove("app-visible");
  phoneAuthChannel = "";
  phoneAuthChallenge = "";
  phoneAuthPhone = "";
  phoneAuthBotUrl = "";
  setPendingPasswordReset(false);
  clearPhoneFlow();
  closeSetPasswordModal();
  showAuthScreen();
  showLogin();
}

function bindUi() {
  $("login-btn").addEventListener("click", doLogin);
  $("reg-btn").addEventListener("click", doRegister);
  $("reset-btn").addEventListener("click", doReset);
  $("reset-via-telegram-btn").addEventListener("click", startTelegramPasswordReset);
  $("set-password-save-btn").addEventListener("click", doSaveResetPassword);
  $("set-password-skip-btn").addEventListener("click", closeSetPasswordModal);
  $("set-password-close").addEventListener("click", closeSetPasswordModal);
  $("set-password-confirm").addEventListener("keydown", (e) => { if (e.key === "Enter") doSaveResetPassword(); });
  $("resend-verify-btn").addEventListener("click", doResendVerification);
  $("check-verify-btn").addEventListener("click", doCheckVerification);
  $("phone-pass-btn").addEventListener("click", doPhonePasswordLogin);
  $("phone-mode-password-btn").addEventListener("click", () => setPhoneLoginMode("password"));
  $("phone-mode-code-btn").addEventListener("click", () => setPhoneLoginMode("code"));
  $("show-reset-from-phone").addEventListener("click", showReset);
  $("phone-telegram-btn").addEventListener("click", doSendTelegramCode);
  $("phone-sms-btn").addEventListener("click", doSendSmsCode);
  $("code-btn").addEventListener("click", doConfirmPhoneCode);
  $("logout-btn").addEventListener("click", logout);
  $("verify-logout-btn").addEventListener("click", logout);

  $("show-register").addEventListener("click", showRegister);
  $("show-login-from-reg").addEventListener("click", showLogin);
  $("show-reset").addEventListener("click", showReset);
  $("show-login-from-reset").addEventListener("click", showLogin);
  $("show-phone").addEventListener("click", () => { setPendingPasswordReset(false); showPhone("code"); });
  $("show-login-from-phone").addEventListener("click", showLogin);
  $("show-phone-from-code").addEventListener("click", () => {
    phoneAuthChannel = "";
    phoneAuthChallenge = "";
    clearPhoneFlow();
    showPhone("code");
  });
  $("phone-open-bot").addEventListener("click", () => {
    if (phoneAuthBotUrl) window.open(phoneAuthBotUrl, "_blank", "noopener");
  });
  $("show-phone-from-login").addEventListener("click", () => { setPendingPasswordReset(false); showPhone("password"); });
  $("show-email-from-phone").addEventListener("click", showLogin);
  $("email-tab-login").addEventListener("click", showLogin);

  $("login-pass").addEventListener("keydown", (e) => { if (e.key === "Enter") doLogin(); });
  $("reg-pass2").addEventListener("keydown", (e) => { if (e.key === "Enter") doRegister(); });
  $("reset-email").addEventListener("keydown", (e) => { if (e.key === "Enter") doReset(); });
  $("sms-code").addEventListener("input", (e) => {
    e.target.value = String(e.target.value || "").replace(/\D/g, "").slice(0, 6);
  });
  $("sms-code").addEventListener("keydown", (e) => { if (e.key === "Enter") doConfirmPhoneCode(); });
  $("phone-number").addEventListener("input", (e) => {
    e.target.value = formatPhoneLocal(e.target.value);
  });
  $("phone-number").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    if (!isPendingPasswordReset() && phoneLoginMode === "password") {
      if ($("phone-pass") && !$("phone-pass").value) {
        $("phone-pass").focus();
      } else {
        doPhonePasswordLogin();
      }
    } else {
      doSendTelegramCode();
    }
  });
  $("phone-pass").addEventListener("keydown", (e) => { if (e.key === "Enter") doPhonePasswordLogin(); });
  $("phone-name").addEventListener("keydown", (e) => { if (e.key === "Enter") doSendTelegramCode(); });

}

function handleAuthState(user) {
  if (!user) {
    currentUser = null;
    stopShop();
    document.body.classList.remove("app-visible");
    showAuthScreen();
    if ($("verify-form").style.display !== "block" && $("phone-code-form").style.display !== "block") {
      if ($("login-form").style.display === "none" &&
          $("register-form").style.display === "none" &&
          $("reset-form").style.display === "none" &&
          $("phone-form").style.display === "none") {
        showLogin();
      }
    }
    return;
  }
  if (publicEmail(user) && !user.emailVerified) {
    currentUser = null;
    stopShop();
    showVerify(user);
    return;
  }
  enterApp(user);
}

async function initFirebase() {
  clearLegacyAuth();
  bindUi();
  if (restorePhoneFlow()) {
    preparePhoneCodeScreen(phoneAuthPhone, phoneAuthChannel);
  } else if (isPendingPasswordReset()) {
    showPhone();
  } else {
    showLogin();
  }

  const cfg = window.FIREBASE_CONFIG;
  if (!isFirebaseConfigured(cfg)) {
    $("config-notice").style.display = "block";
    return;
  }

  try {
    const app = initializeApp(cfg);
    auth = getAuth(app);
    db = getFirestore(app);
    auth.languageCode = "ru";
    await setPersistence(auth, browserLocalPersistence);
    firebaseReady = true;
    onAuthStateChanged(auth, handleAuthState);
  } catch (error) {
    $("config-notice").style.display = "block";
    $("config-notice").textContent =
      "Не удалось запустить Firebase. Проверьте firebase-config.js и доступ к www.gstatic.com. " + russianError(error);
  }
}

window.AutodilerAuth = {
  getCurrentUser: () => currentUser,
  setPassword: setAccountPassword
};

initFirebase();

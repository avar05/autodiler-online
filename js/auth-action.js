import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth,
  checkActionCode,
  verifyPasswordResetCode,
  confirmPasswordReset,
  applyActionCode
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { parseAuthActionParams, mapOperationToMode } from "./auth-action-params.js?v=20261220-2330";

const ACTION_ERRORS = {
  "auth/expired-action-code": "Срок действия ссылки истёк. Запросите новое письмо на странице входа.",
  "auth/invalid-action-code": "Ссылка недействительна или уже была использована. Запросите новое письмо на странице входа.",
  "auth/user-disabled": "Этот аккаунт отключён.",
  "auth/user-not-found": "Аккаунт не найден.",
  "auth/weak-password": "Пароль слишком простой. Используйте не меньше 6 символов.",
  "auth/network-request-failed": "Нет соединения с сервером. Проверьте интернет и обновите страницу."
};

const $ = (id) => document.getElementById(id);

function friendlyError(error) {
  const code = error && error.code ? error.code : "";
  if (ACTION_ERRORS[code]) return ACTION_ERRORS[code];
  return "Не удалось обработать ссылку. Запросите новое письмо на странице входа.";
}

function hideAll() {
  for (const id of ["action-loading", "action-reset-form", "action-success", "action-error"]) {
    const el = $(id);
    if (el) el.style.display = "none";
  }
}

function showInlineError(msg) {
  const el = $("reset-action-error");
  if (!el) return;
  el.textContent = msg || "";
  el.style.display = msg ? "block" : "none";
}

function showErrorState(title, text, btnLabel = "Перейти на главную") {
  hideAll();
  $("error-title").textContent = title;
  $("error-text").textContent = text;
  $("error-home-btn").textContent = btnLabel;
  $("error-home-btn").setAttribute("href", "/");
  $("action-error").style.display = "block";
}

function showSuccessState(title, text, btnLabel, href) {
  hideAll();
  $("success-title").textContent = title;
  $("success-text").textContent = text;
  $("success-btn").textContent = btnLabel;
  $("success-btn").setAttribute("href", href || "/");
  $("action-success").style.display = "block";
}

function setBusy(btn, busy, idleText) {
  if (!btn) return;
  btn.disabled = busy;
  if (busy) {
    btn.dataset.idle = btn.textContent;
    btn.textContent = "Подождите…";
  } else {
    btn.textContent = idleText || btn.dataset.idle || "Готово";
  }
}

function isFirebaseConfigured(cfg) {
  return Boolean(cfg && cfg.apiKey && !String(cfg.apiKey).startsWith("YOUR_") && cfg.projectId);
}

async function handleResetPassword(auth, oobCode, continueUrl) {
  const email = await verifyPasswordResetCode(auth, oobCode);
  hideAll();
  $("reset-account-email").textContent = email ? "Аккаунт: " + email : "Введите новый пароль для входа";
  $("action-reset-form").style.display = "block";

  const passInput = $("new-password");
  const confirmInput = $("confirm-password");
  const saveBtn = $("save-password-btn");

  const submit = async () => {
    showInlineError("");
    const pass = passInput.value;
    const pass2 = confirmInput.value;
    if (!pass || pass.length < 6) {
      showInlineError("Пароль должен быть не короче 6 символов.");
      return;
    }
    if (pass !== pass2) {
      showInlineError("Пароли не совпадают.");
      return;
    }
    setBusy(saveBtn, true);
    try {
      await confirmPasswordReset(auth, oobCode, pass);
      showSuccessState(
        "Пароль изменён",
        "Новый пароль сохранён. Теперь вы можете войти в АвтоМастер Онлайн.",
        "Войти в АвтоМастер Онлайн",
        continueUrl
      );
    } catch (error) {
      showInlineError(friendlyError(error));
    } finally {
      setBusy(saveBtn, false, "Сохранить пароль");
    }
  };

  saveBtn.addEventListener("click", submit);
  passInput.addEventListener("keydown", (e) => { if (e.key === "Enter") confirmInput.focus(); });
  confirmInput.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
  passInput.focus();
}

async function handleVerifyEmail(auth, oobCode, continueUrl) {
  await applyActionCode(auth, oobCode);
  showSuccessState(
    "Email подтверждён!",
    "Ваш адрес электронной почты подтверждён. Можно переходить к работе.",
    "Перейти в АвтоМастер Онлайн",
    continueUrl
  );
}

async function handleRecoverEmail(auth, oobCode, continueUrl) {
  const info = await checkActionCode(auth, oobCode);
  const restoredEmail = info && info.data && info.data.email ? info.data.email : "";
  await applyActionCode(auth, oobCode);
  showSuccessState(
    "Email восстановлен",
    restoredEmail
      ? "Прежний адрес " + restoredEmail + " успешно восстановлен."
      : "Прежний адрес электронной почты успешно восстановлен.",
    "Перейти в АвтоМастер Онлайн",
    continueUrl
  );
}

async function initAuthAction() {
  const cfg = window.FIREBASE_CONFIG;
  if (!isFirebaseConfigured(cfg)) {
    showErrorState("Сервис не настроен", "Не найдена конфигурация Firebase. Обратитесь к администратору.");
    return;
  }

  const params = parseAuthActionParams(window.location.search, window.location.hash, window.location.origin);
  if (!params.oobCode) {
    showErrorState(
      "Ссылка недействительна",
      "В ссылке отсутствует код подтверждения. Возможно, письмо устарело или ссылка открылась не полностью. Запросите новое письмо на странице входа.",
      "Запросить новую ссылку"
    );
    return;
  }

  let auth;
  try {
    const app = initializeApp(cfg);
    auth = getAuth(app);
    auth.languageCode = "ru";
  } catch (error) {
    showErrorState("Ошибка подключения", friendlyError(error));
    return;
  }

  try {
    let mode = params.mode;
    if (!mode) {
      const info = await checkActionCode(auth, params.oobCode);
      mode = mapOperationToMode(info && info.operation);
    }

    if (mode === "resetPassword") {
      await handleResetPassword(auth, params.oobCode, params.continueUrl);
    } else if (mode === "verifyEmail" || mode === "verifyAndChangeEmail") {
      await handleVerifyEmail(auth, params.oobCode, params.continueUrl);
    } else if (mode === "recoverEmail") {
      await handleRecoverEmail(auth, params.oobCode, params.continueUrl);
    } else {
      showErrorState(
        "Не удалось распознать действие",
        "Эта ссылка не поддерживается или уже устарела. Запросите новое письмо на странице входа.",
        "Запросить новую ссылку"
      );
    }
  } catch (error) {
    showErrorState(
      "Ссылка устарела или уже использована",
      friendlyError(error),
      "Запросить новую ссылку"
    );
  }
}

initAuthAction();

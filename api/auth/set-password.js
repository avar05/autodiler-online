"use strict";

const { withApi, sendJson, readJsonBody, fail, clientIp } = require("../../lib/phone-auth/http");
const {
  verifyIdToken,
  getUserByUid,
  updateUserByUid,
  firebaseErrorCode,
  isSyntheticPhoneEmail,
  syntheticPhoneEmail
} = require("../../lib/phone-auth/firebase");
const { hitRateLimit } = require("../../lib/phone-auth/rate-limit");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function extractBearerToken(req) {
  const raw = req && req.headers && (req.headers.authorization || req.headers.Authorization);
  if (typeof raw !== "string") return "";
  const match = raw.trim().match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

function validatePassword(password) {
  if (typeof password !== "string" || !password.trim()) {
    throw fail(400, "Введите новый пароль.");
  }
  if (password.length < 6) {
    throw fail(400, "Пароль должен содержать не меньше 6 символов.");
  }
  if (password.length > 128) {
    throw fail(400, "Пароль слишком длинный (максимум 128 символов).");
  }
  return password;
}

function normalizeEmail(raw) {
  const email = String(raw || "").trim().toLowerCase();
  if (!email) return "";
  if (email.length > 254 || !EMAIL_RE.test(email) || isSyntheticPhoneEmail(email)) {
    throw fail(400, "Укажите корректный email.");
  }
  return email;
}

module.exports = withApi(async function setPasswordHandler(req, res) {
  const ipLimit = hitRateLimit("set-password-ip:" + clientIp(req), 20, 5 * 60 * 1000);
  if (ipLimit.limited) {
    throw fail(429, "Слишком много попыток. Подождите немного и попробуйте снова.");
  }

  const token = extractBearerToken(req);
  if (!token) {
    throw fail(401, "Требуется авторизация. Войдите в аккаунт и попробуйте снова.");
  }

  let decoded;
  try {
    decoded = await verifyIdToken(token);
  } catch (error) {
    if (error && error.statusCode) throw error;
    const code = firebaseErrorCode(error);
    if (code === "auth/user-disabled") {
      throw fail(403, "Этот аккаунт отключён.");
    }
    if (code.startsWith("auth/")) {
      throw fail(401, "Сессия истекла или недействительна. Войдите заново и попробуйте ещё раз.");
    }
    throw error;
  }

  const uid = decoded && decoded.uid;
  if (!uid) {
    throw fail(401, "Сессия истекла или недействительна. Войдите заново и попробуйте ещё раз.");
  }

  const uidLimit = hitRateLimit("set-password-uid:" + uid, 10, 5 * 60 * 1000);
  if (uidLimit.limited) {
    throw fail(429, "Слишком много попыток смены пароля. Подождите несколько минут.");
  }

  const body = await readJsonBody(req);
  const password = validatePassword(body && body.password);

  let user;
  try {
    user = await getUserByUid(uid);
  } catch (error) {
    if (firebaseErrorCode(error) === "auth/user-not-found") {
      throw fail(404, "Аккаунт не найден.");
    }
    throw error;
  }

  const updatePayload = { password };
  const hasRealEmail = !!(user.email && !isSyntheticPhoneEmail(user.email));

  if (!hasRealEmail) {
    const email = normalizeEmail(body && body.email);
    if (email) {
      updatePayload.email = email;
      updatePayload.emailVerified = false;
    } else if (!user.email) {
      const alias = user.phoneNumber ? syntheticPhoneEmail(user.phoneNumber) : null;
      if (!alias) {
        throw fail(400, "К этому аккаунту ещё не привязан email. Укажите email, чтобы входить по почте и паролю.");
      }
      updatePayload.email = alias;
      updatePayload.emailVerified = true;
    }
  }

  let updatedUser;
  try {
    updatedUser = await updateUserByUid(uid, updatePayload);
  } catch (error) {
    const code = firebaseErrorCode(error);
    if (code === "auth/email-already-exists") {
      throw fail(409, "Этот email уже привязан к другому аккаунту.");
    }
    if (code === "auth/invalid-email") {
      throw fail(400, "Укажите корректный email.");
    }
    if (code === "auth/invalid-password") {
      throw fail(400, "Пароль должен содержать не меньше 6 символов.");
    }
    if (code === "auth/user-not-found") {
      throw fail(404, "Аккаунт не найден.");
    }
    throw error;
  }

  const rawEmail = (updatedUser && updatedUser.email) || user.email || null;
  sendJson(res, 200, {
    ok: true,
    email: rawEmail && !isSyntheticPhoneEmail(rawEmail) ? rawEmail : null
  });
});

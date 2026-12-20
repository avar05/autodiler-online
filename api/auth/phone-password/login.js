"use strict";

const { withApi, sendJson, readJsonBody, fail, clientIp } = require("../../../lib/phone-auth/http");
const { normalizeRuPhone } = require("../../../lib/phone-auth/phone");
const {
  getUserByPhoneNumber,
  createCustomToken,
  verifyPasswordWithIdentityToolkit,
  isSyntheticPhoneEmail,
  firebaseErrorCode
} = require("../../../lib/phone-auth/firebase");
const { hitRateLimit } = require("../../../lib/phone-auth/rate-limit");

const INVALID_CREDENTIALS_MSG = "Неверный номер телефона или пароль.";

module.exports = withApi(async function phonePasswordLoginHandler(req, res) {
  const ipLimit = hitRateLimit("phone-pwd-ip:" + clientIp(req), 20, 5 * 60 * 1000);
  if (ipLimit.limited) {
    throw fail(429, "Слишком много неудачных попыток. Попробуйте позже.");
  }

  const body = await readJsonBody(req);
  const phone = normalizeRuPhone(body && body.phone);
  if (!phone) {
    throw fail(400, "Введите российский номер телефона (+7 или 8 и 10 цифр).");
  }

  const password = body && body.password;
  if (typeof password !== "string" || !password) {
    throw fail(400, "Введите пароль.");
  }

  const phoneLimit = hitRateLimit("phone-pwd-phone:" + phone, 10, 5 * 60 * 1000);
  if (phoneLimit.limited) {
    throw fail(429, "Слишком много неудачных попыток. Попробуйте позже.");
  }

  if (password.length > 128) {
    throw fail(401, INVALID_CREDENTIALS_MSG);
  }

  let user;
  try {
    user = await getUserByPhoneNumber(phone);
  } catch (error) {
    if (firebaseErrorCode(error) === "auth/user-not-found") {
      throw fail(401, INVALID_CREDENTIALS_MSG);
    }
    throw error;
  }

  if (!user || user.disabled || !user.email) {
    throw fail(401, INVALID_CREDENTIALS_MSG);
  }

  const verified = await verifyPasswordWithIdentityToolkit(user.email, password);
  if (!verified || !verified.ok) {
    const errMsg = String((verified && verified.errorMessage) || "");
    if (errMsg.includes("TOO_MANY_ATTEMPTS_TRY_LATER")) {
      throw fail(429, "Слишком много неудачных попыток. Попробуйте позже.");
    }
    throw fail(401, INVALID_CREDENTIALS_MSG);
  }

  if (verified.localId !== user.uid) {
    throw fail(401, INVALID_CREDENTIALS_MSG);
  }

  const customToken = await createCustomToken(user.uid);
  sendJson(res, 200, {
    ok: true,
    customToken,
    phone: user.phoneNumber || phone,
    email: isSyntheticPhoneEmail(user.email) ? null : user.email
  });
});

"use strict";

const { withApi, sendJson, readJsonBody, fail, clientIp } = require("../../../lib/phone-auth/http");
const { normalizeRuPhone } = require("../../../lib/phone-auth/phone");
const {
  requireAuthSecret,
  verifyTelegramCode,
  verifyChallenge
} = require("../../../lib/phone-auth/crypto");
const { findOrCreatePhoneUser } = require("../../../lib/phone-auth/firebase");
const { hitRateLimit } = require("../../../lib/phone-auth/rate-limit");

module.exports = withApi(async function telegramVerifyHandler(req, res) {
  const secret = requireAuthSecret();
  const body = await readJsonBody(req);
  const phone = normalizeRuPhone(body && body.phone);
  const code = String((body && body.code) || "").trim();
  if (!phone) {
    throw fail(400, "Введите российский номер: 10 цифр после +7.");
  }
  if (!/^\d{6}$/.test(code)) {
    throw fail(400, "Введите 6-значный код из Telegram.");
  }

  if (body && body.challenge) {
    const payload = verifyChallenge(body.challenge, secret);
    if (payload.typ !== "telegram") {
      throw fail(400, "Некорректный запрос подтверждения. Запросите код ещё раз.");
    }
    if (payload.phone && payload.phone !== phone) {
      throw fail(400, "Номер телефона не совпадает с запросом кода.");
    }
  }

  const ipLimit = hitRateLimit("tg-verify-ip:" + clientIp(req), 30, 5 * 60 * 1000);
  const phoneLimit = hitRateLimit("tg-verify-phone:" + phone, 8, 5 * 60 * 1000);
  if (ipLimit.limited || phoneLimit.limited) {
    throw fail(429, "Слишком много попыток. Подождите немного и попробуйте снова.");
  }

  if (!verifyTelegramCode(secret, phone, code)) {
    throw fail(400, "Неверный код. Откройте Telegram, получите новый код и попробуйте ещё раз.");
  }

  const displayName = body && body.displayName ? String(body.displayName).trim() : "";
  const result = await findOrCreatePhoneUser(phone, displayName);
  sendJson(res, 200, result);
});

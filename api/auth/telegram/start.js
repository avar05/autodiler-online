"use strict";

const { withApi, sendJson, readJsonBody, fail } = require("../../../lib/phone-auth/http");
const { normalizeRuPhone } = require("../../../lib/phone-auth/phone");
const { requireAuthSecret, createTelegramChallenge } = require("../../../lib/phone-auth/crypto");
const {
  isTelegramConfigured,
  telegramBotUrl,
  telegramBotUsername
} = require("../../../lib/phone-auth/telegram");

module.exports = withApi(async function telegramStartHandler(req, res) {
  const configured = isTelegramConfigured();
  const body = await readJsonBody(req);
  const phoneRaw = body && body.phone;
  const phone = phoneRaw ? normalizeRuPhone(phoneRaw) : null;
  if (phoneRaw && !phone) {
    throw fail(400, "Введите российский номер: 10 цифр после +7.");
  }

  let challenge = null;
  let expiresIn = 300;
  if (configured && phone) {
    const secret = requireAuthSecret();
    const issued = createTelegramChallenge(secret, phone);
    challenge = issued.challenge;
    expiresIn = issued.expiresIn;
  }

  sendJson(res, 200, {
    configured,
    botUsername: telegramBotUsername() || null,
    botUrl: configured ? telegramBotUrl() : null,
    challenge,
    expiresIn
  });
});

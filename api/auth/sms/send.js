"use strict";

const { withApi, sendJson, readJsonBody, fail, clientIp } = require("../../../lib/phone-auth/http");
const { normalizeRuPhone } = require("../../../lib/phone-auth/phone");
const { requireAuthSecret, randomDigits, createSmsChallenge } = require("../../../lib/phone-auth/crypto");
const { sendSmsRu } = require("../../../lib/phone-auth/sms");
const { hitRateLimit } = require("../../../lib/phone-auth/rate-limit");

module.exports = withApi(async function smsSendHandler(req, res) {
  const secret = requireAuthSecret();
  const body = await readJsonBody(req);
  const phone = normalizeRuPhone(body && body.phone);
  if (!phone) {
    throw fail(400, "Введите российский номер: 10 цифр после +7.");
  }

  const ipLimit = hitRateLimit("sms-send-ip:" + clientIp(req), 20, 15 * 60 * 1000);
  const phoneLimit = hitRateLimit("sms-send-phone:" + phone, 5, 15 * 60 * 1000);
  if (ipLimit.limited || phoneLimit.limited) {
    throw fail(429, "Слишком много запросов кода. Подождите немного и попробуйте снова.");
  }

  const code = randomDigits(6);
  await sendSmsRu(phone, code);
  const issued = createSmsChallenge(secret, phone, code);
  sendJson(res, 200, {
    challenge: issued.challenge,
    expiresIn: issued.expiresIn
  });
});

"use strict";

const { withApi, sendJson, readJsonBody, fail, clientIp } = require("../../../lib/phone-auth/http");
const { requireAuthSecret, verifySmsChallenge } = require("../../../lib/phone-auth/crypto");
const { findOrCreatePhoneUser } = require("../../../lib/phone-auth/firebase");
const { hitRateLimit } = require("../../../lib/phone-auth/rate-limit");

module.exports = withApi(async function smsVerifyHandler(req, res) {
  const secret = requireAuthSecret();
  const body = await readJsonBody(req);
  const challenge = body && body.challenge;
  const code = body && body.code;
  if (!challenge) {
    throw fail(400, "Сначала запросите код из SMS.");
  }

  const ipLimit = hitRateLimit("sms-verify-ip:" + clientIp(req), 30, 5 * 60 * 1000);
  if (ipLimit.limited) {
    throw fail(429, "Слишком много попыток. Подождите немного и попробуйте снова.");
  }

  const payload = verifySmsChallenge(secret, challenge, code);
  const phoneLimit = hitRateLimit("sms-verify-phone:" + payload.phone, 8, 5 * 60 * 1000);
  if (phoneLimit.limited) {
    throw fail(429, "Слишком много попыток. Запросите новый код.");
  }

  const displayName = body && body.displayName ? String(body.displayName).trim() : "";
  const result = await findOrCreatePhoneUser(payload.phone, displayName);
  sendJson(res, 200, result);
});

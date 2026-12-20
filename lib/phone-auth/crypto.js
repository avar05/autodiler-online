"use strict";

const crypto = require("crypto");

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const TELEGRAM_WINDOW_SEC = 300;

function getAuthSecret() {
  const secret = String(process.env.AUTH_SECRET || "").trim();
  return secret || null;
}

function requireAuthSecret() {
  const secret = getAuthSecret();
  if (!secret) {
    const error = new Error("AUTH_SECRET is not configured");
    error.statusCode = 503;
    error.publicMessage = "Сервер входа по телефону ещё не настроен.";
    throw error;
  }
  return secret;
}

function hmac(secret, value) {
  return crypto.createHmac("sha256", secret).update(String(value)).digest();
}

function hmacBase64Url(secret, value) {
  return hmac(secret, value).toString("base64url");
}

function timingSafeEqualBuffer(a, b) {
  const left = Buffer.isBuffer(a) ? a : Buffer.from(a);
  const right = Buffer.isBuffer(b) ? b : Buffer.from(b);
  if (left.length !== right.length) {
    crypto.timingSafeEqual(left, left);
    return false;
  }
  return crypto.timingSafeEqual(left, right);
}

function timingSafeEqualText(a, b) {
  return timingSafeEqualBuffer(Buffer.from(String(a)), Buffer.from(String(b)));
}

function encodePayload(payload) {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodePayload(body) {
  return JSON.parse(Buffer.from(String(body), "base64url").toString("utf8"));
}

function signChallenge(payload, secret) {
  const body = encodePayload(payload);
  const signature = hmacBase64Url(secret, body);
  return body + "." + signature;
}

function verifyChallenge(token, secret, nowMs) {
  const raw = String(token || "");
  const dot = raw.lastIndexOf(".");
  if (dot <= 0 || dot === raw.length - 1) {
    const error = new Error("Malformed challenge");
    error.statusCode = 400;
    error.publicMessage = "Некорректный запрос подтверждения. Запросите код ещё раз.";
    throw error;
  }
  const body = raw.slice(0, dot);
  const signature = raw.slice(dot + 1);
  const expected = hmac(secret, body);
  let actual;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch (e) {
    actual = Buffer.alloc(0);
  }
  if (!timingSafeEqualBuffer(actual, expected)) {
    const error = new Error("Invalid challenge signature");
    error.statusCode = 400;
    error.publicMessage = "Некорректный запрос подтверждения. Запросите код ещё раз.";
    throw error;
  }
  let payload;
  try {
    payload = decodePayload(body);
  } catch (e) {
    const error = new Error("Invalid challenge payload");
    error.statusCode = 400;
    error.publicMessage = "Некорректный запрос подтверждения. Запросите код ещё раз.";
    throw error;
  }
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  if (!payload || typeof payload.exp !== "number" || payload.exp < now) {
    const error = new Error("Challenge expired");
    error.statusCode = 400;
    error.publicMessage = "Срок действия кода истёк. Запросите новый код.";
    throw error;
  }
  return payload;
}

function randomDigits(length) {
  const max = 10 ** length;
  return String(crypto.randomInt(0, max)).padStart(length, "0");
}

function randomNonce(bytes) {
  return crypto.randomBytes(bytes || 10).toString("base64url");
}

function smsCodeMac(secret, nonce, phone, code) {
  return hmacBase64Url(secret, "sms-code:" + nonce + ":" + phone + ":" + code);
}

function createSmsChallenge(secret, phone, code, nowMs) {
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  const nonce = randomNonce(10);
  const payload = {
    v: 1,
    typ: "sms",
    phone,
    nonce,
    exp: now + CHALLENGE_TTL_MS,
    mac: smsCodeMac(secret, nonce, phone, code)
  };
  return {
    challenge: signChallenge(payload, secret),
    expiresIn: Math.floor(CHALLENGE_TTL_MS / 1000),
    payload
  };
}

function verifySmsChallenge(secret, challenge, code, nowMs) {
  const payload = verifyChallenge(challenge, secret, nowMs);
  if (payload.typ !== "sms" || !payload.phone || !payload.nonce || !payload.mac) {
    const error = new Error("Unexpected challenge type");
    error.statusCode = 400;
    error.publicMessage = "Некорректный запрос подтверждения. Запросите код ещё раз.";
    throw error;
  }
  const submitted = String(code || "").trim();
  if (!/^\d{6}$/.test(submitted)) {
    const error = new Error("Invalid code format");
    error.statusCode = 400;
    error.publicMessage = "Введите 6-значный код.";
    throw error;
  }
  const expectedMac = smsCodeMac(secret, payload.nonce, payload.phone, submitted);
  if (!timingSafeEqualText(expectedMac, payload.mac)) {
    const error = new Error("SMS code mismatch");
    error.statusCode = 400;
    error.publicMessage = "Неверный код. Проверьте цифры и попробуйте ещё раз.";
    throw error;
  }
  return payload;
}

function telegramTimeBucket(nowMs) {
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  return Math.floor(now / 1000 / TELEGRAM_WINDOW_SEC);
}

function deriveTelegramCode(secret, phone, bucket) {
  const digest = hmac(secret, "telegram:" + phone + ":" + bucket);
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    (digest[offset + 1] << 16) |
    (digest[offset + 2] << 8) |
    digest[offset + 3];
  return String(binary % 1000000).padStart(6, "0");
}

function verifyTelegramCode(secret, phone, code, nowMs) {
  const submitted = String(code || "").trim();
  if (!/^\d{6}$/.test(submitted)) return false;
  const bucket = telegramTimeBucket(nowMs);
  const current = deriveTelegramCode(secret, phone, bucket);
  const previous = deriveTelegramCode(secret, phone, bucket - 1);
  const currentOk = timingSafeEqualText(current, submitted);
  const previousOk = timingSafeEqualText(previous, submitted);
  return currentOk || previousOk;
}

function createTelegramChallenge(secret, phone, nowMs) {
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  const payload = {
    v: 1,
    typ: "telegram",
    phone: phone || "",
    nonce: randomNonce(10),
    exp: now + CHALLENGE_TTL_MS
  };
  return {
    challenge: signChallenge(payload, secret),
    expiresIn: Math.floor(CHALLENGE_TTL_MS / 1000),
    payload
  };
}

module.exports = {
  CHALLENGE_TTL_MS,
  TELEGRAM_WINDOW_SEC,
  getAuthSecret,
  requireAuthSecret,
  hmac,
  timingSafeEqualBuffer,
  timingSafeEqualText,
  signChallenge,
  verifyChallenge,
  randomDigits,
  randomNonce,
  smsCodeMac,
  createSmsChallenge,
  verifySmsChallenge,
  telegramTimeBucket,
  deriveTelegramCode,
  verifyTelegramCode,
  createTelegramChallenge
};

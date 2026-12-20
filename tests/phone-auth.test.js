"use strict";

const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { normalizeRuPhone, smsRuDestination } = require("../lib/phone-auth/phone");
const { isAllowedOrigin } = require("../lib/phone-auth/cors");
const {
  signChallenge,
  verifyChallenge,
  createSmsChallenge,
  verifySmsChallenge,
  deriveTelegramCode,
  verifyTelegramCode,
  telegramTimeBucket,
  randomDigits
} = require("../lib/phone-auth/crypto");

const SECRET = "test-auth-secret-please-change";

describe("phone normalization", () => {
  it("normalizes Russian numbers to +7XXXXXXXXXX", () => {
    assert.equal(normalizeRuPhone("9001234567"), "+79001234567");
    assert.equal(normalizeRuPhone("89001234567"), "+79001234567");
    assert.equal(normalizeRuPhone("79001234567"), "+79001234567");
    assert.equal(normalizeRuPhone("+7 900 123-45-67"), "+79001234567");
    assert.equal(normalizeRuPhone("8 (900) 123-45-67"), "+79001234567");
  });

  it("rejects non-Russian or incomplete numbers", () => {
    assert.equal(normalizeRuPhone(""), null);
    assert.equal(normalizeRuPhone("12345"), null);
    assert.equal(normalizeRuPhone("+1 202 555 0100"), null);
    assert.equal(normalizeRuPhone("+380501112233"), null);
  });

  it("builds SMS.ru destination without plus", () => {
    assert.equal(smsRuDestination("+79001234567"), "79001234567");
  });
});

describe("CORS origins", () => {
  beforeEach(() => {
    delete process.env.ALLOWED_ORIGIN;
  });

  it("allows production, GitHub Pages, and localhost ports", () => {
    assert.equal(isAllowedOrigin("https://avtomaster-online.web.app"), true);
    assert.equal(isAllowedOrigin("https://avtomaster-online.firebaseapp.com"), true);
    assert.equal(isAllowedOrigin("https://avar05.github.io"), true);
    assert.equal(isAllowedOrigin("http://localhost:3000"), true);
    assert.equal(isAllowedOrigin("http://localhost:5173"), true);
    assert.equal(isAllowedOrigin("http://127.0.0.1:8080"), true);
  });

  it("rejects unknown origins and honors ALLOWED_ORIGIN", () => {
    assert.equal(isAllowedOrigin("https://evil.example"), false);
    process.env.ALLOWED_ORIGIN = "https://preview.example";
    assert.equal(isAllowedOrigin("https://preview.example"), true);
  });
});

describe("HMAC challenges and Telegram TOTP", () => {
  it("signs and verifies a challenge with TTL", () => {
    const now = Date.now();
    const token = signChallenge({ phone: "+79001234567", exp: now + 300000, nonce: "abc" }, SECRET);
    const payload = verifyChallenge(token, SECRET, now);
    assert.equal(payload.phone, "+79001234567");
  });

  it("rejects tampered or expired challenges", () => {
    const now = Date.now();
    const token = signChallenge({ phone: "+79001234567", exp: now + 1000 }, SECRET);
    assert.throws(() => verifyChallenge(token.slice(0, -2) + "aa", SECRET, now));
    assert.throws(() => verifyChallenge(token, SECRET, now + 5000));
  });

  it("issues SMS challenges that never embed the raw code", () => {
    const code = "123456";
    const issued = createSmsChallenge(SECRET, "+79001234567", code, Date.now());
    assert.equal(issued.expiresIn, 300);
    assert.equal(issued.challenge.includes(code), false);
    const payload = verifySmsChallenge(SECRET, issued.challenge, code);
    assert.equal(payload.phone, "+79001234567");
    assert.throws(() => verifySmsChallenge(SECRET, issued.challenge, "000000"));
  });

  it("derives a stable 6-digit Telegram code for the current and previous window", () => {
    const phone = "+79001234567";
    const now = Date.now();
    const bucket = telegramTimeBucket(now);
    const current = deriveTelegramCode(SECRET, phone, bucket);
    const previous = deriveTelegramCode(SECRET, phone, bucket - 1);
    assert.match(current, /^\d{6}$/);
    assert.equal(verifyTelegramCode(SECRET, phone, current, now), true);
    assert.equal(verifyTelegramCode(SECRET, phone, previous, now), true);
    assert.equal(verifyTelegramCode(SECRET, phone, "000000", now) && current !== "000000" && previous !== "000000", false);
    const other = deriveTelegramCode(SECRET, "+79007654321", bucket);
    if (other !== current) {
      assert.equal(verifyTelegramCode(SECRET, phone, other, now), false);
    }
  });

  it("generates 6-digit random SMS codes", () => {
    for (let i = 0; i < 20; i += 1) {
      assert.match(randomDigits(6), /^\d{6}$/);
    }
  });
});

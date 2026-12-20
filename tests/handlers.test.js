"use strict";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { resetRateLimits } = require("../lib/phone-auth/rate-limit");
const { setFirebaseTestImpl } = require("../lib/phone-auth/firebase");
const { deriveTelegramCode, telegramTimeBucket } = require("../lib/phone-auth/crypto");

const health = require("../api/health");
const smsSend = require("../api/auth/sms/send");
const smsVerify = require("../api/auth/sms/verify");
const telegramStart = require("../api/auth/telegram/start");
const telegramVerify = require("../api/auth/telegram/verify");
const telegramWebhook = require("../api/auth/telegram/webhook");

const SECRET = "handler-test-secret";

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: "",
    setHeader(key, value) {
      this.headers[String(key).toLowerCase()] = value;
    },
    end(data) {
      this.body = data == null ? "" : String(data);
    }
  };
}

function mockReq(options) {
  const opts = options || {};
  return {
    method: opts.method || "POST",
    headers: Object.assign({ origin: "https://avtomaster-online.web.app" }, opts.headers || {}),
    body: opts.body,
    socket: { remoteAddress: "127.0.0.1" }
  };
}

function parseBody(res) {
  return res.body ? JSON.parse(res.body) : null;
}

describe("API handlers", () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetRateLimits();
    process.env.AUTH_SECRET = SECRET;
    process.env.SMS_RU_API_ID = "sms-test-id";
    process.env.TELEGRAM_BOT_TOKEN = "123:ABC";
    process.env.TELEGRAM_BOT_USERNAME = "AvtoMasterAuthBot";
    process.env.TELEGRAM_WEBHOOK_SECRET = "webhook-secret";
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    setFirebaseTestImpl({
      async findOrCreatePhoneUser(phone, displayName) {
        return {
          customToken: "custom-token-" + phone,
          uid: "uid-" + phone,
          phone
        };
      }
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    setFirebaseTestImpl(null);
    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) delete process.env[key];
    }
    Object.assign(process.env, originalEnv);
  });

  it("answers CORS preflight for allowed origins", async () => {
    const res = mockRes();
    await smsSend(mockReq({ method: "OPTIONS" }), res);
    assert.equal(res.statusCode, 204);
    assert.equal(res.headers["access-control-allow-origin"], "https://avtomaster-online.web.app");
  });

  it("reports configured channels on /api/health", async () => {
    const res = mockRes();
    await health(mockReq({ method: "GET" }), res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(parseBody(res), {
      telegram: true,
      sms: true,
      firebaseAdmin: false
    });
  });

  it("sends SMS and returns a challenge without the code", async () => {
    let requestedUrl = "";
    global.fetch = async (url) => {
      requestedUrl = String(url);
      return {
        ok: true,
        json: async () => ({
          status: "OK",
          sms: { "79001234567": { status: "OK" } }
        })
      };
    };

    const res = mockRes();
    await smsSend(mockReq({ body: { phone: "8 900 123-45-67" } }), res);
    const data = parseBody(res);
    assert.equal(res.statusCode, 200);
    assert.equal(typeof data.challenge, "string");
    assert.equal(data.expiresIn, 300);
    assert.equal("code" in data, false);
    assert.match(requestedUrl, /^https:\/\/sms\.ru\/sms\/send\?/);
    assert.match(requestedUrl, /api_id=sms-test-id/);
    assert.match(requestedUrl, /to=79001234567/);
    assert.match(requestedUrl, /json=1/);
  });

  it("verifies an SMS challenge and returns a Firebase custom token", async () => {
    let sentCode = "";
    global.fetch = async (url) => {
      const msg = decodeURIComponent(String(url).split("msg=")[1].split("&")[0]);
      sentCode = (msg.match(/(\d{6})/) || [])[1];
      return {
        ok: true,
        json: async () => ({ status: "OK", sms: { "79001234567": { status: "OK" } } })
      };
    };

    const sendRes = mockRes();
    await smsSend(mockReq({ body: { phone: "+79001234567" } }), sendRes);
    const challenge = parseBody(sendRes).challenge;

    const badRes = mockRes();
    await smsVerify(mockReq({ body: { challenge, code: "000000" } }), badRes);
    assert.equal(badRes.statusCode, 400);

    const okRes = mockRes();
    await smsVerify(mockReq({ body: { challenge, code: sentCode, displayName: "Иван" } }), okRes);
    assert.equal(okRes.statusCode, 200);
    assert.deepEqual(parseBody(okRes), {
      customToken: "custom-token-+79001234567",
      uid: "uid-+79001234567",
      phone: "+79001234567"
    });
  });

  it("starts Telegram login with a bot deep link", async () => {
    const res = mockRes();
    await telegramStart(mockReq({ body: { phone: "9001234567" } }), res);
    const data = parseBody(res);
    assert.equal(res.statusCode, 200);
    assert.equal(data.configured, true);
    assert.equal(data.botUsername, "AvtoMasterAuthBot");
    assert.equal(data.botUrl, "https://t.me/AvtoMasterAuthBot?start=login");
    assert.equal(typeof data.challenge, "string");
  });

  it("verifies a Telegram TOTP code for the current window", async () => {
    const phone = "+79001234567";
    const code = deriveTelegramCode(SECRET, phone, telegramTimeBucket());
    const startRes = mockRes();
    await telegramStart(mockReq({ body: { phone } }), startRes);
    const challenge = parseBody(startRes).challenge;

    const res = mockRes();
    await telegramVerify(mockReq({ body: { phone, code, challenge } }), res);
    assert.equal(res.statusCode, 200);
    assert.equal(parseBody(res).customToken, "custom-token-+79001234567");
  });

  it("rejects Telegram webhook calls with a wrong secret", async () => {
    const res = mockRes();
    await telegramWebhook(
      mockReq({
        headers: { "x-telegram-bot-api-secret-token": "wrong-secret!!" },
        body: { message: { chat: { id: 1 }, text: "/start login" } }
      }),
      res
    );
    assert.equal(res.statusCode, 401);
  });

  it("asks for a contact on /start and sends a TOTP after a verified contact share", async () => {
    const calls = [];
    global.fetch = async (url, options) => {
      calls.push({ url: String(url), body: JSON.parse(options.body) });
      return { ok: true, json: async () => ({ ok: true, result: {} }) };
    };

    const startRes = mockRes();
    await telegramWebhook(
      mockReq({
        headers: { "x-telegram-bot-api-secret-token": "webhook-secret" },
        body: {
          message: {
            chat: { id: 42 },
            from: { id: 42 },
            text: "/start login"
          }
        }
      }),
      startRes
    );
    assert.equal(startRes.statusCode, 200);
    assert.equal(calls[0].body.reply_markup.keyboard[0][0].request_contact, true);

    const spoofRes = mockRes();
    await telegramWebhook(
      mockReq({
        headers: { "x-telegram-bot-api-secret-token": "webhook-secret" },
        body: {
          message: {
            chat: { id: 42 },
            from: { id: 42 },
            contact: { phone_number: "79001234567", user_id: 99 }
          }
        }
      }),
      spoofRes
    );
    assert.match(calls[1].body.text, /Чужой контакт/);

    const contactRes = mockRes();
    await telegramWebhook(
      mockReq({
        headers: { "x-telegram-bot-api-secret-token": "webhook-secret" },
        body: {
          message: {
            chat: { id: 42 },
            from: { id: 42 },
            contact: { phone_number: "79001234567", user_id: 42 }
          }
        }
      }),
      contactRes
    );
    const expected = deriveTelegramCode(SECRET, "+79001234567", telegramTimeBucket());
    assert.match(calls[2].body.text, new RegExp(expected));
    assert.match(calls[2].body.text, /АвтоМастер Онлайн/);
  });
});

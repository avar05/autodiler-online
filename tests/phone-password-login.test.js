"use strict";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { resetRateLimits } = require("../lib/phone-auth/rate-limit");
const {
  setFirebaseTestImpl,
  isSyntheticPhoneEmail,
  syntheticPhoneEmail
} = require("../lib/phone-auth/firebase");
const phonePasswordLogin = require("../api/auth/phone-password/login");
const setPassword = require("../api/auth/set-password");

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
    socket: { remoteAddress: opts.ip || "127.0.0.1" }
  };
}

function parseBody(res) {
  return res.body ? JSON.parse(res.body) : null;
}

describe("POST /api/auth/phone-password/login", () => {
  beforeEach(() => {
    resetRateLimits();
    setFirebaseTestImpl(null);
  });

  afterEach(() => {
    setFirebaseTestImpl(null);
  });

  it("handles OPTIONS preflight with 204 and CORS headers", async () => {
    const res = mockRes();
    await phonePasswordLogin(mockReq({ method: "OPTIONS" }), res);
    assert.equal(res.statusCode, 204);
    assert.equal(res.headers["access-control-allow-origin"], "https://avtomaster-online.web.app");
  });

  it("rejects non-POST methods with 405", async () => {
    const res = mockRes();
    await phonePasswordLogin(mockReq({ method: "GET" }), res);
    assert.equal(res.statusCode, 405);
  });

  it("rejects invalid phone and empty password with 400", async () => {
    const res1 = mockRes();
    await phonePasswordLogin(mockReq({ body: { phone: "12345", password: "secret" } }), res1);
    assert.equal(res1.statusCode, 400);

    const res2 = mockRes();
    await phonePasswordLogin(mockReq({ body: { phone: "+79939999381", password: "" } }), res2);
    assert.equal(res2.statusCode, 400);
  });

  it("normalizes Russian phone formats and logs in valid user with real email", async () => {
    const seenPhones = [];
    setFirebaseTestImpl({
      async getUserByPhoneNumber(phone) {
        seenPhones.push(phone);
        return {
          uid: "uid-avar",
          phoneNumber: "+79939999381",
          email: "dsg-akpp@yandex.ru",
          disabled: false
        };
      },
      async verifyPassword(email, password) {
        assert.equal(email, "dsg-akpp@yandex.ru");
        assert.equal(password, "CorrectPass123!");
        return { ok: true, status: 200, localId: "uid-avar", errorMessage: "" };
      },
      async createCustomToken(uid) {
        assert.equal(uid, "uid-avar");
        return "custom-token-avar";
      }
    });

    for (const rawPhone of ["8 (993) 999-93-81", "+7 993 999 93 81", "9939999381"]) {
      const res = mockRes();
      await phonePasswordLogin(mockReq({ body: { phone: rawPhone, password: "CorrectPass123!" } }), res);
      assert.equal(res.statusCode, 200);
      assert.deepEqual(parseBody(res), {
        ok: true,
        customToken: "custom-token-avar",
        phone: "+79939999381",
        email: "dsg-akpp@yandex.ru"
      });
    }
    assert.deepEqual(seenPhones, ["+79939999381", "+79939999381", "+79939999381"]);
  });

  it("hides synthetic phone email on successful login for phone-only user", async () => {
    setFirebaseTestImpl({
      async getUserByPhoneNumber() {
        return {
          uid: "uid-phone-only",
          phoneNumber: "+79001234567",
          email: "p79001234567@phone.avtomaster.local",
          disabled: false
        };
      },
      async verifyPassword(email, password) {
        assert.equal(email, "p79001234567@phone.avtomaster.local");
        assert.equal(password, "MyPass123");
        return { ok: true, status: 200, localId: "uid-phone-only", errorMessage: "" };
      },
      async createCustomToken() {
        return "custom-token-phone";
      }
    });

    const res = mockRes();
    await phonePasswordLogin(mockReq({ body: { phone: "89001234567", password: "MyPass123" } }), res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(parseBody(res), {
      ok: true,
      customToken: "custom-token-phone",
      phone: "+79001234567",
      email: null
    });
  });

  it("returns identical generic 401 for wrong password, missing user, no-email user, and disabled user", async () => {
    // 1. Wrong password
    setFirebaseTestImpl({
      async getUserByPhoneNumber() {
        return { uid: "u1", phoneNumber: "+79939999381", email: "a@b.ru", disabled: false };
      },
      async verifyPassword() {
        return { ok: false, status: 400, localId: "", errorMessage: "INVALID_LOGIN_CREDENTIALS" };
      }
    });
    const wrongRes = mockRes();
    await phonePasswordLogin(mockReq({ body: { phone: "+79939999381", password: "wrong" } }), wrongRes);
    assert.equal(wrongRes.statusCode, 401);

    // 2. Non-existent phone
    setFirebaseTestImpl({
      async getUserByPhoneNumber() {
        const err = new Error("not found");
        err.code = "auth/user-not-found";
        throw err;
      }
    });
    const missingRes = mockRes();
    await phonePasswordLogin(mockReq({ body: { phone: "+79000000000", password: "wrong" } }), missingRes);
    assert.equal(missingRes.statusCode, 401);

    // 3. Phone-only user with no password/email set
    setFirebaseTestImpl({
      async getUserByPhoneNumber() {
        return { uid: "u2", phoneNumber: "+79001112233", email: undefined, disabled: false };
      }
    });
    const noEmailRes = mockRes();
    await phonePasswordLogin(mockReq({ body: { phone: "+79001112233", password: "wrong" } }), noEmailRes);
    assert.equal(noEmailRes.statusCode, 401);

    // 4. Disabled user
    setFirebaseTestImpl({
      async getUserByPhoneNumber() {
        return { uid: "u3", phoneNumber: "+79004445566", email: "c@d.ru", disabled: true };
      }
    });
    const disabledRes = mockRes();
    await phonePasswordLogin(mockReq({ body: { phone: "+79004445566", password: "wrong" } }), disabledRes);
    assert.equal(disabledRes.statusCode, 401);

    const expectedMsg = "Неверный номер телефона или пароль.";
    assert.equal(parseBody(wrongRes).error, expectedMsg);
    assert.equal(parseBody(missingRes).error, expectedMsg);
    assert.equal(parseBody(noEmailRes).error, expectedMsg);
    assert.equal(parseBody(disabledRes).error, expectedMsg);
  });

  it("maps Identity Toolkit TOO_MANY_ATTEMPTS_TRY_LATER to 429", async () => {
    setFirebaseTestImpl({
      async getUserByPhoneNumber() {
        return { uid: "u1", phoneNumber: "+79939999381", email: "a@b.ru", disabled: false };
      },
      async verifyPassword() {
        return { ok: false, status: 400, localId: "", errorMessage: "TOO_MANY_ATTEMPTS_TRY_LATER : Access disabled" };
      }
    });
    const res = mockRes();
    await phonePasswordLogin(mockReq({ body: { phone: "+79939999381", password: "wrong" } }), res);
    assert.equal(res.statusCode, 429);
    assert.match(parseBody(res).error, /Слишком много неудачных попыток/i);
  });

  it("enforces per-phone rate limit with 429", async () => {
    setFirebaseTestImpl({
      async getUserByPhoneNumber() {
        const err = new Error("not found");
        err.code = "auth/user-not-found";
        throw err;
      }
    });

    for (let i = 0; i < 10; i += 1) {
      const res = mockRes();
      await phonePasswordLogin(mockReq({ ip: "10.0.0." + i, body: { phone: "+79991112233", password: "bad" } }), res);
      assert.equal(res.statusCode, 401);
    }

    const limitedRes = mockRes();
    await phonePasswordLogin(mockReq({ ip: "10.0.0.99", body: { phone: "+79991112233", password: "bad" } }), limitedRes);
    assert.equal(limitedRes.statusCode, 429);
  });

  it("replaces synthetic email with real email in set-password when user provides one later", async () => {
    assert.equal(syntheticPhoneEmail("+7 900 123-45-67"), "p79001234567@phone.avtomaster.local");
    assert.equal(isSyntheticPhoneEmail("p79001234567@phone.avtomaster.local"), true);
    assert.equal(isSyntheticPhoneEmail("dsg-akpp@yandex.ru"), false);

    let capturedPayload = null;
    setFirebaseTestImpl({
      async verifyIdToken() {
        return { uid: "u-synth" };
      },
      async getUserByUid() {
        return {
          uid: "u-synth",
          phoneNumber: "+79001234567",
          email: "p79001234567@phone.avtomaster.local"
        };
      },
      async updateUserByUid(uid, payload) {
        capturedPayload = payload;
        return { uid, email: payload.email };
      }
    });

    const res = mockRes();
    await setPassword(mockReq({
      headers: { authorization: "Bearer valid-token" },
      body: { email: "real.user@yandex.ru", password: "UpdatedPassword123!" }
    }), res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(capturedPayload, {
      password: "UpdatedPassword123!",
      email: "real.user@yandex.ru",
      emailVerified: false
    });
    assert.deepEqual(parseBody(res), { ok: true, email: "real.user@yandex.ru" });
  });
});

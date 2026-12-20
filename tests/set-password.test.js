"use strict";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { resetRateLimits } = require("../lib/phone-auth/rate-limit");
const { setFirebaseTestImpl } = require("../lib/phone-auth/firebase");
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

describe("POST /api/auth/set-password", () => {
  beforeEach(() => {
    resetRateLimits();
    setFirebaseTestImpl(null);
  });

  afterEach(() => {
    setFirebaseTestImpl(null);
  });

  it("handles OPTIONS preflight with CORS headers", async () => {
    const res = mockRes();
    await setPassword(mockReq({ method: "OPTIONS" }), res);
    assert.equal(res.statusCode, 204);
    assert.equal(res.headers["access-control-allow-origin"], "https://avtomaster-online.web.app");
    assert.match(res.headers["access-control-allow-headers"], /Authorization/);
  });

  it("rejects non-POST methods with 405", async () => {
    const res = mockRes();
    await setPassword(mockReq({ method: "GET" }), res);
    assert.equal(res.statusCode, 405);
  });

  it("rejects missing Authorization header with 401", async () => {
    const res = mockRes();
    await setPassword(mockReq({ body: { password: "secret123" } }), res);
    assert.equal(res.statusCode, 401);
    assert.match(parseBody(res).error, /авторизац/i);
  });

  it("rejects invalid or expired ID token with 401", async () => {
    setFirebaseTestImpl({
      async verifyIdToken() {
        const err = new Error("expired");
        err.code = "auth/id-token-expired";
        throw err;
      }
    });
    const res = mockRes();
    await setPassword(mockReq({
      headers: { authorization: "Bearer expired-token" },
      body: { password: "secret123" }
    }), res);
    assert.equal(res.statusCode, 401);
    assert.match(parseBody(res).error, /Сессия истекла/i);
  });

  it("rejects disabled user with 403", async () => {
    setFirebaseTestImpl({
      async verifyIdToken() {
        const err = new Error("disabled");
        err.code = "auth/user-disabled";
        throw err;
      }
    });
    const res = mockRes();
    await setPassword(mockReq({
      headers: { authorization: "Bearer disabled-token" },
      body: { password: "secret123" }
    }), res);
    assert.equal(res.statusCode, 403);
  });

  it("validates password length (empty, too short, too long)", async () => {
    setFirebaseTestImpl({
      async verifyIdToken() {
        return { uid: "uid-val" };
      },
      async getUserByUid() {
        return { uid: "uid-val", email: "user@example.ru" };
      }
    });

    for (const bad of ["", "   ", "12345", "a".repeat(129)]) {
      const res = mockRes();
      await setPassword(mockReq({
        headers: { authorization: "Bearer ok-token" },
        body: { password: bad }
      }), res);
      assert.equal(res.statusCode, 400);
    }
  });

  it("updates password using decoded.uid and ignores uid/email in body when user already has email", async () => {
    let capturedUid = null;
    let capturedPayload = null;
    setFirebaseTestImpl({
      async verifyIdToken(token) {
        assert.equal(token, "valid-id-token");
        return { uid: "real-uid-1" };
      },
      async getUserByUid(uid) {
        assert.equal(uid, "real-uid-1");
        return { uid: "real-uid-1", email: "dsg-akpp@yandex.ru" };
      },
      async updateUserByUid(uid, payload) {
        capturedUid = uid;
        capturedPayload = payload;
        return { uid, email: "dsg-akpp@yandex.ru" };
      }
    });

    const res = mockRes();
    await setPassword(mockReq({
      headers: { authorization: "Bearer valid-id-token" },
      body: { uid: "attacker-uid", email: "other@example.ru", password: "NewPassword123!" }
    }), res);

    assert.equal(res.statusCode, 200);
    assert.equal(capturedUid, "real-uid-1");
    assert.deepEqual(capturedPayload, { password: "NewPassword123!" });
    assert.deepEqual(parseBody(res), { ok: true, email: "dsg-akpp@yandex.ru" });
  });

  it("assigns synthetic phone email when phone-only user sets password without email", async () => {
    let capturedPayload = null;
    setFirebaseTestImpl({
      async verifyIdToken() {
        return { uid: "phone-only-uid" };
      },
      async getUserByUid() {
        return { uid: "phone-only-uid", phoneNumber: "+79939999381" };
      },
      async updateUserByUid(uid, payload) {
        capturedPayload = payload;
        return { uid, email: payload.email };
      }
    });

    const res = mockRes();
    await setPassword(mockReq({
      headers: { authorization: "Bearer valid-id-token" },
      body: { password: "NewPassword123!" }
    }), res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(capturedPayload, {
      password: "NewPassword123!",
      email: "p79939999381@phone.avtomaster.local",
      emailVerified: true
    });
    assert.deepEqual(parseBody(res), { ok: true, email: null });
  });

  it("returns 400 when user has neither email nor phone and no email is provided", async () => {
    setFirebaseTestImpl({
      async verifyIdToken() {
        return { uid: "anon-uid" };
      },
      async getUserByUid() {
        return { uid: "anon-uid" };
      }
    });

    const res = mockRes();
    await setPassword(mockReq({
      headers: { authorization: "Bearer valid-id-token" },
      body: { password: "NewPassword123!" }
    }), res);

    assert.equal(res.statusCode, 400);
    assert.match(parseBody(res).error, /email/i);
  });

  it("links normalized email with emailVerified: false when user has no email", async () => {
    let capturedPayload = null;
    setFirebaseTestImpl({
      async verifyIdToken() {
        return { uid: "phone-only-uid" };
      },
      async getUserByUid() {
        return { uid: "phone-only-uid", phoneNumber: "+79939999381" };
      },
      async updateUserByUid(uid, payload) {
        capturedPayload = payload;
        return { uid, email: payload.email };
      }
    });

    const res = mockRes();
    await setPassword(mockReq({
      headers: { authorization: "Bearer valid-id-token" },
      body: { email: "  TestUser@Yandex.RU ", password: "NewPassword123!" }
    }), res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(capturedPayload, {
      password: "NewPassword123!",
      email: "testuser@yandex.ru",
      emailVerified: false
    });
    assert.deepEqual(parseBody(res), { ok: true, email: "testuser@yandex.ru" });
  });

  it("returns 409 with Russian message on auth/email-already-exists", async () => {
    setFirebaseTestImpl({
      async verifyIdToken() {
        return { uid: "phone-only-uid" };
      },
      async getUserByUid() {
        return { uid: "phone-only-uid", phoneNumber: "+79939999381" };
      },
      async updateUserByUid() {
        const err = new Error("email exists");
        err.code = "auth/email-already-exists";
        throw err;
      }
    });

    const res = mockRes();
    await setPassword(mockReq({
      headers: { authorization: "Bearer valid-id-token" },
      body: { email: "taken@yandex.ru", password: "NewPassword123!" }
    }), res);

    assert.equal(res.statusCode, 409);
    assert.match(parseBody(res).error, /другому аккаунту/i);
  });
});

"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

describe("auth-action query param normalizer", async () => {
  const mod = await import("../js/auth-action-params.js");

  it("parses standard Firebase resetPassword query params", () => {
    const res = mod.parseAuthActionParams(
      "?mode=resetPassword&oobCode=CODE123&apiKey=KEY1&continueUrl=https%3A%2F%2Favtomaster-online.web.app%2F&lang=ru"
    );
    assert.equal(res.mode, "resetPassword");
    assert.equal(res.oobCode, "CODE123");
    assert.equal(res.apiKey, "KEY1");
    assert.equal(res.continueUrl, "/");
    assert.equal(res.lang, "ru");
  });

  it("normalizes HTML-escaped &amp; and amp; prefixes (Yandex Mail / iOS)", () => {
    const res = mod.parseAuthActionParams(
      "?amp;mode=resetPassword&amp;oobCode=CODE456&amp;amp;continueUrl=https%3A%2F%2Favtomaster-online.web.app%2F%3Ffrom%3Dmail"
    );
    assert.equal(res.mode, "resetPassword");
    assert.equal(res.oobCode, "CODE456");
    assert.equal(res.continueUrl, "/?from=mail");
  });

  it("handles missing or unrecognized mode while preserving oobCode for checkActionCode fallback", () => {
    const missing = mod.parseAuthActionParams("?oobCode=CODE789");
    assert.equal(missing.mode, "");
    assert.equal(missing.oobCode, "CODE789");

    const unknown = mod.parseAuthActionParams("?mode=invalidMode&oobCode=CODE789");
    assert.equal(unknown.mode, "");
    assert.equal(unknown.rawMode, "invalidMode");
    assert.equal(unknown.oobCode, "CODE789");
  });

  it("extracts params from hash when search is empty", () => {
    const res = mod.parseAuthActionParams("", "#mode=verifyEmail&amp;oobCode=HASHCODE");
    assert.equal(res.mode, "verifyEmail");
    assert.equal(res.oobCode, "HASHCODE");
  });

  it("blocks external continueUrl redirects", () => {
    assert.equal(mod.sanitizeContinueUrl("https://evil.example/phish"), "/");
    assert.equal(mod.sanitizeContinueUrl("//evil.example/phish"), "/");
    assert.equal(mod.sanitizeContinueUrl("https://avtomaster-online.web.app/orders"), "/orders");
    assert.equal(mod.sanitizeContinueUrl("/"), "/");
  });

  it("maps checkActionCode operations to canonical modes", () => {
    assert.equal(mod.mapOperationToMode("PASSWORD_RESET"), "resetPassword");
    assert.equal(mod.mapOperationToMode("VERIFY_EMAIL"), "verifyEmail");
    assert.equal(mod.mapOperationToMode("RECOVER_EMAIL"), "recoverEmail");
    assert.equal(mod.mapOperationToMode("VERIFY_AND_CHANGE_EMAIL"), "verifyAndChangeEmail");
    assert.equal(mod.mapOperationToMode("UNKNOWN"), "");
  });
});

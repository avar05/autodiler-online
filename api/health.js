"use strict";

const { withApi, sendJson } = require("../lib/phone-auth/http");
const { isTelegramConfigured } = require("../lib/phone-auth/telegram");
const { isSmsConfigured } = require("../lib/phone-auth/sms");
const { isFirebaseAdminConfigured } = require("../lib/phone-auth/firebase");
module.exports = withApi(
  async function healthHandler(req, res) {
    sendJson(res, 200, {
      telegram: isTelegramConfigured(),
      sms: isSmsConfigured(),
      firebaseAdmin: isFirebaseAdminConfigured()
    });
  },
  { methods: ["GET"] }
);

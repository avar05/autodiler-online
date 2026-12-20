"use strict";

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const files = [
  "app.js",
  "firebase-config.js",
  "api/health.js",
  "api/auth/sms/send.js",
  "api/auth/sms/verify.js",
  "api/auth/telegram/start.js",
  "api/auth/telegram/verify.js",
  "api/auth/telegram/webhook.js",
  "lib/phone-auth/phone.js",
  "lib/phone-auth/crypto.js",
  "lib/phone-auth/cors.js",
  "lib/phone-auth/rate-limit.js",
  "lib/phone-auth/http.js",
  "lib/phone-auth/firebase.js",
  "lib/phone-auth/sms.js",
  "lib/phone-auth/telegram.js",
  "scripts/lint.js",
  "tests/phone-auth.test.js",
  "tests/handlers.test.js"
];

let failed = false;
for (const file of files) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) {
    console.error("Missing file:", file);
    failed = true;
    continue;
  }
  const args = file === "app.js" ? ["--check", "--input-type=module"] : ["--check", full];
  const result = file === "app.js"
    ? spawnSync(process.execPath, args, { encoding: "utf8", input: fs.readFileSync(full, "utf8") })
    : spawnSync(process.execPath, args, { encoding: "utf8" });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(result.stderr || result.stdout || "Syntax error in " + file + "\n");
  } else {
    console.log("ok", file);
  }
}

if (failed) process.exit(1);
console.log("Syntax check passed");

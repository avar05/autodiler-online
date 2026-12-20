"use strict";

function telegramBotUsername() {
  return String(process.env.TELEGRAM_BOT_USERNAME || "")
    .trim()
    .replace(/^@/, "");
}

function isTelegramConfigured() {
  return !!(String(process.env.TELEGRAM_BOT_TOKEN || "").trim() && telegramBotUsername());
}

function telegramBotUrl() {
  const username = telegramBotUsername();
  if (!username) return "";
  return "https://t.me/" + username + "?start=login";
}

function checkWebhookSecret(req) {
  const expected = String(process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  if (!expected) return true;
  const actual = String(
    (req.headers && (req.headers["x-telegram-bot-api-secret-token"] || req.headers["X-Telegram-Bot-Api-Secret-Token"])) ||
      ""
  );
  const { timingSafeEqualText } = require("./crypto");
  if (actual.length !== expected.length) return false;
  return timingSafeEqualText(actual, expected);
}

async function telegramApi(method, payload) {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!token) {
    const error = new Error("Telegram bot token is missing");
    error.statusCode = 503;
    error.publicMessage = "Telegram-бот ещё не настроен.";
    throw error;
  }
  const response = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  let data = null;
  try {
    data = await response.json();
  } catch (e) {
    data = null;
  }
  if (!response.ok || !data || data.ok !== true) {
    const error = new Error("Telegram API request failed");
    error.statusCode = 502;
    error.publicMessage = "Не удалось отправить сообщение в Telegram.";
    throw error;
  }
  return data;
}

async function sendTelegramMessage(chatId, text, extra) {
  return telegramApi("sendMessage", Object.assign({ chat_id: chatId, text }, extra || {}));
}

function contactKeyboard() {
  return {
    keyboard: [[{ text: "📱 Отправить мой номер для кода", request_contact: true }]],
    resize_keyboard: true,
    one_time_keyboard: true
  };
}

module.exports = {
  telegramBotUsername,
  isTelegramConfigured,
  telegramBotUrl,
  checkWebhookSecret,
  telegramApi,
  sendTelegramMessage,
  contactKeyboard
};

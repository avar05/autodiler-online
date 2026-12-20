"use strict";

const { withApi, sendJson, readJsonBody } = require("../../../lib/phone-auth/http");
const { normalizeRuPhone } = require("../../../lib/phone-auth/phone");
const { getAuthSecret, deriveTelegramCode, telegramTimeBucket } = require("../../../lib/phone-auth/crypto");
const {
  checkWebhookSecret,
  sendTelegramMessage,
  contactKeyboard
} = require("../../../lib/phone-auth/telegram");

function messageFromUpdate(update) {
  if (!update || typeof update !== "object") return null;
  return update.message || update.edited_message || null;
}

async function replyNeedStart(chatId) {
  await sendTelegramMessage(
    chatId,
    "Чтобы войти в АвтоМастер Онлайн, нажмите кнопку ниже и отправьте свой номер телефона. Код действует 5 минут.",
    { reply_markup: contactKeyboard() }
  );
}

async function handleWebhook(req, res) {
  if (!checkWebhookSecret(req)) {
    sendJson(res, 401, { error: "Unauthorized" });
    return;
  }

  if (req.method === "GET") {
    sendJson(res, 200, { ok: true });
    return;
  }

  const update = await readJsonBody(req);
  const message = messageFromUpdate(update);
  if (!message || !message.chat || !message.chat.id) {
    sendJson(res, 200, { ok: true });
    return;
  }

  const chatId = message.chat.id;
  const text = String(message.text || "").trim();

  try {
    if (message.contact) {
      const fromId = message.from && message.from.id;
      const contactUserId = message.contact.user_id;
      if (!fromId || !contactUserId || Number(contactUserId) !== Number(fromId)) {
        await sendTelegramMessage(
          chatId,
          "Нужно отправить именно свой номер через кнопку «Отправить мой номер для кода». Чужой контакт принять нельзя."
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      const phone = normalizeRuPhone(message.contact.phone_number);
      if (!phone) {
        await sendTelegramMessage(
          chatId,
          "Поддерживаются только российские номера в формате +7XXXXXXXXXX."
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      const secret = getAuthSecret();
      if (!secret) {
        await sendTelegramMessage(chatId, "Вход по телефону временно недоступен. Попробуйте позже.");
        sendJson(res, 200, { ok: true });
        return;
      }

      const code = deriveTelegramCode(secret, phone, telegramTimeBucket());
      await sendTelegramMessage(
        chatId,
        "Ваш код для входа в АвтоМастер Онлайн: " + code + " (действует 5 минут).",
        { reply_markup: { remove_keyboard: true } }
      );
      sendJson(res, 200, { ok: true });
      return;
    }

    if (!text || text === "/start" || text.startsWith("/start ") || text === "/login" || text === "/code") {
      await replyNeedStart(chatId);
      sendJson(res, 200, { ok: true });
      return;
    }

    await sendTelegramMessage(
      chatId,
      "Нажмите /start и отправьте свой номер кнопкой ниже, чтобы получить код входа.",
      { reply_markup: contactKeyboard() }
    );
    sendJson(res, 200, { ok: true });
  } catch (error) {
    sendJson(res, 200, { ok: true });
  }
}

module.exports = withApi(handleWebhook, { methods: ["POST", "GET"] });

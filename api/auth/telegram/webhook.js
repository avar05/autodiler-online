"use strict";

const { withApi, sendJson, readJsonBody } = require("../../../lib/phone-auth/http");
const { normalizeRuPhone } = require("../../../lib/phone-auth/phone");
const { getAuthSecret, deriveTelegramCode, telegramTimeBucket } = require("../../../lib/phone-auth/crypto");
const {
  telegramBotUsername,
  checkWebhookSecret,
  sendTelegramMessage,
  contactKeyboard
} = require("../../../lib/phone-auth/telegram");
const { parseBookingMessage } = require("../../../lib/telegram-leads/parser");
const {
  saveTelegramUserLink,
  resolveUidForTelegramUser,
  bindGroupChat,
  unbindGroupChat,
  getBoundChat,
  upsertTelegramAppointment
} = require("../../../lib/telegram-leads/store");

function extractMessageFromUpdate(update) {
  if (!update || typeof update !== "object") return { message: null, isEdited: false };
  if (update.message) return { message: update.message, isEdited: false };
  if (update.edited_message) return { message: update.edited_message, isEdited: true };
  return { message: null, isEdited: false };
}

function isGroupChat(chat) {
  const type = chat && chat.type;
  return type === "group" || type === "supergroup";
}

function parseGroupCommand(text) {
  const raw = String(text || "").trim();
  if (!raw.startsWith("/")) return null;
  const firstToken = raw.split(/\s+/)[0];
  const parts = firstToken.split("@");
  const command = parts[0].toLowerCase();
  const targetBot = (parts[1] || "").toLowerCase();
  if (targetBot) {
    const myBot = telegramBotUsername().toLowerCase();
    if (myBot && targetBot !== myBot) return null;
  }
  return command;
}

function groupReplyOptions(message) {
  const opts = {};
  if (message && message.message_id) {
    opts.reply_to_message_id = message.message_id;
  }
  if (message && message.message_thread_id) {
    opts.message_thread_id = message.message_thread_id;
  }
  return opts;
}

function formatDdMm(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ""));
  if (!m) return String(isoDate || "");
  return m[3] + "." + m[2];
}

function formatBookingConfirmation(parsed, postName, isEdited) {
  const prefix = isEdited ? "✏️ Запись обновлена: " : "✅ Записано в АвтоМастер: ";
  const when = formatDdMm(parsed.date) + " в " + parsed.time + (postName ? " (" + postName + ")" : "");
  const subject = [parsed.carLabel || parsed.clientName, parsed.phone].filter(Boolean).join(", ");
  return prefix + when + (subject ? " — " + subject : "");
}

async function replyNeedStart(chatId) {
  await sendTelegramMessage(
    chatId,
    "Чтобы войти в АвтоМастер Онлайн, нажмите кнопку ниже и отправьте свой номер телефона. Код действует 5 минут.",
    { reply_markup: contactKeyboard() }
  );
}

async function handleGroupMessage(message, isEdited) {
  const chatId = message.chat.id;
  const text = String(message.text || message.caption || "").trim();
  const fromId = message.from && message.from.id;
  const replyOpts = groupReplyOptions(message);

  const command = parseGroupCommand(text);
  if (command === "/bind_leads") {
    const linked = fromId ? await resolveUidForTelegramUser(fromId) : null;
    if (!linked || !linked.uid) {
      const botName = telegramBotUsername() ? "@" + telegramBotUsername() : "бота";
      await sendTelegramMessage(
        chatId,
        "Чтобы подключить этот чат к вашему аккаунту АвтоМастер Онлайн, сначала откройте личный чат с " +
          botName +
          ", нажмите /start и отправьте свой номер кнопкой, а затем повторите /bind_leads здесь.",
        replyOpts
      );
      return;
    }

    await bindGroupChat({
      chatId,
      chatTitle: message.chat.title || "",
      uid: linked.uid,
      boundByTelegramId: fromId
    });
    await sendTelegramMessage(
      chatId,
      "✅ Чат подключён к «Запись на ремонт» в АвтоМастер Онлайн. Когда мастер напишет о записи на дату и время (лучше ответом на заявку), она сразу появится в календаре.",
      replyOpts
    );
    return;
  }

  if (command === "/unbind_leads") {
    const bound = await getBoundChat(chatId);
    if (!bound) {
      await sendTelegramMessage(chatId, "Этот чат сейчас не подключён к АвтоМастер Онлайн.", replyOpts);
      return;
    }
    const linked = fromId ? await resolveUidForTelegramUser(fromId) : null;
    const isAuthorized =
      (linked && linked.uid && linked.uid === bound.uid) ||
      (fromId && bound.boundByTelegramId && Number(bound.boundByTelegramId) === Number(fromId));
    if (!isAuthorized) {
      await sendTelegramMessage(
        chatId,
        "Отключить чат может только владелец привязанного аккаунта АвтоМастер Онлайн.",
        replyOpts
      );
      return;
    }
    await unbindGroupChat({ chatId, uid: bound.uid });
    await sendTelegramMessage(chatId, "✅ Автозапись из этого чата отключена.", replyOpts);
    return;
  }

  if (command) {
    return;
  }

  const parsed = parseBookingMessage(message);
  if (!parsed) {
    return;
  }

  const bound = await getBoundChat(chatId);
  if (!bound || !bound.uid) {
    return;
  }

  const saved = await upsertTelegramAppointment({
    uid: bound.uid,
    chatId,
    messageId: message.message_id,
    replyToMessageId: message.reply_to_message && message.reply_to_message.message_id,
    parsed
  });

  await sendTelegramMessage(
    chatId,
    formatBookingConfirmation(parsed, saved.postName, isEdited),
    replyOpts
  );
}

async function handlePrivateMessage(message) {
  const chatId = message.chat.id;
  const text = String(message.text || "").trim();

  if (message.contact) {
    const fromId = message.from && message.from.id;
    const contactUserId = message.contact.user_id;
    if (!fromId || !contactUserId || Number(contactUserId) !== Number(fromId)) {
      await sendTelegramMessage(
        chatId,
        "Нужно отправить именно свой номер через кнопку «Отправить мой номер для кода». Чужой контакт принять нельзя."
      );
      return;
    }

    const phone = normalizeRuPhone(message.contact.phone_number);
    if (!phone) {
      await sendTelegramMessage(
        chatId,
        "Поддерживаются только российские номера в формате +7XXXXXXXXXX."
      );
      return;
    }

    const secret = getAuthSecret();
    if (!secret) {
      await sendTelegramMessage(chatId, "Вход по телефону временно недоступен. Попробуйте позже.");
      return;
    }

    // Persist verified Telegram ID <-> phone/uid link for group /bind_leads (non-blocking best effort)
    try {
      await saveTelegramUserLink({
        telegramUserId: fromId,
        phone,
        username: (message.from && message.from.username) || "",
        firstName: (message.from && message.from.first_name) || "",
        lastName: (message.from && message.from.last_name) || ""
      });
    } catch (e) {
      // Do not interrupt login code delivery if Firestore write fails
    }

    const code = deriveTelegramCode(secret, phone, telegramTimeBucket());
    await sendTelegramMessage(
      chatId,
      "Ваш код для входа в АвтоМастер Онлайн: " + code + " (действует 5 минут).",
      { reply_markup: { remove_keyboard: true } }
    );
    return;
  }

  if (!text || text === "/start" || text.startsWith("/start ") || text === "/login" || text === "/code") {
    await replyNeedStart(chatId);
    return;
  }

  await sendTelegramMessage(
    chatId,
    "Нажмите /start и отправьте свой номер кнопкой ниже, чтобы получить код входа.",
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
  const { message, isEdited } = extractMessageFromUpdate(update);
  if (!message || !message.chat || !message.chat.id) {
    sendJson(res, 200, { ok: true });
    return;
  }

  try {
    if (isGroupChat(message.chat)) {
      await handleGroupMessage(message, isEdited);
    } else if (!isEdited) {
      await handlePrivateMessage(message);
    }
    sendJson(res, 200, { ok: true });
  } catch (error) {
    sendJson(res, 200, { ok: true });
  }
}

module.exports = withApi(handleWebhook, { methods: ["POST", "GET"] });

"use strict";

const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");

const {
  parseBookingMessage,
  snapTimeToSlot
} = require("../lib/telegram-leads/parser");
const {
  setLeadsStoreTestImpl,
  appointmentDocId
} = require("../lib/telegram-leads/store");
const { setFirebaseTestImpl } = require("../lib/phone-auth/firebase");
const telegramWebhook = require("../api/auth/telegram/webhook");

// Tuesday 2026-12-22 14:00:00 MSK (11:00:00 UTC)
const TUE_1400_MSK = Math.floor(Date.UTC(2026, 11, 22, 11, 0, 0) / 1000);
// Tuesday 2026-12-22 22:30:00 UTC = Wednesday 2026-12-23 01:30:00 MSK
const WED_0130_MSK = Math.floor(Date.UTC(2026, 11, 22, 22, 30, 0) / 1000);

function makeMsg(overrides) {
  return Object.assign(
    {
      message_id: 101,
      date: TUE_1400_MSK,
      chat: { id: -1001234567890, type: "supergroup", title: "Заявки тест" },
      from: { id: 555001, first_name: "Алексей", last_name: "Мастер" },
      text: ""
    },
    overrides || {}
  );
}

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

function mockReq(body, headers) {
  return {
    method: "POST",
    headers: Object.assign(
      {
        origin: "https://avtomaster-online.web.app",
        "x-telegram-bot-api-secret-token": "webhook-secret"
      },
      headers || {}
    ),
    body,
    socket: { remoteAddress: "127.0.0.1" }
  };
}

describe("telegram-leads parser", () => {
  it("parses relative dates in MSK (сегодня, завтра, послезавтра)", () => {
    const today = parseBookingMessage(makeMsg({ text: "Записал на сегодня в 16:00 Toyota Camry" }));
    assert.ok(today);
    assert.equal(today.date, "2026-12-22");
    assert.equal(today.time, "16:00");

    const tomorrow = parseBookingMessage(makeMsg({ text: "Записал на завтра в 11" }));
    assert.ok(tomorrow);
    assert.equal(tomorrow.date, "2026-12-23");
    assert.equal(tomorrow.time, "11:00");

    const afterTomorrow = parseBookingMessage(makeMsg({ text: "Приедет послезавтра к 10:30" }));
    assert.ok(afterTomorrow);
    assert.equal(afterTomorrow.date, "2026-12-24");
    assert.equal(afterTomorrow.time, "10:30");
  });

  it("respects Europe/Moscow timezone boundary across midnight UTC", () => {
    // 22:30 UTC on Dec 22 is already 01:30 MSK on Dec 23
    const res = parseBookingMessage(
      makeMsg({ date: WED_0130_MSK, text: "Записал на сегодня в 10:00" })
    );
    assert.ok(res);
    assert.equal(res.date, "2026-12-23");
    assert.equal(res.time, "10:00");
  });

  it("parses weekdays to the next occurrence in MSK", () => {
    // Base is Tuesday 2026-12-22
    const thu = parseBookingMessage(makeMsg({ text: "Записал в четверг к 10" }));
    assert.ok(thu);
    assert.equal(thu.date, "2026-12-24");
    assert.equal(thu.time, "10:00");

    const mon = parseBookingMessage(makeMsg({ text: "Договорились на пн в 14:30" }));
    assert.ok(mon);
    assert.equal(mon.date, "2026-12-28");
    assert.equal(mon.time, "14:30");

    // Same weekday (Tuesday) -> next Tuesday
    const nextTue = parseBookingMessage(makeMsg({ text: "Записал во вторник в 12:00" }));
    assert.ok(nextTue);
    assert.equal(nextTue.date, "2026-12-29");
  });

  it("parses numeric dates and Russian month names with year rollover", () => {
    const d1 = parseBookingMessage(makeMsg({ text: "Записал на 24.12 в 14:30" }));
    assert.ok(d1);
    assert.equal(d1.date, "2026-12-24");
    assert.equal(d1.time, "14:30");

    const d2 = parseBookingMessage(makeMsg({ text: "Подъедет 25/12 на 15.00" }));
    assert.ok(d2);
    assert.equal(d2.date, "2026-12-25");
    assert.equal(d2.time, "15:00");

    const d3 = parseBookingMessage(makeMsg({ text: "Запись 24 декабря в 11:00" }));
    assert.ok(d3);
    assert.equal(d3.date, "2026-12-24");
    assert.equal(d3.time, "11:00");

    // On Dec 22, 2026 -> "5 января" rolls over to 2027-01-05
    const d4 = parseBookingMessage(makeMsg({ text: "Записал на 5 января в 12:00" }));
    assert.ok(d4);
    assert.equal(d4.date, "2027-01-05");
    assert.equal(d4.time, "12:00");
  });

  it("defaults date to today or tomorrow when only time is given with booking keyword", () => {
    // At 14:00 MSK -> 15:00 is still today
    const laterToday = parseBookingMessage(makeMsg({ text: "Записал на 15:00" }));
    assert.ok(laterToday);
    assert.equal(laterToday.date, "2026-12-22");
    assert.equal(laterToday.time, "15:00");

    // At 14:00 MSK -> 11:00 has already passed, so rolls to tomorrow
    const passedToday = parseBookingMessage(makeMsg({ text: "Записал на 11:00" }));
    assert.ok(passedToday);
    assert.equal(passedToday.date, "2026-12-23");
    assert.equal(passedToday.time, "11:00");
  });

  it("snaps and clamps times to valid 30-min slots (08:00..19:00) and keeps raw time in comment", () => {
    assert.equal(snapTimeToSlot(10, 15), "10:00");
    assert.equal(snapTimeToSlot(10, 20), "10:30");
    assert.equal(snapTimeToSlot(19, 30), "19:00");
    assert.equal(snapTimeToSlot(7, 15), "08:00");

    const snapped = parseBookingMessage(makeMsg({ text: "Записал на завтра к 10-15" }));
    assert.ok(snapped);
    assert.equal(snapped.time, "10:00");
    assert.match(snapped.comment, /Точное время: 10:15/);

    const clamped = parseBookingMessage(makeMsg({ text: "Приедет завтра в 19:30" }));
    assert.ok(clamped);
    assert.equal(clamped.time, "19:00");
    assert.match(clamped.comment, /Точное время: 19:30/);

    const morning = parseBookingMessage(makeMsg({ text: "Записал на завтра утром" }));
    assert.ok(morning);
    assert.equal(morning.time, "10:00");

    const evening = parseBookingMessage(makeMsg({ text: "Подъедет завтра вечером" }));
    assert.ok(evening);
    assert.equal(evening.time, "17:00");
  });

  it("extracts full lead info from reply_to_message + master reply", () => {
    const res = parseBookingMessage(
      makeMsg({
        text: "завтра в 11:30",
        reply_to_message: {
          message_id: 95,
          text:
            "Новая заявка #42\n" +
            "Имя: Иван Петров\n" +
            "Телефон: 8 (999) 123-45-67\n" +
            "Авто: Toyota Camry А123ВС777 U660E\n" +
            "Проблема: пинается при переключении"
        }
      })
    );
    assert.ok(res);
    assert.equal(res.date, "2026-12-23");
    assert.equal(res.time, "11:30");
    assert.equal(res.clientName, "Иван Петров");
    assert.equal(res.phone, "+79991234567");
    assert.equal(res.carMake, "Toyota");
    assert.equal(res.carModel, "Camry");
    assert.equal(res.carPlate, "А123ВС777");
    assert.equal(res.carTransmission, "U660E");
    assert.equal(res.carLabel, "Toyota Camry А123ВС777 U660E");
    assert.equal(res.master, "Алексей Мастер");
    assert.match(res.comment, /завтра в 11:30/);
    assert.match(res.comment, /Заявка:/);
    assert.ok(res.comment.length <= 500);
  });

  it("extracts Russian car aliases, DSG/ZF transmissions, and falls back for clientName", () => {
    const res = parseBookingMessage(
      makeMsg({
        text: "Записал шкода октавия DQ200 к 14:00, тел +7 916 555-44-33",
        from: { id: 555002, first_name: "Сергей" }
      })
    );
    assert.ok(res);
    assert.equal(res.carMake, "Skoda");
    assert.equal(res.carModel, "октавия");
    assert.equal(res.carTransmission, "DQ200");
    assert.equal(res.phone, "+79165554433");
    assert.equal(res.clientName, "Skoda октавия");
    assert.equal(res.master, "Сергей");
  });

  it("returns null on casual chatter, questions, and messages without booking intent/time", () => {
    const nonBookings = [
      "Нужны 4 болта подрамника на черри тигго",
      "Перевел 25000р за запчасти",
      "Привет, как дела?",
      "Кто сегодня на смене?",
      "Приедет завтра в 11?",
      "Завтра в 11:00", // no booking keyword AND no reply_to_message
      "Записал на завтра", // no time specified
      "Оставили машину на 2 дня", // duration, not time
      "/bind_leads"
    ];
    for (const text of nonBookings) {
      const parsed = parseBookingMessage(makeMsg({ text }));
      assert.equal(parsed, null, "Expected null for: " + text);
    }
  });
});

describe("telegram webhook group vs private routing", () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };
  let sentMessages;

  beforeEach(() => {
    sentMessages = [];
    process.env.AUTH_SECRET = "test-secret";
    process.env.TELEGRAM_BOT_TOKEN = "123:TEST";
    process.env.TELEGRAM_BOT_USERNAME = "AvtoMasterAuthBot";
    process.env.TELEGRAM_WEBHOOK_SECRET = "webhook-secret";
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

    global.fetch = async (url, init) => {
      const body = init && init.body ? JSON.parse(init.body) : {};
      sentMessages.push({ url, body });
      return {
        ok: true,
        status: 200,
        async json() {
          return { ok: true, result: { message_id: 999 } };
        }
      };
    };
  });

  afterEach(() => {
    global.fetch = originalFetch;
    setLeadsStoreTestImpl(null);
    setFirebaseTestImpl(null);
    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) delete process.env[key];
    }
    Object.assign(process.env, originalEnv);
  });

  it("keeps private chat phone-auth flow intact and saves verified user link", async () => {
    const savedLinks = [];
    setLeadsStoreTestImpl({
      async saveTelegramUserLink(payload) {
        savedLinks.push(payload);
        return payload;
      }
    });

    const res = mockRes();
    await telegramWebhook(
      mockReq({
        message: {
          message_id: 10,
          date: TUE_1400_MSK,
          chat: { id: 777001, type: "private" },
          from: { id: 777001, first_name: "Авар", username: "avar_test" },
          contact: { user_id: 777001, phone_number: "+79990001122" }
        }
      }),
      res
    );

    assert.equal(res.statusCode, 200);
    assert.equal(savedLinks.length, 1);
    assert.equal(savedLinks[0].telegramUserId, 777001);
    assert.equal(savedLinks[0].phone, "+79990001122");
    assert.equal(sentMessages.length, 1);
    assert.match(sentMessages[0].body.text, /Ваш код для входа/);
  });

  it("handles /bind_leads and /unbind_leads in group chats with authorization", async () => {
    let boundChat = null;
    setLeadsStoreTestImpl({
      async resolveUidForTelegramUser(tgId) {
        if (tgId === 777001) return { uid: "uid-owner-1", phone: "+79990001122" };
        return null;
      },
      async bindGroupChat(payload) {
        boundChat = payload;
        return payload;
      },
      async getBoundChat(chatId) {
        return boundChat && boundChat.chatId === chatId ? boundChat : null;
      },
      async unbindGroupChat() {
        boundChat = null;
        return { ok: true };
      }
    });

    // Unlinked user gets instructions
    await telegramWebhook(
      mockReq({
        message: makeMsg({
          from: { id: 888999, first_name: "Гость" },
          text: "/bind_leads"
        })
      }),
      mockRes()
    );
    assert.equal(sentMessages.length, 1);
    assert.match(sentMessages[0].body.text, /@AvtoMasterAuthBot/);
    assert.equal(boundChat, null);

    // Linked owner binds with @BotUsername
    await telegramWebhook(
      mockReq({
        message: makeMsg({
          from: { id: 777001, first_name: "Авар" },
          text: "/bind_leads@AvtoMasterAuthBot"
        })
      }),
      mockRes()
    );
    assert.equal(sentMessages.length, 2);
    assert.match(sentMessages[1].body.text, /Чат подключён/);
    assert.equal(boundChat.uid, "uid-owner-1");

    // Command addressed to another bot is ignored
    await telegramWebhook(
      mockReq({
        message: makeMsg({
          from: { id: 777001, first_name: "Авар" },
          text: "/unbind_leads@SomeOtherBot"
        })
      }),
      mockRes()
    );
    assert.equal(sentMessages.length, 2);
    assert.ok(boundChat);

    // Owner unbinds
    await telegramWebhook(
      mockReq({
        message: makeMsg({
          from: { id: 777001, first_name: "Авар" },
          text: "/unbind_leads"
        })
      }),
      mockRes()
    );
    assert.equal(sentMessages.length, 3);
    assert.match(sentMessages[2].body.text, /отключена/);
    assert.equal(boundChat, null);
  });

  it("ignores non-booking group messages silently with zero Firestore calls", async () => {
    let storeCalled = false;
    setLeadsStoreTestImpl({
      async getBoundChat() {
        storeCalled = true;
        return { uid: "uid-owner-1" };
      }
    });

    await telegramWebhook(
      mockReq({
        message: makeMsg({ text: "Заказал фильтр и масло на завтра" })
      }),
      mockRes()
    );
    assert.equal(storeCalled, false);
    assert.equal(sentMessages.length, 0);
  });

  it("saves appointment on booking reply and updates on edited_message", async () => {
    const upserts = [];
    setLeadsStoreTestImpl({
      async getBoundChat() {
        return { uid: "uid-owner-1", chatId: -1001234567890 };
      },
      async upsertTelegramAppointment(payload) {
        upserts.push(payload);
        return {
          docId: appointmentDocId(payload.chatId, payload.messageId),
          postId: "post-1",
          postName: "Пост 1",
          appointment: payload.parsed
        };
      }
    });

    // New booking message in forum topic
    await telegramWebhook(
      mockReq({
        message: makeMsg({
          message_id: 250,
          message_thread_id: 12,
          text: "Записал на 24.12 в 11:00",
          reply_to_message: {
            message_id: 249,
            text: "Заявка #10\nКлиент: Дмитрий\nТел: +7 999 777-88-99\nBMW X5 8HP45"
          }
        })
      }),
      mockRes()
    );

    assert.equal(upserts.length, 1);
    assert.equal(upserts[0].uid, "uid-owner-1");
    assert.equal(upserts[0].parsed.date, "2026-12-24");
    assert.equal(upserts[0].parsed.time, "11:00");
    assert.equal(upserts[0].parsed.carMake, "BMW");
    assert.equal(upserts[0].parsed.phone, "+79997778899");
    assert.equal(sentMessages.length, 1);
    assert.equal(sentMessages[0].body.reply_to_message_id, 250);
    assert.equal(sentMessages[0].body.message_thread_id, 12);
    assert.match(sentMessages[0].body.text, /^✅ Записано в АвтоМастер: 24\.12 в 11:00 \(Пост 1\)/);

    // Edited message updates existing appointment
    await telegramWebhook(
      mockReq({
        edited_message: makeMsg({
          message_id: 250,
          message_thread_id: 12,
          text: "Записал на 24.12 в 14:30",
          reply_to_message: {
            message_id: 249,
            text: "Заявка #10\nКлиент: Дмитрий\nТел: +7 999 777-88-99\nBMW X5 8HP45"
          }
        })
      }),
      mockRes()
    );

    assert.equal(upserts.length, 2);
    assert.equal(upserts[1].parsed.time, "14:30");
    assert.equal(sentMessages.length, 2);
    assert.match(sentMessages[1].body.text, /^✏️ Запись обновлена: 24\.12 в 14:30 \(Пост 1\)/);
  });
});

describe("parser: real-world master phrasing (synthetic data)", () => {
  const { parseBookingMessage: parseRw } = require("../lib/telegram-leads/parser.js");
  const unixMsk = (iso) => Math.floor(new Date(iso + "+03:00").getTime() / 1000);

  it("parses 'во второй половине дня' as approximate 14:00 slot", () => {
    const r = parseRw({
      date: unixMsk("2026-12-22T14:45:00"),
      text: "Завтра на диагностику в второй половине дня",
      from: { first_name: "Мастер" },
      reply_to_message: { text: "Infinity qx\nРемонт коробки\nТестовый\n+7 900 000-00-01" }
    });
    assert.equal(r.date, "2026-12-23");
    assert.equal(r.time, "14:00");
    assert.equal(r.carMake, "Infiniti");
    assert.equal(r.phone, "+79000000001");
  });

  it("parses 'после обеда' and glued make+model like 'audiq3'", () => {
    const r1 = parseRw({ date: unixMsk("2026-12-22T11:53:00"), text: "Приедет сегодня после обеда", from: { first_name: "М" } });
    assert.equal(r1.date, "2026-12-22");
    assert.equal(r1.time, "14:00");
    const r2 = parseRw({
      date: unixMsk("2026-12-18T18:23:00"),
      text: "audiq3 который с тобой говорил, приедет в субботу к 11\n+7 900 000-00-02",
      from: { first_name: "М" }
    });
    assert.equal(r2.date, "2026-12-19");
    assert.equal(r2.time, "11:00");
    assert.equal(r2.carMake, "Audi");
    assert.equal(r2.carModel, "q3");
  });
});

"use strict";

function isSmsConfigured() {
  return !!String(process.env.SMS_RU_API_ID || "").trim();
}

async function sendSmsRu(phone, code) {
  const apiId = String(process.env.SMS_RU_API_ID || "").trim();
  if (!apiId) {
    const error = new Error("SMS.ru is not configured");
    error.statusCode = 503;
    error.publicMessage = "Отправка SMS ещё не настроена. Используйте код из Telegram.";
    throw error;
  }
  const to = String(phone).replace(/\D/g, "");
  const msg = "Код для входа в АвтоМастер Онлайн: " + code + ". Никому его не сообщайте.";
  const url =
    "https://sms.ru/sms/send?api_id=" +
    encodeURIComponent(apiId) +
    "&to=" +
    encodeURIComponent(to) +
    "&msg=" +
    encodeURIComponent(msg) +
    "&json=1";
  const response = await fetch(url, { method: "GET" });
  let data = null;
  try {
    data = await response.json();
  } catch (e) {
    data = null;
  }
  const smsEntry = data && data.sms && data.sms[to];
  const ok =
    response.ok &&
    data &&
    data.status === "OK" &&
    (!smsEntry || smsEntry.status === "OK");
  if (!ok) {
    const error = new Error("SMS.ru send failed");
    error.statusCode = 502;
    error.publicMessage = "Не удалось отправить SMS. Попробуйте Telegram или повторите позже.";
    throw error;
  }
  return data;
}

module.exports = {
  isSmsConfigured,
  sendSmsRu
};

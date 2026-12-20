"use strict";

const { applyCors } = require("./cors");

function clientIp(req) {
  const forwarded = req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"]);
  if (forwarded) return String(forwarded).split(",")[0].trim();
  return (req.socket && req.socket.remoteAddress) || "unknown";
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === "string") {
    try {
      return Promise.resolve(req.body ? JSON.parse(req.body) : {});
    } catch (e) {
      const error = new Error("Invalid JSON");
      error.statusCode = 400;
      error.publicMessage = "Некорректный запрос.";
      return Promise.reject(error);
    }
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (e) {
        const error = new Error("Invalid JSON");
        error.statusCode = 400;
        error.publicMessage = "Некорректный запрос.";
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function publicError(error) {
  const status = error && error.statusCode ? error.statusCode : 500;
  const message =
    (error && error.publicMessage) ||
    (status >= 500
      ? "Сервер временно недоступен. Попробуйте ещё раз."
      : "Не удалось выполнить действие. Проверьте данные и попробуйте снова.");
  return { status, message };
}

function withApi(handler, options) {
  const methods = (options && options.methods) || ["POST"];
  return async function apiHandler(req, res) {
    applyCors(req, res);
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (!methods.includes(req.method)) {
      sendJson(res, 405, { error: "Метод не поддерживается." });
      return;
    }
    try {
      await handler(req, res);
    } catch (error) {
      const mapped = publicError(error);
      if (mapped.status >= 500) {
        console.error("[phone-auth]", error && error.code, error && error.message);
      }
      sendJson(res, mapped.status, { error: mapped.message });
    }
  };
}

function fail(status, publicMessage) {
  const error = new Error(publicMessage);
  error.statusCode = status;
  error.publicMessage = publicMessage;
  return error;
}

module.exports = {
  clientIp,
  sendJson,
  readJsonBody,
  publicError,
  withApi,
  fail
};

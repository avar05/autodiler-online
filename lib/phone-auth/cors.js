"use strict";

const DEFAULT_ORIGINS = [
  "https://avtomaster-online.web.app",
  "https://avtomaster-online.firebaseapp.com",
  "https://avar05.github.io"
];

function extraAllowedOrigins() {
  return String(process.env.ALLOWED_ORIGIN || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function isLocalhostOrigin(origin) {
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    );
  } catch (e) {
    return false;
  }
}

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (DEFAULT_ORIGINS.includes(origin)) return true;
  if (extraAllowedOrigins().includes(origin)) return true;
  return isLocalhostOrigin(origin);
}

function applyCors(req, res) {
  const origin = req.headers && (req.headers.origin || req.headers.Origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Max-Age", "86400");
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  return origin && isAllowedOrigin(origin);
}

module.exports = {
  DEFAULT_ORIGINS,
  isAllowedOrigin,
  isLocalhostOrigin,
  applyCors
};

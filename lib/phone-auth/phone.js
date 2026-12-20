"use strict";

function normalizeRuPhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("8") && digits.length === 11) digits = "7" + digits.slice(1);
  if (digits.length === 10) digits = "7" + digits;
  if (digits.length === 11 && digits.startsWith("7")) return "+" + digits;
  return null;
}

function smsRuDestination(e164Phone) {
  const normalized = normalizeRuPhone(e164Phone);
  return normalized ? normalized.slice(1) : null;
}

module.exports = {
  normalizeRuPhone,
  smsRuDestination
};

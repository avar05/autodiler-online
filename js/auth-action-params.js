const KNOWN_MODES = {
  resetpassword: "resetPassword",
  verifyemail: "verifyEmail",
  recoveremail: "recoverEmail",
  verifyandchangeemail: "verifyAndChangeEmail"
};

const OPERATION_TO_MODE = {
  PASSWORD_RESET: "resetPassword",
  VERIFY_EMAIL: "verifyEmail",
  RECOVER_EMAIL: "recoverEmail",
  VERIFY_AND_CHANGE_EMAIL: "verifyAndChangeEmail"
};

export function normalizeQueryString(raw) {
  let str = String(raw || "").trim();
  if (!str) return "";
  if (str.startsWith("#")) {
    const qIdx = str.indexOf("?");
    str = qIdx >= 0 ? str.slice(qIdx + 1) : str.slice(1);
  }
  if (str.startsWith("?")) str = str.slice(1);

  let prev;
  do {
    prev = str;
    str = str.replace(/(?:&amp;|&#38;|&#x26;)/gi, "&");
  } while (str !== prev);

  return str;
}

export function normalizeMode(rawMode) {
  const key = String(rawMode || "").trim().toLowerCase();
  return KNOWN_MODES[key] || "";
}

export function mapOperationToMode(operation) {
  return OPERATION_TO_MODE[String(operation || "").trim().toUpperCase()] || "";
}

export function sanitizeContinueUrl(rawUrl, allowedOrigin = "https://avtomaster-online.web.app") {
  const val = String(rawUrl || "").trim();
  if (!val) return "/";
  if (val.startsWith("/") && !val.startsWith("//")) return val;
  try {
    const parsed = new URL(val);
    if (parsed.origin === allowedOrigin) {
      return parsed.pathname + parsed.search + parsed.hash;
    }
  } catch {
    return "/";
  }
  return "/";
}

function extractParamsFromString(raw) {
  const normalized = normalizeQueryString(raw);
  const out = {};
  if (!normalized) return out;
  const sp = new URLSearchParams(normalized);
  for (const [rawKey, rawVal] of sp.entries()) {
    const cleanKey = rawKey.replace(/^(?:amp;)+/i, "").trim().toLowerCase();
    if (!cleanKey) continue;
    const val = String(rawVal || "").trim();
    if (val && !(cleanKey in out)) {
      out[cleanKey] = val;
    }
  }
  return out;
}

export function parseAuthActionParams(search, hash = "", allowedOrigin = "https://avtomaster-online.web.app") {
  const fromSearch = extractParamsFromString(search);
  const fromHash = extractParamsFromString(hash);
  const merged = { ...fromHash, ...fromSearch };

  const rawMode = merged.mode || "";
  const mode = normalizeMode(rawMode);
  const oobCode = merged.oobcode || "";
  const apiKey = merged.apikey || "";
  const lang = merged.lang || "ru";
  const continueUrl = sanitizeContinueUrl(merged.continueurl || "", allowedOrigin);

  return { mode, rawMode, oobCode, apiKey, lang, continueUrl };
}

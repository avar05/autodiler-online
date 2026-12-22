"use strict";

const { normalizeRuPhone } = require("../phone-auth/phone");

const MSK_OFFSET_SEC = 3 * 3600;
const SLOT_MIN_MINUTES = 8 * 60;
const SLOT_MAX_MINUTES = 19 * 60;

const BOOKING_INTENT_RE = /(?:^|[^а-яёa-z])(записал(?:а|и|ся|ась|ись)?|записан(?:а|ы)?|запись|записываю|приедет|подъедет|заедет|назначил(?:а|и)?|поставил(?:а|и)?|договорились|жд[её]м|пригонит|привез[её]т|привезут|будет\s+(?:в|к|на|утром|дн[её]м|вечером|сегодня|завтра|послезавтра))(?=$|[^а-яёa-z])/i;

const CONFIRMED_BOOKING_RE = /(?:^|[^а-яёa-z])(записал(?:а|и|ся|ась|ись)?|записан(?:а|ы)?|назначил(?:а|и)?|поставил(?:а|и)?|договорились)(?=$|[^а-яёa-z])/i;

const MONTH_MAP = [
  { re: /^янв/i, month: 1 },
  { re: /^фев/i, month: 2 },
  { re: /^мар/i, month: 3 },
  { re: /^апр/i, month: 4 },
  { re: /^ма[яйе]/i, month: 5 },
  { re: /^июн/i, month: 6 },
  { re: /^июл/i, month: 7 },
  { re: /^авг/i, month: 8 },
  { re: /^сен/i, month: 9 },
  { re: /^окт/i, month: 10 },
  { re: /^ноя/i, month: 11 },
  { re: /^дек/i, month: 12 }
];

const WEEKDAY_MAP = [
  { re: /^(?:понедельник|пн)$/i, dow: 1 },
  { re: /^(?:вторник|вт)$/i, dow: 2 },
  { re: /^(?:сред[ауы]|ср)$/i, dow: 3 },
  { re: /^(?:четверг|чт)$/i, dow: 4 },
  { re: /^(?:пятниц[ауы]|пт)$/i, dow: 5 },
  { re: /^(?:суббот[ауы]|сб)$/i, dow: 6 },
  { re: /^(?:воскресень[ея]|вс)$/i, dow: 0 }
];

const CAR_MAKES = [
  ["Land Rover", ["land\\s*rover", "range\\s*rover", "ленд\\s*ровер", "рэндж\\s*ровер", "рендж\\s*ровер"]],
  ["Mercedes-Benz", ["mercedes(?:[\\s-]+benz)?", "мерседес(?:[\\s-]+бенц)?", "мерс"]],
  ["Volkswagen", ["volkswagen", "фольксваген", "фольцваген", "фольц", "vw"]],
  ["Toyota", ["toyota", "тойота", "тайота"]],
  ["BMW", ["bmw", "бмв"]],
  ["Audi", ["audi", "ауди"]],
  ["Skoda", ["skoda", "шкода"]],
  ["Kia", ["kia", "киа", "кия"]],
  ["Hyundai", ["hyundai", "хендай", "хёндай", "хундай", "хендэ"]],
  ["Nissan", ["nissan", "ниссан", "нисан"]],
  ["Ford", ["ford", "форд"]],
  ["Mazda", ["mazda", "мазда"]],
  ["Lexus", ["lexus", "лексус"]],
  ["Infiniti", ["infiniti", "инфинити", "infinity"]],
  ["Volvo", ["volvo", "вольво"]],
  ["Porsche", ["porsche", "порше", "порш"]],
  ["Chevrolet", ["chevrolet", "шевроле", "шевролет"]],
  ["Opel", ["opel", "опель"]],
  ["Renault", ["renault", "рено"]],
  ["Peugeot", ["peugeot", "пежо"]],
  ["Citroen", ["citroen", "ситроен"]],
  ["Mitsubishi", ["mitsubishi", "митсубиси", "мицубиси", "митсубиши"]],
  ["Subaru", ["subaru", "субару"]],
  ["Honda", ["honda", "хонда"]],
  ["Suzuki", ["suzuki", "сузуки"]],
  ["Chery", ["chery", "чери", "черри"]],
  ["Haval", ["haval", "хавал", "хавейл"]],
  ["Geely", ["geely", "джили", "гили"]],
  ["Changan", ["changan", "чанган"]],
  ["Omoda", ["omoda", "омода"]],
  ["Exeed", ["exeed", "эксид"]],
  ["Jaecoo", ["jaecoo", "джейку"]],
  ["Jetour", ["jetour", "джетур"]],
  ["Lada", ["lada", "лада", "ваз"]],
  ["GAZ", ["газ", "газель"]],
  ["UAZ", ["uaz", "уаз"]],
  ["Mini", ["mini", "мини"]],
  ["Jaguar", ["jaguar", "ягуар"]],
  ["Cadillac", ["cadillac", "кадиллак"]],
  ["Jeep", ["jeep", "джип"]],
  ["Dodge", ["dodge", "додж"]],
  ["Chrysler", ["chrysler", "крайслер"]],
  ["Genesis", ["genesis", "генезис"]],
  ["SsangYong", ["ssang\\s*yong", "санг\\s*йонг", "ссанг\\s*йонг"]],
  ["LiXiang", ["li\\s*xiang", "лисян"]],
  ["Zeekr", ["zeekr", "зикр"]],
  ["Tesla", ["tesla", "тесла"]]
];

const MODEL_STOP_WORDS = new Set([
  "на", "в", "к", "с", "по", "от", "до", "для", "при", "у", "и", "или", "г", "год", "года",
  "который", "которая", "которое", "которые", "ремонт", "диагностика", "диагностику",
  "записал", "записала", "записали", "записан", "записана", "запись", "приедет", "подъедет",
  "заедет", "назначил", "поставил", "договорились", "будет", "ждем", "ждём",
  "сегодня", "завтра", "послезавтра", "утром", "днем", "днём", "вечером",
  "пн", "вт", "ср", "чт", "пт", "сб", "вс",
  "понедельник", "вторник", "среда", "среду", "четверг", "пятница", "пятницу", "суббота", "субботу", "воскресенье",
  "акпп", "мкпп", "ркпп", "дсг", "dsg", "cvt", "dct", "вариатор", "робот", "коробка", "кпп",
  "ремонт", "диагностика", "диагностику", "замена", "масла", "масло", "пинается", "буксует", "толчки", "ошибка",
  "клиент", "телефон", "тел", "номер", "имя", "госномер", "проблема", "причина", "комментарий"
]);

const TRANSMISSION_RE = /(?:^|[^а-яёa-z0-9])((?:DQ|DL)\s*\d{3}|0(?:AM|2E|B5|9G|9M|D9|CW|CK|CJ)|(?:6T|6F|6R|8HP|6HP|9HP|5HP)\s*\d{2,3}[A-Z]?|722\.\d|725\.0|JF0\d{2}E?|RE0F\d{2}[A-Z]?|U(?:660|760|140|150|240|250)E?|A(?:750|760|960|B60|W55|6MF1|6GF1|6LF2)|TF-?80(?:SC)?|DP0|AL4|PowerShift|DSG\s*\d?|ДСГ\s*\d?|CVT|DCT|АКПП|РКПП|МКПП|Вариатор|Робот)(?=$|[^а-яёa-z0-9])/i;

const PLATE_RE = /(?:^|[^а-яёa-z0-9])([АВЕКМНОРСТУХABEKMHOPCTYX]\s*\d{3}\s*[АВЕКМНОРСТУХABEKMHOPCTYX]{2}\s*\d{2,3})(?=$|[^а-яёa-z0-9])/i;

const PHONE_CANDIDATE_RE = /(?:\+7|(?<!\d)[78])[\s\-()]*\d{3}[\s\-()]*\d{3}[\s\-()]*\d{2}[\s\-()]*\d{2}(?!\d)/g;

function pad2(n) {
  return String(n).padStart(2, "0");
}

function mskPartsFromUnix(unixSec) {
  const sec = Number.isFinite(Number(unixSec)) ? Number(unixSec) : Math.floor(Date.now() / 1000);
  const d = new Date((sec + MSK_OFFSET_SEC) * 1000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    dow: d.getUTCDay()
  };
}

function formatIsoDate(year, month, day) {
  return year + "-" + pad2(month) + "-" + pad2(day);
}

function addDaysMsk(year, month, day, delta) {
  const d = new Date(Date.UTC(year, month - 1, day + delta));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate()
  };
}

function isValidCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() + 1 === month && d.getUTCDate() === day;
}

function maskPhones(text) {
  return String(text || "").replace(PHONE_CANDIDATE_RE, (m) => " ".repeat(m.length));
}

function maskSpan(text, index, length) {
  return text.slice(0, index) + " ".repeat(length) + text.slice(index + length);
}

function parseDateFromText(rawText, nowMsk) {
  const text = maskPhones(rawText);

  let m = /(?:^|[^а-яёa-z])(послезавтра)(?=$|[^а-яёa-z])/i.exec(text);
  if (m) {
    const target = addDaysMsk(nowMsk.year, nowMsk.month, nowMsk.day, 2);
    const start = m.index + m[0].toLowerCase().indexOf(m[1].toLowerCase());
    return {
      date: formatIsoDate(target.year, target.month, target.day),
      maskedText: maskSpan(text, start, m[1].length)
    };
  }

  m = /(?:^|[^а-яёa-z])(завтра)(?=$|[^а-яёa-z])/i.exec(text);
  if (m) {
    const target = addDaysMsk(nowMsk.year, nowMsk.month, nowMsk.day, 1);
    const start = m.index + m[0].toLowerCase().indexOf(m[1].toLowerCase());
    return {
      date: formatIsoDate(target.year, target.month, target.day),
      maskedText: maskSpan(text, start, m[1].length)
    };
  }

  m = /(?:^|[^а-яёa-z])(сегодня)(?=$|[^а-яёa-z])/i.exec(text);
  if (m) {
    const start = m.index + m[0].toLowerCase().indexOf(m[1].toLowerCase());
    return {
      date: formatIsoDate(nowMsk.year, nowMsk.month, nowMsk.day),
      maskedText: maskSpan(text, start, m[1].length)
    };
  }

  // Named month: "24 декабря", "5 янв 2027"
  const monthRe = /(?:^|[^а-яёa-z0-9])(\d{1,2})\s+(янв(?:ар[яеь])?|фев(?:рал[яеь])?|мар(?:т[ае]?)?|апр(?:ел[яеь])?|ма[яйе]|июн(?:[яеь])?|июл(?:[яеь])?|авг(?:уст[ае]?)?|сен(?:тябр[яеь])?|окт(?:ябр[яеь])?|ноя(?:бр[яеь])?|дек(?:абр[яеь])?)(?:\s+(\d{4}))?(?=$|[^а-яёa-z0-9])/i;
  m = monthRe.exec(text);
  if (m) {
    const day = Number(m[1]);
    const monthEntry = MONTH_MAP.find((item) => item.re.test(m[2]));
    if (monthEntry) {
      let year = m[3] ? Number(m[3]) : nowMsk.year;
      if (!m[3]) {
        const candidateUtc = Date.UTC(year, monthEntry.month - 1, day);
        const nowUtc = Date.UTC(nowMsk.year, nowMsk.month - 1, nowMsk.day);
        if (candidateUtc < nowUtc - 14 * 86400 * 1000) {
          year += 1;
        }
      }
      if (isValidCalendarDate(year, monthEntry.month, day)) {
        const tokenStart = m.index + m[0].indexOf(m[1]);
        const tokenLen = m[0].length - (tokenStart - m.index);
        return {
          date: formatIsoDate(year, monthEntry.month, day),
          maskedText: maskSpan(text, tokenStart, tokenLen)
        };
      }
    }
  }

  // Numeric date: "24.12", "24.12.2026", "24/12"
  const numDateRe = /(?<!\d)(\d{1,2})([./])(\d{1,2})(?:\2(\d{2,4}))?(?!\d)/g;
  while ((m = numDateRe.exec(text)) !== null) {
    const day = Number(m[1]);
    const sep = m[2];
    const month = Number(m[3]);
    const rawYear = m[4];
    if (day < 1 || day > 31 || month < 1 || month > 12) continue;

    // Avoid treating "в 10.05" or "к 10.05" as a calendar date when there is no year
    if (sep === "." && !rawYear) {
      const before = text.slice(Math.max(0, m.index - 4), m.index);
      if (/(?:^|\s)[вк]\s+$/i.test(before)) continue;
    }

    let year = nowMsk.year;
    if (rawYear) {
      year = rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear);
    } else {
      const candidateUtc = Date.UTC(year, month - 1, day);
      const nowUtc = Date.UTC(nowMsk.year, nowMsk.month - 1, nowMsk.day);
      if (candidateUtc < nowUtc - 14 * 86400 * 1000) {
        year += 1;
      }
    }
    if (!isValidCalendarDate(year, month, day)) continue;
    return {
      date: formatIsoDate(year, month, day),
      maskedText: maskSpan(text, m.index, m[0].length)
    };
  }

  // Weekday: "в четверг", "на пт", "суббота"
  const weekdayRe = /(?:^|[^а-яёa-z])(?:(?:в|во|на)\s+)?(понедельник|пн|вторник|вт|сред[ауы]|ср|четверг|чт|пятниц[ауы]|пт|суббот[ауы]|сб|воскресень[ея]|вс)(?=$|[^а-яёa-z])/i;
  m = weekdayRe.exec(text);
  if (m) {
    const entry = WEEKDAY_MAP.find((item) => item.re.test(m[1]));
    if (entry) {
      let delta = (entry.dow - nowMsk.dow + 7) % 7;
      if (delta === 0) delta = 7;
      const target = addDaysMsk(nowMsk.year, nowMsk.month, nowMsk.day, delta);
      const start = m.index + m[0].toLowerCase().indexOf(m[1].toLowerCase());
      return {
        date: formatIsoDate(target.year, target.month, target.day),
        maskedText: maskSpan(text, start, m[1].length)
      };
    }
  }

  return null;
}

function snapTimeToSlot(hour, minute) {
  const totalMin = hour * 60 + minute;
  const clamped = Math.max(SLOT_MIN_MINUTES, Math.min(SLOT_MAX_MINUTES, totalMin));
  const snapped = Math.floor((clamped + 14) / 30) * 30;
  return pad2(Math.floor(snapped / 60)) + ":" + pad2(snapped % 60);
}

function parseTimeFromText(maskedText) {
  const text = String(maskedText || "");

  // 1. Explicit HH:MM, HH-MM, HH.MM
  const hmRe = /(?:^|[^а-яёa-z0-9])(?:(в|к|на|с|до)\s+)?(\d{1,2})([:.-])(\d{2})(?:\s*(утра|дня|вечера))?(?=$|[^а-яёa-z0-9])/gi;
  let m;
  while ((m = hmRe.exec(text)) !== null) {
    const prep = (m[1] || "").toLowerCase();
    let hour = Number(m[2]);
    const sep = m[3];
    const minute = Number(m[4]);
    const period = (m[5] || "").toLowerCase();

    if (hour > 23 || minute > 59) continue;
    if (sep !== ":" && !prep && !(minute === 0 || minute === 15 || minute === 30 || minute === 45)) {
      continue;
    }
    if ((period === "дня" || period === "вечера") && hour >= 1 && hour <= 8) {
      hour += 12;
    }
    if (hour < 6 || hour > 23) continue;
    const rawTime = pad2(hour) + ":" + pad2(minute);
    const slotTime = snapTimeToSlot(hour, minute);
    return { hour, minute, rawTime, slotTime, exact: true };
  }

  // 2. Bare hour with preposition: "в 11", "к 10", "на 14", "в 3 дня", "к 6 вечера"
  const prepHourRe = /(?:^|[^а-яёa-z0-9])(в|к|на)\s+(\d{1,2})(?:\s*(ч\.?|час(?:а|ов)?))?(?:\s*(утра|дня|вечера))?(?=$|[^а-яёa-z0-9])/gi;
  while ((m = prepHourRe.exec(text)) !== null) {
    const prep = m[1].toLowerCase();
    let hour = Number(m[2]);
    const hasHourWord = Boolean(m[3]);
    const period = (m[4] || "").toLowerCase();

    // Guard against duration phrases like "на 2 дня"
    if (prep === "на" && period === "дня" && !hasHourWord && hour <= 7) continue;

    if ((period === "дня" || period === "вечера") && hour >= 1 && hour <= 8) {
      hour += 12;
    }
    if (hour < 7 || hour > 22) continue;
    const rawTime = pad2(hour) + ":00";
    const slotTime = snapTimeToSlot(hour, 0);
    return { hour, minute: 0, rawTime, slotTime, exact: true };
  }

  // 3. Hour with "ч" / "часов": "15ч", "11 часов"
  const hourWordRe = /(?:^|[^а-яёa-z0-9])(\d{1,2})\s*(?:ч\.|час(?:а|ов)?)(?:\s*(утра|дня|вечера))?(?=$|[^а-яёa-z0-9])/i;
  m = hourWordRe.exec(text);
  if (m) {
    let hour = Number(m[1]);
    const period = (m[2] || "").toLowerCase();
    if ((period === "дня" || period === "вечера") && hour >= 1 && hour <= 8) {
      hour += 12;
    }
    if (hour >= 7 && hour <= 22) {
      const rawTime = pad2(hour) + ":00";
      const slotTime = snapTimeToSlot(hour, 0);
      return { hour, minute: 0, rawTime, slotTime, exact: true };
    }
  }

  // 4. Time-of-day words
  if (/(?:^|[^а-яёa-z])(?:с\s+утра|утром)(?=$|[^а-яёa-z])/i.test(text)) {
    return { hour: 10, minute: 0, rawTime: "10:00", slotTime: "10:00", exact: false };
  }
  if (/(?:^|[^а-яёa-z])(?:в|во)\s+перв(?:ой|ую)\s+половин[еуы](?:\s+дня)?(?=$|[^а-яёa-z])/i.test(text)) {
    return { hour: 10, minute: 0, rawTime: "10:00", slotTime: "10:00", exact: false };
  }
  if (
    /(?:^|[^а-яёa-z])(?:(?:в|во)\s+втор(?:ой|ую)\s+половин[еуы](?:\s+дня)?|после\s+обеда)(?=$|[^а-яёa-z])/i.test(text)
  ) {
    return { hour: 14, minute: 0, rawTime: "14:00", slotTime: "14:00", exact: false };
  }
  if (/(?:^|[^а-яёa-z])(?:дн[её]м|в\s+обед)(?=$|[^а-яёa-z])/i.test(text)) {
    return { hour: 14, minute: 0, rawTime: "14:00", slotTime: "14:00", exact: false };
  }
  if (/(?:^|[^а-яёa-z])вечером(?=$|[^а-яёa-z])/i.test(text)) {
    return { hour: 17, minute: 0, rawTime: "17:00", slotTime: "17:00", exact: false };
  }

  return null;
}

function extractPhone(text) {
  const matches = String(text || "").match(PHONE_CANDIDATE_RE);
  if (!matches) return "";
  for (const candidate of matches) {
    const normalized = normalizeRuPhone(candidate);
    if (normalized) return normalized;
  }
  return "";
}

function extractPlate(text) {
  const m = PLATE_RE.exec(String(text || ""));
  if (!m) return "";
  return m[1].replace(/\s+/g, "").toUpperCase();
}

function extractTransmission(text) {
  const m = TRANSMISSION_RE.exec(String(text || ""));
  if (!m) return "";
  return m[1].replace(/\s+/g, "").trim();
}

function extractLabeledField(text, labelPattern) {
  const re = new RegExp("(?:^|[\\r\\n])\\s*(?:" + labelPattern + ")\\s*[:\\-]\\s*([^\\r\\n]+)", "i");
  const m = re.exec(String(text || ""));
  return m ? m[1].trim() : "";
}

function cleanClientName(raw) {
  let s = String(raw || "")
    .replace(PHONE_CANDIDATE_RE, "")
    .replace(/[.,;]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > 80) s = s.slice(0, 80).trim();
  return s;
}

function extractCar(combinedText, replyText, msgText) {
  const carPlate = extractPlate(combinedText);
  const carTransmission = extractTransmission(combinedText);

  let carMake = "";
  let carModel = "";

  // Check explicit labeled car line first
  const labeledCar =
    extractLabeledField(replyText, "авто(?:мобиль)?|машина|марка\\s*(?:и\\s*модель)?|тс") ||
    extractLabeledField(msgText, "авто(?:мобиль)?|машина|марка\\s*(?:и\\s*модель)?|тс");

  const searchSources = labeledCar ? [labeledCar, combinedText] : [combinedText];

  for (const source of searchSources) {
    for (const [canonicalMake, aliases] of CAR_MAKES) {
      const re = new RegExp(
        "(?:^|[^а-яёa-z0-9])(" + aliases.join("|") + ")(?=$|[^а-яёa-z0-9]|[a-z]{1,2}\\d)",
        "i"
      );
      const m = re.exec(source);
      if (!m) continue;

      carMake = canonicalMake;
      const after = source.slice(m.index + m[0].length);
      const tokens = [];
      const tokenRe = /^\s*([A-Za-zА-Яа-яЁё0-9][A-Za-zА-Яа-яЁё0-9-]{0,18})/;
      let rest = after;
      while (tokens.length < 2) {
        const tm = tokenRe.exec(rest);
        if (!tm) break;
        const tok = tm[1];
        const lower = tok.toLowerCase();
        if (MODEL_STOP_WORDS.has(lower)) break;
        if (/^(?:19|20)\d{2}$/.test(tok)) break; // year
        if (/^\+?\d{6,}$/.test(tok)) break; // phone digits
        if (carPlate && tok.toUpperCase() === carPlate) break;
        if (carTransmission && tok.toUpperCase() === carTransmission.toUpperCase()) break;
        if (PLATE_RE.test(tok) || TRANSMISSION_RE.test(tok)) break;
        // Stop on punctuation break before this token (newline, comma, etc.)
        const gap = rest.slice(0, tm.index);
        if (/[\r\n,.;:!?()]/.test(gap)) break;
        tokens.push(tok);
        rest = rest.slice(tm.index + tm[0].length);
      }
      if (tokens.length) {
        carModel = tokens.join(" ");
      }
      break;
    }
    if (carMake) break;
  }

  // If labeled car exists but didn't match known make dictionary, use it as carMake/carModel fallback
  if (!carMake && labeledCar) {
    const cleaned = labeledCar
      .replace(PHONE_CANDIDATE_RE, "")
      .replace(PLATE_RE, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
    if (cleaned) {
      const parts = cleaned.split(" ");
      carMake = parts[0] || "";
      carModel = parts.slice(1, 3).join(" ");
    }
  }

  const carLabel = [carMake, carModel, carPlate, carTransmission].filter(Boolean).join(" ");
  return { carMake, carModel, carPlate, carTransmission, carLabel };
}

function formatMasterName(from) {
  if (!from || typeof from !== "object") return "";
  const full = [from.first_name, from.last_name].filter(Boolean).join(" ").trim();
  if (full) return full.slice(0, 80);
  if (from.username) return "@" + String(from.username).replace(/^@/, "").slice(0, 60);
  return "";
}

function buildComment(msgText, replyText, parsedTime) {
  const parts = [];
  if (parsedTime && parsedTime.exact && parsedTime.rawTime !== parsedTime.slotTime) {
    parts.push("Точное время: " + parsedTime.rawTime);
  }
  const cleanMsg = String(msgText || "").replace(/\s+/g, " ").trim();
  if (cleanMsg) parts.push(cleanMsg);
  if (replyText) {
    const cleanReply = String(replyText).replace(/\s+/g, " ").trim();
    if (cleanReply) parts.push("Заявка: " + cleanReply);
  }
  const joined = parts.join(" | ");
  if (joined.length <= 500) return joined;
  return joined.slice(0, 497).trimEnd() + "...";
}

function parseBookingMessage(message) {
  if (!message || typeof message !== "object") return null;

  const msgText = String(message.text || message.caption || "").trim();
  if (!msgText || msgText.startsWith("/")) return null;

  const replyMsg = message.reply_to_message;
  const replyText = replyMsg ? String(replyMsg.text || replyMsg.caption || "").trim() : "";

  const nowMsk = mskPartsFromUnix(message.date);
  const hasBookingKeyword = BOOKING_INTENT_RE.test(msgText);
  const hasConfirmedKeyword = CONFIRMED_BOOKING_RE.test(msgText);

  // Ignore questions unless explicitly confirming a booking
  if (/\?\s*$/.test(msgText) && !hasConfirmedKeyword) {
    return null;
  }

  const parsedDate = parseDateFromText(msgText, nowMsk);
  const textForTime = parsedDate ? parsedDate.maskedText : maskPhones(msgText);
  const parsedTime = parseTimeFromText(textForTime);

  // Booking trigger rules:
  // 1) Explicit booking keyword + time (date defaults to today or tomorrow if passed)
  // 2) Reply to a lead message with BOTH explicit date AND time
  if (!parsedTime) return null;
  if (!hasBookingKeyword && !(replyText && parsedDate)) {
    return null;
  }

  let finalDate = parsedDate ? parsedDate.date : "";
  if (!finalDate) {
    const msgMinutes = nowMsk.hour * 60 + nowMsk.minute;
    const targetMinutes = parsedTime.hour * 60 + parsedTime.minute;
    const dayOffset = targetMinutes <= msgMinutes ? 1 : 0;
    const target = addDaysMsk(nowMsk.year, nowMsk.month, nowMsk.day, dayOffset);
    finalDate = formatIsoDate(target.year, target.month, target.day);
  }

  // Prefer lead text first for client/car/phone, supplemented by master's message
  const combinedText = replyText ? replyText + "\n" + msgText : msgText;
  const phone = extractPhone(replyText) || extractPhone(msgText);
  const car = extractCar(combinedText, replyText, msgText);

  const labeledClient =
    cleanClientName(extractLabeledField(replyText, "имя|клиент|фио|заказчик|контакт")) ||
    cleanClientName(extractLabeledField(msgText, "имя|клиент|фио|заказчик"));

  const carTitle = [car.carMake, car.carModel].filter(Boolean).join(" ").trim();
  const clientName =
    labeledClient ||
    carTitle ||
    (phone ? "Клиент " + phone : "Клиент из Telegram");

  const master = formatMasterName(message.from);
  const comment = buildComment(msgText, replyText, parsedTime);

  return {
    date: finalDate,
    time: parsedTime.slotTime,
    rawTime: parsedTime.rawTime,
    clientName,
    phone,
    carMake: car.carMake,
    carModel: car.carModel,
    carPlate: car.carPlate,
    carTransmission: car.carTransmission,
    carLabel: car.carLabel,
    master,
    comment
  };
}

module.exports = {
  parseBookingMessage,
  parseDateFromText,
  parseTimeFromText,
  snapTimeToSlot,
  mskPartsFromUnix,
  extractPhone,
  extractPlate,
  extractTransmission
};

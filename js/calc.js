(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AmoCalc = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const ORDER_STATUSES = ["Черновик", "Калькуляция", "Новый", "В работе", "Ожидание запчастей", "Готов", "Выполнен", "Выдан", "Проведен", "Закрыт", "Отменён"];
  const ENTERPRISES = ["ИП Исаев Магомед Исаевич", "Akpp-one"];
  const WARRANTY_SOON_DAYS = 30;

  const WARRANTY_PRESETS = [
    { code: "none", label: "Без гарантии", shortLabel: "Без гарантии", textPhrase: "Без гарантии", enabled: false },
    { code: "14d", label: "14 дней", shortLabel: "14 дн", textPhrase: "Гарантия 14 ДНЕЙ", days: 14, enabled: true },
    { code: "1m", label: "1 месяц", shortLabel: "1 мес", textPhrase: "Гарантия 1 МЕС", months: 1, enabled: true },
    { code: "2m", label: "2 месяца", shortLabel: "2 мес", textPhrase: "Гарантия 2 МЕС", months: 2, enabled: true },
    { code: "3m", label: "3 месяца", shortLabel: "3 мес", textPhrase: "Гарантия 3 МЕС", months: 3, enabled: true },
    { code: "6m", label: "6 месяцев", shortLabel: "6 мес", textPhrase: "Гарантия 6 МЕС", months: 6, enabled: true },
    { code: "12m", label: "12 месяцев (1 год)", shortLabel: "12 мес", textPhrase: "Гарантия 12 МЕС", months: 12, enabled: true },
    { code: "24m", label: "24 месяца (2 года)", shortLabel: "24 мес", textPhrase: "Гарантия 24 МЕС", months: 24, enabled: true },
    { code: "custom", label: "Свой срок", shortLabel: "Свой срок", textPhrase: "", enabled: true }
  ];

  const WARRANTY_MILEAGE_PRESETS = [0, 1000, 5000, 10000, 20000, 30000, 50000];
  const EXPENSE_CATEGORIES = ["Запчасти", "Работы", "Зарплата мастера", "Расходники", "Подряд / Токарка", "Доставка / Эвакуатор", "Прочее"];

  function num(value) {
    if (value == null || value === "") return 0;
    if (typeof value === "number") return Number.isFinite(value) ? value : 0;
    const normalized = String(value).replace(/\s/g, "").replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function money(value) {
    return Math.round(num(value) * 100) / 100;
  }

  function lineTotal(qty, price, discount) {
    const q = num(qty);
    const p = num(price);
    const d = Math.min(100, Math.max(0, num(discount)));
    return money(q * p * (1 - d / 100));
  }

  function lineDiscountAmount(qty, price, discount) {
    const q = num(qty);
    const p = num(price);
    const d = Math.min(100, Math.max(0, num(discount)));
    return money(q * p * (d / 100));
  }

  function sumLines(lines) {
    return money((lines || []).reduce((sum, line) => {
      const total = line && line.total != null && line.total !== ""
        ? num(line.total)
        : lineTotal(line && line.qty, line && line.price, line && line.discount);
      return sum + total;
    }, 0));
  }

  function sumDiscount(lines) {
    return money((lines || []).reduce((sum, line) => {
      return sum + lineDiscountAmount(line && line.qty, line && line.price, line && line.discount);
    }, 0));
  }

  function partsCost(lines) {
    return money((lines || []).reduce((sum, line) => {
      if (!line || line.kind === "client") return sum;
      return sum + num(line.qty) * num(line.purchasePrice);
    }, 0));
  }

  function expensesTotal(expenses) {
    return money((expenses || []).reduce((sum, item) => {
      if (!item) return sum;
      return sum + num(item.amount);
    }, 0));
  }

  function orderTotals(order, payments) {
    const works = (order && order.works) || [];
    const parts = (order && order.parts) || [];
    const expenses = (order && order.expenses) || [];
    const worksSum = sumLines(works);
    const partsSum = sumLines(parts);
    const discountWorks = sumDiscount(works);
    const discountParts = sumDiscount(parts);
    const total = money(worksSum + partsSum);
    const paidFromDocs = money((payments || []).reduce((sum, payment) => {
      if (!payment) return sum;
      if (payment.internalExpense || payment.category === "Расход по ЗН") return sum;
      if (payment.type === "expense" || payment.kind === "rko") return sum - num(payment.amount);
      return sum + num(payment.amount);
    }, 0));
    const paid = payments ? paidFromDocs : money(order && order.paid);
    const balance = money(total - paid);
    const cost = partsCost(parts);
    const expensesSum = expensesTotal(expenses);
    const profit = money(total - cost - expensesSum);
    return {
      worksSum,
      partsSum,
      discountWorks,
      discountParts,
      discountTotal: money(discountWorks + discountParts),
      total,
      paid,
      balance,
      cost,
      expensesTotal: expensesSum,
      profit,
      hasDebt: balance > 0.009
    };
  }

  function parseDate(value) {
    if (!value && value !== 0) return null;
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
    if (typeof value === "number" && Number.isFinite(value)) {
      if (value > 20000 && value < 80000) {
        const utc = Date.UTC(1899, 11, 30) + Math.round(value * 86400000);
        return new Date(utc);
      }
      const fromMs = new Date(value);
      return Number.isNaN(fromMs.getTime()) ? null : fromMs;
    }
    const raw = String(value).trim();
    if (!raw) return null;
    const dmy = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if (dmy) {
      const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
      const date = new Date(year, Number(dmy[2]) - 1, Number(dmy[1]), Number(dmy[4] || 0), Number(dmy[5] || 0));
      return Number.isNaN(date.getTime()) ? null : date;
    }
    const iso = new Date(raw);
    return Number.isNaN(iso.getTime()) ? null : iso;
  }

  function toIsoDate(value) {
    const date = parseDate(value);
    if (!date) return "";
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function addMonths(value, months) {
    const date = parseDate(value);
    if (!date) return "";
    const next = new Date(date.getTime());
    const day = next.getDate();
    next.setMonth(next.getMonth() + Number(months || 0));
    if (next.getDate() < day) next.setDate(0);
    return toIsoDate(next);
  }

  function addDays(value, days) {
    const date = parseDate(value);
    if (!date) return "";
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + Number(days || 0));
    return toIsoDate(next);
  }

  function getWarrantyPreset(code) {
    return WARRANTY_PRESETS.find((item) => item.code === code) || null;
  }

  function monthsToWarrantyPreset(months) {
    const n = num(months);
    if (n <= 0) return "none";
    const found = WARRANTY_PRESETS.find((item) => item.months === n);
    return found ? found.code : "6m";
  }

  function warrantyEndForPreset(startDate, presetCode, fallbackMonths) {
    const start = toIsoDate(startDate);
    if (!start) return "";
    const preset = getWarrantyPreset(presetCode);
    if (!preset) return addMonths(start, fallbackMonths == null ? 6 : fallbackMonths);
    if (preset.code === "none") return "";
    if (preset.code === "custom") return "";
    if (preset.days) return addDays(start, preset.days);
    if (preset.months) return addMonths(start, preset.months);
    return addMonths(start, fallbackMonths == null ? 6 : fallbackMonths);
  }

  function inferWarrantyPreset(order, defaultPreset) {
    if (!order) return defaultPreset || "6m";
    if (order.warrantyEnabled === false || order.warrantyPreset === "none") return "none";
    if (order.warrantyPreset && getWarrantyPreset(order.warrantyPreset)) return order.warrantyPreset;
    const start = toIsoDate(order.warrantyStart);
    const end = toIsoDate(order.warrantyEnd);
    if (start && end) {
      for (let i = 0; i < WARRANTY_PRESETS.length; i++) {
        const p = WARRANTY_PRESETS[i];
        if (p.code === "none" || p.code === "custom") continue;
        if (warrantyEndForPreset(start, p.code) === end) return p.code;
      }
      return "custom";
    }
    return defaultPreset || "6m";
  }

  function formatWarrantyMileage(km) {
    const n = Math.round(num(km));
    if (n <= 0) return "";
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " км";
  }

  function warrantyTermBadge(order) {
    if (!order || order.warrantyEnabled === false || order.warrantyPreset === "none") return "Без гарантии";
    const presetCode = inferWarrantyPreset(order, "6m");
    const preset = getWarrantyPreset(presetCode);
    let label = preset ? preset.shortLabel : "6 мес";
    if (presetCode === "custom") {
      const start = toIsoDate(order.warrantyStart);
      const end = toIsoDate(order.warrantyEnd);
      if (start && end) {
        const diff = remainingDays(end, start);
        if (diff != null && diff > 0) label = diff + " дн";
      }
    }
    const mileage = formatWarrantyMileage(order.warrantyMileageLimit);
    return mileage ? label + " / " + mileage : label;
  }

  function applyWarrantyTermToText(text, presetCode, mileageLimit) {
    const raw = String(text == null ? "" : text);
    if (!raw) return raw;
    const preset = getWarrantyPreset(presetCode);
    if (!preset || preset.code === "custom") return raw;
    const mileage = formatWarrantyMileage(mileageLimit);
    let phrase = preset.textPhrase || "";
    if (preset.code !== "none" && phrase && mileage) {
      phrase = phrase + " или " + mileage + " пробега";
    }
    if (!phrase) return raw;
    const re = /^(?:Гарантия\s+\d+\s*(?:МЕС(?:ЯЦ(?:А|ЕВ)?)?\.?|ДН(?:Я|ЕЙ)?\.?|ГОД(?:А)?|ЛЕТ)(?:\s*(?:или|\/)\s*[\d\s\u00a0]+км(?:\s+пробега)?)?|Без гарантии)$/gmi;
    if (re.test(raw)) {
      return raw.replace(re, phrase);
    }
    return raw;
  }

  function startOfDay(value) {
    const date = parseDate(value) || new Date();
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function remainingDays(endDate, now) {
    const end = parseDate(endDate);
    if (!end) return null;
    const today = startOfDay(now || new Date());
    const endDay = startOfDay(end);
    return Math.round((endDay.getTime() - today.getTime()) / 86400000);
  }

  function warrantyStatus(endDate, now) {
    const days = remainingDays(endDate, now);
    if (days == null) return { code: "none", label: "Нет гарантии", days: null };
    if (days < 0) return { code: "expired", label: "Истекла", days };
    if (days <= WARRANTY_SOON_DAYS) return { code: "soon", label: "Истекает скоро", days };
    return { code: "active", label: "Активна", days };
  }

  function defaultWarrantyDates(startDate, monthsOrPreset) {
    const start = toIsoDate(startDate) || toIsoDate(new Date());
    if (typeof monthsOrPreset === "string") {
      if (monthsOrPreset === "none") return { warrantyStart: "", warrantyEnd: "" };
      return {
        warrantyStart: start,
        warrantyEnd: warrantyEndForPreset(start, monthsOrPreset, 6)
      };
    }
    return {
      warrantyStart: start,
      warrantyEnd: addMonths(start, monthsOrPreset == null ? 6 : monthsOrPreset)
    };
  }

  function nextOrderNumber(orders) {
    let max = 0;
    (orders || []).forEach((order) => {
      const match = String(order && order.number || "").match(/(\d+)\s*$/);
      if (match) max = Math.max(max, Number(match[1]));
    });
    return "ЗН-" + (max + 1);
  }

  function inDateRange(value, from, to) {
    const date = toIsoDate(value);
    if (!date) return !from && !to;
    if (from && date < from) return false;
    if (to && date > to) return false;
    return true;
  }

  function reportIncludesOrder(order, includeDraftsAndPosted) {
    if (!order) return false;
    if (order.status === "Отменен" || order.status === "Отменён") return false;
    if (includeDraftsAndPosted) return true;
    return ["Проведен", "Проведён", "Выдан", "Готов", "Выполнен", "Закрыт"].includes(order.status);
  }

  function salaryForExecutor(orders, employee, includeDraftsAndPosted) {
    const name = employee && (employee.fullName || employee.shortName || employee.name);
    const percent = num(employee && employee.salaryPercent);
    let worksSum = 0;
    let hours = 0;
    (orders || []).forEach((order) => {
      if (!reportIncludesOrder(order, includeDraftsAndPosted)) return;
      (order.works || []).forEach((work) => {
        const executor = work.executorName || work.executor || "";
        if (name && executor && executor !== name && executor !== employee.shortName) return;
        if (name && !executor) return;
        worksSum += lineTotal(work.qty, work.price, work.discount);
        hours += num(work.qty) * num(work.normHours || 1);
      });
    });
    worksSum = money(worksSum);
    return {
      worksSum,
      hours: money(hours),
      salary: money(worksSum * percent / 100)
    };
  }

  function monthKey(value) {
    const iso = toIsoDate(value);
    return iso ? iso.slice(0, 7) : "";
  }


  function rublesInWords(amount) {
    const val = Math.max(0, money(amount));
    const rub = Math.floor(val);
    const kop = Math.round((val - rub) * 100);
    const unitsM = ["", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];
    const unitsF = ["", "одна", "две", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];
    const teens = ["десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"];
    const tens = ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"];
    const hundreds = ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"];

    function morph(n, f1, f2, f5) {
      const m100 = Math.abs(n) % 100;
      const m10 = m100 % 10;
      if (m100 > 10 && m100 < 20) return f5;
      if (m10 > 1 && m10 < 5) return f2;
      if (m10 === 1) return f1;
      return f5;
    }

    function triad(n, female) {
      const words = [];
      const h = Math.floor(n / 100);
      const t = Math.floor((n % 100) / 10);
      const u = n % 10;
      if (h) words.push(hundreds[h]);
      if (t === 1) {
        words.push(teens[u]);
      } else {
        if (t > 1) words.push(tens[t]);
        if (u) words.push((female ? unitsF : unitsM)[u]);
      }
      return words.join(" ");
    }

    let words = "";
    if (rub === 0) {
      words = "ноль";
    } else {
      const parts = [];
      const millions = Math.floor(rub / 1000000);
      const thousands = Math.floor((rub % 1000000) / 1000);
      const rem = rub % 1000;
      if (millions) parts.push(triad(millions, false) + " " + morph(millions, "миллион", "миллиона", "миллионов"));
      if (thousands) parts.push(triad(thousands, true) + " " + morph(thousands, "тысяча", "тысячи", "тысяч"));
      if (rem) parts.push(triad(rem, false));
      words = parts.join(" ").trim();
    }
    const capitalized = words.charAt(0).toUpperCase() + words.slice(1);
    const rubWord = morph(rub, "рубль", "рубля", "рублей");
    const kopStr = String(kop).padStart(2, "0");
    const kopWord = morph(kop, "копейка", "копейки", "копеек");
    return capitalized + " " + rubWord + " " + kopStr + " " + kopWord;
  }

  function escapeXml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function updXmlFilename(order) {
    const safeOrder = order || {};
    const numClean = String(safeOrder.number || "0").replace(/[^0-9A-Za-zА-Яа-я_-]+/g, "-").replace(/^-+|-+$/g, "") || "0";
    const iso = toIsoDate(safeOrder.closedAt || safeOrder.acceptedAt || new Date()) || toIsoDate(new Date());
    const dateCompact = String(iso || "").replace(/-/g, "");
    return "ON_NSCHFDOPPR_ZN-" + numClean + "_" + dateCompact + ".xml";
  }

  function buildUpdXml(order, enterprise) {
    const safeOrder = order || {};
    const totals = orderTotals(safeOrder);
    const supplier = enterprise || safeOrder.enterprise || "АвтоМастер Онлайн";
    const buyer = safeOrder.clientName || "Частное лицо";
    const isoDate = toIsoDate(safeOrder.closedAt || safeOrder.acceptedAt || new Date()) || toIsoDate(new Date());
    const [yyyy, mm, dd] = isoDate.split("-");
    const ruDate = dd + "." + mm + "." + yyyy;
    const fileId = updXmlFilename(safeOrder).replace(/\.xml$/i, "");

    const items = [];
    (safeOrder.works || []).forEach((w) => {
      const qty = num(w.qty) || 1;
      const sum = lineTotal(w.qty, w.price, w.discount);
      const unitPrice = qty ? money(sum / qty) : money(w.price);
      items.push({ name: w.name || "Услуга / работа", unitCode: "796", unitName: "усл", qty, price: unitPrice, sum });
    });
    (safeOrder.parts || []).forEach((pt) => {
      const qty = num(pt.qty) || 1;
      const sum = lineTotal(pt.qty, pt.price, pt.discount);
      const unitPrice = qty ? money(sum / qty) : money(pt.price);
      const title = [pt.name || "Товар / запчасть", pt.sku ? "(" + pt.sku + ")" : ""].filter(Boolean).join(" ");
      items.push({ name: title, unitCode: "796", unitName: pt.unit || "шт", qty, price: unitPrice, sum });
    });

    const rowsXml = items.map((item, idx) =>
      '      <СведТов НомСтр="' + (idx + 1) + '" НаимТов="' + escapeXml(item.name) + '" ОКЕИ_Тов="' + escapeXml(item.unitCode) + '" НаимЕдИзм="' + escapeXml(item.unitName) + '" КолТов="' + item.qty + '" ЦенаТов="' + item.price.toFixed(2) + '" СтТовБезНДС="' + item.sum.toFixed(2) + '" НалСт="без НДС" СтТовУчНал="' + item.sum.toFixed(2) + '">' +
      '<СумНал><БезНДС>без НДС</БезНДС></СумНал>' +
      '</СведТов>'
    ).join("\n");

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Файл ИдФайл="' + escapeXml(fileId) + '" ВерсФорм="5.03" ВерсПрог="АвтоМастер Онлайн">',
      '  <Документ КНД="1115131" Функция="СЧФДОП" ПоФактХЖ="Документ об отгрузке товаров (выполнении работ), передаче имущественных прав (документ об оказании услуг)" НаимДокОпр="Универсальный передаточный документ" ДатаИнфПр="' + escapeXml(ruDate) + '" ВремИнфПр="12.00.00">',
      '    <СвСчФакт НомерСчФ="' + escapeXml(safeOrder.number || "—") + '" ДатаСчФ="' + escapeXml(ruDate) + '" КодОКВ="643">',
      '      <СвПрод>',
      '        <ИдСв><СвЮЛУч НаимОрг="' + escapeXml(supplier) + '"/></ИдСв>',
      '      </СвПрод>',
      '      <СвПокуп>',
      '        <ИдСв><СвФЛУч ФИО="' + escapeXml(buyer) + '"' + (safeOrder.clientPhone ? ' Тел="' + escapeXml(safeOrder.clientPhone) + '"' : '') + '/></ИдСв>',
      '      </СвПокуп>',
      '      <ДопСвФХЖ1 НаимОКВ="Российский рубль"/>',
      '    </СвСчФакт>',
      '    <ТаблСчФакт>',
      rowsXml || '      <!-- Нет позиций -->',
      '      <ВсегоОпл СтТовБезНДСВсего="' + totals.total.toFixed(2) + '" СтТовУчНалВсего="' + totals.total.toFixed(2) + '">',
      '        <СумНалВсего><БезНДС>без НДС</БезНДС></СумНалВсего>',
      '      </ВсегоОпл>',
      '    </ТаблСчФакт>',
      '    <СвПродПер>',
      '      <СвПер СодОпер="Работы выполнены, услуги оказаны, товары переданы" ДатаПер="' + escapeXml(ruDate) + '">',
      '        <ОснПер НаимОсн="Заказ-наряд" НомОсн="' + escapeXml(safeOrder.number || "—") + '" ДатаОсн="' + escapeXml(ruDate) + '"/>',
      '      </СвПер>',
      '    </СвПродПер>',
      '  </Документ>',
      '</Файл>'
    ].join("\n");
  }

  return {
    ORDER_STATUSES,
    ENTERPRISES,
    WARRANTY_SOON_DAYS,
    WARRANTY_PRESETS,
    WARRANTY_MILEAGE_PRESETS,
    EXPENSE_CATEGORIES,
    num,
    money,
    lineTotal,
    lineDiscountAmount,
    sumLines,
    sumDiscount,
    partsCost,
    expensesTotal,
    orderTotals,
    parseDate,
    toIsoDate,
    addMonths,
    addDays,
    getWarrantyPreset,
    monthsToWarrantyPreset,
    warrantyEndForPreset,
    inferWarrantyPreset,
    formatWarrantyMileage,
    warrantyTermBadge,
    applyWarrantyTermToText,
    remainingDays,
    warrantyStatus,
    defaultWarrantyDates,
    nextOrderNumber,
    inDateRange,
    reportIncludesOrder,
    salaryForExecutor,
    monthKey,
    rublesInWords,
    updXmlFilename,
    buildUpdXml
  };
});

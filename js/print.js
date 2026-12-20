import { escapeHtml, formatDate, formatMoney, carLabel } from "./ui.js?v=20261221-0035";
import { DEFAULT_WARRANTY_TEXT } from "./defaults.js?v=20261221-0035";

const PRELIMINARY_STATUSES = new Set(["Черновик", "Новый", "Калькуляция"]);

const EAN_L = [
  "0001101", "0011001", "0010011", "0111101", "0100011",
  "0110001", "0101111", "0111011", "0110111", "0001011"
];
const EAN_G = [
  "0100111", "0110011", "0011011", "0100001", "0011101",
  "0111001", "0000101", "0010001", "0001001", "0010111"
];
const EAN_R = [
  "1110010", "1100110", "1101100", "1000010", "1011100",
  "1001110", "1010000", "1000100", "1001000", "1110100"
];
const EAN_PARITY = [
  "LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG",
  "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"
];

function getCalc() {
  if (typeof window !== "undefined" && window.AmoCalc) return window.AmoCalc;
  if (typeof globalThis !== "undefined" && globalThis.AmoCalc) return globalThis.AmoCalc;
  return null;
}

function safeNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function formatDocAmount(v) {
  const n = safeNum(v);
  const fixed = Math.abs(n).toFixed(2);
  const parts = fixed.split(".");
  const grouped = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  return (n < 0 ? "-" : "") + grouped + "," + parts[1];
}

export function formatDocQty(v) {
  const n = safeNum(v);
  if (Math.abs(n - Math.round(n)) < 1e-6) return String(Math.round(n));
  return String(Number(n.toFixed(3))).replace(".", ",");
}

export function normalizeEnterprise(entry) {
  if (!entry) return { name: "", inn: "", address: "", phone: "", master: "" };
  if (typeof entry === "string") {
    return { name: entry.trim(), inn: "", address: "", phone: "", master: "" };
  }
  return {
    name: String(entry.name || "").trim(),
    inn: String(entry.inn || "").trim(),
    address: String(entry.address || "").trim(),
    phone: String(entry.phone || "").trim(),
    master: String(entry.master || "").trim()
  };
}

export function resolveEnterprise(order, extras) {
  const list = extras && Array.isArray(extras.enterprises)
    ? extras.enterprises.map(normalizeEnterprise).filter((item) => item.name)
    : [];
  if (extras && extras.enterprise) {
    const direct = normalizeEnterprise(extras.enterprise);
    if (direct.inn || direct.address || direct.master || direct.phone) return direct;
    const matched = list.find((item) => item.name === direct.name);
    if (matched) return matched;
    if (direct.name) return direct;
  }
  if (order && order.enterprise) {
    const fromOrder = normalizeEnterprise(order.enterprise);
    if (fromOrder.inn || fromOrder.address || fromOrder.master || fromOrder.phone) return fromOrder;
    const matched = list.find((item) => item.name === fromOrder.name);
    if (matched) return matched;
    if (fromOrder.name) return fromOrder;
  }
  if (list.length) return list[0];
  return { name: "", inn: "", address: "", phone: "", master: "" };
}

function enterpriseDisplayLine(ent) {
  if (!ent || !ent.name) return "";
  return ent.name + (ent.inn ? ", ИНН " + ent.inn : "");
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function parseToDate(val) {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  if (typeof val === "object" && typeof val.toDate === "function") {
    const d = val.toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === "object" && typeof val.seconds === "number") {
    const d = new Date(val.seconds * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const s = String(val).trim();
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatAcceptedDateTime(order) {
  const safeOrder = order || {};
  const raw = safeOrder.acceptedAt;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    const dateTimeMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})/);
    if (dateTimeMatch) {
      return dateTimeMatch[3] + "." + dateTimeMatch[2] + "." + dateTimeMatch[1] + " " + dateTimeMatch[4] + ":" + dateTimeMatch[5];
    }
    const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
      const dateStr = dateOnlyMatch[3] + "." + dateOnlyMatch[2] + "." + dateOnlyMatch[1];
      const created = parseToDate(safeOrder.createdAt);
      if (
        created &&
        created.getFullYear() === Number(dateOnlyMatch[1]) &&
        created.getMonth() + 1 === Number(dateOnlyMatch[2]) &&
        created.getDate() === Number(dateOnlyMatch[3])
      ) {
        return dateStr + " " + pad2(created.getHours()) + ":" + pad2(created.getMinutes());
      }
      return dateStr;
    }
  }
  const dt = parseToDate(raw) || parseToDate(safeOrder.createdAt);
  if (!dt) return formatDate(raw);
  return (
    pad2(dt.getDate()) + "." + pad2(dt.getMonth() + 1) + "." + dt.getFullYear() +
    " " + pad2(dt.getHours()) + ":" + pad2(dt.getMinutes())
  );
}

export function buildBarcodeDigits(orderNumber) {
  const raw = String(orderNumber || "").trim();
  const digitsOnly = raw.replace(/\D/g, "");
  let tail;
  if (digitsOnly.length > 0) {
    tail = digitsOnly.slice(-5).padStart(5, "0");
  } else {
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = (hash * 31 + raw.charCodeAt(i)) % 100000;
    }
    tail = String(hash).padStart(5, "0");
  }
  const base12 = "2110000" + tail;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(base12[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return base12 + String(check);
}

export function buildBarcodeSvg(orderNumber) {
  const code = buildBarcodeDigits(orderNumber);
  const first = Number(code[0]);
  const parity = EAN_PARITY[first] || EAN_PARITY[0];
  let bits = "101";
  for (let i = 1; i <= 6; i++) {
    const d = Number(code[i]);
    bits += parity[i - 1] === "L" ? EAN_L[d] : EAN_G[d];
  }
  bits += "01010";
  for (let i = 7; i <= 12; i++) {
    const d = Number(code[i]);
    bits += EAN_R[d];
  }
  bits += "101";

  const quietLeft = 10;
  const barTop = 2;
  const shortH = 30;
  const guardH = 34;
  let rects = "";
  let i = 0;
  while (i < bits.length) {
    if (bits[i] === "1") {
      const start = i;
      const isGuard = (start < 3) || (start >= 45 && start < 50) || (start >= 92);
      while (i < bits.length && bits[i] === "1") {
        const curGuard = (i < 3) || (i >= 45 && i < 50) || (i >= 92);
        if (curGuard !== isGuard) break;
        i += 1;
      }
      const w = i - start;
      const h = isGuard ? guardH : shortH;
      rects += '<rect x="' + (quietLeft + start) + '" y="' + barTop + '" width="' + w + '" height="' + h + '" fill="#111"/>';
    } else {
      i += 1;
    }
  }

  const leftGroup = code.slice(1, 7);
  const rightGroup = code.slice(7, 13);
  return (
    '<svg class="wo-barcode-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 115 43" width="132" height="46" shape-rendering="crispEdges" role="img" aria-label="Штрих-код ' + escapeHtml(code) + '">' +
      rects +
      '<text x="4" y="41" font-family="Arial, Helvetica, sans-serif" font-size="8.5" fill="#111">' + escapeHtml(code[0]) + '</text>' +
      '<text x="34" y="41" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="8.5" letter-spacing="0.4" fill="#111">' + escapeHtml(leftGroup) + '</text>' +
      '<text x="80" y="41" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="8.5" letter-spacing="0.4" fill="#111">' + escapeHtml(rightGroup) + '</text>' +
    '</svg>'
  );
}

function buildEnterpriseHeaderHtml(ent, rightHtml) {
  const titleLine = enterpriseDisplayLine(ent);
  const addressLine = (ent && ent.address) || "";
  if (rightHtml) {
    return (
      '<div class="wo-header wo-header-with-right">' +
        '<div class="wo-header-spacer"></div>' +
        '<div class="wo-header-center">' +
          (titleLine ? '<div class="wo-enterprise-name">' + escapeHtml(titleLine) + '</div>' : '') +
          (addressLine ? '<div class="wo-enterprise-addr">' + escapeHtml(addressLine) + '</div>' : '') +
        '</div>' +
        '<div class="wo-header-right">' + rightHtml + '</div>' +
      '</div>'
    );
  }
  return (
    '<div class="wo-header">' +
      '<div class="wo-header-center">' +
        (titleLine ? '<div class="wo-enterprise-name">' + escapeHtml(titleLine) + '</div>' : '') +
        (addressLine ? '<div class="wo-enterprise-addr">' + escapeHtml(addressLine) + '</div>' : '') +
      '</div>' +
    '</div>'
  );
}

function fullCarLine(car) {
  if (!car) return "—";
  const parts = [car.make, car.model].filter(Boolean).join(" ");
  const details = [
    car.year ? car.year + " г." : "",
    car.color || "",
    car.plate ? "гос. № " + car.plate : "",
    car.transmission ? "КПП: " + car.transmission : ""
  ].filter(Boolean);
  const line = [parts, details.join(", ")].filter(Boolean).join(" — ");
  return line || carLabel(car) || "—";
}

function linesTable(rows, columns) {
  if (!rows || !rows.length) return "<p>Нет позиций</p>";
  return (
    '<table class="wo-table"><thead><tr>' + columns.map((col) => "<th>" + escapeHtml(col.label) + "</th>").join("") + "</tr></thead><tbody>" +
    rows.map((row, idx) => "<tr>" + columns.map((col) => "<td>" + escapeHtml(col.value(row, idx)) + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>"
  );
}

function combinedRows(calc, safeOrder) {
  const rows = [];
  (safeOrder.works || []).forEach((w) => {
    rows.push({
      kind: "Работа",
      name: w.name || "Работа",
      unit: "усл.",
      qty: safeNum(w.qty),
      price: safeNum(w.price),
      discount: safeNum(w.discount),
      sum: calc.lineTotal(w.qty, w.price, w.discount),
      executorName: w.executorName || ""
    });
  });
  (safeOrder.parts || []).forEach((pt) => {
    const title = [pt.name || "Товар / запчасть", pt.sku ? "(" + pt.sku + ")" : ""].filter(Boolean).join(" ");
    rows.push({
      kind: "Товар",
      name: title,
      unit: pt.unit || "шт",
      qty: safeNum(pt.qty),
      price: safeNum(pt.price),
      discount: safeNum(pt.discount),
      sum: calc.lineTotal(pt.qty, pt.price, pt.discount),
      executorName: ""
    });
  });
  return rows;
}

function isWarrantyEnabled(safeOrder) {
  return safeOrder.warrantyEnabled !== false && safeOrder.warrantyPreset !== "none";
}

function warrantySummaryHtml(calc, safeOrder, extras) {
  const enabled = isWarrantyEnabled(safeOrder);
  const fallbackText = (extras && extras.warrantyText && String(extras.warrantyText).trim()) || DEFAULT_WARRANTY_TEXT;
  const presetCode = calc.inferWarrantyPreset ? calc.inferWarrantyPreset(safeOrder, "6m") : "6m";
  const preset = calc.getWarrantyPreset ? calc.getWarrantyPreset(presetCode) : null;
  const mileageStr = calc.formatWarrantyMileage ? calc.formatWarrantyMileage(safeOrder.warrantyMileageLimit) : "";

  if (!enabled) {
    const noteText = (safeOrder.warrantyText && String(safeOrder.warrantyText).trim()) || "";
    return (
      "<p><strong>Гарантия:</strong> Без гарантии</p>" +
      (noteText ? "<pre class='print-pre'>" + escapeHtml(noteText) + "</pre>" : "")
    );
  }

  const periodLabel = preset && preset.code !== "custom" ? preset.label : (calc.warrantyTermBadge ? calc.warrantyTermBadge(safeOrder) : "Свой срок");
  const datesStr = (safeOrder.warrantyStart || safeOrder.warrantyEnd)
    ? " (" + formatDate(safeOrder.warrantyStart) + " — " + formatDate(safeOrder.warrantyEnd) + ")"
    : "";
  const baseText = (safeOrder.warrantyText && String(safeOrder.warrantyText).trim())
    || (calc.applyWarrantyTermToText ? calc.applyWarrantyTermToText(fallbackText, presetCode, safeOrder.warrantyMileageLimit) : fallbackText);

  return (
    "<p><strong>Срок гарантии:</strong> " + escapeHtml(periodLabel) + escapeHtml(datesStr) +
    (mileageStr ? " · <strong>Ограничение по пробегу:</strong> " + escapeHtml(mileageStr) : "") + "</p>" +
    "<pre class='print-pre'>" + escapeHtml(baseText) + "</pre>"
  );
}

function buildWorkOrderHtml(calc, safeOrder, totals, ent, extras) {
  const car = safeOrder.car || {};
  const cleanNumber = String(safeOrder.number || "").replace(/^№\s*/, "").trim();
  const isPreliminary = PRELIMINARY_STATUSES.has(String(safeOrder.status || "").trim());
  const titleText = (isPreliminary ? "Предварительный заказ-наряд" : "Заказ-наряд") + (cleanNumber ? " № " + cleanNumber : "");
  const acceptedText = formatAcceptedDateTime(safeOrder);
  const barcodeHtml =
    '<div class="wo-barcode-box">' +
      buildBarcodeSvg(cleanNumber || safeOrder.id || "0") +
      (acceptedText ? '<div class="wo-accepted">Принят: ' + escapeHtml(acceptedText) + '</div>' : '') +
    '</div>';

  const clientContact = [safeOrder.clientAddress, safeOrder.clientPhone].filter(Boolean).join(", ");
  const modelLine = [car.make, car.model].filter(Boolean).join(" ");
  const mileage = safeOrder.mileage || car.mileage || "";
  const payer = safeOrder.payerName || safeOrder.clientName || "";

  const works = Array.isArray(safeOrder.works) ? safeOrder.works : [];
  const parts = Array.isArray(safeOrder.parts) ? safeOrder.parts : [];

  let worksSum = 0;
  const worksRowsHtml = works.map((w, idx) => {
    const qty = safeNum(w.qty);
    const price = safeNum(w.price);
    const lineSum = calc.lineTotal(w.qty, w.price, w.discount);
    worksSum += lineSum;
    const normPrice = safeNum(w.normPrice);
    const normHours = safeNum(w.normHours);
    return (
      '<tr>' +
        '<td class="wo-c-idx">' + (idx + 1) + '</td>' +
        '<td class="wo-c-code">' + escapeHtml(w.code || w.sku || "") + '</td>' +
        '<td class="wo-c-name">' + escapeHtml(w.name || "") + '</td>' +
        '<td class="wo-c-num">' + escapeHtml(formatDocQty(qty)) + '</td>' +
        '<td class="wo-c-num">' + (normPrice > 0 ? escapeHtml(formatDocAmount(normPrice)) : "") + '</td>' +
        '<td class="wo-c-num">' + (normHours > 0 ? escapeHtml(formatDocQty(normHours)) : "") + '</td>' +
        '<td class="wo-c-num">' + escapeHtml(formatDocAmount(price)) + '</td>' +
        '<td class="wo-c-num">' + escapeHtml(formatDocAmount(lineSum)) + '</td>' +
      '</tr>'
    );
  }).join("");

  const worksSectionHtml = (works.length > 0 || parts.length === 0)
    ? (
      '<div class="wo-section-title">Выполненные работы</div>' +
      '<table class="wo-table wo-works-table">' +
        '<thead><tr>' +
          '<th class="wo-w-idx">№</th>' +
          '<th class="wo-w-code">Код работы</th>' +
          '<th class="wo-w-name">Наименование</th>' +
          '<th class="wo-w-qty">Крат</th>' +
          '<th class="wo-w-price">Цена</th>' +
          '<th class="wo-w-time">Врем</th>' +
          '<th class="wo-w-cost">Стоим.</th>' +
          '<th class="wo-w-sum">Сумма</th>' +
        '</tr></thead>' +
        '<tbody>' +
          worksRowsHtml +
          '<tr class="wo-total-row">' +
            '<td class="wo-no-border" colspan="6"></td>' +
            '<td class="wo-no-border wo-total-label">Итого:</td>' +
            '<td class="wo-c-num wo-total-val">' + escapeHtml(formatDocAmount(worksSum)) + '</td>' +
          '</tr>' +
        '</tbody>' +
      '</table>'
    )
    : "";

  let partsSum = 0;
  let partsQtySum = 0;
  const partsRowsHtml = parts.map((pt, idx) => {
    const qty = safeNum(pt.qty);
    const price = safeNum(pt.price);
    const lineSum = calc.lineTotal(pt.qty, pt.price, pt.discount);
    partsSum += lineSum;
    partsQtySum += qty;
    return (
      '<tr>' +
        '<td class="wo-c-idx">' + (idx + 1) + '</td>' +
        '<td class="wo-c-code">' + escapeHtml(pt.sku || pt.article || "") + '</td>' +
        '<td class="wo-c-name">' + escapeHtml(pt.name || "") + '</td>' +
        '<td class="wo-c-num wo-p-qty-val">' + escapeHtml(formatDocQty(qty)) + '</td>' +
        '<td class="wo-c-unit wo-p-qty-unit">' + escapeHtml(pt.unit || "шт") + '</td>' +
        '<td class="wo-c-num">' + escapeHtml(formatDocAmount(price)) + '</td>' +
        '<td class="wo-c-num">' + escapeHtml(formatDocAmount(lineSum)) + '</td>' +
      '</tr>'
    );
  }).join("");

  const partsSectionHtml = (parts.length > 0 || works.length === 0)
    ? (
      '<div class="wo-section-title">Запасные части и материалы</div>' +
      '<table class="wo-table wo-parts-table">' +
        '<thead><tr>' +
          '<th class="wo-w-idx">№</th>' +
          '<th class="wo-w-pnum">Номер</th>' +
          '<th class="wo-w-pname">Наименование</th>' +
          '<th class="wo-w-pqty" colspan="2">Количество</th>' +
          '<th class="wo-w-pprice">Цена</th>' +
          '<th class="wo-w-sum">Сумма</th>' +
        '</tr></thead>' +
        '<tbody>' +
          partsRowsHtml +
          '<tr class="wo-total-row">' +
            '<td class="wo-no-border" colspan="2"></td>' +
            '<td class="wo-no-border wo-total-label">Итого:</td>' +
            '<td class="wo-c-num wo-total-val">' + escapeHtml(formatDocQty(partsQtySum)) + '</td>' +
            '<td class="wo-c-unit"></td>' +
            '<td class="wo-c-num"></td>' +
            '<td class="wo-c-num wo-total-val">' + escapeHtml(formatDocAmount(partsSum)) + '</td>' +
          '</tr>' +
        '</tbody>' +
      '</table>'
    )
    : "";

  const debt = Math.max(0, safeNum(totals.balance));
  const paid = safeNum(totals.paid);
  let secondTotalRow = "";
  if (debt > 0) {
    secondTotalRow =
      '<tr>' +
        '<td class="wo-totals-label">Задолженность:</td>' +
        '<td class="wo-totals-val">' + escapeHtml(formatDocAmount(debt)) + '</td>' +
      '</tr>';
  } else if (paid > 0) {
    secondTotalRow =
      '<tr>' +
        '<td class="wo-totals-label">Оплачено:</td>' +
        '<td class="wo-totals-val">' + escapeHtml(formatDocAmount(paid)) + '</td>' +
      '</tr>';
  }

  const warrantyBlock = isWarrantyEnabled(safeOrder)
    ? (
      '<div class="wo-warranty-block">' +
        '<div class="wo-warranty-title">Гарантийные обязательства</div>' +
        warrantySummaryHtml(calc, safeOrder, extras) +
        (safeOrder.contractExtra ? '<p><strong>Дополнительные условия:</strong> ' + escapeHtml(safeOrder.contractExtra) + '</p>' : '') +
      '</div>'
    )
    : "";

  return (
    '<div class="print-sheet wo-doc">' +
      buildEnterpriseHeaderHtml(ent, barcodeHtml) +
      '<h1 class="wo-title">' + escapeHtml(titleText) + '</h1>' +
      '<table class="wo-info-grid"><tbody>' +
        '<tr>' +
          '<td class="wo-info-lbl">Заказчик:</td>' +
          '<td class="wo-info-val" colspan="3">' + escapeHtml(safeOrder.clientName || "") + '</td>' +
        '</tr>' +
        '<tr>' +
          '<td class="wo-info-lbl">Адрес, тел.:</td>' +
          '<td class="wo-info-val" colspan="3">' + escapeHtml(clientContact) + '</td>' +
        '</tr>' +
        '<tr>' +
          '<td class="wo-info-lbl">Модель:</td>' +
          '<td class="wo-info-val wo-info-val-left">' + escapeHtml(modelLine) + '</td>' +
          '<td class="wo-info-lbl wo-info-lbl-right">Год выпуска:</td>' +
          '<td class="wo-info-val">' + escapeHtml(car.year || "") + '</td>' +
        '</tr>' +
        '<tr>' +
          '<td class="wo-info-lbl">VIN-номер:</td>' +
          '<td class="wo-info-val wo-info-val-left">' + escapeHtml(car.vin || "") + '</td>' +
          '<td class="wo-info-lbl wo-info-lbl-right">Цвет:</td>' +
          '<td class="wo-info-val">' + escapeHtml(car.color || "") + '</td>' +
        '</tr>' +
        '<tr>' +
          '<td class="wo-info-lbl">Гос.номер:</td>' +
          '<td class="wo-info-val wo-info-val-left">' + escapeHtml(car.plate || "") + '</td>' +
          '<td class="wo-info-lbl wo-info-lbl-right">Пробег:</td>' +
          '<td class="wo-info-val">' + escapeHtml(mileage) + '</td>' +
        '</tr>' +
        '<tr>' +
          '<td class="wo-info-lbl">Плательщик:</td>' +
          '<td class="wo-info-val" colspan="3">' + escapeHtml(payer) + '</td>' +
        '</tr>' +
      '</tbody></table>' +
      worksSectionHtml +
      partsSectionHtml +
      '<table class="wo-totals-grid"><tbody>' +
        '<tr>' +
          '<td class="wo-totals-label">Сумма документа:</td>' +
          '<td class="wo-totals-val">' + escapeHtml(formatDocAmount(totals.total)) + ' (Без НДС)</td>' +
        '</tr>' +
        secondTotalRow +
      '</tbody></table>' +
      '<p class="wo-consent">С объемом работ и первоначальной стоимостью согласен. Согласен на выполнение сопутствующих работ, стоимость которых не превышает 10% от первоначальной стоимости по заказ-наряду с учетом стоимости запчастей и материалов.</p>' +
      '<div class="wo-signatures">' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Заказчик:</span><span class="wo-sign-line"></span></div>' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Мастер-приемщик:</span><span class="wo-sign-line wo-sign-master">' + escapeHtml((ent && ent.master) || "") + '</span></div>' +
      '</div>' +
      warrantyBlock +
    '</div>'
  );
}

export function buildBillHtml(order, enterprise) {
  const calc = getCalc();
  const safeOrder = order || {};
  const car = safeOrder.car || {};
  const payments = Array.isArray(safeOrder._payments) ? safeOrder._payments : [];
  const totals = calc.orderTotals(safeOrder, payments.length ? payments : undefined);
  const ent = normalizeEnterprise(enterprise || safeOrder.enterprise);
  const supplier = enterpriseDisplayLine(ent) || ent.name || "—";
  const docDate = formatDate(safeOrder.acceptedAt || new Date());
  const rows = combinedRows(calc, safeOrder);
  const words = calc.rublesInWords ? calc.rublesInWords(totals.total) : "";

  return (
    '<div class="print-sheet wo-doc invoice-sheet">' +
      buildEnterpriseHeaderHtml(ent, "") +
      '<h1 class="wo-title">Счёт на оплату № ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(docDate) + '</h1>' +
      '<div class="invoice-parties">' +
        '<p><strong>Поставщик (Исполнитель):</strong> ' + escapeHtml(supplier) + (ent.address ? ", " + escapeHtml(ent.address) : "") + '</p>' +
        '<p><strong>Покупатель (Заказчик):</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
        '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + '</p>' +
        '<p><strong>Основание:</strong> Заказ-наряд ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(formatDate(safeOrder.acceptedAt)) + '</p>' +
      '</div>' +
      linesTable(rows, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Товары (работы, услуги)", value: (r) => r.name },
        { label: "Ед.", value: (r) => r.unit },
        { label: "Кол-во", value: (r) => formatDocQty(r.qty) },
        { label: "Цена", value: (r) => formatDocAmount(r.price) },
        { label: "Скидка %", value: (r) => r.discount },
        { label: "Сумма", value: (r) => formatDocAmount(r.sum) }
      ]) +
      '<div class="invoice-summary">' +
        '<p>Всего наименований ' + rows.length + ', на сумму <strong>' + escapeHtml(formatMoney(totals.total)) + '</strong> (Без налога НДС)</p>' +
        (words ? '<p><strong>' + escapeHtml(words) + '</strong></p>' : '') +
        '<p>Оплачено: ' + escapeHtml(formatMoney(totals.paid)) + ' · К оплате: <strong>' + escapeHtml(formatMoney(Math.max(0, totals.balance))) + '</strong></p>' +
      '</div>' +
      '<div class="invoice-signs">' +
        '<p>Руководитель _______________________ &nbsp;&nbsp;&nbsp; Бухгалтер _______________________</p>' +
        '<p style="margin-top:10px">Счёт действителен к оплате в течение 5 банковских дней.</p>' +
      '</div>' +
    '</div>'
  );
}

export function buildInvoiceHtml(order, enterprise) {
  const calc = getCalc();
  const safeOrder = order || {};
  const car = safeOrder.car || {};
  const payments = Array.isArray(safeOrder._payments) ? safeOrder._payments : [];
  const totals = calc.orderTotals(safeOrder, payments.length ? payments : undefined);
  const ent = normalizeEnterprise(enterprise || safeOrder.enterprise);
  const supplier = enterpriseDisplayLine(ent) || ent.name || "—";
  const invoiceDate = formatDate(safeOrder.closedAt || safeOrder.acceptedAt || new Date());
  const rows = combinedRows(calc, safeOrder);

  return (
    '<div class="print-sheet wo-doc invoice-sheet">' +
      buildEnterpriseHeaderHtml(ent, "") +
      '<h1 class="wo-title">Счёт-фактура № ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(invoiceDate) + '</h1>' +
      '<div class="invoice-parties">' +
        '<p><strong>Продавец (Исполнитель):</strong> ' + escapeHtml(supplier) + (ent.address ? ", " + escapeHtml(ent.address) : "") + '</p>' +
        '<p><strong>Покупатель (Заказчик):</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
        '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + '</p>' +
        '<p><strong>Валюта:</strong> Российский рубль, код 643 · <strong>Основание:</strong> Заказ-наряд ' + escapeHtml(safeOrder.number || "—") + '</p>' +
      '</div>' +
      linesTable(rows, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Наименование товара (работы, услуги)", value: (r) => r.name },
        { label: "Ед.", value: (r) => r.unit },
        { label: "Кол-во", value: (r) => formatDocQty(r.qty) },
        { label: "Цена", value: (r) => formatDocAmount(r.price) },
        { label: "Без НДС", value: (r) => formatDocAmount(r.sum) },
        { label: "НДС", value: () => "Без НДС" },
        { label: "Всего с НДС", value: (r) => formatDocAmount(r.sum) }
      ]) +
      '<div class="invoice-summary">' +
        '<p class="invoice-total-line"><strong>Итого к оплате: ' + escapeHtml(formatMoney(totals.total)) + '</strong> (Без налога НДС)</p>' +
        '<p>Оплачено: ' + escapeHtml(formatMoney(totals.paid)) + ' · Задолженность: ' + escapeHtml(formatMoney(Math.max(0, totals.balance))) + '</p>' +
      '</div>' +
      '<div class="invoice-signs">' +
        '<p>Руководитель организации или иное уполномоченное лицо _______________________</p>' +
        '<p style="margin-top:14px">Главный бухгалтер или иное уполномоченное лицо _______________________</p>' +
      '</div>' +
    '</div>'
  );
}

function buildInspectHtml(safeOrder, header, withPhotos) {
  const car = safeOrder.car || {};
  const photos = Array.isArray(safeOrder.photos) ? safeOrder.photos : [];
  let photoBlock = "";
  if (withPhotos) {
    if (photos.length) {
      photoBlock =
        '<h3>Фотофиксация осмотра ТС</h3><div class="print-photo-grid">' +
        photos.map((p, idx) => '<div class="print-photo-box"><img src="' + escapeHtml(p.url || p) + '" alt="Фото ' + (idx + 1) + '"></div>').join("") +
        '</div>';
    } else {
      photoBlock =
        '<h3>Фотофиксация осмотра ТС</h3>' +
        '<div class="print-photo-grid">' +
          '<div class="print-photo-slot">Фото 1 (передняя часть / бампер)</div>' +
          '<div class="print-photo-slot">Фото 2 (задняя часть / бампер)</div>' +
          '<div class="print-photo-slot">Фото 3 (левый борт / пороги)</div>' +
          '<div class="print-photo-slot">Фото 4 (правый борт / щиток приборов)</div>' +
        '</div>';
    }
  }
  return (
    '<div class="print-sheet wo-doc">' + header +
      '<h1 class="wo-title">Акт осмотра транспортного средства ' + (withPhotos ? '(с фотофиксацией)' : '(без фото)') + '</h1>' +
      '<p>К заказ-наряду <strong>' + escapeHtml(safeOrder.number || "—") + '</strong> от ' + escapeHtml(formatDate(safeOrder.acceptedAt)) + '</p>' +
      '<p><strong>Заказчик:</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
      '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + '</p>' +
      '<table class="wo-table"><thead><tr><th>Зона осмотра</th><th>Состояние / повреждения (царапины, сколы, вмятины)</th><th>Отметка</th></tr></thead><tbody>' +
        '<tr><td>Передний бампер, капот, фары, лобовое стекло</td><td></td><td>[  ] Без поврежд.</td></tr>' +
        '<tr><td>Задний бампер, крышка багажника, фонари</td><td></td><td>[  ] Без поврежд.</td></tr>' +
        '<tr><td>Левая сторона (крылья, двери, зеркало, порог)</td><td></td><td>[  ] Без поврежд.</td></tr>' +
        '<tr><td>Правая сторона (крылья, двери, зеркало, порог)</td><td></td><td>[  ] Без поврежд.</td></tr>' +
        '<tr><td>Крыша, диски, шины, комплектность салона</td><td></td><td>[  ] Без поврежд.</td></tr>' +
        '<tr><td>Уровень топлива / индикация ошибок на панели</td><td></td><td>[  ] Проверено</td></tr>' +
      '</tbody></table>' +
      '<p style="margin-top:10px"><strong>Причина обращения / жалобы:</strong> ' + escapeHtml(safeOrder.reason || "—") + '</p>' +
      photoBlock +
      '<div class="wo-signatures">' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Заказчик:</span><span class="wo-sign-line"></span></div>' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Мастер-приемщик:</span><span class="wo-sign-line"></span></div>' +
      '</div>' +
    '</div>'
  );
}

function buildActHtml(calc, safeOrder, totals, ent) {
  const car = safeOrder.car || {};
  const rows = combinedRows(calc, safeOrder);
  const words = calc.rublesInWords ? calc.rublesInWords(totals.total) : "";
  const cleanNumber = String(safeOrder.number || "").replace(/^№\s*/, "").trim();
  return (
    '<div class="print-sheet wo-doc">' +
      buildEnterpriseHeaderHtml(ent, "") +
      '<h1 class="wo-title">Акт выполненных работ № ' + escapeHtml(cleanNumber || "—") + ' от ' + escapeHtml(formatDate(safeOrder.closedAt || safeOrder.acceptedAt || new Date())) + '</h1>' +
      '<table class="wo-info-grid"><tbody>' +
        '<tr><td class="wo-info-lbl">Заказчик:</td><td class="wo-info-val" colspan="3">' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</td></tr>' +
        '<tr><td class="wo-info-lbl">Автомобиль:</td><td class="wo-info-val" colspan="3">' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + '</td></tr>' +
      '</tbody></table>' +
      '<table class="wo-table"><thead><tr>' +
        '<th class="wo-w-idx">№</th>' +
        '<th>Наименование работы / запчасти</th>' +
        '<th>Ед.</th>' +
        '<th>Кол-во</th>' +
        '<th>Цена</th>' +
        '<th>Скидка %</th>' +
        '<th class="wo-w-sum">Сумма</th>' +
      '</tr></thead><tbody>' +
        rows.map((r, i) => (
          '<tr>' +
            '<td class="wo-c-idx">' + (i + 1) + '</td>' +
            '<td class="wo-c-name">' + escapeHtml(r.name) + '</td>' +
            '<td class="wo-c-unit">' + escapeHtml(r.unit) + '</td>' +
            '<td class="wo-c-num">' + escapeHtml(formatDocQty(r.qty)) + '</td>' +
            '<td class="wo-c-num">' + escapeHtml(formatDocAmount(r.price)) + '</td>' +
            '<td class="wo-c-num">' + escapeHtml(formatDocQty(r.discount)) + '</td>' +
            '<td class="wo-c-num">' + escapeHtml(formatDocAmount(r.sum)) + '</td>' +
          '</tr>'
        )).join("") +
        '<tr class="wo-total-row">' +
          '<td class="wo-no-border" colspan="5"></td>' +
          '<td class="wo-no-border wo-total-label">Итого:</td>' +
          '<td class="wo-c-num wo-total-val">' + escapeHtml(formatDocAmount(totals.total)) + '</td>' +
        '</tr>' +
      '</tbody></table>' +
      '<table class="wo-totals-grid"><tbody>' +
        '<tr><td class="wo-totals-label">Итого выполнено на сумму:</td><td class="wo-totals-val">' + escapeHtml(formatDocAmount(totals.total)) + ' (Без НДС)</td></tr>' +
      '</tbody></table>' +
      (words ? '<p style="margin:4px 0 8px;font-size:9pt">' + escapeHtml(words) + '</p>' : '') +
      '<p class="wo-consent">Вышеперечисленные работы и услуги выполнены полностью и в срок. Автомобиль проверен в присутствии Заказчика, претензий по объёму, качеству и срокам оказания услуг Заказчик не имеет.</p>' +
      '<div class="wo-signatures">' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Заказчик:</span><span class="wo-sign-line"></span></div>' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Исполнитель:</span><span class="wo-sign-line wo-sign-master">' + escapeHtml((ent && ent.master) || "") + '</span></div>' +
      '</div>' +
    '</div>'
  );
}

function buildUpdHtml(calc, safeOrder, totals, ent) {
  const car = safeOrder.car || {};
  const rows = combinedRows(calc, safeOrder);
  const docDate = formatDate(safeOrder.closedAt || safeOrder.acceptedAt || new Date());
  const supplier = enterpriseDisplayLine(ent) || (ent && ent.name) || "—";
  return (
    '<div class="print-sheet wo-doc invoice-sheet">' +
      buildEnterpriseHeaderHtml(ent, "") +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">' +
        '<div><h1 class="wo-title" style="border-bottom:none;margin-bottom:4px">Универсальный передаточный документ (УПД)</h1><p><strong>Счёт-фактура № ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(docDate) + '</strong></p></div>' +
        '<div style="border:1px solid #333;padding:4px 10px;font-size:8.5pt"><strong>Статус: 2</strong><br>передаточный документ (акт)</div>' +
      '</div>' +
      '<div class="invoice-parties">' +
        '<p><strong>Продавец:</strong> ' + escapeHtml(supplier) + (ent && ent.address ? ", " + escapeHtml(ent.address) : "") + '</p>' +
        '<p><strong>Покупатель:</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
        '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + '</p>' +
        '<p><strong>Основание передачи:</strong> Заказ-наряд ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(formatDate(safeOrder.acceptedAt)) + ' · Валюта: Российский рубль (643)</p>' +
      '</div>' +
      linesTable(rows, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Наименование товара (описание работ, услуг)", value: (r) => r.name },
        { label: "Ед.", value: (r) => r.unit },
        { label: "Кол-во", value: (r) => formatDocQty(r.qty) },
        { label: "Цена", value: (r) => formatDocAmount(r.price) },
        { label: "Стоимость без НДС", value: (r) => formatDocAmount(r.sum) },
        { label: "Ставка НДС", value: () => "Без НДС" },
        { label: "Всего с НДС", value: (r) => formatDocAmount(r.sum) }
      ]) +
      '<div class="invoice-summary">' +
        '<p class="invoice-total-line"><strong>Всего к оплате: ' + escapeHtml(formatMoney(totals.total)) + '</strong> (Без налога НДС)</p>' +
      '</div>' +
      '<div class="invoice-signs">' +
        '<p>Товар (груз) передал / услуги, результаты работ сдал: _______________________ Дата: ' + escapeHtml(docDate) + '</p>' +
        '<p style="margin-top:12px">Товар (груз) получил / услуги, результаты работ принял: _______________________ Дата: ' + escapeHtml(docDate) + '</p>' +
      '</div>' +
    '</div>'
  );
}

function buildDiagnosticHtml(safeOrder, header) {
  const car = safeOrder.car || {};
  const diag = safeOrder.diagnosticSheet || {};
  return (
    '<div class="print-sheet wo-doc">' + header +
      '<h1 class="wo-title">Диагностический лист к заказ-наряду ' + escapeHtml(safeOrder.number || "—") + '</h1>' +
      '<p>Дата: ' + escapeHtml(formatDate(diag.date || safeOrder.acceptedAt || new Date())) + ' · Мастер: ' + escapeHtml(diag.master || safeOrder.responsible || "—") + '</p>' +
      '<p><strong>Клиент:</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
      '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + '</p>' +
      '<p><strong>Жалобы клиента:</strong> ' + escapeHtml(diag.complaints || safeOrder.reason || "—") + '</p>' +
      '<table class="wo-table"><thead><tr><th>Узел / проверка</th><th>Результат диагностики</th></tr></thead><tbody>' +
        '<tr><td>Компьютерная диагностика (коды ошибок DTC)</td><td>' + escapeHtml(diag.dtc || "—") + '</td></tr>' +
        '<tr><td>Уровень и состояние масла АКПП / КПП</td><td>' + escapeHtml(diag.oil || "—") + '</td></tr>' +
        '<tr><td>Тест-драйв (переключения, толчки, пробуксовки)</td><td>' + escapeHtml(diag.testDrive || "—") + '</td></tr>' +
        '<tr><td>Гидроблок / мехатроник / соленоиды</td><td>' + escapeHtml(diag.valveBody || "—") + '</td></tr>' +
        '<tr><td>Ходовая, течи, привода, опоры</td><td>' + escapeHtml(diag.leaks || "—") + '</td></tr>' +
      '</tbody></table>' +
      '<p style="margin-top:10px"><strong>Заключение и рекомендации:</strong></p>' +
      '<pre class="print-pre">' + escapeHtml(diag.conclusion || safeOrder.recommendations || "—") + '</pre>' +
      '<div class="wo-signatures">' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Диагност:</span><span class="wo-sign-line"></span></div>' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Клиент ознакомлен:</span><span class="wo-sign-line"></span></div>' +
      '</div>' +
    '</div>'
  );
}

export function buildPrintHtml(kind, order, extras) {
  const calc = getCalc();
  const safeOrder = order || {};
  const car = safeOrder.car || {};
  const payments = (extras && extras.payments) || [];
  const totals = calc.orderTotals(safeOrder, payments);
  const ent = resolveEnterprise(safeOrder, extras);
  const header = buildEnterpriseHeaderHtml(ent, "");

  if (kind === "bill") {
    return buildBillHtml(Object.assign({}, safeOrder, { _payments: payments }), ent);
  }
  if (kind === "invoice") {
    return buildInvoiceHtml(Object.assign({}, safeOrder, { _payments: payments }), ent);
  }
  if (kind === "bundle") {
    return (
      buildPrintHtml("order", safeOrder, extras) +
      '<div class="print-page-break"></div>' +
      buildPrintHtml("act", safeOrder, extras) +
      '<div class="print-page-break"></div>' +
      buildPrintHtml("warranty", safeOrder, extras)
    );
  }
  if (kind === "warranty") {
    const cleanNumber = String(safeOrder.number || "").replace(/^№\s*/, "").trim();
    return (
      '<div class="print-sheet wo-doc">' +
        header +
        '<h1 class="wo-title">Гарантийный талон' + (cleanNumber ? " № " + escapeHtml(cleanNumber) : "") + '</h1>' +
        '<table class="wo-info-grid"><tbody>' +
          '<tr><td class="wo-info-lbl">Заказчик:</td><td class="wo-info-val" colspan="3">' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</td></tr>' +
          '<tr><td class="wo-info-lbl">Автомобиль:</td><td class="wo-info-val" colspan="3">' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.transmission ? " · КПП: " + escapeHtml(car.transmission) : "") + '</td></tr>' +
        '</tbody></table>' +
        '<div class="wo-warranty-block">' +
          warrantySummaryHtml(calc, safeOrder, extras) +
          (safeOrder.contractExtra ? "<p><strong>Дополнительные условия:</strong> " + escapeHtml(safeOrder.contractExtra) + "</p>" : "") +
        '</div>' +
        '<div class="wo-signatures">' +
          '<div class="wo-sign-col"><span class="wo-sign-lbl">Заказчик:</span><span class="wo-sign-line"></span></div>' +
          '<div class="wo-sign-col"><span class="wo-sign-lbl">Мастер-приемщик:</span><span class="wo-sign-line wo-sign-master">' + escapeHtml((ent && ent.master) || "") + '</span></div>' +
        '</div>' +
      "</div>"
    );
  }
  if (kind === "inspect") {
    return buildInspectHtml(safeOrder, header, false);
  }
  if (kind === "inspect-photo") {
    return buildInspectHtml(safeOrder, header, true);
  }
  if (kind === "receipt") {
    return (
      '<div class="print-sheet wo-doc">' + header +
      '<h1 class="wo-title">Расписка в приёме автомобиля на ремонт</h1>' +
      "<p>К заказ-наряду <strong>" + escapeHtml(safeOrder.number || "—") + "</strong> от " + escapeHtml(formatDate(safeOrder.acceptedAt)) + "</p>" +
      "<p>Принят от заказчика: <strong>" + escapeHtml(safeOrder.clientName || "—") + "</strong>" + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + "</p>" +
      "<p><strong>" + escapeHtml(fullCarLine(car)) + "</strong>" + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + "</p>" +
      "<p>Вместе с автомобилем приняты: [ ] Комплект ключей (___ шт.) &nbsp; [ ] СТС &nbsp; [ ] Брелок сигнализации &nbsp; [ ] Секретка</p>" +
      "<p>Причина обращения: " + escapeHtml(safeOrder.reason || "—") + "</p>" +
      "<p style='margin-top:12px'>Сервис обязуется обеспечить сохранность принятого автомобиля и документов на время проведения диагностики и ремонта.</p>" +
      '<div class="wo-signatures">' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Принял (мастер-приемщик):</span><span class="wo-sign-line wo-sign-master">' + escapeHtml((ent && ent.master) || "") + '</span></div>' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Сдал (клиент):</span><span class="wo-sign-line"></span></div>' +
      '</div>' +
      "</div>"
    );
  }
  if (kind === "job") {
    return (
      '<div class="print-sheet wo-doc">' + header +
      '<h1 class="wo-title">Задание на ремонт (лист исполнителя) — ' + escapeHtml(safeOrder.number || "—") + '</h1>' +
      "<p>Дата приёма: " + escapeHtml(formatDate(safeOrder.acceptedAt)) + " · Ответственный: " + escapeHtml(safeOrder.responsible || "—") + "</p>" +
      "<p><strong>Клиент:</strong> " + escapeHtml(safeOrder.clientName || "—") + "</p>" +
      "<p><strong>Автомобиль:</strong> " + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + "</p>" +
      (safeOrder.reason ? "<p><strong>Причина обращения:</strong> " + escapeHtml(safeOrder.reason) + "</p>" : "") +
      '<div class="wo-section-title">Список работ (без цен)</div>' +
      linesTable(safeOrder.works, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Наименование работы", value: (row) => row.name || "" },
        { label: "Кол-во", value: (row) => formatDocQty(row.qty) },
        { label: "Исполнитель", value: (row) => row.executorName || "" },
        { label: "Выполнено", value: () => "[  ]" }
      ]) +
      '<div class="wo-section-title">Запчасти и материалы к установке</div>' +
      linesTable(safeOrder.parts, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Наименование", value: (row) => row.name || "" },
        { label: "Артикул", value: (row) => row.sku || "" },
        { label: "Кол-во", value: (row) => formatDocQty(row.qty) },
        { label: "Установлено", value: () => "[  ]" }
      ]) +
      (safeOrder.notes ? "<p style='margin-top:10px'><strong>Примечание:</strong> " + escapeHtml(safeOrder.notes) + "</p>" : "") +
      '<div class="wo-signatures">' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Задание выдал:</span><span class="wo-sign-line wo-sign-master">' + escapeHtml((ent && ent.master) || "") + '</span></div>' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Работы выполнил (мастер):</span><span class="wo-sign-line"></span></div>' +
      '</div>' +
      "</div>"
    );
  }
  if (kind === "act") {
    return buildActHtml(calc, safeOrder, totals, ent);
  }
  if (kind === "upd") {
    return buildUpdHtml(calc, safeOrder, totals, ent);
  }
  if (kind === "recommendations") {
    return (
      '<div class="print-sheet wo-doc">' + header +
      '<h1 class="wo-title">Рекомендации клиенту по эксплуатации и обслуживанию</h1>' +
      "<p>Заказ-наряд: <strong>" + escapeHtml(safeOrder.number || "—") + "</strong> от " + escapeHtml(formatDate(safeOrder.acceptedAt)) + "</p>" +
      "<p><strong>Клиент:</strong> " + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + "</p>" +
      "<p><strong>Автомобиль:</strong> " + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + "</p>" +
      '<div class="wo-section-title">Рекомендации сервиса</div>' +
      "<pre class='print-pre'>" + escapeHtml(safeOrder.recommendations || "1. Контрольная проверка уровня и герметичности масла АКПП через 1 000 км пробега.\n2. Плановая замена масла в АКПП каждые 40 000 – 50 000 км.\n3. Избегать резких нагрузок и пробуксовок на непрогретой коробке передач.") + "</pre>" +
      (safeOrder.notes ? "<p style='margin-top:10px'><strong>Примечание:</strong> " + escapeHtml(safeOrder.notes) + "</p>" : "") +
      '<div class="wo-signatures">' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Мастер-приемщик:</span><span class="wo-sign-line wo-sign-master">' + escapeHtml((ent && ent.master) || "") + '</span></div>' +
        '<div class="wo-sign-col"><span class="wo-sign-lbl">Клиент ознакомлен:</span><span class="wo-sign-line"></span></div>' +
      '</div>' +
      "</div>"
    );
  }
  if (kind === "diagnostic") {
    return buildDiagnosticHtml(safeOrder, header);
  }
  return buildWorkOrderHtml(calc, safeOrder, totals, ent, extras);
}

export function printBill(order, enterprise) {
  const root = document.getElementById("print-root");
  root.innerHTML = buildBillHtml(order, enterprise);
  window.print();
}

export function printInvoice(order, enterprise) {
  const root = document.getElementById("print-root");
  root.innerHTML = buildInvoiceHtml(order, enterprise);
  window.print();
}

export function printOrder(kind, order, extras) {
  const root = document.getElementById("print-root");
  root.innerHTML = buildPrintHtml(kind, order, extras);
  window.print();
}

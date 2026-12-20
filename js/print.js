import { escapeHtml, formatDate, formatMoney, carLabel } from "./ui.js?v=20261220-2340";
import { DEFAULT_WARRANTY_TEXT } from "./defaults.js?v=20261220-2340";

function safeNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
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
    "<table><thead><tr>" + columns.map((col) => "<th>" + escapeHtml(col.label) + "</th>").join("") + "</tr></thead><tbody>" +
    rows.map((row) => "<tr>" + columns.map((col) => "<td>" + escapeHtml(col.value(row)) + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>"
  );
}

function warrantySummaryHtml(calc, safeOrder, extras) {
  const enabled = safeOrder.warrantyEnabled !== false && safeOrder.warrantyPreset !== "none";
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

export function buildPrintHtml(kind, order, extras) {
  const calc = window.AmoCalc;
  const safeOrder = order || {};
  const car = safeOrder.car || {};
  const payments = (extras && extras.payments) || [];
  const totals = calc.orderTotals(safeOrder, payments);
  const enterpriseTitle =
    safeOrder.enterprise ||
    (extras && Array.isArray(extras.enterprises) && extras.enterprises.length ? extras.enterprises.join(" / ") : "");
  const header =
    "<h1>АвтоМастер Онлайн</h1>" +
    (enterpriseTitle ? "<p>" + escapeHtml(enterpriseTitle) + "</p>" : "");

  if (kind === "invoice") {
    const ent = safeOrder.enterprise || (extras && Array.isArray(extras.enterprises) && extras.enterprises[0]) || "";
    return buildInvoiceHtml(Object.assign({}, safeOrder, { _payments: payments }), ent);
  }
  if (kind === "warranty") {
    return (
      '<div class="print-sheet">' + header +
      "<h2>Гарантийный талон " + escapeHtml(safeOrder.number || "") + "</h2>" +
      "<p>Клиент: " + escapeHtml(safeOrder.clientName || "—") + ", тел. " + escapeHtml(safeOrder.clientPhone || "—") + "</p>" +
      "<p>Автомобиль: " + escapeHtml(fullCarLine(car)) + "</p>" +
      (car.vin ? "<p>VIN: " + escapeHtml(car.vin) + "</p>" : "") +
      (car.transmission ? "<p>Модель КПП: " + escapeHtml(car.transmission) + "</p>" : "") +
      warrantySummaryHtml(calc, safeOrder, extras) +
      (safeOrder.contractExtra ? "<p><strong>Дополнительные условия:</strong> " + escapeHtml(safeOrder.contractExtra) + "</p>" : "") +
      "<p style='margin-top:20px'>Подпись клиента _____________ &nbsp;&nbsp; Подпись исполнителя _____________</p>" +
      "</div>"
    );
  }
  if (kind === "inspect") {
    return (
      '<div class="print-sheet">' + header +
      "<h2>Акт осмотра ТС</h2>" +
      "<p>Заказ-наряд: " + escapeHtml(safeOrder.number || "") + " от " + escapeHtml(formatDate(safeOrder.acceptedAt)) + "</p>" +
      "<p>Клиент: " + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + "</p>" +
      "<p>Автомобиль: " + escapeHtml(fullCarLine(car)) + "</p>" +
      "<p>VIN: " + escapeHtml(car.vin || "—") + " · Пробег: " + escapeHtml(car.mileage || "—") + (car.transmission ? " · КПП: " + escapeHtml(car.transmission) : "") + "</p>" +
      "<p>Причина обращения: " + escapeHtml(safeOrder.reason || "—") + "</p>" +
      "<p>Особые отметки: " + escapeHtml(safeOrder.notes || "—") + "</p>" +
      "<p>Рекомендации: " + escapeHtml(safeOrder.recommendations || "—") + "</p>" +
      "<p style='margin-top:20px'>Подпись клиента _____________ &nbsp;&nbsp; Подпись исполнителя _____________</p>" +
      "</div>"
    );
  }
  return (
    '<div class="print-sheet">' + header +
    "<h2>Заказ-наряд " + escapeHtml(safeOrder.number || "") + "</h2>" +
    "<p>Дата приёма: " + escapeHtml(formatDate(safeOrder.acceptedAt)) + " · Дата закрытия: " + escapeHtml(formatDate(safeOrder.closedAt)) + "</p>" +
    "<p>Статус: " + escapeHtml(safeOrder.status || "—") + " · Предприятие: " + escapeHtml(safeOrder.enterprise || "—") + (safeOrder.responsible ? " · Ответственный: " + escapeHtml(safeOrder.responsible) : "") + "</p>" +
    "<p>Клиент: " + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? " · " + escapeHtml(safeOrder.clientPhone) : "") + "</p>" +
    "<p>Автомобиль: " + escapeHtml(fullCarLine(car)) + "</p>" +
    "<p>VIN: " + escapeHtml(car.vin || "—") + " · Пробег: " + escapeHtml(car.mileage || "—") + (car.transmission ? " · КПП: " + escapeHtml(car.transmission) : "") + "</p>" +
    "<p>Причина обращения: " + escapeHtml(safeOrder.reason || "—") + "</p>" +
    "<h3>Работы</h3>" +
    linesTable(safeOrder.works, [
      { label: "Работа", value: (row) => row.name || "" },
      { label: "Кол-во", value: (row) => safeNum(row.qty) },
      { label: "Цена", value: (row) => formatMoney(row.price) },
      { label: "Скидка %", value: (row) => safeNum(row.discount) },
      { label: "Сумма", value: (row) => formatMoney(calc.lineTotal(row.qty, row.price, row.discount)) },
      { label: "Исполнитель", value: (row) => row.executorName || "" }
    ]) +
    "<h3>Товары / запчасти</h3>" +
    linesTable(safeOrder.parts, [
      { label: "Наименование", value: (row) => row.name || "" },
      { label: "Артикул", value: (row) => row.sku || "" },
      { label: "Кол-во", value: (row) => safeNum(row.qty) },
      { label: "Цена", value: (row) => formatMoney(row.price) },
      { label: "Скидка %", value: (row) => safeNum(row.discount) },
      { label: "Сумма", value: (row) => formatMoney(calc.lineTotal(row.qty, row.price, row.discount)) }
    ]) +
    (safeOrder.recommendations ? "<p><strong>Рекомендации:</strong> " + escapeHtml(safeOrder.recommendations) + "</p>" : "") +
    "<p style='margin-top:12px'><strong>Итого: " + escapeHtml(formatMoney(totals.total)) + "</strong> · Оплачено: " + escapeHtml(formatMoney(totals.paid)) + " · Баланс: " + escapeHtml(formatMoney(totals.balance)) + "</p>" +
    "<h3>Гарантийные обязательства</h3>" +
    warrantySummaryHtml(calc, safeOrder, extras) +
    (safeOrder.contractExtra ? "<p><strong>Дополнительные условия:</strong> " + escapeHtml(safeOrder.contractExtra) + "</p>" : "") +
    "<p style='margin-top:20px'>Подпись клиента _____________ &nbsp;&nbsp; Подпись исполнителя _____________</p>" +
    "</div>"
  );
}


export function buildInvoiceHtml(order, enterprise) {
  const calc = window.AmoCalc;
  const safeOrder = order || {};
  const car = safeOrder.car || {};
  const payments = Array.isArray(safeOrder._payments) ? safeOrder._payments : [];
  const totals = calc.orderTotals(safeOrder, payments.length ? payments : undefined);
  const supplier = enterprise || safeOrder.enterprise || "АвтоМастер Онлайн";
  const invoiceDate = formatDate(safeOrder.closedAt || safeOrder.acceptedAt || new Date());
  const rows = [];
  (safeOrder.works || []).forEach((w) => {
    rows.push({
      name: w.name || "Работа",
      unit: "усл.",
      qty: safeNum(w.qty),
      price: safeNum(w.price),
      discount: safeNum(w.discount),
      sum: calc.lineTotal(w.qty, w.price, w.discount)
    });
  });
  (safeOrder.parts || []).forEach((pt) => {
    const title = [pt.name || "Товар / запчасть", pt.sku ? "(" + pt.sku + ")" : ""].filter(Boolean).join(" ");
    rows.push({
      name: title,
      unit: pt.unit || "шт",
      qty: safeNum(pt.qty),
      price: safeNum(pt.price),
      discount: safeNum(pt.discount),
      sum: calc.lineTotal(pt.qty, pt.price, pt.discount)
    });
  });

  const tableHtml = rows.length
    ? "<table><thead><tr><th>№</th><th>Наименование товара (работы, услуги)</th><th>Ед.</th><th>Кол-во</th><th>Цена</th><th>Скидка %</th><th>Сумма</th></tr></thead><tbody>" +
      rows.map((row, idx) =>
        "<tr>" +
          "<td>" + (idx + 1) + "</td>" +
          "<td>" + escapeHtml(row.name) + "</td>" +
          "<td>" + escapeHtml(row.unit) + "</td>" +
          "<td>" + escapeHtml(row.qty) + "</td>" +
          "<td>" + escapeHtml(formatMoney(row.price)) + "</td>" +
          "<td>" + escapeHtml(row.discount) + "</td>" +
          "<td>" + escapeHtml(formatMoney(row.sum)) + "</td>" +
        "</tr>"
      ).join("") +
      "</tbody></table>"
    : "<p>Нет позиций в счёте</p>";

  return (
    '<div class="print-sheet invoice-sheet">' +
      '<div class="invoice-head">' +
        '<div>' +
          '<h1>Счёт-фактура / Счёт на оплату</h1>' +
          '<p><strong>№ ' + escapeHtml(safeOrder.number || "—") + '</strong> от ' + escapeHtml(invoiceDate) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="invoice-parties">' +
        '<p><strong>Поставщик (Исполнитель):</strong> ' + escapeHtml(supplier) + '</p>' +
        '<p><strong>Покупатель (Заказчик):</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
        '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + '</p>' +
        '<p><strong>Основание:</strong> Заказ-наряд ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(formatDate(safeOrder.acceptedAt)) + '</p>' +
      '</div>' +
      tableHtml +
      '<div class="invoice-summary">' +
        '<p>Всего наименований: <strong>' + rows.length + '</strong> · Работы: ' + escapeHtml(formatMoney(totals.worksSum)) + ' · Запчасти: ' + escapeHtml(formatMoney(totals.partsSum)) + '</p>' +
        (totals.discountTotal > 0 ? '<p>Сумма скидки: ' + escapeHtml(formatMoney(totals.discountTotal)) + '</p>' : '') +
        '<p class="invoice-total-line"><strong>Итого к оплате: ' + escapeHtml(formatMoney(totals.total)) + '</strong> (Без налога НДС)</p>' +
        '<p>Оплачено: ' + escapeHtml(formatMoney(totals.paid)) + ' · К доплате: <strong>' + escapeHtml(formatMoney(Math.max(0, totals.balance))) + '</strong></p>' +
      '</div>' +
      '<div class="invoice-signs">' +
        '<p>Руководитель _______________________ &nbsp;&nbsp;&nbsp; Бухгалтер _______________________</p>' +
        '<p style="margin-top:14px">Заказчик _______________________ &nbsp;&nbsp;&nbsp; М.П.</p>' +
      '</div>' +
    '</div>'
  );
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

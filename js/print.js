import { escapeHtml, formatDate, formatMoney, carLabel } from "./ui.js?v=20261220-2330";
import { DEFAULT_WARRANTY_TEXT } from "./defaults.js?v=20261220-2330";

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

export function printOrder(kind, order, extras) {
  const root = document.getElementById("print-root");
  root.innerHTML = buildPrintHtml(kind, order, extras);
  window.print();
}

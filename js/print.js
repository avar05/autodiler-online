import { escapeHtml, formatDate, formatMoney, carLabel } from "./ui.js";

function linesTable(rows, columns) {
  if (!rows || !rows.length) return "<p>Нет позиций</p>";
  return (
    "<table><thead><tr>" + columns.map((col) => "<th>" + escapeHtml(col.label) + "</th>").join("") + "</tr></thead><tbody>" +
    rows.map((row) => "<tr>" + columns.map((col) => "<td>" + escapeHtml(col.value(row)) + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>"
  );
}

export function buildPrintHtml(kind, order, extras) {
  const calc = window.AmoCalc;
  const payments = (extras && extras.payments) || [];
  const totals = calc.orderTotals(order, payments);
  const warrantyText = (order && order.warrantyText) || (extras && extras.warrantyText) || "";
  const enterpriseTitle =
    (order && order.enterprise) ||
    (extras && Array.isArray(extras.enterprises) && extras.enterprises.length ? extras.enterprises.join(" / ") : "");
  const header =
    "<h1>АвтоМастер Онлайн</h1>" +
    (enterpriseTitle ? "<p>" + escapeHtml(enterpriseTitle) + "</p>" : "");
  if (kind === "warranty") {
    return (
      '<div class="print-sheet">' + header +
      "<h2>Гарантийный талон " + escapeHtml(order.number) + "</h2>" +
      "<p>Клиент: " + escapeHtml(order.clientName) + ", тел. " + escapeHtml(order.clientPhone || "—") + "</p>" +
      "<p>Автомобиль: " + escapeHtml(carLabel(order.car)) + "</p>" +
      "<p>Срок гарантии: " + escapeHtml(formatDate(order.warrantyStart)) + " — " + escapeHtml(formatDate(order.warrantyEnd)) + "</p>" +
      "<p>Гарантия на работы и запчасти: 6 месяцев. На резинотехнические изделия: 2 месяца.</p>" +
      "<pre class='print-pre'>" + escapeHtml(warrantyText) + "</pre>" +
      "<p>Дополнительные условия: " + escapeHtml(order.contractExtra || "—") + "</p>" +
      "</div>"
    );
  }
  if (kind === "inspect") {
    return (
      '<div class="print-sheet">' + header +
      "<h2>Акт осмотра ТС</h2>" +
      "<p>Заказ-наряд: " + escapeHtml(order.number) + " от " + escapeHtml(formatDate(order.acceptedAt)) + "</p>" +
      "<p>Клиент: " + escapeHtml(order.clientName) + "</p>" +
      "<p>Автомобиль: " + escapeHtml(carLabel(order.car)) + "</p>" +
      "<p>VIN: " + escapeHtml((order.car && order.car.vin) || "—") + "</p>" +
      "<p>Пробег: " + escapeHtml((order.car && order.car.mileage) || "—") + "</p>" +
      "<p>Причина обращения: " + escapeHtml(order.reason || "—") + "</p>" +
      "<p>Особые отметки: " + escapeHtml(order.notes || "—") + "</p>" +
      "<p>Рекомендации: " + escapeHtml(order.recommendations || "—") + "</p>" +
      "<p>Подпись клиента _____________ Подпись исполнителя _____________</p>" +
      "</div>"
    );
  }
  return (
    '<div class="print-sheet">' + header +
    "<h2>Заказ-наряд " + escapeHtml(order.number) + "</h2>" +
    "<p>Дата приёма: " + escapeHtml(formatDate(order.acceptedAt)) + " · Дата закрытия: " + escapeHtml(formatDate(order.closedAt)) + "</p>" +
    "<p>Статус: " + escapeHtml(order.status) + " · Предприятие: " + escapeHtml(order.enterprise) + "</p>" +
    "<p>Клиент: " + escapeHtml(order.clientName) + " · " + escapeHtml(order.clientPhone || "") + "</p>" +
    "<p>Автомобиль: " + escapeHtml(carLabel(order.car)) + "</p>" +
    "<p>Причина обращения: " + escapeHtml(order.reason || "—") + "</p>" +
    "<h3>Работы</h3>" +
    linesTable(order.works, [
      { label: "Работа", value: (row) => row.name },
      { label: "Кол-во", value: (row) => row.qty },
      { label: "Цена", value: (row) => row.price },
      { label: "Скидка %", value: (row) => row.discount },
      { label: "Сумма", value: (row) => row.total },
      { label: "Исполнитель", value: (row) => row.executorName || "" }
    ]) +
    "<h3>Товары / запчасти</h3>" +
    linesTable(order.parts, [
      { label: "Наименование", value: (row) => row.name },
      { label: "Артикул", value: (row) => row.sku || "" },
      { label: "Кол-во", value: (row) => row.qty },
      { label: "Цена", value: (row) => row.price },
      { label: "Сумма", value: (row) => row.total }
    ]) +
    "<p><strong>Итого: " + escapeHtml(formatMoney(totals.total)) + "</strong> · Оплачено: " + escapeHtml(formatMoney(totals.paid)) + " · Баланс: " + escapeHtml(formatMoney(totals.balance)) + "</p>" +
    "</div>"
  );
}

export function printOrder(kind, order, extras) {
  const root = document.getElementById("print-root");
  root.innerHTML = buildPrintHtml(kind, order, extras);
  window.print();
}

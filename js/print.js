import { escapeHtml, formatDate, formatMoney, carLabel } from "./ui.js?v=20261220-2355";
import { DEFAULT_WARRANTY_TEXT } from "./defaults.js?v=20261220-2355";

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

export function buildBillHtml(order, enterprise) {
  const calc = window.AmoCalc;
  const safeOrder = order || {};
  const car = safeOrder.car || {};
  const payments = Array.isArray(safeOrder._payments) ? safeOrder._payments : [];
  const totals = calc.orderTotals(safeOrder, payments.length ? payments : undefined);
  const supplier = enterprise || safeOrder.enterprise || "АвтоМастер Онлайн";
  const docDate = formatDate(safeOrder.acceptedAt || new Date());
  const rows = combinedRows(calc, safeOrder);
  const words = calc.rublesInWords ? calc.rublesInWords(totals.total) : "";

  return (
    '<div class="print-sheet invoice-sheet">' +
      '<h1>Счёт на оплату № ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(docDate) + '</h1>' +
      '<div class="invoice-parties">' +
        '<p><strong>Поставщик (Исполнитель):</strong> ' + escapeHtml(supplier) + '</p>' +
        '<p><strong>Покупатель (Заказчик):</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
        '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + '</p>' +
        '<p><strong>Основание:</strong> Заказ-наряд ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(formatDate(safeOrder.acceptedAt)) + '</p>' +
      '</div>' +
      linesTable(rows, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Товары (работы, услуги)", value: (r) => r.name },
        { label: "Ед.", value: (r) => r.unit },
        { label: "Кол-во", value: (r) => r.qty },
        { label: "Цена", value: (r) => formatMoney(r.price) },
        { label: "Скидка %", value: (r) => r.discount },
        { label: "Сумма", value: (r) => formatMoney(r.sum) }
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
  const calc = window.AmoCalc;
  const safeOrder = order || {};
  const car = safeOrder.car || {};
  const payments = Array.isArray(safeOrder._payments) ? safeOrder._payments : [];
  const totals = calc.orderTotals(safeOrder, payments.length ? payments : undefined);
  const supplier = enterprise || safeOrder.enterprise || "АвтоМастер Онлайн";
  const invoiceDate = formatDate(safeOrder.closedAt || safeOrder.acceptedAt || new Date());
  const rows = combinedRows(calc, safeOrder);

  return (
    '<div class="print-sheet invoice-sheet">' +
      '<h1>Счёт-фактура № ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(invoiceDate) + '</h1>' +
      '<div class="invoice-parties">' +
        '<p><strong>Продавец (Исполнитель):</strong> ' + escapeHtml(supplier) + '</p>' +
        '<p><strong>Покупатель (Заказчик):</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
        '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + '</p>' +
        '<p><strong>Валюта:</strong> Российский рубль, код 643 · <strong>Основание:</strong> Заказ-наряд ' + escapeHtml(safeOrder.number || "—") + '</p>' +
      '</div>' +
      linesTable(rows, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Наименование товара (работы, услуги)", value: (r) => r.name },
        { label: "Ед.", value: (r) => r.unit },
        { label: "Кол-во", value: (r) => r.qty },
        { label: "Цена", value: (r) => formatMoney(r.price) },
        { label: "Без НДС", value: (r) => formatMoney(r.sum) },
        { label: "НДС", value: () => "Без НДС" },
        { label: "Всего с НДС", value: (r) => formatMoney(r.sum) }
      ]) +
      '<div class="invoice-summary">' +
        '<p class="invoice-total-line"><strong>Всего к оплате: ' + escapeHtml(formatMoney(totals.total)) + '</strong> (Без налога НДС)</p>' +
        '<p>Оплачено: ' + escapeHtml(formatMoney(totals.paid)) + ' · Баланс: <strong>' + escapeHtml(formatMoney(totals.balance)) + '</strong></p>' +
      '</div>' +
      '<div class="invoice-signs">' +
        '<p>Руководитель организации _______________________ &nbsp;&nbsp;&nbsp; Главный бухгалтер _______________________</p>' +
        '<p style="margin-top:14px">Индивидуальный предприниматель _______________________</p>' +
      '</div>' +
    '</div>'
  );
}

function buildInspectHtml(safeOrder, header, withPhoto) {
  const car = safeOrder.car || {};
  const photos = Array.isArray(safeOrder.photos) ? safeOrder.photos.filter(Boolean) : [];
  const photoBlock = withPhoto
    ? '<h3>Фотофиксация состояния ТС</h3>' +
      (photos.length
        ? '<div class="print-photo-grid">' + photos.map((url, idx) => '<div class="print-photo-box"><img src="' + escapeHtml(url) + '" alt="Фото ' + (idx + 1) + '"></div>').join("") + "</div>"
        : '<div class="print-photo-grid">' +
            '<div class="print-photo-slot">Фото 1: Передняя часть / госномер</div>' +
            '<div class="print-photo-slot">Фото 2: Задняя часть / багажник</div>' +
            '<div class="print-photo-slot">Фото 3: Левый борт / пороги</div>' +
            '<div class="print-photo-slot">Фото 4: Правый борт / одометр</div>' +
          '</div>')
    : "";

  return (
    '<div class="print-sheet">' + header +
      '<h2>Акт осмотра и приёма-передачи ТС ' + (withPhoto ? '(с фото)' : '(без фото)') + '</h2>' +
      '<p>Заказ-наряд: <strong>' + escapeHtml(safeOrder.number || "—") + '</strong> от ' + escapeHtml(formatDate(safeOrder.acceptedAt)) + '</p>' +
      '<p>Клиент: ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
      '<p>Автомобиль: ' + escapeHtml(fullCarLine(car)) + '</p>' +
      '<p>VIN: ' + escapeHtml(car.vin || "—") + ' · Пробег: ' + escapeHtml(car.mileage || "—") + (car.transmission ? " · КПП: " + escapeHtml(car.transmission) : "") + '</p>' +
      '<p>Причина обращения: ' + escapeHtml(safeOrder.reason || "—") + '</p>' +
      '<table><thead><tr><th>Проверка / Комплектность</th><th>Отметка</th><th>Примечание</th></tr></thead><tbody>' +
        '<tr><td>Кузов, стёкла, оптика (сколы, царапины, вмятины)</td><td>[ ] Без замечаний &nbsp; [ ] Есть замечания</td><td></td></tr>' +
        '<tr><td>Уровень топлива</td><td>[ ] 0  [ ] 1/4  [ ] 1/2  [ ] 3/4  [ ] Полн.</td><td></td></tr>' +
        '<tr><td>Комплектность (ключи, СТС, секретка, запаска)</td><td>[ ] Ключи  [ ] СТС  [ ] Секретка</td><td></td></tr>' +
        '<tr><td>Состояние салона и ценные вещи</td><td>[ ] Ценных вещей нет</td><td></td></tr>' +
      '</tbody></table>' +
      '<p style="margin-top:8px"><strong>Замечания при осмотре:</strong> ' + escapeHtml(safeOrder.inspection || "Без дополнительных замечаний") + '</p>' +
      photoBlock +
      '<p style="margin-top:20px">Сдал (клиент) _____________ &nbsp;&nbsp; Принял (мастер-приёмщик) _____________</p>' +
    '</div>'
  );
}

function buildActHtml(calc, safeOrder, totals, header) {
  const car = safeOrder.car || {};
  const rows = combinedRows(calc, safeOrder);
  const words = calc.rublesInWords ? calc.rublesInWords(totals.total) : "";
  return (
    '<div class="print-sheet">' + header +
      '<h2>Акт выполненных работ № ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(formatDate(safeOrder.closedAt || safeOrder.acceptedAt || new Date())) + '</h2>' +
      '<p><strong>Заказчик:</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
      '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + '</p>' +
      linesTable(rows, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Наименование работы / запчасти", value: (r) => r.name },
        { label: "Ед.", value: (r) => r.unit },
        { label: "Кол-во", value: (r) => r.qty },
        { label: "Цена", value: (r) => formatMoney(r.price) },
        { label: "Скидка %", value: (r) => r.discount },
        { label: "Сумма", value: (r) => formatMoney(r.sum) }
      ]) +
      '<p style="margin-top:12px"><strong>Итого выполнено на сумму: ' + escapeHtml(formatMoney(totals.total)) + '</strong> (Без налога НДС)</p>' +
      (words ? '<p>' + escapeHtml(words) + '</p>' : '') +
      '<p style="margin-top:10px">Вышеперечисленные работы и услуги выполнены полностью и в срок. Автомобиль проверен в присутствии Заказчика, претензий по объёму, качеству и срокам оказания услуг Заказчик не имеет.</p>' +
      '<p style="margin-top:20px">Исполнитель _____________ &nbsp;&nbsp;&nbsp; Заказчик _____________</p>' +
    '</div>'
  );
}

function buildUpdHtml(calc, safeOrder, totals, enterpriseTitle) {
  const car = safeOrder.car || {};
  const rows = combinedRows(calc, safeOrder);
  const docDate = formatDate(safeOrder.closedAt || safeOrder.acceptedAt || new Date());
  return (
    '<div class="print-sheet invoice-sheet">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">' +
        '<div><h1>Универсальный передаточный документ (УПД)</h1><p><strong>Счёт-фактура № ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(docDate) + '</strong></p></div>' +
        '<div style="border:1px solid #334155;padding:4px 10px;font-size:12px"><strong>Статус: 2</strong><br>передаточный документ (акт)</div>' +
      '</div>' +
      '<div class="invoice-parties">' +
        '<p><strong>Продавец:</strong> ' + escapeHtml(enterpriseTitle || "АвтоМастер Онлайн") + '</p>' +
        '<p><strong>Покупатель:</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
        '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + '</p>' +
        '<p><strong>Основание передачи:</strong> Заказ-наряд ' + escapeHtml(safeOrder.number || "—") + ' от ' + escapeHtml(formatDate(safeOrder.acceptedAt)) + ' · Валюта: Российский рубль (643)</p>' +
      '</div>' +
      linesTable(rows, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Наименование товара (описание работ, услуг)", value: (r) => r.name },
        { label: "Ед.", value: (r) => r.unit },
        { label: "Кол-во", value: (r) => r.qty },
        { label: "Цена", value: (r) => formatMoney(r.price) },
        { label: "Стоимость без НДС", value: (r) => formatMoney(r.sum) },
        { label: "Ставка НДС", value: () => "Без НДС" },
        { label: "Всего с НДС", value: (r) => formatMoney(r.sum) }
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
    '<div class="print-sheet">' + header +
      '<h2>Диагностический лист к заказ-наряду ' + escapeHtml(safeOrder.number || "—") + '</h2>' +
      '<p>Дата: ' + escapeHtml(formatDate(diag.date || safeOrder.acceptedAt || new Date())) + ' · Мастер: ' + escapeHtml(diag.master || safeOrder.responsible || "—") + '</p>' +
      '<p><strong>Клиент:</strong> ' + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + '</p>' +
      '<p><strong>Автомобиль:</strong> ' + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + '</p>' +
      '<p><strong>Жалобы клиента:</strong> ' + escapeHtml(diag.complaints || safeOrder.reason || "—") + '</p>' +
      '<table><thead><tr><th>Узел / проверка</th><th>Результат диагностики</th></tr></thead><tbody>' +
        '<tr><td>Компьютерная диагностика (коды ошибок DTC)</td><td>' + escapeHtml(diag.dtc || "—") + '</td></tr>' +
        '<tr><td>Уровень и состояние масла АКПП / КПП</td><td>' + escapeHtml(diag.oil || "—") + '</td></tr>' +
        '<tr><td>Тест-драйв (переключения, толчки, пробуксовки)</td><td>' + escapeHtml(diag.testDrive || "—") + '</td></tr>' +
        '<tr><td>Гидроблок / мехатроник / соленоиды</td><td>' + escapeHtml(diag.valveBody || "—") + '</td></tr>' +
        '<tr><td>Ходовая, течи, привода, опоры</td><td>' + escapeHtml(diag.leaks || "—") + '</td></tr>' +
      '</tbody></table>' +
      '<p style="margin-top:10px"><strong>Заключение и рекомендации:</strong></p>' +
      '<pre class="print-pre">' + escapeHtml(diag.conclusion || safeOrder.recommendations || "—") + '</pre>' +
      '<p style="margin-top:20px">Диагност _____________ &nbsp;&nbsp;&nbsp; Клиент ознакомлен _____________</p>' +
    '</div>'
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
    (extras && Array.isArray(extras.enterprises) && extras.enterprises.length ? extras.enterprises[0] : "АвтоМастер Онлайн");
  const header =
    "<h1>АвтоМастер Онлайн</h1>" +
    (enterpriseTitle ? "<p>" + escapeHtml(enterpriseTitle) + "</p>" : "");

  if (kind === "bill") {
    return buildBillHtml(Object.assign({}, safeOrder, { _payments: payments }), enterpriseTitle);
  }
  if (kind === "invoice") {
    return buildInvoiceHtml(Object.assign({}, safeOrder, { _payments: payments }), enterpriseTitle);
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
    return buildInspectHtml(safeOrder, header, false);
  }
  if (kind === "inspect-photo") {
    return buildInspectHtml(safeOrder, header, true);
  }
  if (kind === "receipt") {
    return (
      '<div class="print-sheet">' + header +
      "<h2>Расписка в приёме автомобиля на ремонт</h2>" +
      "<p>К заказ-наряду <strong>" + escapeHtml(safeOrder.number || "—") + "</strong> от " + escapeHtml(formatDate(safeOrder.acceptedAt)) + "</p>" +
      "<p>Я, представитель " + escapeHtml(enterpriseTitle) + ", принял от клиента <strong>" + escapeHtml(safeOrder.clientName || "—") + "</strong>" + (safeOrder.clientPhone ? " (тел. " + escapeHtml(safeOrder.clientPhone) + ")" : "") + " автомобиль:</p>" +
      "<p><strong>" + escapeHtml(fullCarLine(car)) + "</strong>" + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + "</p>" +
      "<p>Вместе с автомобилем приняты: [ ] Комплект ключей (___ шт.) &nbsp; [ ] СТС &nbsp; [ ] Брелок сигнализации &nbsp; [ ] Секретка</p>" +
      "<p>Причина обращения: " + escapeHtml(safeOrder.reason || "—") + "</p>" +
      "<p style='margin-top:12px'>Сервис обязуется обеспечить сохранность принятого автомобиля и документов на время проведения диагностики и ремонта.</p>" +
      "<p style='margin-top:22px'>Принял (мастер-приёмщик) _____________ &nbsp;&nbsp; Сдал (клиент) _____________</p>" +
      "</div>"
    );
  }
  if (kind === "job") {
    return (
      '<div class="print-sheet">' + header +
      "<h2>Задание на ремонт (лист исполнителя) — " + escapeHtml(safeOrder.number || "—") + "</h2>" +
      "<p>Дата приёма: " + escapeHtml(formatDate(safeOrder.acceptedAt)) + " · Ответственный: " + escapeHtml(safeOrder.responsible || "—") + "</p>" +
      "<p><strong>Клиент:</strong> " + escapeHtml(safeOrder.clientName || "—") + "</p>" +
      "<p><strong>Автомобиль:</strong> " + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + "</p>" +
      (safeOrder.reason ? "<p><strong>Причина обращения:</strong> " + escapeHtml(safeOrder.reason) + "</p>" : "") +
      "<h3>Список работ (без цен)</h3>" +
      linesTable(safeOrder.works, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Наименование работы", value: (row) => row.name || "" },
        { label: "Кол-во", value: (row) => safeNum(row.qty) },
        { label: "Исполнитель", value: (row) => row.executorName || "" },
        { label: "Выполнено", value: () => "[  ]" }
      ]) +
      "<h3>Запчасти и материалы к установке</h3>" +
      linesTable(safeOrder.parts, [
        { label: "№", value: (_, i) => i + 1 },
        { label: "Наименование", value: (row) => row.name || "" },
        { label: "Артикул", value: (row) => row.sku || "" },
        { label: "Кол-во", value: (row) => safeNum(row.qty) },
        { label: "Установлено", value: () => "[  ]" }
      ]) +
      (safeOrder.notes ? "<p style='margin-top:10px'><strong>Примечание:</strong> " + escapeHtml(safeOrder.notes) + "</p>" : "") +
      "<p style='margin-top:20px'>Задание выдал _____________ &nbsp;&nbsp; Работы выполнил (мастер) _____________</p>" +
      "</div>"
    );
  }
  if (kind === "act") {
    return buildActHtml(calc, safeOrder, totals, header);
  }
  if (kind === "upd") {
    return buildUpdHtml(calc, safeOrder, totals, enterpriseTitle);
  }
  if (kind === "recommendations") {
    return (
      '<div class="print-sheet">' + header +
      "<h2>Рекомендации клиенту по эксплуатации и обслуживанию</h2>" +
      "<p>Заказ-наряд: <strong>" + escapeHtml(safeOrder.number || "—") + "</strong> от " + escapeHtml(formatDate(safeOrder.acceptedAt)) + "</p>" +
      "<p><strong>Клиент:</strong> " + escapeHtml(safeOrder.clientName || "—") + (safeOrder.clientPhone ? ", тел. " + escapeHtml(safeOrder.clientPhone) : "") + "</p>" +
      "<p><strong>Автомобиль:</strong> " + escapeHtml(fullCarLine(car)) + (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") + (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") + "</p>" +
      "<h3>Рекомендации сервиса</h3>" +
      "<pre class='print-pre'>" + escapeHtml(safeOrder.recommendations || "1. Контрольная проверка уровня и герметичности масла АКПП через 1 000 км пробега.\n2. Плановая замена масла в АКПП каждые 40 000 – 50 000 км.\n3. Избегать резких нагрузок и пробуксовок на непрогретой коробке передач.") + "</pre>" +
      (safeOrder.notes ? "<p style='margin-top:10px'><strong>Примечание:</strong> " + escapeHtml(safeOrder.notes) + "</p>" : "") +
      "<p style='margin-top:22px'>Мастер-приёмщик _____________ &nbsp;&nbsp; Клиент ознакомлен _____________</p>" +
      "</div>"
    );
  }
  if (kind === "diagnostic") {
    return buildDiagnosticHtml(safeOrder, header);
  }
  return (
    '<div class="print-sheet">' + header +
    "<h2>Заказ-наряд " + escapeHtml(safeOrder.number || "") + "</h2>" +
    "<p>Дата приёма: " + escapeHtml(formatDate(safeOrder.acceptedAt)) + " · Статус: " + escapeHtml(safeOrder.status || "") + "</p>" +
    "<p>Клиент: " + escapeHtml(safeOrder.clientName || "—") + ", тел. " + escapeHtml(safeOrder.clientPhone || "—") + "</p>" +
    "<p>Автомобиль: " + escapeHtml(fullCarLine(car)) + "</p>" +
    (car.vin || car.mileage ? "<p>VIN: " + escapeHtml(car.vin || "—") + " · Пробег: " + escapeHtml(car.mileage || "—") + "</p>" : "") +
    (safeOrder.reason ? "<p>Причина обращения: " + escapeHtml(safeOrder.reason) + "</p>" : "") +
    "<h3>Работы</h3>" +
    linesTable(safeOrder.works, [
      { label: "Наименование", value: (row) => row.name || "" },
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

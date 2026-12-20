"use strict";

const calc = require("../../js/calc");

const DEFAULT_EMPLOYEES = [
  { id: "ad_emp_isaev_vakhid", fullName: "Исаев Вахид Д", shortName: "Исаев В.Д.", position: "Мастер", department: "Сервис", birthDate: "", phone: "", salaryPercent: 0 },
  { id: "ad_emp_mukharyamov", fullName: "Мухарямов Руслан Наилевич", shortName: "Мухарямов Р.Н.", position: "Мастер", department: "Сервис", birthDate: "", phone: "", salaryPercent: 0 },
  { id: "ad_emp_nikolay", fullName: "Николай А А", shortName: "Николай А.А.", position: "Мастер", department: "Сервис", birthDate: "", phone: "", salaryPercent: 0 },
  { id: "ad_emp_svatkovsky", fullName: "Сватковский Сергей Владимирович", shortName: "Сватковский С.В.", position: "Мастер", department: "Сервис", birthDate: "", phone: "", salaryPercent: 0 }
];

function normalizeHeader(value) {
  return String(value || "")
    .replace(/\u00a0/g, " ")
    .replace(/ё/g, "е")
    .replace(/Ё/g, "Е")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function compactHeader(value) {
  return normalizeHeader(value).replace(/[\s._-]+/g, "");
}

function cell(row, aliases) {
  if (!row || typeof row !== "object") return "";
  const keys = Object.keys(row);
  const wanted = (aliases || []).map(compactHeader);
  for (const key of keys) {
    if (wanted.includes(compactHeader(key))) {
      const value = row[key];
      return value == null ? "" : value;
    }
  }
  return "";
}

function text(value) {
  if (value == null) return "";
  if (value instanceof Date) return calc.toIsoDate(value);
  return String(value).trim();
}

function slugId(value, fallback) {
  const raw = text(value) || fallback || "";
  return String(raw).replace(/[\/\s]+/g, "_").replace(/[^\w\u0400-\u04FF.-]+/g, "_") || "unknown";
}

function parseCars(row) {
  const cars = [];
  const keys = Object.keys(row || {});
  const indexes = new Set();
  keys.forEach((key) => {
    const match = String(key).match(/автомобиль\s*\[?\s*(\d+)\s*\]?/i);
    if (match) indexes.add(Number(match[1]));
  });
  const sorted = Array.from(indexes).sort((a, b) => a - b);
  sorted.forEach((index) => {
    const prefixAliases = [
      "Автомобиль[" + index + "].",
      "Автомобиль " + index + ".",
      "Автомобиль" + index + "."
    ];
    const get = (fields) => {
      const aliases = [];
      prefixAliases.forEach((prefix) => fields.forEach((field) => aliases.push(prefix + field)));
      return text(cell(row, aliases));
    };
    const car = {
      make: get(["Марка", "Make"]),
      model: get(["Модель", "Model"]),
      plate: get(["Госномер", "Гос. номер", "Гос номер", "Гос.номер", "Рег. номер"]),
      vin: get(["VIN", "Вин"]),
      year: get(["Год", "Год выпуска", "ГодВыпуска"]),
      color: get(["Цвет"]),
      mileage: get(["Пробег"])
    };
    if (car.make || car.model || car.plate || car.vin) cars.push(car);
  });
  if (!cars.length) {
    const car = {
      make: text(cell(row, ["Марка", "Автомобиль.Марка"])),
      model: text(cell(row, ["Модель", "Автомобиль.Модель"])),
      plate: text(cell(row, ["Госномер", "Гос. номер", "Гос номер"])),
      vin: text(cell(row, ["VIN"])),
      year: text(cell(row, ["Год выпуска", "Год"])),
      color: text(cell(row, ["Цвет"])),
      mileage: text(cell(row, ["Пробег"]))
    };
    if (car.make || car.model || car.plate || car.vin) cars.push(car);
  }
  return cars;
}

function parseClients(rows) {
  return (rows || []).map((row, index) => {
    const sourceId = text(cell(row, ["Идентификатор", "Код", "ID", "Id"])) || String(index + 1);
    const name = text(cell(row, ["Наименование", "Клиент", "ФИО", "Название", "Имя", "Контрагент"]));
    if (!name && !text(cell(row, ["Телефон", "Телефон[1]", "Телефон 1"]))) return null;
    const cars = parseCars(row);
    return {
      id: "ad_client_" + slugId(sourceId, String(index + 1)),
      sourceId,
      name: name || "Без имени",
      type: text(cell(row, ["Тип", "Тип клиента", "Вид"])) || "Физ. лицо",
      phone: text(cell(row, ["Телефон", "Телефон[1]", "Телефон 1", "Мобильный", "Телефоны"])),
      email: text(cell(row, ["Email", "E-mail", "Почта", "Email[1]", "Эл. почта"])),
      inn: text(cell(row, ["ИНН"])),
      discount: calc.num(cell(row, ["Скидка", "Скидка %", "Скидка%"])),
      balance: calc.money(cell(row, ["Баланс", "Долг", "Задолженность", "Сальдо"])),
      comment: text(cell(row, ["Комментарий", "Примечание", "Описание"])),
      cars,
      searchText: [name, text(cell(row, ["Телефон", "Телефон[1]"])), cars.map((car) => [car.make, car.model, car.plate, car.vin].join(" ")).join(" ")].join(" ").toLowerCase()
    };
  }).filter(Boolean);
}

function parseParts(rows) {
  return (rows || []).map((row, index) => {
    const sourceId = text(cell(row, ["Идентификатор", "Код", "ID", "Id"])) || String(index + 1);
    const name = text(cell(row, ["Наименование", "Номенклатура", "Товар", "Название"]));
    if (!name) return null;
    const originalNumber = text(cell(row, ["Оригинальный номер", "Ориг. номер", "ОЕМ", "OEM"]));
    const manufacturerNumber = text(cell(row, ["Номер производителя", "Артикул производителя", "Кат. номер"]));
    const barcode = text(cell(row, ["Штрихкод", "Штрих-код", "Barcode"]));
    const sku = text(cell(row, ["Артикул", "Код номенклатуры", "SKU"])) || originalNumber || manufacturerNumber;
    const stock = calc.num(cell(row, ["Остаток", "Количество", "Кол-во", "Наличие"]));
    return {
      id: "ad_part_" + slugId(sourceId, String(index + 1)),
      sourceId,
      name,
      sku,
      originalNumber,
      manufacturerNumber,
      barcode,
      manufacturer: text(cell(row, ["Производитель", "Бренд", "Марка"])),
      group: text(cell(row, ["Группа", "Группа номенклатуры", "Категория"])),
      unit: text(cell(row, ["Единица измерения", "Ед.", "Ед. изм."])) || "шт",
      purchasePrice: calc.money(cell(row, ["Цена закупки", "Закупочная цена", "ЦенаЗакупки", "Себестоимость"])),
      salePrice: calc.money(cell(row, ["Цена продажи", "Розничная цена", "Цена", "Цена продажи, руб"])),
      receipts: calc.num(cell(row, ["Приход", "Поступило"])),
      issues: calc.num(cell(row, ["Расход", "Списано", "Реализовано"])),
      stock,
      minStock: calc.num(cell(row, ["Мин. остаток", "Минимальный остаток", "Мин остаток", "Неснижаемый остаток"])),
      warehouse: text(cell(row, ["Склад"])) || "Основной",
      searchText: [name, sku, originalNumber, manufacturerNumber, barcode, text(cell(row, ["Производитель", "Бренд"])), text(cell(row, ["Группа"]))].join(" ").toLowerCase()
    };
  }).filter(Boolean);
}

function parseWorks(rows) {
  return (rows || []).map((row, index) => {
    const sourceId = text(cell(row, ["Идентификатор", "Код", "ID", "Id"])) || String(index + 1);
    const name = text(cell(row, ["Наименование", "Работа", "Название", "Услуга"]));
    if (!name) return null;
    return {
      id: "ad_work_" + slugId(sourceId, String(index + 1)),
      sourceId,
      name,
      group: text(cell(row, ["Группа", "Группа работ", "Категория"])),
      price: calc.money(cell(row, ["Цена", "Стоимость", "Цена, руб"])),
      normHours: calc.num(cell(row, ["Нормочасы", "Нормочас", "Норма времени", "Н/ч", "Нормо-часы", "Количество н/ч"])),
      searchText: [name, text(cell(row, ["Группа", "Группа работ"]))].join(" ").toLowerCase()
    };
  }).filter(Boolean);
}

function normalizeOrderNumber(value) {
  const raw = text(value).toUpperCase().replace("ZN", "ЗН").replace(/\s+/g, "");
  if (!raw) return "";
  if (/^ЗН-?\d+$/i.test(raw) || /^ЗН\d+$/i.test(raw)) {
    const digits = raw.replace(/\D/g, "");
    return "ЗН-" + digits;
  }
  if (/^\d+$/.test(raw)) return "ЗН-" + raw;
  return text(value);
}

function orderDocId(number) {
  return "ad_order_" + slugId(normalizeOrderNumber(number) || number, "unknown");
}

function parseCarText(value) {
  const raw = text(value);
  if (!raw) return { make: "", model: "", plate: "", vin: "", year: "", color: "", mileage: "" };
  const vinMatch = raw.match(/\b([A-HJ-NPR-Z0-9]{11,17})\b/i);
  const plateMatch = raw.match(/\b([АВЕКМНОРСТУХABEKMHOPCTYX]\d{3}[АВЕКМНОРСТУХABEKMHOPCTYX]{2}\d{2,3})\b/i);
  return {
    make: "",
    model: raw,
    plate: plateMatch ? plateMatch[1] : "",
    vin: vinMatch ? vinMatch[1] : "",
    year: "",
    color: "",
    mileage: ""
  };
}

function parseRegistryOrders(rows, options) {
  const includeUndated = !!(options && options.includeUndated);
  return (rows || []).map((row) => {
    const number = normalizeOrderNumber(cell(row, ["Номер", "Номер документа", "№", "Заказ-наряд", "Документ"]));
    if (!number) return null;
    const acceptedAt = calc.toIsoDate(cell(row, ["Дата", "Дата приема", "Дата приёма", "Дата начала", "Дата создания", "Дата документа"]));
    const closedAt = calc.toIsoDate(cell(row, ["Дата закрытия", "Дата окончания", "Закрыт"]));
    const undated = !acceptedAt && !closedAt;
    const numeric = Number(String(number).replace(/\D/g, ""));
    if (undated && !includeUndated && numeric >= 5 && numeric <= 10) return null;
    if (undated && !includeUndated && !acceptedAt) {
      // keep dated-looking numbers even if date missing, except the known undated range
    }
    const carText = text(cell(row, ["Автомобиль", "Машина"]));
    const car = {
      make: text(cell(row, ["Марка"])) || parseCarText(carText).make,
      model: text(cell(row, ["Модель"])) || parseCarText(carText).model,
      plate: text(cell(row, ["Госномер", "Гос. номер", "Гос номер"])) || parseCarText(carText).plate,
      vin: text(cell(row, ["VIN"])) || parseCarText(carText).vin,
      year: text(cell(row, ["Год выпуска", "Год"])),
      color: text(cell(row, ["Цвет"])),
      mileage: text(cell(row, ["Пробег"]))
    };
    const total = calc.money(cell(row, ["Сумма", "Сумма заказ-наряда", "Итого", "Всего"]));
    const paid = calc.money(cell(row, ["Оплачено", "Оплата", "Сумма оплаты"]));
    const balanceRaw = cell(row, ["Долг", "Баланс", "Задолженность", "Остаток"]);
    const balance = balanceRaw === "" ? calc.money(total - paid) : calc.money(balanceRaw);
    const status = text(cell(row, ["Состояние", "Этап", "Статус"])) || "Проведен";
    return {
      id: orderDocId(number),
      number,
      acceptedAt,
      closedAt,
      status: calc.ORDER_STATUSES.includes(status) ? status : (status === "Закрыт" ? "Проведен" : status || "Проведен"),
      enterprise: text(cell(row, ["Предприятие", "Организация"])) || "ИП Исаев Магомед Исаевич",
      clientName: text(cell(row, ["Клиент", "Контрагент", "Заказчик"])),
      clientPhone: text(cell(row, ["Телефон", "Телефон клиента"])),
      car,
      reason: text(cell(row, ["Причина обращения", "Причина", "Неисправность"])),
      notes: text(cell(row, ["Особые отметки", "Примечание", "Комментарий"])),
      recommendations: text(cell(row, ["Рекомендации"])),
      responsible: text(cell(row, ["Ответственный", "Менеджер"])),
      works: [],
      parts: [],
      worksSum: calc.money(cell(row, ["Сумма работ", "Работы"])),
      partsSum: calc.money(cell(row, ["Сумма товаров", "Товары", "Запчасти"])),
      total,
      paid,
      balance,
      hasDebt: balance > 0.009,
      warrantyEnabled: false,
      imported: true
    };
  }).filter(Boolean);
}

function asArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "object") return Object.values(value);
  return [];
}

function pick(obj, keys) {
  if (!obj) return "";
  for (const key of keys) {
    if (obj[key] != null && obj[key] !== "") return obj[key];
  }
  return "";
}

function normalizeLine(item, kind) {
  if (!item) return null;
  if (typeof item === "string") {
    return { name: item, qty: 1, price: 0, discount: 0, total: 0, kind: kind || "stock" };
  }
  const qty = calc.num(pick(item, ["qty", "quantity", "Количество", "Кол-во", "колво"])) || 1;
  const price = calc.money(pick(item, ["price", "Цена", "стоимость", "Стоимость"]));
  const discount = calc.num(pick(item, ["discount", "Скидка", "скидка"]));
  const totalRaw = pick(item, ["total", "sum", "Сумма", "Итого"]);
  return {
    name: text(pick(item, ["name", "title", "Наименование", "Работа", "Товар", "Номенклатура"])),
    sku: text(pick(item, ["sku", "article", "Артикул", "Оригинальный номер"])),
    qty,
    price,
    discount,
    total: totalRaw === "" ? calc.lineTotal(qty, price, discount) : calc.money(totalRaw),
    executorName: text(pick(item, ["executorName", "executor", "Исполнитель", "исполнитель"])),
    warehouse: text(pick(item, ["warehouse", "Склад"])) || "Основной",
    kind: text(pick(item, ["kind", "type", "Тип"])) || kind || "stock",
    purchasePrice: calc.money(pick(item, ["purchasePrice", "Цена закупки"])),
    normHours: calc.num(pick(item, ["normHours", "Нормочасы"]))
  };
}

function normalizePayment(item, order) {
  if (!item) return null;
  const amount = calc.money(pick(item, ["amount", "sum", "Сумма", "Оплата"]));
  if (!amount) return null;
  return {
    amount,
    date: calc.toIsoDate(pick(item, ["date", "Дата", "acceptedAt"])) || (order && order.acceptedAt) || "",
    method: text(pick(item, ["method", "Способ", "Касса"])) || "Касса",
    comment: text(pick(item, ["comment", "Комментарий", "Примечание"])),
    type: text(pick(item, ["type", "Тип"])) || "income",
    kind: text(pick(item, ["kind"])) || "pko"
  };
}

function extractOrders6m(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.orders)) return payload.orders;
  if (payload.orders && typeof payload.orders === "object") {
    return Object.keys(payload.orders).map((key) => Object.assign({ number: key }, payload.orders[key]));
  }
  return Object.keys(payload).map((key) => {
    const value = payload[key];
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return Object.assign({ number: value.number || key }, value);
  }).filter(Boolean);
}

function enrichOrders(registryOrders, detailsPayload) {
  const byNumber = new Map();
  (registryOrders || []).forEach((order) => byNumber.set(order.number, Object.assign({}, order)));
  extractOrders6m(detailsPayload).forEach((detail) => {
    const number = normalizeOrderNumber(pick(detail, ["number", "Номер", "id", "orderNumber"]));
    if (!number) return;
    const current = byNumber.get(number) || {
      id: orderDocId(number),
      number,
      works: [],
      parts: [],
      imported: true
    };
    const client = detail.client && typeof detail.client === "object" ? detail.client : {};
    const car = detail.car && typeof detail.car === "object" ? detail.car : (detail.vehicle && typeof detail.vehicle === "object" ? detail.vehicle : {});
    const works = asArray(detail.works || detail.Работы).map((item) => normalizeLine(item, "work")).filter((item) => item && item.name);
    const partsSource = detail.parts || detail.goods || detail.Товары || detail.Запчасти || [];
    const parts = asArray(partsSource).map((item) => normalizeLine(item, item && (item.kind || item.type) || "stock")).filter((item) => item && item.name);
    const payments = asArray(detail.payments || detail.Платежи).map((item) => normalizePayment(item, current)).filter(Boolean);
    const acceptedAt = calc.toIsoDate(pick(detail, ["acceptedAt", "date", "Дата", "Дата приема", "createdAt"])) || current.acceptedAt || "";
    const closedAt = calc.toIsoDate(pick(detail, ["closedAt", "Дата закрытия"])) || current.closedAt || "";
    const next = Object.assign({}, current, {
      acceptedAt,
      closedAt,
      status: text(pick(detail, ["status", "Статус", "Состояние"])) || current.status || "Проведен",
      enterprise: text(pick(detail, ["enterprise", "Предприятие"])) || current.enterprise || "ИП Исаев Магомед Исаевич",
      clientName: text(pick(detail, ["clientName", "Клиент"])) || text(pick(client, ["name", "Наименование"])) || current.clientName || "",
      clientPhone: text(pick(detail, ["clientPhone", "phone", "Телефон"])) || text(pick(client, ["phone", "Телефон"])) || current.clientPhone || "",
      car: {
        make: text(pick(car, ["make", "Марка"])) || text(pick(detail, ["make", "Марка"])) || (current.car && current.car.make) || "",
        model: text(pick(car, ["model", "Модель"])) || text(pick(detail, ["model", "Модель"])) || (current.car && current.car.model) || "",
        plate: text(pick(car, ["plate", "Госномер", "Гос. номер"])) || text(pick(detail, ["plate", "Госномер"])) || (current.car && current.car.plate) || "",
        vin: text(pick(car, ["vin", "VIN"])) || text(pick(detail, ["vin", "VIN"])) || (current.car && current.car.vin) || "",
        year: text(pick(car, ["year", "Год"])) || (current.car && current.car.year) || "",
        color: text(pick(car, ["color", "Цвет"])) || (current.car && current.car.color) || "",
        mileage: text(pick(car, ["mileage", "Пробег"])) || text(pick(detail, ["mileage", "Пробег"])) || (current.car && current.car.mileage) || ""
      },
      reason: text(pick(detail, ["reason", "Причина обращения", "Причина"])) || current.reason || "",
      notes: text(pick(detail, ["notes", "Особые отметки"])) || current.notes || "",
      recommendations: text(pick(detail, ["recommendations", "Рекомендации"])) || current.recommendations || "",
      responsible: text(pick(detail, ["responsible", "Ответственный"])) || current.responsible || "",
      works: works.length ? works : (current.works || []),
      parts: parts.length ? parts : (current.parts || []),
      detailPayments: payments
    });
    const totals = calc.orderTotals(next, payments.length ? payments : null);
    next.worksSum = totals.worksSum || next.worksSum || 0;
    next.partsSum = totals.partsSum || next.partsSum || 0;
    next.total = totals.total || next.total || 0;
    next.paid = payments.length ? totals.paid : (next.paid || 0);
    next.balance = payments.length ? totals.balance : (next.balance != null ? next.balance : calc.money((next.total || 0) - (next.paid || 0)));
    next.hasDebt = next.balance > 0.009;
    byNumber.set(number, next);
  });
  return Array.from(byNumber.values());
}

function derivePayments(orders) {
  const payments = [];
  (orders || []).forEach((order) => {
    const details = order.detailPayments || [];
    if (details.length) {
      details.forEach((payment, index) => {
        payments.push({
          id: "ad_pay_" + slugId(order.number, "order") + "_" + (index + 1),
          workOrderId: order.id,
          workOrderNumber: order.number,
          clientName: order.clientName || "",
          date: payment.date || order.acceptedAt || "",
          amount: payment.amount,
          type: payment.type || "income",
          kind: payment.kind || "pko",
          method: payment.method || "Касса",
          comment: payment.comment || ("Оплата " + order.number)
        });
      });
      return;
    }
    if (calc.num(order.paid) > 0) {
      payments.push({
        id: "ad_pay_" + slugId(order.number, "order") + "_1",
        workOrderId: order.id,
        workOrderNumber: order.number,
        clientName: order.clientName || "",
        date: order.closedAt || order.acceptedAt || "",
        amount: calc.money(order.paid),
        type: "income",
        kind: "pko",
        method: "Касса",
        comment: "Оплата " + order.number
      });
    }
  });
  return payments;
}

function warrantySettings(templateText) {
  return {
    id: "warranty",
    text: String(templateText || "").trim(),
    months: 6,
    rubberMonths: 2,
    updatedAt: new Date().toISOString()
  };
}

function defaultEmployees() {
  return DEFAULT_EMPLOYEES.map((item) => Object.assign({}, item, {
    searchText: [item.fullName, item.shortName, item.position].join(" ").toLowerCase()
  }));
}

function linkOrdersToClients(orders, clients) {
  const byName = new Map();
  const byPhone = new Map();
  (clients || []).forEach((client) => {
    if (client.name) byName.set(client.name.toLowerCase(), client);
    if (client.phone) byPhone.set(String(client.phone).replace(/\D/g, ""), client);
  });
  return (orders || []).map((order) => {
    const phoneKey = String(order.clientPhone || "").replace(/\D/g, "");
    const client = (phoneKey && byPhone.get(phoneKey)) || byName.get(String(order.clientName || "").toLowerCase());
    if (!client) return order;
    return Object.assign({}, order, {
      clientId: client.id,
      clientName: order.clientName || client.name,
      clientPhone: order.clientPhone || client.phone
    });
  });
}

module.exports = {
  DEFAULT_EMPLOYEES,
  normalizeHeader,
  cell,
  parseCars,
  parseClients,
  parseParts,
  parseWorks,
  parseRegistryOrders,
  normalizeOrderNumber,
  orderDocId,
  enrichOrders,
  derivePayments,
  warrantySettings,
  defaultEmployees,
  linkOrdersToClients,
  extractOrders6m
};

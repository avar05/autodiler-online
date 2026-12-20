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
  return normalizeHeader(value).replace(/[\s._:-]+/g, "");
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

function extractClientContacts(row) {
  let phone = text(cell(row, ["Телефон", "Телефон[1]", "Телефон 1", "Мобильный", "Телефоны"]));
  let email = text(cell(row, ["Email", "E-mail", "Почта", "Email[1]", "Эл. почта"]));
  for (let i = 1; i <= 5; i += 1) {
    const type = normalizeHeader(cell(row, ["Контактная персона[1].Контакты[" + i + "].Тип"]));
    const val = text(cell(row, ["Контактная персона[1].Контакты[" + i + "].Значение"]));
    if (!val) continue;
    if (!phone && (type.includes("телефон") || type.includes("моб") || (!type && /\d{7,}/.test(val.replace(/\D/g, ""))))) {
      phone = val;
    } else if (!email && (type.includes("почт") || type.includes("mail") || val.includes("@"))) {
      email = val;
    }
  }
  return { phone, email };
}

function normalizeClientType(raw) {
  const val = text(raw);
  if (!val) return "Физ. лицо";
  if (/^фл$/i.test(val)) return "Физ. лицо";
  if (/^юл$/i.test(val)) return "Юр. лицо";
  return val;
}

function parseClients(rows) {
  return (rows || []).map((row, index) => {
    const sourceId = text(cell(row, ["Идентификатор", "Код", "ID", "Id"])) || String(index + 1);
    const contactFio = [
      text(cell(row, ["Контактная персона[1].Фамилия"])),
      text(cell(row, ["Контактная персона[1].Имя"])),
      text(cell(row, ["Контактная персона[1].Отчество"]))
    ].filter(Boolean).join(" ");
    const name = text(cell(row, [
      "Наименование",
      "Наименование в программе",
      "Наименование для документов",
      "Клиент",
      "ФИО",
      "Название",
      "Имя",
      "Контрагент"
    ])) || contactFio;
    const contacts = extractClientContacts(row);
    if (!name && !contacts.phone && !contacts.email) return null;
    const cars = parseCars(row);
    return {
      id: "ad_client_" + slugId(sourceId, String(index + 1)),
      sourceId,
      name: name || "Без имени",
      type: normalizeClientType(cell(row, ["Тип", "Тип клиента", "Вид"])),
      phone: contacts.phone,
      email: contacts.email,
      inn: text(cell(row, ["ИНН"])),
      discount: calc.num(cell(row, ["Скидка", "Скидка %", "Скидка%", "Скидка на товары", "Скидка на работы"])),
      balance: calc.money(cell(row, ["Баланс", "Долг", "Задолженность", "Сальдо"])),
      comment: text(cell(row, ["Комментарий", "Примечание", "Описание"])),
      cars,
      searchText: [name, contacts.phone, cars.map((car) => [car.make, car.model, car.plate, car.vin].join(" ")).join(" ")].join(" ").toLowerCase()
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
    const receipts = calc.num(cell(row, ["Приход", "Поступило"]));
    const issues = calc.num(cell(row, ["Расход", "Списано", "Реализовано"]));
    const stockRaw = cell(row, ["Остаток", "Количество", "Кол-во", "Наличие"]);
    const stock = stockRaw !== "" ? calc.num(stockRaw) : Math.max(0, calc.money(receipts - issues));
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
      purchasePrice: calc.money(cell(row, ["Цена закупки", "Закупочная цена", "ЦенаЗакупки", "Себестоимость", "Цена прихода"])),
      salePrice: calc.money(cell(row, ["Цена продажи", "Цена: Цена продажи", "Розничная цена", "Цена", "Цена продажи, руб"])),
      receipts,
      issues,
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
    const normHours = calc.num(cell(row, ["Нормочасы", "Нормочас", "Норма времени", "Н/ч", "Нормо-часы", "Количество н/ч"]));
    const fixedPrice = calc.money(cell(row, ["Цена", "Фиксированная стоимость", "Стоимость", "Цена, руб"]));
    const hourRate = calc.money(cell(row, ["Стоимость нормочаса"]));
    const price = fixedPrice || (hourRate && normHours ? calc.money(hourRate * normHours) : 0);
    return {
      id: "ad_work_" + slugId(sourceId, String(index + 1)),
      sourceId,
      name,
      group: text(cell(row, ["Группа", "Группа работ", "Категория"])),
      price,
      normHours,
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
  const vinExplicit = raw.match(/VIN\s+([A-HJ-NPR-Z0-9]{11,17})/i);
  const vinMatch = vinExplicit || raw.match(/\b([A-HJ-NPR-Z0-9]{11,17})\b/i);
  const plateExplicit = raw.match(/plate\s+([^/\s]+)/i);
  const plateMatch = plateExplicit || raw.match(/\b([АВЕКМНОРСТУХABEKMHOPCTYX]\d{3}[АВЕКМНОРСТУХABEKMHOPCTYX]{2}\d{2,3})\b/i);
  const head = raw.split("/")[0].trim();
  const parts = head.split(/\s+/);
  const make = parts.length > 1 ? parts[0] : "";
  const model = parts.length > 1 ? parts.slice(1).join(" ") : head;
  return {
    make,
    model,
    plate: plateMatch ? plateMatch[1].trim() : "",
    vin: vinMatch ? vinMatch[1].trim() : "",
    year: "",
    color: "",
    mileage: ""
  };
}

function parseClientText(value) {
  const raw = text(value);
  if (!raw) return { name: "", phone: "" };
  const phoneMatch = raw.match(/(\+?\d[\d\s()+-]{8,}\d)/);
  if (!phoneMatch) return { name: raw, phone: "" };
  const phone = phoneMatch[1].trim();
  const name = raw.replace(phoneMatch[0], "").trim();
  return { name, phone };
}

function normalizeStatus(raw, fallback) {
  const val = text(raw);
  if (!val) return fallback || "Черновик";
  if (calc.ORDER_STATUSES.includes(val)) return val;
  if (/черновик/i.test(val)) return "Черновик";
  if (/закрыт|проведен|проведён/i.test(val)) return "Проведен";
  if (/отмен/i.test(val)) return "Отменен";
  if (/готов/i.test(val)) return "Готов";
  if (/выдан/i.test(val)) return "Выдан";
  if (/работ/i.test(val)) return "В работе";
  if (/нов/i.test(val)) return "Новый";
  return fallback || "Черновик";
}

function parseRegistryOrders(rows, options) {
  const includeUndated = !!(options && options.includeUndated);
  return (rows || []).map((row) => {
    const number = normalizeOrderNumber(cell(row, ["Номер", "Номер документа", "№", "Заказ-наряд", "Документ"]));
    if (!number) return null;
    const acceptedAt = calc.toIsoDate(cell(row, ["Дата", "Дата приема", "Дата приёма", "Дата начала", "Дата создания", "Дата документа"]));
    const closedAtRaw = cell(row, ["Дата закрытия", "Дата окончания", "Закрыт"]);
    const closedAt = /нет даты/i.test(String(closedAtRaw || "")) ? "" : calc.toIsoDate(closedAtRaw);
    const undated = !acceptedAt && !closedAt;
    const numeric = Number(String(number).replace(/\D/g, ""));
    if (undated && !includeUndated && numeric >= 5 && numeric <= 10) return null;
    const carText = text(cell(row, ["Автомобиль", "Машина"]));
    const parsedCar = parseCarText(carText);
    const car = {
      make: text(cell(row, ["Марка"])) || parsedCar.make,
      model: text(cell(row, ["Модель"])) || parsedCar.model,
      plate: text(cell(row, ["Госномер", "Гос. номер", "Гос номер"])) || parsedCar.plate,
      vin: text(cell(row, ["VIN"])) || parsedCar.vin,
      year: text(cell(row, ["Год выпуска", "Год"])),
      color: text(cell(row, ["Цвет"])),
      mileage: text(cell(row, ["Пробег"]))
    };
    const total = calc.money(cell(row, ["Сумма", "Сумма заказ-наряда", "Итого", "Всего"]));
    const paidRaw = cell(row, ["Оплачено", "Оплата", "Сумма оплаты"]);
    const balanceRaw = cell(row, ["Баланс по заказ-наряду", "Долг", "Баланс", "Задолженность", "Остаток"]);
    let paid;
    let balance;
    if (paidRaw !== "") {
      paid = calc.money(paidRaw);
      balance = balanceRaw === "" ? calc.money(total - paid) : Math.abs(calc.money(balanceRaw));
    } else if (balanceRaw !== "") {
      const bVal = calc.money(balanceRaw);
      // In AutoDealer registry, negative balance (-170000) means unpaid debt; 0 means fully paid.
      balance = bVal < 0 ? Math.abs(bVal) : bVal;
      paid = Math.max(0, calc.money(total - balance));
    } else {
      paid = 0;
      balance = total;
    }
    const statusRaw = text(cell(row, ["Состояние", "Этап", "Статус"]));
    const status = normalizeStatus(statusRaw, statusRaw ? "Проведен" : "Черновик");
    return {
      id: orderDocId(number),
      number,
      acceptedAt,
      closedAt,
      status,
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

function parseLeadingNum(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const m = String(value || "").replace(/\s+/g, "").replace(",", ".").match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : 0;
}

function normalizeLine(item, kind) {
  if (!item) return null;
  if (typeof item === "string") {
    return { name: item, qty: 1, price: 0, discount: 0, total: 0, kind: kind || "stock" };
  }
  if (Array.isArray(item)) {
    const name = text(item[0]);
    if (!name) return null;
    const qty = parseLeadingNum(item[1]) || 1;
    const price = calc.money(parseLeadingNum(item[2]));
    const total = item.length >= 4 && item[3] !== "" && item[3] != null
      ? calc.money(parseLeadingNum(item[3]))
      : calc.lineTotal(qty, price, 0);
    const rawExec = item.length >= 5 ? text(item[4]) : "";
    const executorName = /не указан/i.test(rawExec) ? "" : rawExec;
    return {
      name,
      sku: "",
      qty,
      price,
      discount: 0,
      total,
      executorName,
      warehouse: "Основной",
      kind: kind || "stock",
      purchasePrice: 0,
      normHours: kind === "work" ? qty : 0
    };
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
  if (Array.isArray(item)) {
    // ["ПД-393", "16.12.2026", "ПРОВЕДЕН", 13600, "Наличные/Касса", "Ревенко Елена"]
    const docNum = text(item[0]);
    const date = calc.toIsoDate(item[1]) || (order && order.acceptedAt) || "";
    const amount = calc.money(parseLeadingNum(item[3]));
    if (!amount) return null;
    return {
      amount,
      date,
      method: text(item[4]) || "Касса",
      comment: docNum ? ("Оплата " + docNum) : "",
      type: "income",
      kind: "pko"
    };
  }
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
    const clientObj = detail.client && typeof detail.client === "object" ? detail.client : null;
    const clientParsed = typeof detail.client === "string" ? parseClientText(detail.client) : { name: "", phone: "" };
    const carObj = detail.car && typeof detail.car === "object"
      ? detail.car
      : (detail.vehicle && typeof detail.vehicle === "object" ? detail.vehicle : null);
    const carParsed = typeof detail.car === "string" ? parseCarText(detail.car) : { make: "", model: "", plate: "", vin: "", year: "", color: "", mileage: "" };
    const works = asArray(detail.works || detail.Работы).map((item) => normalizeLine(item, "work")).filter((item) => item && item.name);
    const partsSource = detail.parts || detail.goods || detail.Товары || detail.Запчасти || [];
    const parts = asArray(partsSource).map((item) => normalizeLine(item, (item && !Array.isArray(item) && (item.kind || item.type)) || "stock")).filter((item) => item && item.name);
    const payments = asArray(detail.payments || detail.Платежи).map((item) => normalizePayment(item, current)).filter(Boolean);
    const acceptedAt = calc.toIsoDate(pick(detail, ["acceptedAt", "accepted", "date", "Дата", "Дата приема", "createdAt"])) || current.acceptedAt || "";
    const closedAt = calc.toIsoDate(pick(detail, ["closedAt", "Дата закрытия"])) || current.closedAt || "";
    const statusRaw = text(pick(detail, ["status", "Статус", "Состояние"]));
    const next = Object.assign({}, current, {
      acceptedAt,
      closedAt,
      status: statusRaw ? normalizeStatus(statusRaw, current.status || "Черновик") : (current.status || "Черновик"),
      enterprise: text(pick(detail, ["enterprise", "Предприятие"])) || current.enterprise || "ИП Исаев Магомед Исаевич",
      clientName: text(pick(detail, ["clientName", "Клиент"])) || (clientObj ? text(pick(clientObj, ["name", "Наименование"])) : clientParsed.name) || current.clientName || "",
      clientPhone: text(pick(detail, ["clientPhone", "phone", "Телефон"])) || (clientObj ? text(pick(clientObj, ["phone", "Телефон"])) : clientParsed.phone) || current.clientPhone || "",
      car: {
        make: (carObj ? text(pick(carObj, ["make", "Марка"])) : carParsed.make) || text(pick(detail, ["make", "Марка"])) || (current.car && current.car.make) || "",
        model: (carObj ? text(pick(carObj, ["model", "Модель"])) : carParsed.model) || text(pick(detail, ["model", "Модель"])) || (current.car && current.car.model) || "",
        plate: (carObj ? text(pick(carObj, ["plate", "Госномер", "Гос. номер"])) : carParsed.plate) || text(pick(detail, ["plate", "Госномер"])) || (current.car && current.car.plate) || "",
        vin: (carObj ? text(pick(carObj, ["vin", "VIN"])) : carParsed.vin) || text(pick(detail, ["vin", "VIN"])) || (current.car && current.car.vin) || "",
        year: (carObj ? text(pick(carObj, ["year", "Год"])) : "") || (current.car && current.car.year) || "",
        color: (carObj ? text(pick(carObj, ["color", "Цвет"])) : "") || (current.car && current.car.color) || "",
        mileage: (carObj ? text(pick(carObj, ["mileage", "Пробег"])) : "") || text(pick(detail, ["mileage", "Пробег"])) || (current.car && current.car.mileage) || ""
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
    next.total = (detail.total != null ? calc.money(detail.total) : 0) || totals.total || next.total || 0;
    if (payments.length) {
      next.paid = totals.paid;
      next.balance = Math.max(0, calc.money(next.total - next.paid));
    } else if (detail.balance != null && detail.balance !== "") {
      const bVal = calc.money(detail.balance);
      next.balance = bVal < 0 ? Math.abs(bVal) : bVal;
      next.paid = Math.max(0, calc.money(next.total - next.balance));
    } else {
      next.paid = next.paid || 0;
      next.balance = next.balance != null ? next.balance : calc.money((next.total || 0) - (next.paid || 0));
    }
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

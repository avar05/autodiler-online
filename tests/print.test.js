import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const calc = require("../js/calc.js");
globalThis.AmoCalc = calc;
globalThis.window = { AmoCalc: calc };

const {
  buildPrintHtml,
  buildBillHtml,
  buildInvoiceHtml,
  buildBarcodeDigits,
  buildBarcodeSvg,
  formatDocAmount,
  formatAcceptedDateTime,
  resolveEnterprise
} = await import("../js/print.js");

const SAMPLE_ENTERPRISES = [
  {
    name: "ИП Иванов Иван Иванович",
    inn: "770012345678",
    address: "123456, Россия, г. Москва, ул. Примерная, д. 1",
    phone: "+7 (495) 000-00-00",
    master: "ИВАНОВ И. И."
  },
  "Вторая организация"
];

function makeSampleOrder(overrides) {
  return Object.assign({
    id: "wo_363",
    number: "ЗН-363",
    status: "Черновик",
    enterprise: "ИП Иванов Иван Иванович",
    acceptedAt: "2026-12-17T11:17:00",
    clientName: "Петров Пётр Петрович",
    clientPhone: "+7 (900) 111-22-33",
    car: {
      make: "Toyota",
      model: "Camry",
      year: "2021",
      color: "Белый",
      vin: "XW7BN4HK40S111316",
      plate: "C580KM550",
      mileage: "85 000"
    },
    works: [
      { name: "Монтаж/демонтаж КПП", qty: 1, price: 20000, discount: 0 },
      { name: "Промывка системы охл. КПП Внутри", qty: 1, price: 1000, discount: 0 }
    ],
    parts: [
      { name: "Акпп в обмен", sku: "", qty: 1, unit: "шт", price: 130000, discount: 0 },
      { name: "Масло ATF", sku: "", qty: 10, unit: "шт", price: 1650, discount: 0 },
      { name: "Расходные материалы", sku: "", qty: 1, unit: "шт", price: 2500, discount: 0 }
    ],
    warrantyEnabled: false,
    warrantyPreset: "none"
  }, overrides || {});
}

test("Work Order print renders AutoDealer 1-to-1 preliminary layout without app branding or disabled warranty", () => {
  const html = buildPrintHtml("order", makeSampleOrder(), {
    payments: [],
    enterprises: SAMPLE_ENTERPRISES
  });

  // Enterprise header, NO АвтоМастер Онлайн branding
  assert.doesNotMatch(html, /АвтоМастер Онлайн/);
  assert.ok(html.includes("ИП Иванов Иван Иванович, ИНН 770012345678"));
  assert.ok(html.includes("123456, Россия, г. Москва, ул. Примерная, д. 1"));

  // Barcode SVG + Принят timestamp
  assert.ok(html.includes('<svg class="wo-barcode-svg"'));
  assert.ok(html.includes("Принят: 17.12.2026 11:17"));

  // Preliminary title for Черновик
  assert.ok(html.includes('<h1 class="wo-title">Предварительный заказ-наряд № ЗН-363</h1>'));

  // 2-column customer & vehicle info grid
  assert.match(html, /Заказчик:<\/td><td[^>]*>Петров Пётр Петрович/);
  assert.match(html, /Адрес, тел\.:<\/td><td[^>]*>\+7 \(900\) 111-22-33/);
  assert.match(html, /Модель:<\/td><td[^>]*>Toyota Camry/);
  assert.match(html, /Год выпуска:<\/td><td[^>]*>2021/);
  assert.match(html, /VIN-номер:<\/td><td[^>]*>XW7BN4HK40S111316/);
  assert.match(html, /Цвет:<\/td><td[^>]*>Белый/);
  assert.match(html, /Гос\.номер:<\/td><td[^>]*>C580KM550/);
  assert.match(html, /Пробег:<\/td><td[^>]*>85 000/);
  assert.match(html, /Плательщик:<\/td><td[^>]*>Петров Пётр Петрович/);

  // Table 1: Выполненные работы (8 columns + Итого)
  assert.ok(html.includes("Выполненные работы"));
  for (const col of ["№", "Код работы", "Наименование", "Крат", "Цена", "Врем", "Стоим.", "Сумма"]) {
    assert.ok(html.includes(col), "Missing works column: " + col);
  }
  assert.ok(html.includes("20\u00A0000,00"));
  assert.ok(html.includes("21\u00A0000,00"));

  // Table 2: Запасные части и материалы (Количество + шт + Итого qty 12 & sum 149 000,00)
  assert.ok(html.includes("Запасные части и материалы"));
  assert.ok(html.includes("Количество"));
  assert.ok(html.includes(">12<"));
  assert.ok(html.includes("149\u00A0000,00"));
  assert.ok(!html.includes("₽"), "Work order table must not contain ruble symbol");

  // Totals block
  assert.ok(html.includes("Сумма документа:"));
  assert.ok(html.includes("170\u00A0000,00 (Без НДС)"));
  assert.ok(html.includes("Задолженность:"));

  // Consent clause & signatures with master
  assert.ok(html.includes("С объемом работ и первоначальной стоимостью согласен."));
  assert.ok(html.includes("Мастер-приемщик:"));
  assert.ok(html.includes("ИВАНОВ И. И."));

  // Warranty disabled -> NOT printed
  assert.doesNotMatch(html, /Гарантийные обязательства/);
  assert.doesNotMatch(html, /Без гарантии/);
});

test("Work Order print uses active title, shows Оплачено when fully paid, and shows warranty only when enabled", () => {
  const order = makeSampleOrder({
    status: "Выполнен",
    warrantyEnabled: true,
    warrantyPreset: "6m",
    warrantyStart: "2026-12-17",
    warrantyEnd: "2027-06-17"
  });
  const html = buildPrintHtml("order", order, {
    payments: [{ workOrderId: "wo_363", amount: 170000, type: "income" }],
    enterprises: SAMPLE_ENTERPRISES
  });

  assert.ok(html.includes('<h1 class="wo-title">Заказ-наряд № ЗН-363</h1>'));
  assert.ok(!html.includes("Предварительный заказ-наряд"));
  assert.ok(html.includes("Оплачено:"));
  assert.ok(!html.includes("Задолженность:"));
  assert.ok(html.includes("Гарантийные обязательства"));
});

test("Act and Warranty documents share clean enterprise header without app branding", () => {
  const order = makeSampleOrder({ status: "Выполнен", warrantyEnabled: true, warrantyPreset: "6m" });
  const actHtml = buildPrintHtml("act", order, { payments: [], enterprises: SAMPLE_ENTERPRISES });
  const warHtml = buildPrintHtml("warranty", order, { payments: [], enterprises: SAMPLE_ENTERPRISES });

  for (const docHtml of [actHtml, warHtml]) {
    assert.doesNotMatch(docHtml, /АвтоМастер Онлайн/);
    assert.ok(docHtml.includes("ИП Иванов Иван Иванович, ИНН 770012345678"));
    assert.ok(docHtml.includes("ИВАНОВ И. И."));
  }
  assert.ok(actHtml.includes("Акт выполненных работ № ЗН-363"));
  assert.ok(warHtml.includes("Гарантийный талон № ЗН-363"));
});

test("Helpers: barcode, amount formatting, enterprise normalization, accepted date", () => {
  const digits = buildBarcodeDigits("ЗН-363");
  assert.equal(digits.length, 13);
  assert.equal(digits, buildBarcodeDigits("ЗН-363"));
  assert.ok(buildBarcodeSvg("ЗН-363").includes("<rect "));
  assert.equal(formatDocAmount(170000), "170\u00A0000,00");
  assert.equal(formatAcceptedDateTime({ acceptedAt: "2026-12-17" }), "17.12.2026");

  const ent = resolveEnterprise({ enterprise: "Вторая организация" }, { enterprises: SAMPLE_ENTERPRISES });
  assert.equal(ent.name, "Вторая организация");
  assert.equal(ent.inn, "");
});

test("Internal expenses NEVER leak into any client printout, bill, invoice, or UPD XML", () => {
  const secretExpense = {
    id: "exp_secret_1",
    date: "2026-12-20",
    title: "СЕКРЕТНАЯ ЗАПЧАСТЬ",
    category: "Запчасти",
    amount: 15000,
    buyer: "Мастер Секретный",
    note: "Куплено в Автодоке тайно"
  };
  const baseOrder = makeSampleOrder({ status: "Выполнен" });
  const orderWithExpenses = makeSampleOrder({ status: "Выполнен", expenses: [secretExpense] });
  const extras = {
    enterprises: SAMPLE_ENTERPRISES,
    client: { name: "Петров Пётр Петрович", phone: "+7 (900) 111-22-33", address: "Москва" },
    payments: [{ amount: 170000, type: "income", kind: "pko" }]
  };

  const printKinds = [
    "workorder",
    "act",
    "warranty",
    "receipt",
    "inspection",
    "inspection_photos",
    "repair_task",
    "upd",
    "recommendations",
    "group"
  ];

  for (const kind of printKinds) {
    const cleanHtml = buildPrintHtml(kind, baseOrder, extras);
    const expHtml = buildPrintHtml(kind, orderWithExpenses, extras);
    assert.equal(expHtml, cleanHtml, "Print kind '" + kind + "' must be identical with or without internal expenses");
    assert.ok(!expHtml.includes("СЕКРЕТНАЯ ЗАПЧАСТЬ"), "Leaked expense title in " + kind);
    assert.ok(!expHtml.includes("Автодоке тайно"), "Leaked expense note in " + kind);
    assert.ok(!expHtml.includes("Мастер Секретный"), "Leaked expense buyer in " + kind);
    assert.ok(!expHtml.includes("15000") && !expHtml.includes("15 000") && !expHtml.includes("15\u00A0000"), "Leaked expense amount in " + kind);
  }

  const ent = resolveEnterprise(orderWithExpenses, extras);
  const billClean = buildBillHtml(baseOrder, ent);
  const billExp = buildBillHtml(orderWithExpenses, ent);
  assert.equal(billExp, billClean);
  assert.ok(!billExp.includes("СЕКРЕТНАЯ ЗАПЧАСТЬ"));

  const invClean = buildInvoiceHtml(baseOrder, ent);
  const invExp = buildInvoiceHtml(orderWithExpenses, ent);
  assert.equal(invExp, invClean);
  assert.ok(!invExp.includes("СЕКРЕТНАЯ ЗАПЧАСТЬ"));

  const updXmlClean = calc.buildUpdXml(baseOrder, ent, extras.client);
  const updXmlExp = calc.buildUpdXml(orderWithExpenses, ent, extras.client);
  assert.equal(updXmlExp, updXmlClean);
  assert.ok(!updXmlExp.includes("СЕКРЕТНАЯ ЗАПЧАСТЬ"));
  assert.ok(!updXmlExp.includes("15000"));
});

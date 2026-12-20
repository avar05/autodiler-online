"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const calc = require("../js/calc");

describe("order totals", () => {
  it("calculates line totals with discount", () => {
    assert.equal(calc.lineTotal(2, 1500, 10), 2700);
    assert.equal(calc.lineDiscountAmount(2, 1500, 10), 300);
  });

  it("sums works, parts, payments and balance", () => {
    const order = {
      works: [{ qty: 1, price: 10000, discount: 0 }],
      parts: [{ qty: 2, price: 2500, discount: 20, purchasePrice: 1000, kind: "stock" }]
    };
    const payments = [{ amount: 8000, type: "income" }];
    const totals = calc.orderTotals(order, payments);
    assert.equal(totals.worksSum, 10000);
    assert.equal(totals.partsSum, 4000);
    assert.equal(totals.total, 14000);
    assert.equal(totals.paid, 8000);
    assert.equal(totals.balance, 6000);
    assert.equal(totals.hasDebt, true);
    assert.equal(totals.discountTotal, 1000);
    assert.equal(totals.profit, 12000);
  });

  it("treats expense payments as reducing paid amount", () => {
    const totals = calc.orderTotals(
      { works: [{ qty: 1, price: 1000, discount: 0 }], parts: [] },
      [{ amount: 1000, type: "income" }, { amount: 200, type: "expense" }]
    );
    assert.equal(totals.paid, 800);
    assert.equal(totals.balance, 200);
  });
});

describe("warranty expiration", () => {
  it("adds six months and reports remaining days", () => {
    assert.equal(calc.addMonths("2026-06-20", 6), "2026-12-20");
    assert.equal(calc.remainingDays("2026-12-20", "2026-12-20"), 0);
    assert.equal(calc.warrantyStatus("2026-12-20", "2026-12-20").label, "Истекает скоро");
    assert.equal(calc.warrantyStatus("2026-12-10", "2026-12-20").label, "Истекла");
    assert.equal(calc.warrantyStatus("2027-06-20", "2026-12-20").label, "Активна");
  });

  it("builds default warranty dates", () => {
    const dates = calc.defaultWarrantyDates("2026-07-01", 6);
    assert.equal(dates.warrantyStart, "2026-07-01");
    assert.equal(dates.warrantyEnd, "2027-01-01");
  });
});

describe("order numbers and reports", () => {
  it("increments ЗН numbers", () => {
    assert.equal(calc.nextOrderNumber([{ number: "ЗН-144" }, { number: "ЗН-364" }]), "ЗН-365");
  });

  it("includes drafts when the shop toggle is on", () => {
    assert.equal(calc.reportIncludesOrder({ status: "Черновик" }, false), false);
    assert.equal(calc.reportIncludesOrder({ status: "Черновик" }, true), true);
    assert.equal(calc.reportIncludesOrder({ status: "Проведен" }, false), true);
    assert.equal(calc.reportIncludesOrder({ status: "Отменен" }, true), false);
    assert.ok(calc.ORDER_STATUSES.includes("Калькуляция"));
    assert.equal(calc.reportIncludesOrder({ status: "Калькуляция" }, false), false);
    assert.equal(calc.reportIncludesOrder({ status: "Калькуляция" }, true), true);
  });
});

describe("warranty presets, mileage, and term text", () => {
  it("calculates end dates for day and month presets", () => {
    assert.equal(calc.addDays("2026-12-20", 14), "2027-01-03");
    assert.equal(calc.warrantyEndForPreset("2026-06-20", "14d"), "2026-07-04");
    assert.equal(calc.warrantyEndForPreset("2026-06-20", "1m"), "2026-07-20");
    assert.equal(calc.warrantyEndForPreset("2026-06-20", "3m"), "2026-09-20");
    assert.equal(calc.warrantyEndForPreset("2026-06-20", "12m"), "2027-06-20");
    assert.equal(calc.warrantyEndForPreset("2026-06-20", "24m"), "2028-06-20");
    assert.equal(calc.warrantyEndForPreset("2026-06-20", "none"), "");
  });

  it("supports preset string in defaultWarrantyDates", () => {
    assert.deepEqual(calc.defaultWarrantyDates("2026-07-01", "none"), { warrantyStart: "", warrantyEnd: "" });
    assert.deepEqual(calc.defaultWarrantyDates("2026-07-01", "14d"), { warrantyStart: "2026-07-01", warrantyEnd: "2026-07-15" });
    assert.deepEqual(calc.defaultWarrantyDates("2026-07-01", "12m"), { warrantyStart: "2026-07-01", warrantyEnd: "2027-07-01" });
  });

  it("infers preset from legacy order dates or disabled flag", () => {
    assert.equal(calc.inferWarrantyPreset({ warrantyEnabled: false }), "none");
    assert.equal(calc.inferWarrantyPreset({ warrantyEnabled: true, warrantyStart: "2026-06-20", warrantyEnd: "2026-12-20" }), "6m");
    assert.equal(calc.inferWarrantyPreset({ warrantyEnabled: true, warrantyStart: "2026-06-20", warrantyEnd: "2027-06-20" }), "12m");
    assert.equal(calc.inferWarrantyPreset({ warrantyEnabled: true, warrantyStart: "2026-06-20", warrantyEnd: "2026-07-04" }), "14d");
    assert.equal(calc.inferWarrantyPreset({ warrantyEnabled: true, warrantyStart: "2026-06-20", warrantyEnd: "2026-08-10" }), "custom");
  });

  it("formats mileage and warranty term badges", () => {
    assert.equal(calc.formatWarrantyMileage(0), "");
    assert.equal(calc.formatWarrantyMileage(10000), "10 000 км");
    assert.equal(calc.warrantyTermBadge({ warrantyEnabled: false }), "Без гарантии");
    assert.equal(calc.warrantyTermBadge({ warrantyEnabled: true, warrantyPreset: "12m", warrantyMileageLimit: 20000 }), "12 мес / 20 000 км");
    assert.equal(calc.warrantyTermBadge({ warrantyEnabled: true, warrantyPreset: "14d", warrantyMileageLimit: 0 }), "14 дн");
    assert.equal(calc.warrantyTermBadge({ warrantyEnabled: true, warrantyPreset: "custom", warrantyStart: "2026-06-01", warrantyEnd: "2026-07-16" }), "45 дн");
  });

  it("substitutes warranty term and mileage line inside template text", () => {
    const sample = "Условия.\nГарантия 6 МЕС\n1.2. Подробности.";
    assert.equal(calc.applyWarrantyTermToText(sample, "12m", 0), "Условия.\nГарантия 12 МЕС\n1.2. Подробности.");
    assert.equal(calc.applyWarrantyTermToText(sample, "12m", 20000), "Условия.\nГарантия 12 МЕС или 20 000 км пробега\n1.2. Подробности.");
    const withMileage = "Условия.\nГарантия 12 МЕС или 20 000 км пробега\n1.2. Подробности.";
    assert.equal(calc.applyWarrantyTermToText(withMileage, "14d", 1000), "Условия.\nГарантия 14 ДНЕЙ или 1 000 км пробега\n1.2. Подробности.");
    assert.equal(calc.applyWarrantyTermToText(withMileage, "3m", 0), "Условия.\nГарантия 3 МЕС\n1.2. Подробности.");
  });
});

describe("Russian amount in words and UPD XML export", () => {
  it("formats Russian rubles and kopecks in words", () => {
    assert.equal(calc.rublesInWords(0), "Ноль рублей 00 копеек");
    assert.equal(calc.rublesInWords(1500.5), "Одна тысяча пятьсот рублей 50 копеек");
    assert.equal(calc.rublesInWords(124321.01), "Сто двадцать четыре тысячи триста двадцать один рубль 01 копейка");
  });

  it("builds valid UTF-8 UPD XML for Russian EDO with escaped entities", () => {
    const order = {
      number: "ЗН-401",
      acceptedAt: "2026-12-20",
      clientName: 'ООО "Тест & Сервис"',
      clientPhone: "+79001234567",
      enterprise: "ИП Исаев Магомед Исаевич",
      works: [{ name: "Ремонт АКПП <ZF>", qty: 1, price: 45000, discount: 10 }],
      parts: [{ name: "Масло ATF", sku: "ZF-8HP", qty: 7, price: 1500, discount: 0, unit: "л" }]
    };
    const fname = calc.updXmlFilename(order);
    assert.equal(fname, "ON_NSCHFDOPPR_ZN-ЗН-401_20261220.xml");
    const xml = calc.buildUpdXml(order, order.enterprise);
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('НаимОрг="ИП Исаев Магомед Исаевич"'));
    assert.ok(xml.includes('ФИО="ООО &quot;Тест &amp; Сервис&quot;"'));
    assert.ok(xml.includes('НаимТов="Ремонт АКПП &lt;ZF&gt;"'));
    assert.ok(xml.includes('НаимТов="Масло ATF (ZF-8HP)"'));
    assert.ok(xml.includes('СтТовУчНалВсего="51000.00"'));
  });
});

describe("internal master expenses", () => {
  it("computes expensesTotal and subtracts it from profit without changing client total/balance", () => {
    const order = {
      works: [{ qty: 1, price: 20000, discount: 0 }],
      parts: [{ qty: 2, price: 5000, discount: 0, purchasePrice: 3000, kind: "stock" }],
      expenses: [
        { id: "e1", date: "2026-12-20", title: "Сальник первичного вала", category: "Запчасти", amount: 2500.5, buyer: "Иван", note: "Автодок" },
        { id: "e2", date: "2026-12-20", title: "Доставка АКПП", category: "Доставка / Эвакуатор", amount: 1499.5, buyer: "Олег", note: "" }
      ]
    };
    const payments = [
      { amount: 15000, type: "income", kind: "pko" },
      { amount: 2500.5, type: "expense", kind: "rko", category: "Расход по ЗН", internalExpense: true }
    ];
    const totals = calc.orderTotals(order, payments);
    assert.equal(totals.worksSum, 20000);
    assert.equal(totals.partsSum, 10000);
    assert.equal(totals.total, 30000);
    assert.equal(totals.cost, 6000);
    assert.equal(totals.expensesTotal, 4000);
    // Client paid/balance MUST NOT be affected by internalExpense РКО
    assert.equal(totals.paid, 15000);
    assert.equal(totals.balance, 15000);
    // Net profit = total (30000) - partsCost (6000) - expensesTotal (4000) = 20000
    assert.equal(totals.profit, 20000);
  });

  it("stays backward compatible when order.expenses is missing or empty", () => {
    const totals = calc.orderTotals({ works: [{ qty: 1, price: 5000, discount: 0 }], parts: [] });
    assert.equal(totals.expensesTotal, 0);
    assert.equal(totals.profit, 5000);
    assert.equal(calc.expensesTotal(null), 0);
    assert.ok(Array.isArray(calc.EXPENSE_CATEGORIES) && calc.EXPENSE_CATEGORIES.includes("Запчасти") && calc.EXPENSE_CATEGORIES.includes("Работы") && calc.EXPENSE_CATEGORIES.includes("Зарплата мастера"));
  });
});

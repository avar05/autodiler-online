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
  });
});

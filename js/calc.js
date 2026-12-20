(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AmoCalc = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const ORDER_STATUSES = ["Черновик", "Новый", "В работе", "Ожидание запчастей", "Готов", "Выполнен", "Выдан", "Проведен", "Закрыт", "Отменён"];
  const ENTERPRISES = ["ИП Исаев Магомед Исаевич", "Akpp-one"];
  const WARRANTY_SOON_DAYS = 30;

  function num(value) {
    if (value == null || value === "") return 0;
    if (typeof value === "number") return Number.isFinite(value) ? value : 0;
    const normalized = String(value).replace(/\s/g, "").replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function money(value) {
    return Math.round(num(value) * 100) / 100;
  }

  function lineTotal(qty, price, discount) {
    const q = num(qty);
    const p = num(price);
    const d = Math.min(100, Math.max(0, num(discount)));
    return money(q * p * (1 - d / 100));
  }

  function lineDiscountAmount(qty, price, discount) {
    const q = num(qty);
    const p = num(price);
    const d = Math.min(100, Math.max(0, num(discount)));
    return money(q * p * (d / 100));
  }

  function sumLines(lines) {
    return money((lines || []).reduce((sum, line) => {
      const total = line && line.total != null && line.total !== ""
        ? num(line.total)
        : lineTotal(line && line.qty, line && line.price, line && line.discount);
      return sum + total;
    }, 0));
  }

  function sumDiscount(lines) {
    return money((lines || []).reduce((sum, line) => {
      return sum + lineDiscountAmount(line && line.qty, line && line.price, line && line.discount);
    }, 0));
  }

  function partsCost(lines) {
    return money((lines || []).reduce((sum, line) => {
      if (!line || line.kind === "client") return sum;
      return sum + num(line.qty) * num(line.purchasePrice);
    }, 0));
  }

  function orderTotals(order, payments) {
    const works = (order && order.works) || [];
    const parts = (order && order.parts) || [];
    const worksSum = sumLines(works);
    const partsSum = sumLines(parts);
    const discountWorks = sumDiscount(works);
    const discountParts = sumDiscount(parts);
    const total = money(worksSum + partsSum);
    const paidFromDocs = money((payments || []).reduce((sum, payment) => {
      if (!payment) return sum;
      if (payment.type === "expense" || payment.kind === "rko") return sum - num(payment.amount);
      return sum + num(payment.amount);
    }, 0));
    const paid = payments ? paidFromDocs : money(order && order.paid);
    const balance = money(total - paid);
    const cost = partsCost(parts);
    const profit = money(total - cost);
    return {
      worksSum,
      partsSum,
      discountWorks,
      discountParts,
      discountTotal: money(discountWorks + discountParts),
      total,
      paid,
      balance,
      cost,
      profit,
      hasDebt: balance > 0.009
    };
  }

  function parseDate(value) {
    if (!value && value !== 0) return null;
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
    if (typeof value === "number" && Number.isFinite(value)) {
      if (value > 20000 && value < 80000) {
        const utc = Date.UTC(1899, 11, 30) + Math.round(value * 86400000);
        return new Date(utc);
      }
      const fromMs = new Date(value);
      return Number.isNaN(fromMs.getTime()) ? null : fromMs;
    }
    const raw = String(value).trim();
    if (!raw) return null;
    const dmy = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if (dmy) {
      const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
      const date = new Date(year, Number(dmy[2]) - 1, Number(dmy[1]), Number(dmy[4] || 0), Number(dmy[5] || 0));
      return Number.isNaN(date.getTime()) ? null : date;
    }
    const iso = new Date(raw);
    return Number.isNaN(iso.getTime()) ? null : iso;
  }

  function toIsoDate(value) {
    const date = parseDate(value);
    if (!date) return "";
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function addMonths(value, months) {
    const date = parseDate(value);
    if (!date) return "";
    const next = new Date(date.getTime());
    const day = next.getDate();
    next.setMonth(next.getMonth() + Number(months || 0));
    if (next.getDate() < day) next.setDate(0);
    return toIsoDate(next);
  }

  function startOfDay(value) {
    const date = parseDate(value) || new Date();
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function remainingDays(endDate, now) {
    const end = parseDate(endDate);
    if (!end) return null;
    const today = startOfDay(now || new Date());
    const endDay = startOfDay(end);
    return Math.round((endDay.getTime() - today.getTime()) / 86400000);
  }

  function warrantyStatus(endDate, now) {
    const days = remainingDays(endDate, now);
    if (days == null) return { code: "none", label: "Нет гарантии", days: null };
    if (days < 0) return { code: "expired", label: "Истекла", days };
    if (days <= WARRANTY_SOON_DAYS) return { code: "soon", label: "Истекает скоро", days };
    return { code: "active", label: "Активна", days };
  }

  function defaultWarrantyDates(startDate, months) {
    const start = toIsoDate(startDate) || toIsoDate(new Date());
    return {
      warrantyStart: start,
      warrantyEnd: addMonths(start, months == null ? 6 : months)
    };
  }

  function nextOrderNumber(orders) {
    let max = 0;
    (orders || []).forEach((order) => {
      const match = String(order && order.number || "").match(/(\d+)\s*$/);
      if (match) max = Math.max(max, Number(match[1]));
    });
    return "ЗН-" + (max + 1);
  }

  function inDateRange(value, from, to) {
    const date = toIsoDate(value);
    if (!date) return !from && !to;
    if (from && date < from) return false;
    if (to && date > to) return false;
    return true;
  }

  function reportIncludesOrder(order, includeDraftsAndPosted) {
    if (!order) return false;
    if (order.status === "Отменен" || order.status === "Отменён") return false;
    if (includeDraftsAndPosted) return true;
    return ["Проведен", "Выдан", "Готов", "Выполнен", "Закрыт"].includes(order.status);
  }

  function salaryForExecutor(orders, employee, includeDraftsAndPosted) {
    const name = employee && (employee.fullName || employee.shortName || employee.name);
    const percent = num(employee && employee.salaryPercent);
    let worksSum = 0;
    let hours = 0;
    (orders || []).forEach((order) => {
      if (!reportIncludesOrder(order, includeDraftsAndPosted)) return;
      (order.works || []).forEach((work) => {
        const executor = work.executorName || work.executor || "";
        if (name && executor && executor !== name && executor !== employee.shortName) return;
        if (name && !executor) return;
        worksSum += lineTotal(work.qty, work.price, work.discount);
        hours += num(work.qty) * num(work.normHours || 1);
      });
    });
    worksSum = money(worksSum);
    return {
      worksSum,
      hours: money(hours),
      salary: money(worksSum * percent / 100)
    };
  }

  function monthKey(value) {
    const iso = toIsoDate(value);
    return iso ? iso.slice(0, 7) : "";
  }

  return {
    ORDER_STATUSES,
    ENTERPRISES,
    WARRANTY_SOON_DAYS,
    num,
    money,
    lineTotal,
    lineDiscountAmount,
    sumLines,
    sumDiscount,
    partsCost,
    orderTotals,
    parseDate,
    toIsoDate,
    addMonths,
    remainingDays,
    warrantyStatus,
    defaultWarrantyDates,
    nextOrderNumber,
    inDateRange,
    reportIncludesOrder,
    salaryForExecutor,
    monthKey
  };
});

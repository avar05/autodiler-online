import { COLLECTIONS, DEFAULT_POSTS, DEFAULT_WARRANTY_TEXT, DEFAULT_WARRANTY_TEMPLATES } from "./defaults.js?v=20261221-0105";
import {
  initDb, stopDb, listenCollection, listenDoc, saveDoc, removeDoc, ensureSeedData, newId
} from "./db.js?v=20261221-0105";
import {
  escapeHtml, formatMoney, formatDate, toast, carLabel, matchesQuery, paginate, pagerHtml,
  downloadCsv, downloadExcel, statusClass, openModal, closeModal, field
} from "./ui.js?v=20261221-0105";
import { printOrder, buildBillHtml, printBill, buildInvoiceHtml, printInvoice } from "./print.js?v=20261221-0105";
import {
  getMakeOptions, getModelOptions, getTransmissionOptions, getYearOptions, getColorOptions,
  decodeVin, decodeVinOffline, validateVin, normalizeVin
} from "./car-catalog.js?v=20261221-0105";
import { attachCombobox, closeCombobox, initComboboxGlobals } from "./combobox.js?v=20261221-0105";

const calc = window.AmoCalc;

const PAYMENT_METHODS = ["Наличные", "Карта / Терминал", "СБП", "Безналичный расчёт", "Перевод", "Касса"];
const CLIENT_TYPES = ["Физ. лицо", "Юр. лицо", "ИП"];
const PART_UNITS = ["шт", "л", "кг", "компл", "м", "уп"];
const EMPLOYEE_POSITIONS = ["Мастер-приёмщик", "Агрегатчик АКПП", "Автомеханик", "Диагност", "Автоэлектрик", "Мастер", "Руководитель"];
const EMPLOYEE_DEPARTMENTS = ["Сервис", "Агрегатный цех", "Склад", "Приёмка", "Администрация"];

const SECTION_TABS = {
  home: { title: "Главная", icon: "home" },
  orders: { title: "Заказ-наряды", icon: "orders" },
  warranties: { title: "Гарантии", icon: "shield" },
  appointments: { title: "Запись на ремонт", icon: "calendar" },
  clients: { title: "Клиенты и Автомобили", icon: "users" },
  parts: { title: "Номенклатура", icon: "box" },
  works: { title: "Работы", icon: "wrench" },
  employees: { title: "Исполнители", icon: "user" },
  money: { title: "Касса", icon: "wallet" },
  reports: { title: "Отчёты", icon: "chart" },
  manage: { title: "Управление", icon: "settings" }
};

function makeSectionTab(page) {
  const meta = SECTION_TABS[page] || SECTION_TABS.orders;
  const resolvedPage = SECTION_TABS[page] ? page : "orders";
  return { key: "section:" + resolvedPage, kind: "section", page: resolvedPage, title: meta.title, icon: meta.icon };
}

function tabIconSvg(icon) {
  const icons = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/>',
    orders: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 14l2 2 4-4"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    wallet: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 12h4"/>',
    chart: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'
  };
  return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (icons[icon] || icons.doc) + "</svg>";
}

let shouldScrollActiveTab = false;

const state = {
  user: null,
  page: "orders",
  ready: false,
  error: "",
  clients: [],
  workOrders: [],
  worksCatalog: [],
  partsCatalog: [],
  employees: [],
  appointments: [],
  payments: [],
  warranty: { text: DEFAULT_WARRANTY_TEXT, months: 6, rubberMonths: 2, defaultPreset: "6m", defaultMileageLimit: 0, customTemplates: [] },
  appSettings: { posts: DEFAULT_POSTS.slice(), enterprises: ["Основная организация"], nextOrderSeq: 1 },
  filters: {
    ordersQuery: "",
    ordersStatus: "",
    ordersEnterprise: "",
    ordersDebt: false,
    ordersFrom: "",
    ordersTo: "",
    clientsQuery: "",
    clientsPage: 1,
    partsQuery: "",
    partsStock: "",
    partsPage: 1,
    worksQuery: "",
    warrantyQuery: "",
    warrantyStatus: "",
    reportFrom: "",
    reportTo: "",
    reportDrafts: true,
    calendarView: "week",
    calendarDate: calc.toIsoDate(new Date()),
    moneyMonth: calc.monthKey(new Date())
  },
  openTabs: [makeSectionTab("orders")],
  activeTabKey: "section:orders",
  orderDrafts: new Map(),
  selectedOrderId: null,
  selectedClientId: null,
  orderTab: "info",
  partsTab: "stock",
  reportKind: "registry",
  vinHint: null,
  quickClientForOrder: false
};

function $(id) { return document.getElementById(id); }

let shopSessionId = 0;

function normalizeEnterprise(entry) {
  if (!entry) return { name: "", inn: "", address: "", phone: "", master: "" };
  if (typeof entry === "string") {
    return { name: entry.trim(), inn: "", address: "", phone: "", master: "" };
  }
  return {
    name: String(entry.name || "").trim(),
    inn: String(entry.inn || "").trim(),
    address: String(entry.address || "").trim(),
    phone: String(entry.phone || "").trim(),
    master: String(entry.master || "").trim()
  };
}

function enterpriseObjects() {
  const raw = state.appSettings && Array.isArray(state.appSettings.enterprises)
    ? state.appSettings.enterprises
    : [];
  const list = raw.map(normalizeEnterprise).filter((item) => item.name);
  return list.length ? list : [{ name: "Основная организация", inn: "", address: "", phone: "", master: "" }];
}

function enterprisesList() {
  return enterpriseObjects().map((item) => item.name);
}

function enterpriseByName(name) {
  const list = enterpriseObjects();
  const target = String(name || "").trim();
  if (target) {
    const found = list.find((item) => item.name === target);
    if (found) return found;
    return { name: target, inn: "", address: "", phone: "", master: "" };
  }
  return list[0];
}

function uniqueValues(items, getter, extras) {
  const set = new Set();
  (items || []).forEach((item) => {
    const val = String(getter(item) || "").trim();
    if (val) set.add(val);
  });
  (extras || []).forEach((val) => {
    const clean = String(val || "").trim();
    if (clean) set.add(clean);
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, "ru"));
}

function emptyCar() {
  return { make: "", model: "", plate: "", vin: "", year: "", color: "", mileage: "", transmission: "" };
}

function resetState() {
  state.user = null;
  state.page = "orders";
  state.ready = false;
  state.error = "";
  state.clients = [];
  state.workOrders = [];
  state.worksCatalog = [];
  state.partsCatalog = [];
  state.employees = [];
  state.appointments = [];
  state.payments = [];
  state.warranty = { text: DEFAULT_WARRANTY_TEXT, months: 6, rubberMonths: 2, defaultPreset: "6m", defaultMileageLimit: 0, customTemplates: [] };
  state.appSettings = { posts: DEFAULT_POSTS.slice(), enterprises: ["Основная организация"], nextOrderSeq: 1 };
  state.filters = {
    ordersQuery: "",
    ordersStatus: "",
    ordersEnterprise: "",
    ordersDebt: false,
    ordersFrom: "",
    ordersTo: "",
    clientsQuery: "",
    clientsPage: 1,
    partsQuery: "",
    partsStock: "",
    partsPage: 1,
    worksQuery: "",
    warrantyQuery: "",
    warrantyStatus: "",
    reportFrom: "",
    reportTo: "",
    reportDrafts: true,
    calendarView: "week",
    calendarDate: calc.toIsoDate(new Date()),
    moneyMonth: calc.monthKey(new Date())
  };
  state.openTabs = [makeSectionTab("orders")];
  state.activeTabKey = "section:orders";
  state.orderDrafts = new Map();
  state.selectedOrderId = null;
  state.selectedClientId = null;
  state.orderTab = "info";
  state.partsTab = "stock";
  state.reportKind = "registry";
  state.vinHint = null;
  state.quickClientForOrder = false;
}

function paymentsFor(orderId) {
  return state.payments.filter((item) => item.workOrderId === orderId && !item.internalExpense && item.category !== "Расход по ЗН");
}

function cloneOrder(order) {
  return JSON.parse(JSON.stringify(order));
}

function isNewDraftOrder(orderId) {
  if (!orderId) return false;
  const entry = state.orderDrafts.get("order:" + orderId);
  return Boolean(entry && entry.isNew);
}

function syncOrderTabMeta(order) {
  if (!order) return;
  const tabKey = "order:" + order.id;
  const tab = state.openTabs.find((item) => item.key === tabKey);
  if (tab) tab.title = (order.number && String(order.number).trim()) || "Новый ЗН";
}

function markOrderSaved(order) {
  if (!order) return;
  const tabKey = "order:" + order.id;
  const entry = state.orderDrafts.get(tabKey);
  if (entry) {
    entry.draft = cloneOrder(order);
    entry.isNew = false;
  }
  syncOrderTabMeta(order);
}

function orderById(id) {
  if (!id) return null;
  const entry = state.orderDrafts.get("order:" + id);
  if (entry && entry.draft) return entry.draft;
  return state.workOrders.find((item) => item.id === id) || null;
}

function clientById(id) {
  return state.clients.find((item) => item.id === id) || null;
}

function refreshOrderMoney(order) {
  const totals = calc.orderTotals(order, paymentsFor(order.id));
  order.worksSum = totals.worksSum;
  order.partsSum = totals.partsSum;
  order.total = totals.total;
  order.paid = totals.paid;
  order.balance = totals.balance;
  order.hasDebt = totals.hasDebt;
  order.discountTotal = totals.discountTotal;
  order.expensesTotal = totals.expensesTotal;
  order.profit = totals.profit;
  return totals;
}

function defaultWarrantyPreset() {
  if (state.warranty && state.warranty.defaultPreset && calc.getWarrantyPreset(state.warranty.defaultPreset)) {
    return state.warranty.defaultPreset;
  }
  return calc.monthsToWarrantyPreset(state.warranty && state.warranty.months != null ? state.warranty.months : 6);
}

function defaultWarrantyMileage() {
  return calc.num(state.warranty && state.warranty.defaultMileageLimit);
}

function defaultWarrantyBaseText() {
  const saved = state.warranty && state.warranty.text;
  return saved && String(saved).trim() ? String(saved) : DEFAULT_WARRANTY_TEXT;
}

function allWarrantyTemplates() {
  const defPreset = defaultWarrantyPreset();
  const defMileage = defaultWarrantyMileage();
  const baseText = defaultWarrantyBaseText();
  const builtIn = DEFAULT_WARRANTY_TEMPLATES.map((tpl) => {
    if (tpl.isDefault) {
      return Object.assign({}, tpl, {
        preset: defPreset,
        mileageLimit: defMileage,
        text: baseText
      });
    }
    return tpl;
  });
  const custom = Array.isArray(state.warranty && state.warranty.customTemplates)
    ? state.warranty.customTemplates.filter((item) => item && item.id && item.name)
    : [];
  return builtIn.concat(custom);
}

function applyWarrantyPresetToOrder(order, presetCode) {
  if (!order) return;
  const preset = calc.getWarrantyPreset(presetCode) || calc.getWarrantyPreset("6m");
  order.warrantyPreset = preset.code;
  if (preset.code === "none") {
    order.warrantyEnabled = false;
    order.warrantyStart = "";
    order.warrantyEnd = "";
    if (order.warrantyText && String(order.warrantyText).trim()) {
      order.warrantyText = calc.applyWarrantyTermToText(order.warrantyText, "none", 0);
    }
    return;
  }
  order.warrantyEnabled = true;
  const start = order.warrantyStart || order.acceptedAt || calc.toIsoDate(new Date());
  order.warrantyStart = start;
  if (preset.code !== "custom") {
    order.warrantyEnd = calc.warrantyEndForPreset(start, preset.code);
  }
  if (!order.warrantyText || !String(order.warrantyText).trim()) {
    order.warrantyText = defaultWarrantyBaseText();
  }
  if (preset.code !== "custom") {
    order.warrantyText = calc.applyWarrantyTermToText(order.warrantyText, preset.code, order.warrantyMileageLimit);
  }
}

function applyWarrantyTemplateToOrder(order, templateId) {
  if (!order) return;
  const list = allWarrantyTemplates();
  const tpl = list.find((item) => item.id === templateId) || list[0];
  if (!tpl) return;
  order.warrantyTemplate = tpl.id;
  order.warrantyMileageLimit = calc.num(tpl.mileageLimit || 0);
  const presetCode = tpl.preset || defaultWarrantyPreset();
  order.warrantyPreset = presetCode;
  if (presetCode === "none") {
    order.warrantyEnabled = false;
    order.warrantyStart = "";
    order.warrantyEnd = "";
    order.warrantyText = tpl.text || "";
    return;
  }
  order.warrantyEnabled = true;
  const start = order.warrantyStart || order.acceptedAt || calc.toIsoDate(new Date());
  order.warrantyStart = start;
  if (presetCode !== "custom") {
    order.warrantyEnd = calc.warrantyEndForPreset(start, presetCode);
  }
  order.warrantyText = calc.applyWarrantyTermToText(tpl.text || defaultWarrantyBaseText(), presetCode, order.warrantyMileageLimit);
}

function emptyOrder() {
  const today = calc.toIsoDate(new Date());
  const preset = defaultWarrantyPreset();
  const mileage = defaultWarrantyMileage();
  const warranty = calc.defaultWarrantyDates(today, preset);
  const enabled = preset !== "none";
  return {
    id: newId("order"),
    number: calc.nextOrderNumber(state.workOrders),
    acceptedAt: today,
    closedAt: "",
    createdAt: new Date().toISOString(),
    postedAt: "",
    status: "Новый",
    enterprise: enterprisesList()[0],
    clientId: "",
    clientName: "",
    clientPhone: "",
    clientDiscount: 0,
    car: emptyCar(),
    reason: "",
    notes: "",
    recommendations: "",
    responsible: "",
    works: [],
    parts: [],
    expenses: [],
    warrantyEnabled: enabled,
    warrantyPreset: preset,
    warrantyMileageLimit: mileage,
    warrantyTemplate: "default",
    warrantyStart: warranty.warrantyStart,
    warrantyEnd: warranty.warrantyEnd,
    warrantyText: enabled ? calc.applyWarrantyTermToText(defaultWarrantyBaseText(), preset, mileage) : "",
    contractExtra: "",
    inspection: ""
  };
}

function activeTab() {
  return state.openTabs.find((tab) => tab.key === state.activeTabKey) || state.openTabs[0] || null;
}

function saveActiveOrderDom() {
  const tab = activeTab();
  if (!tab || tab.kind !== "order") return;
  const entry = state.orderDrafts.get(tab.key);
  if (!entry || !entry.draft) return;
  const root = $("page-root");
  if (root && root.querySelector(".order-editor-card")) {
    collectOrderFromDom(entry.draft);
    syncOrderTabMeta(entry.draft);
  }
  entry.orderTab = state.orderTab || "info";
}

function renderWorkspaceTabs() {
  const strip = $("workspace-tabs");
  if (!strip) return;
  if (!state.openTabs.length) {
    const def = makeSectionTab("orders");
    state.openTabs.push(def);
    state.activeTabKey = def.key;
  }
  strip.innerHTML = state.openTabs.map((tab) => {
    const isActive = tab.key === state.activeTabKey;
    const isDraft = tab.kind === "order" && isNewDraftOrder(tab.orderId);
    return (
      '<div class="workspace-tab' + (isActive ? " active" : "") + '" role="tab" aria-selected="' + (isActive ? "true" : "false") + '" data-tab-key="' + escapeHtml(tab.key) + '" title="' + escapeHtml(tab.title) + '">' +
        '<span class="workspace-tab-icon">' + tabIconSvg(tab.icon) + "</span>" +
        '<span class="workspace-tab-title">' + escapeHtml(tab.title) + "</span>" +
        (isDraft ? '<span class="workspace-tab-draft-dot" title="Несохранённый черновик"></span>' : "") +
        '<button type="button" class="workspace-tab-close" data-close-tab="' + escapeHtml(tab.key) + '" title="Закрыть вкладку" aria-label="Закрыть ' + escapeHtml(tab.title) + '">×</button>' +
      "</div>"
    );
  }).join("");
  if (shouldScrollActiveTab) {
    shouldScrollActiveTab = false;
    const activeEl = strip.querySelector(".workspace-tab.active");
    if (activeEl && activeEl.scrollIntoView) {
      activeEl.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }
  }
}

function activateTab(tabKey, options) {
  const opts = options || {};
  const tab = state.openTabs.find((item) => item.key === tabKey);
  if (!tab) return false;
  if (!opts.skipSave) saveActiveOrderDom();
  closeCombobox();
  state.activeTabKey = tab.key;
  state.vinHint = null;
  if (tab.kind === "order") {
    state.page = "orders";
    state.selectedOrderId = tab.orderId;
    const entry = state.orderDrafts.get(tab.key);
    state.orderTab = (entry && entry.orderTab) || "info";
  } else {
    state.page = tab.page;
    state.selectedOrderId = null;
  }
  if (!opts.keepHash) clearOrderHash();
  shouldScrollActiveTab = true;
  if (!opts.silent) forceRender();
  return true;
}

function openSectionTab(page, options) {
  const opts = options || {};
  const resolvedPage = SECTION_TABS[page] ? page : "orders";
  const key = "section:" + resolvedPage;
  if (!opts.skipSave) saveActiveOrderDom();
  if (!state.openTabs.some((tab) => tab.key === key)) {
    state.openTabs.push(makeSectionTab(resolvedPage));
  }
  activateTab(key, Object.assign({}, opts, { skipSave: true }));
  const sidebar = $("sidebar");
  if (sidebar && sidebar.classList.contains("open")) sidebar.classList.remove("open");
}

function openOrderTab(orderId, options) {
  const opts = options || {};
  if (!orderId) return false;
  if (!opts.skipSave) saveActiveOrderDom();
  const key = "order:" + orderId;
  const existing = state.openTabs.find((tab) => tab.key === key);
  if (existing) {
    if (!state.orderDrafts.has(key)) {
      const base = opts.initialOrder || state.workOrders.find((item) => item.id === orderId);
      if (base) state.orderDrafts.set(key, { draft: cloneOrder(base), orderTab: "info", isNew: Boolean(opts.isNew) });
    }
    return activateTab(key, Object.assign({}, opts, { skipSave: true }));
  }
  const base = opts.initialOrder || orderById(orderId);
  if (!base) return false;
  if (!state.orderDrafts.has(key)) {
    state.orderDrafts.set(key, {
      draft: opts.isNew ? base : cloneOrder(base),
      orderTab: opts.orderTab || "info",
      isNew: Boolean(opts.isNew)
    });
  }
  state.openTabs.push({
    key,
    kind: "order",
    orderId: base.id,
    title: (base.number && String(base.number).trim()) || "Новый ЗН",
    icon: "doc"
  });
  return activateTab(key, Object.assign({}, opts, { skipSave: true }));
}

function closeTab(tabKey, options) {
  const opts = options || {};
  const idx = state.openTabs.findIndex((tab) => tab.key === tabKey);
  if (idx === -1) return false;
  const tab = state.openTabs[idx];
  const wasActive = tab.key === state.activeTabKey;
  if (tab.kind === "order") {
    state.orderDrafts.delete(tab.key);
  }
  state.openTabs.splice(idx, 1);
  if (!state.openTabs.length) {
    const fallback = makeSectionTab("orders");
    state.openTabs.push(fallback);
    return activateTab(fallback.key, Object.assign({}, opts, { skipSave: true }));
  }
  if (wasActive) {
    const nextTab = state.openTabs[Math.min(idx, state.openTabs.length - 1)];
    return activateTab(nextTab.key, Object.assign({}, opts, { skipSave: true }));
  }
  if (!opts.silent) renderWorkspaceTabs();
  return true;
}

function renderNav() {
  const tab = activeTab();
  const activePage = tab && tab.kind === "order" ? "orders" : state.page;
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.page === activePage);
  });
}

function setPage(page) {
  openSectionTab(page);
}

function render() {
  renderNav();
  renderWorkspaceTabs();
  const root = $("page-root");
  if (!root) return;
  if (state.error) {
    root.innerHTML = '<div class="banner">' + escapeHtml(state.error) + "</div>";
    return;
  }
  if (!state.ready) {
    root.innerHTML = "<p>Загрузка данных из Cloud Firestore…</p>";
    return;
  }
  const active = document.activeElement;
  if (active && root.contains(active) && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName) && !active.dataset.filter) {
    return;
  }
  closeCombobox();
  const tab = activeTab();
  if (tab && tab.kind === "order") {
    const order = orderById(tab.orderId);
    if (!order) {
      closeTab(tab.key);
      return;
    }
    const scroller = root.closest(".content");
    const prevScroll = scroller ? scroller.scrollTop : 0;
    root.innerHTML = renderOrderEditor(order);
    if (scroller) scroller.scrollTop = prevScroll;
    bindPageComboboxes(root);
    return;
  }
  const pages = {
    home: renderHome,
    orders: renderOrders,
    warranties: renderWarranties,
    clients: renderClients,
    parts: renderParts,
    works: renderWorks,
    employees: renderEmployees,
    appointments: renderAppointments,
    money: renderMoney,
    reports: renderReports,
    manage: renderManage
  };
  const scroller = root.closest(".content");
  const prevScroll = scroller ? scroller.scrollTop : 0;
  root.innerHTML = (pages[state.page] || renderHome)();
  if (scroller) scroller.scrollTop = prevScroll;
  bindPageComboboxes(root);
}

function forceRender() {
  const active = document.activeElement;
  if (active && active.blur) active.blur();
  render();
}

function renderHome() {
  const open = state.workOrders.filter((item) => !["Проведен", "Выдан", "Выполнен", "Закрыт", "Отменен", "Отменён"].includes(item.status)).length;
  const debt = state.workOrders.filter((item) => item.hasDebt).length;
  const warranties = state.workOrders.filter((item) => item.warrantyEnabled).length;
  return (
    '<h1 class="page-title">Главная</h1>' +
    '<div class="cards">' +
      '<div class="card"><div class="muted">Клиенты</div><strong>' + state.clients.length + "</strong></div>" +
      '<div class="card"><div class="muted">Заказ-наряды</div><strong>' + state.workOrders.length + "</strong></div>" +
      '<div class="card"><div class="muted">Открытые</div><strong>' + open + "</strong></div>" +
      '<div class="card"><div class="muted">Задолженность</div><strong>' + debt + "</strong></div>" +
      '<div class="card"><div class="muted">Гарантии</div><strong>' + warranties + "</strong></div>" +
      '<div class="card"><div class="muted">Запчасти</div><strong>' + state.partsCatalog.length + "</strong></div>" +
    "</div>" +
    "<p class='muted'>Данные хранятся в Cloud Firestore проекта avtomaster-online и доступны после входа.</p>"
  );
}

function allOrders() {
  const rows = state.workOrders.slice();
  state.orderDrafts.forEach((entry) => {
    if (entry && entry.isNew && entry.draft && !rows.some((item) => item.id === entry.draft.id)) {
      rows.unshift(entry.draft);
    }
  });
  return rows;
}

function filteredOrders() {
  return allOrders().filter((order) => {
    const hay = [order.number, order.clientName, order.clientPhone, carLabel(order.car), order.car && order.car.transmission, order.status, order.enterprise].join(" ");
    if (!matchesQuery(hay, state.filters.ordersQuery)) return false;
    if (state.filters.ordersStatus && order.status !== state.filters.ordersStatus) return false;
    if (state.filters.ordersEnterprise && order.enterprise !== state.filters.ordersEnterprise) return false;
    if (state.filters.ordersDebt && !order.hasDebt) return false;
    if (!calc.inDateRange(order.acceptedAt, state.filters.ordersFrom, state.filters.ordersTo)) return false;
    return true;
  }).sort((a, b) => String(b.acceptedAt || "").localeCompare(String(a.acceptedAt || "")));
}

function renderCarCell(car) {
  if (!car) return "—";
  const title = [car.make, car.model].filter(Boolean).join(" ").trim();
  const details = [car.plate, car.vin].filter(Boolean).join(" · ").trim();
  const trans = car.transmission ? "КПП: " + car.transmission : "";
  if (!title && !details && !trans) return "—";
  return (
    '<div class="car-cell">' +
      (title ? '<div class="car-main">' + escapeHtml(title) + "</div>" : "") +
      (details ? '<div class="muted car-sub">' + escapeHtml(details) + "</div>" : "") +
      (trans ? '<div class="muted car-sub">' + escapeHtml(trans) + "</div>" : "") +
    "</div>"
  );
}

function renderClientCarsCell(cars) {
  const list = (cars || []).filter((c) => c && (c.make || c.model || c.plate || c.vin || c.transmission));
  if (!list.length) return "—";
  return '<div class="car-list">' + list.map((c) => renderCarCell(c)).join("") + "</div>";
}

function orderIdFromHash() {
  const match = String(window.location.hash || "").match(/^#order\/(.+)$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch (_) {
    return match[1];
  }
}

function clearOrderHash() {
  if (/^#order\//.test(String(window.location.hash || ""))) {
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (_) {
      window.location.hash = "";
    }
  }
}

function applyOrderHash() {
  const hashId = orderIdFromHash();
  if (!hashId) return false;
  const found = orderById(hashId);
  if (!found) return false;
  openOrderTab(found.id, { keepHash: true, silent: true });
  return true;
}

function renderOrders() {
  const rows = filteredOrders();
  const list =
    '<div class="toolbar">' +
      '<input type="search" data-filter="ordersQuery" placeholder="Поиск по номеру, клиенту, телефону, авто, КПП" value="' + escapeHtml(state.filters.ordersQuery) + '">' +
      '<button class="btn" data-action="new-order">Создать заказ-наряд</button>' +
    "</div>" +
    '<div class="quick-filter-pills">' +
      [
        ["", "Все"],
        ["В работе", "В работе"],
        ["Калькуляция", "Калькуляции"],
        ["Готов", "Готов"],
        ["Выполнен", "Выполнен"]
      ].map((item) => '<button type="button" class="quick-pill ' + (state.filters.ordersStatus === item[0] ? "active" : "") + '" data-action="quick-order-status" data-status="' + escapeHtml(item[0]) + '">' + escapeHtml(item[1]) + "</button>").join("") +
    "</div>" +
    '<div class="filters">' +
      '<input type="date" data-filter="ordersFrom" value="' + escapeHtml(state.filters.ordersFrom) + '">' +
      '<input type="date" data-filter="ordersTo" value="' + escapeHtml(state.filters.ordersTo) + '">' +
      '<select data-filter="ordersStatus"><option value="">Все статусы</option>' + calc.ORDER_STATUSES.map((item) => '<option ' + (state.filters.ordersStatus === item ? "selected" : "") + ">" + item + "</option>").join("") + "</select>" +
      '<select data-filter="ordersEnterprise"><option value="">Все предприятия</option>' + enterprisesList().map((item) => '<option ' + (state.filters.ordersEnterprise === item ? "selected" : "") + ">" + escapeHtml(item) + "</option>").join("") + "</select>" +
      '<label><input type="checkbox" data-filter="ordersDebt" ' + (state.filters.ordersDebt ? "checked" : "") + "> Задолженность</label>" +
    "</div>" +
    '<div class="table-container"><table class="orders-table"><thead><tr><th class="col-nowrap">№</th><th class="col-nowrap">Дата</th><th class="col-client">Клиент</th><th class="col-car">Автомобиль</th><th class="col-nowrap">Статус</th><th class="col-num">Сумма</th><th class="col-num">Оплачено</th><th class="col-num">Долг</th><th class="col-actions"></th></tr></thead><tbody>' +
    (rows.map((order) => {
      refreshOrderMoney(order);
      const debtClass = order.balance > 0.009 ? "col-num money-debt" : "col-num";
      const isOpenInTab = state.openTabs.some((t) => t.kind === "order" && t.orderId === order.id);
      const rowClass = isOpenInTab ? "clickable row-active" : "clickable";
      const isDraft = isNewDraftOrder(order.id);
      const extLink = isDraft ? "" : '<a class="row-ext-link" href="#order/' + encodeURIComponent(order.id) + '" target="_blank" rel="noopener" title="Открыть в новом окне" data-no-row-open="1">↗</a>';
      return '<tr class="' + rowClass + '" data-order-row="1" data-action="open-order" data-id="' + escapeHtml(order.id) + '">' +
        '<td class="col-nowrap"><strong>' + escapeHtml(order.number) + "</strong>" + extLink + "</td>" +
        '<td class="col-nowrap">' + formatDate(order.acceptedAt) + "</td>" +
        '<td class="col-client"><div>' + escapeHtml(order.clientName || "—") + "</div>" + (order.clientPhone ? "<div class='muted'>" + escapeHtml(order.clientPhone) + "</div>" : "") + "</td>" +
        '<td class="col-car">' + renderCarCell(order.car) + "</td>" +
        '<td class="col-nowrap"><span class="status ' + statusClass(order.status) + '">' + escapeHtml(order.status) + "</span></td>" +
        '<td class="col-num">' + formatMoney(order.total) + "</td>" +
        '<td class="col-num">' + formatMoney(order.paid) + "</td>" +
        '<td class="' + debtClass + '">' + formatMoney(order.balance) + "</td>" +
        '<td class="col-actions"><button type="button" class="btn-row-menu" data-action="order-row-menu" data-id="' + escapeHtml(order.id) + '" title="Действия" aria-label="Действия">⋮</button></td>' +
      "</tr>";
    }).join("") || '<tr><td colspan="9">Заказ-нарядов пока нет</td></tr>') +
    "</tbody></table></div>";
  return '<h1 class="page-title">Сервис → Заказ-наряды</h1>' + list;
}

function renderTotalsBar(order) {
  const expTotal = calc.money(order.expensesTotal != null ? order.expensesTotal : calc.expensesTotal(order.expenses));
  const profitVal = calc.money(order.profit);
  const profitCls = profitVal >= 0 ? "totals-profit-pos" : "totals-profit-neg";
  return (
    "<span>Работы: " + formatMoney(order.worksSum) + "</span>" +
    "<span>Товары: " + formatMoney(order.partsSum) + "</span>" +
    "<span>Итого: <strong>" + formatMoney(order.total) + "</strong></span>" +
    "<span>Оплачено: " + formatMoney(order.paid) + "</span>" +
    "<span>Баланс: <strong>" + formatMoney(order.balance) + "</strong></span>" +
    '<span class="totals-internal" title="Внутренние расходы сервиса (клиенту не видны)">🔒 Расходы (внутр.): <strong>' + formatMoney(expTotal) + "</strong></span>" +
    '<span class="' + profitCls + '">Прибыль: <strong>' + formatMoney(profitVal) + "</strong></span>"
  );
}

function renderOrderEditor(order) {
  refreshOrderMoney(order);
  const tabs = [
    ["info", "Инфо"],
    ["works", "Работы (" + (order.works ? order.works.length : 0) + ")"],
    ["parts", "Товары / Запчасти (" + (order.parts ? order.parts.length : 0) + ")"],
    ["payments", "Платежи (" + paymentsFor(order.id).length + ")"],
    ["expenses", "🔒 Расходы (внутр.) (" + ((order.expenses && order.expenses.length) || 0) + ")", "tab-internal"],
    ["warranty", "Гарантия и договор"],
    ["print", "Печать"]
  ];
  const isDraft = isNewDraftOrder(order.id);
  const openInTabBtn = !isDraft
    ? '<a class="btn btn-secondary" href="#order/' + encodeURIComponent(order.id) + '" target="_blank" rel="noopener">↗ В новом окне</a>'
    : "";
  const tabsAndBody =
    '<div class="tabs">' + tabs.map((tab) => '<button type="button" class="tab ' + (tab[2] ? tab[2] + " " : "") + (state.orderTab === tab[0] ? "active" : "") + '" data-action="order-tab" data-tab="' + tab[0] + '">' + tab[1] + "</button>").join("") + "</div>" +
    renderOrderTab(order) +
    '<div class="totals" id="order-totals-bar">' + renderTotalsBar(order) + "</div>";

  return (
    '<div class="card order-editor-card">' +
      '<div class="order-editor-bar">' +
        '<div class="order-editor-bar-left">' +
          '<button type="button" class="btn btn-secondary" data-action="goto-orders-list">← Заказ-наряды</button>' +
          '<strong class="order-editor-title">' + escapeHtml(order.number) + "</strong>" +
          "<span class='status " + statusClass(order.status) + "'>" + escapeHtml(order.status) + "</span>" +
        "</div>" +
        '<div class="order-editor-bar-right">' +
          openInTabBtn +
          '<button type="button" class="btn" data-action="save-order">Сохранить</button>' +
          '<button type="button" class="btn btn-secondary" data-action="close-order">Закрыть</button>' +
        "</div>" +
      "</div>" +
      tabsAndBody +
    "</div>"
  );
}

function renderVinHintHtml(hint, targetAttr) {
  if (!hint) return "";
  if (hint.error) {
    return '<div class="vin-hint error">' + escapeHtml(hint.error) + "</div>";
  }
  const title = [hint.make, hint.model, hint.year].filter(Boolean).join(" ") || "VIN проверен";
  const chips = (hint.suggestedTransmissions || []).map((code) =>
    '<button type="button" class="chip-btn" data-action="pick-trans" data-code="' + escapeHtml(code) + '"' + (targetAttr || "") + ">" + escapeHtml(code) + "</button>"
  ).join("");
  return (
    '<div class="vin-hint">' +
      "<div><strong>По VIN:</strong> " + escapeHtml(title) + (chips ? " — возможные КПП (нажмите для выбора):" : " — выберите КПП из списка") + "</div>" +
      (chips ? '<div class="vin-chips">' + chips + "</div>" : "") +
    "</div>"
  );
}

function renderOrderTab(order) {
  if (state.orderTab === "works") return renderWorksTab(order);
  if (state.orderTab === "parts") return renderPartsTab(order);
  if (state.orderTab === "payments") return renderPaymentsTab(order);
  if (state.orderTab === "expenses") return renderExpensesTab(order);
  if (state.orderTab === "warranty") return renderWarrantyTab(order);
  if (state.orderTab === "print") {
    return '<div class="toolbar">' +
      '<button class="btn" data-action="print-order" data-kind="bundle">Групповая печать</button>' +
      '<button class="btn btn-secondary" data-action="print-order" data-kind="order">Заказ-наряд</button>' +
      '<button class="btn btn-secondary" data-action="print-order" data-kind="act">Акт выполненных работ</button>' +
      '<button class="btn btn-secondary" data-action="print-bill">Счёт на оплату</button>' +
      '<button class="btn btn-secondary" data-action="print-invoice">Счёт-фактура</button>' +
      '<button class="btn btn-secondary" data-action="print-order" data-kind="upd">УПД</button>' +
      '<button class="btn btn-secondary" data-action="print-order" data-kind="warranty">Гарантийный талон</button>' +
      '<button class="btn btn-secondary" data-action="print-order" data-kind="inspect">Акт осмотра ТС</button>' +
      '<button class="btn btn-secondary" data-action="print-order" data-kind="job">Задание на ремонт</button>' +
      '<button class="btn btn-secondary" data-action="print-order" data-kind="receipt">Расписка</button>' +
      '<button class="btn btn-secondary" data-action="print-order" data-kind="recommendations">Рекомендации</button>' +
    '</div>';
  }
  order.car = Object.assign(emptyCar(), order.car || {});
  const client = clientById(order.clientId);
  const cars = (client && client.cars) || [];
  const statuses = Array.from(new Set(calc.ORDER_STATUSES.concat(order.status ? [order.status] : [])));
  const enterprises = Array.from(new Set(enterprisesList().concat(order.enterprise ? [order.enterprise] : [])));
  const responsibles = Array.from(new Set(state.employees.map((item) => item.fullName).concat(order.responsible ? [order.responsible] : [])));
  return (
    '<div class="grid-2">' +
      field("Номер", '<input data-order="number" value="' + escapeHtml(order.number) + '">') +
      field("Статус", '<select data-order="status">' + statuses.map((item) => '<option ' + (order.status === item ? "selected" : "") + ">" + escapeHtml(item) + "</option>").join("") + "</select>") +
      field("Дата приёма", '<input type="date" data-order="acceptedAt" value="' + escapeHtml(order.acceptedAt || "") + '">') +
      field("Дата закрытия", '<input type="date" data-order="closedAt" value="' + escapeHtml(order.closedAt || "") + '">') +
      field("Предприятие", '<select data-order="enterprise">' + enterprises.map((item) => '<option ' + (order.enterprise === item ? "selected" : "") + ">" + escapeHtml(item) + "</option>").join("") + "</select>") +
      field("Ответственный", '<select data-order="responsible"><option value="">—</option>' + responsibles.map((item) => '<option ' + (order.responsible === item ? "selected" : "") + ">" + escapeHtml(item) + "</option>").join("") + "</select>") +
    "</div>" +
    '<div class="toolbar" style="margin-top:10px"><input type="search" id="client-picker" placeholder="Найти клиента по имени, телефону, госномеру или VIN" value="' + escapeHtml(order.clientName || "") + '"><button type="button" class="btn btn-secondary" data-action="quick-client">Быстро создать клиента</button></div>' +
    '<div class="grid-2">' +
      field("Клиент", '<input data-order="clientName" value="' + escapeHtml(order.clientName || "") + '">') +
      field("Телефон", '<input data-order="clientPhone" value="' + escapeHtml(order.clientPhone || "") + '">') +
    "</div>" +
    (cars.length
      ? '<div class="order-car-picker"><span class="muted">Автомобиль клиента:</span>' +
          cars.map((car, index) => {
            const active = car.plate && order.car.plate && car.plate === order.car.plate;
            return '<button type="button" class="chip-btn ' + (active ? "active" : "") + '" data-action="pick-car" data-index="' + index + '">' + escapeHtml(carLabel(car)) + "</button>";
          }).join("") +
        "</div>"
      : "") +
    '<div class="grid-3" style="margin-top:8px">' +
      field("Марка", '<input data-car="make" placeholder="Выберите или введите марку" value="' + escapeHtml(order.car.make || "") + '">') +
      field("Модель", '<input data-car="model" placeholder="Выберите или введите модель" value="' + escapeHtml(order.car.model || "") + '">') +
      field("КПП (модель)", '<input data-car="transmission" placeholder="8HP45, DQ200, JF015E…" value="' + escapeHtml(order.car.transmission || "") + '">') +
      field("Госномер", '<input data-car="plate" placeholder="А123ВС777" value="' + escapeHtml(order.car.plate || "") + '">') +
      field("VIN", '<div class="vin-row"><input data-car="vin" maxlength="17" placeholder="17 символов VIN" value="' + escapeHtml(order.car.vin || "") + '"><button type="button" class="btn btn-secondary" data-action="decode-vin">По VIN</button></div>') +
      field("Пробег", '<input data-car="mileage" placeholder="км" value="' + escapeHtml(order.car.mileage || "") + '">') +
      field("Год", '<input data-car="year" placeholder="2020" value="' + escapeHtml(order.car.year || "") + '">') +
      field("Цвет", '<input data-car="color" placeholder="Выберите цвет" value="' + escapeHtml(order.car.color || "") + '">') +
    "</div>" +
    '<div id="order-vin-hint">' + renderVinHintHtml(state.vinHint, "") + "</div>" +
    field("Причина обращения", '<textarea data-order="reason">' + escapeHtml(order.reason || "") + "</textarea>") +
    field("Особые отметки", '<textarea data-order="notes">' + escapeHtml(order.notes || "") + "</textarea>") +
    field("Рекомендации", '<textarea data-order="recommendations">' + escapeHtml(order.recommendations || "") + "</textarea>")
  );
}

function lineEditor(lines, kind) {
  const empNames = state.employees.map((emp) => emp.fullName);
  return '<div class="table-container"><table><thead><tr><th>Наименование</th><th>Кол-во</th>' +
    (kind === "part" ? "<th>Закупка</th>" : "") +
    '<th>Цена</th><th>Скидка %</th><th>Сумма</th>' +
    (kind === "work" ? "<th>Исполнитель</th>" : "<th>Артикул</th><th>Склад</th>") +
    "<th></th></tr></thead><tbody>" +
    ((lines || []).map((line, index) => {
      line.total = calc.lineTotal(line.qty, line.price, line.discount);
      const execOptions = Array.from(new Set(empNames.concat(line.executorName ? [line.executorName] : [])));
      return "<tr>" +
        "<td><input data-line='" + kind + "' data-index='" + index + "' data-key='name' value='" + escapeHtml(line.name || "") + "'></td>" +
        "<td><input type='number' step='any' data-line='" + kind + "' data-index='" + index + "' data-key='qty' value='" + escapeHtml(line.qty == null ? 1 : line.qty) + "'></td>" +
        (kind === "part"
          ? "<td><input type='number' step='any' data-line='part' data-index='" + index + "' data-key='purchasePrice' value='" + escapeHtml(line.purchasePrice || 0) + "'></td>"
          : "") +
        "<td><input type='number' step='any' data-line='" + kind + "' data-index='" + index + "' data-key='price' value='" + escapeHtml(line.price || 0) + "'></td>" +
        "<td><input type='number' step='any' data-line='" + kind + "' data-index='" + index + "' data-key='discount' value='" + escapeHtml(line.discount || 0) + "'></td>" +
        "<td data-row-total='" + kind + "-" + index + "'>" + formatMoney(line.total) + "</td>" +
        (kind === "work"
          ? "<td><select data-line='work' data-index='" + index + "' data-key='executorName'><option value=''>—</option>" + execOptions.map((name) => "<option " + (line.executorName === name ? "selected" : "") + ">" + escapeHtml(name) + "</option>").join("") + "</select></td>"
          : "<td><input data-line='part' data-index='" + index + "' data-key='sku' value='" + escapeHtml(line.sku || "") + "'></td><td><input data-line='part' data-index='" + index + "' data-key='warehouse' value='" + escapeHtml(line.warehouse || "Основной") + "'></td>") +
        "<td><button type='button' class='btn btn-danger btn-sm' data-action='remove-line' data-kind='" + kind + "' data-index='" + index + "'>✕</button></td></tr>";
    }).join("") || "<tr><td colspan='" + (kind === "part" ? 9 : 7) + "' class='muted'>Позиций пока нет — выберите из поиска выше или добавьте свою</td></tr>") +
    "</tbody></table></div>";
}

function renderWorksTab(order) {
  return (
    '<div class="toolbar"><input type="search" id="work-picker" placeholder="Найти и добавить работу из прайса…"><button type="button" class="btn btn-secondary" data-action="add-custom-work">Своя работа</button></div>' +
    lineEditor(order.works, "work")
  );
}

function currentParts(order) {
  const map = { stock: "stock", client: "client", material: "material" };
  const kind = map[state.partsTab] || "stock";
  return (order.parts || []).filter((item) => (item.kind || "stock") === kind);
}

function renderPartsTab(order) {
  const tabs = [["stock", "Товары со склада"], ["client", "Товары клиента"], ["material", "Материалы"]];
  return (
    '<div class="tabs">' + tabs.map((tab) => '<button type="button" class="tab ' + (state.partsTab === tab[0] ? "active" : "") + '" data-action="parts-tab" data-tab="' + tab[0] + '">' + tab[1] + "</button>").join("") + "</div>" +
    '<div class="toolbar"><input type="search" id="part-picker" placeholder="Найти и добавить запчасть по названию, артикулу, производителю…"><button type="button" class="btn btn-secondary" data-action="add-custom-part">Своя позиция</button></div>' +
    lineEditor(currentParts(order), "part")
  );
}

function renderPaymentsTab(order) {
  const rows = paymentsFor(order.id);
  const balance = calc.num(order.balance);
  return (
    '<div class="toolbar">' +
      '<button type="button" class="btn" data-action="add-payment">Добавить оплату</button>' +
      (balance > 0 ? '<button type="button" class="btn btn-secondary" data-action="add-payment-balance">Внести остаток (' + formatMoney(balance) + ")</button>" : "") +
    "</div>" +
    '<div class="table-container"><table><thead><tr><th>Дата</th><th>Сумма</th><th>Способ</th><th>Комментарий</th></tr></thead><tbody>' +
    (rows.map((item) => "<tr><td>" + formatDate(item.date) + "</td><td>" + formatMoney(item.amount) + "</td><td>" + escapeHtml(item.method || "") + "</td><td>" + escapeHtml(item.comment || "") + "</td></tr>").join("") || "<tr><td colspan='4'>Оплат пока нет</td></tr>") +
    "</tbody></table></div>"
  );
}

function renderExpensesTab(order) {
  const expenses = Array.isArray(order.expenses) ? order.expenses : [];
  const totalExp = calc.expensesTotal(expenses);
  const today = calc.toIsoDate(new Date());
  const cats = calc.EXPENSE_CATEGORIES || ["Запчасти", "Работы", "Зарплата мастера", "Расходники", "Подряд / Токарка", "Доставка / Эвакуатор", "Прочее"];
  const catOptions = cats.map((cat) => '<option value="' + escapeHtml(cat) + '">' + escapeHtml(cat) + "</option>").join("");
  const defaultBuyer = order.responsible || "";
  const rowsHtml = expenses.map((item) => {
    const rkoBadge = item.paymentId ? ' <span class="badge-rko" title="Списано из кассы (РКО)">РКО</span>' : "";
    return (
      "<tr>" +
        '<td class="col-nowrap">' + formatDate(item.date) + "</td>" +
        "<td><div><strong>" + escapeHtml(item.title || "") + "</strong>" + rkoBadge + "</div>" +
          (item.category ? '<div class="muted">' + escapeHtml(item.category) + "</div>" : "") +
        "</td>" +
        "<td>" + escapeHtml(item.buyer || "—") + "</td>" +
        "<td>" + escapeHtml(item.note || "—") + "</td>" +
        '<td class="col-num"><strong>' + formatMoney(item.amount) + "</strong></td>" +
        '<td class="col-actions"><button type="button" class="btn-icon-del" data-action="remove-order-expense" data-id="' + escapeHtml(item.id || "") + '" title="Удалить расход">✕</button></td>' +
      "</tr>"
    );
  }).join("");
  const totalRowHtml = expenses.length
    ? '<tr class="expense-total-row"><td colspan="4" style="text-align:right"><strong>Итого внутренних расходов:</strong></td><td class="col-num"><strong>' + formatMoney(totalExp) + "</strong></td><td></td></tr>"
    : '<tr><td colspan="6" class="muted">Внутренних расходов по этому заказ-наряду пока нет</td></tr>';

  return (
    '<div class="internal-banner">🔒 Внутренние расходы сервиса по этому авто (запчасти, работы, подряд, доставка) — клиент их не видит, в печатные документы они не попадают.</div>' +
    '<div class="expense-add-card">' +
      '<div class="expense-add-grid">' +
        field("Запчасть / работа / расход", '<input type="text" id="exp-title" placeholder="Например: сальник, ремонт бублика, снятие КПП, доставка" autocomplete="off">') +
        field("Сумма (₽)", '<input type="number" id="exp-amount" step="any" min="0" placeholder="0">') +
        field("Категория", '<select id="exp-category">' + catOptions + "</select>") +
        field("Кто купил / Мастер", '<input type="text" id="exp-buyer" placeholder="Выберите или введите имя" value="' + escapeHtml(defaultBuyer) + '" autocomplete="off">') +
        field("Дата", '<input type="date" id="exp-date" value="' + escapeHtml(today) + '">') +
        field("Комментарий", '<input type="text" id="exp-note" placeholder="Где купили / номер чека">') +
      "</div>" +
      '<div class="expense-add-footer">' +
        '<label class="expense-rko-check"><input type="checkbox" id="exp-rko"> Списать из кассы (создать РКО)</label>' +
        '<button type="button" class="btn" data-action="add-order-expense">+ Добавить расход</button>' +
      "</div>" +
    "</div>" +
    '<div class="table-container"><table><thead><tr><th>Дата</th><th>Расход / Категория</th><th>Кто купил</th><th>Комментарий</th><th class="col-num">Сумма</th><th></th></tr></thead><tbody>' +
      rowsHtml +
      totalRowHtml +
    "</tbody></table></div>"
  );
}

function renderWarrantyTab(order) {
  const presetCode = calc.inferWarrantyPreset(order, defaultWarrantyPreset());
  const enabled = presetCode !== "none" && order.warrantyEnabled !== false;
  const mileage = calc.num(order.warrantyMileageLimit || 0);
  const mileagePresetVal = calc.WARRANTY_MILEAGE_PRESETS.includes(mileage) ? String(mileage) : "custom";
  const status = enabled ? calc.warrantyStatus(order.warrantyEnd) : { code: "none", label: "Без гарантии", days: null };
  const templates = allWarrantyTemplates();
  const activeTemplate = order.warrantyTemplate || "default";
  const effectiveText = (order.warrantyText && String(order.warrantyText).trim())
    ? order.warrantyText
    : (enabled ? calc.applyWarrantyTermToText(defaultWarrantyBaseText(), presetCode, mileage) : "");

  const pillsHtml = calc.WARRANTY_PRESETS.map((p) => {
    const active = p.code === presetCode;
    const cls = "warranty-pill" + (active ? " active" : "") + (p.code === "none" ? " warranty-pill-none" : "");
    return '<button type="button" class="' + cls + '" data-action="set-warranty-preset" data-preset="' + escapeHtml(p.code) + '">' + escapeHtml(p.shortLabel) + "</button>";
  }).join("");

  const presetOptions = calc.WARRANTY_PRESETS.map((p) =>
    '<option value="' + escapeHtml(p.code) + '" ' + (p.code === presetCode ? "selected" : "") + ">" + escapeHtml(p.label) + "</option>"
  ).join("");

  const mileageOptions = calc.WARRANTY_MILEAGE_PRESETS.map((km) =>
    '<option value="' + km + '" ' + (mileagePresetVal === String(km) ? "selected" : "") + ">" + (km === 0 ? "Без ограничения" : escapeHtml(calc.formatWarrantyMileage(km))) + "</option>"
  ).join("") + '<option value="custom" ' + (mileagePresetVal === "custom" ? "selected" : "") + ">Другой пробег...</option>";

  const templateOptions = templates.map((tpl) =>
    '<option value="' + escapeHtml(tpl.id) + '" ' + (tpl.id === activeTemplate ? "selected" : "") + ">" + escapeHtml(tpl.name) + "</option>"
  ).join("");

  const statusText = enabled
    ? status.label + (status.days != null ? " (" + (status.days >= 0 ? "осталось " + status.days + " дн." : "просрочена " + Math.abs(status.days) + " дн.") + ")" : "")
    : "Без гарантии";

  return (
    '<div class="warranty-preset-bar">' +
      '<div class="warranty-preset-label">Вариант гарантии / Срок</div>' +
      '<div class="warranty-pills">' + pillsHtml + "</div>" +
    "</div>" +
    '<div class="grid-3" style="margin-top:10px">' +
      field("Срок гарантии", '<select data-order="warrantyPreset">' + presetOptions + "</select>") +
      field("Ограничение по пробегу (км)",
        '<div class="warranty-mileage-row">' +
          '<select data-warranty-mileage-select>' + mileageOptions + "</select>" +
          '<input type="number" min="0" step="500" data-order="warrantyMileageLimit" placeholder="км" value="' + (mileage > 0 ? escapeHtml(String(mileage)) : "") + '">' +
        "</div>"
      ) +
      field("Статус гарантии", '<div class="warranty-status-box"><span class="status ' + statusClass(status.label) + '">' + escapeHtml(statusText) + "</span></div>") +
    "</div>" +
    '<div class="grid-2" style="margin-top:10px;' + (enabled ? "" : "display:none;") + '">' +
      field("Начало гарантии", '<input type="date" data-order="warrantyStart" value="' + escapeHtml(order.warrantyStart || "") + '">') +
      field("Окончание гарантии", '<input type="date" data-order="warrantyEnd" value="' + escapeHtml(order.warrantyEnd || "") + '">') +
    "</div>" +
    '<div class="warranty-template-row" style="margin-top:10px">' +
      field("Шаблон гарантии", '<select data-order="warrantyTemplate" data-warranty-template>' + templateOptions + "</select>") +
      '<button type="button" class="btn btn-secondary" data-action="apply-warranty-template">Заполнить из шаблона</button>' +
    "</div>" +
    field("Гарантийные обязательства", '<textarea data-order="warrantyText" style="min-height:220px">' + escapeHtml(effectiveText) + "</textarea>") +
    field("Дополнительные условия договора", '<textarea data-order="contractExtra">' + escapeHtml(order.contractExtra || "") + "</textarea>")
  );
}

function renderWarranties() {
  const rows = state.workOrders.filter((order) => order.warrantyEnabled && order.warrantyPreset !== "none").map((order) => {
    const status = calc.warrantyStatus(order.warrantyEnd);
    const termBadge = calc.warrantyTermBadge(order);
    return Object.assign({}, order, { warrantyMeta: status, warrantyTermBadge: termBadge });
  }).filter((order) => {
    if (state.filters.warrantyStatus && order.warrantyMeta.code !== state.filters.warrantyStatus) return false;
    return matchesQuery([order.number, order.clientName, order.clientPhone, carLabel(order.car), order.car && order.car.transmission, order.warrantyTermBadge].join(" "), state.filters.warrantyQuery);
  });
  return (
    '<h1 class="page-title">Гарантии</h1>' +
    '<div class="toolbar">' +
      '<input type="search" data-filter="warrantyQuery" placeholder="Поиск по клиенту, телефону, авто, КПП, номеру, сроку" value="' + escapeHtml(state.filters.warrantyQuery) + '">' +
      '<select data-filter="warrantyStatus">' +
        '<option value="">Все статусы</option>' +
        '<option value="active" ' + (state.filters.warrantyStatus === "active" ? "selected" : "") + '>Активна</option>' +
        '<option value="soon" ' + (state.filters.warrantyStatus === "soon" ? "selected" : "") + '>Истекает скоро</option>' +
        '<option value="expired" ' + (state.filters.warrantyStatus === "expired" ? "selected" : "") + '>Истекла</option>' +
      "</select>" +
    "</div>" +
    '<div class="table-container"><table><thead><tr><th class="col-nowrap">Статус</th><th class="col-nowrap">Срок / пробег</th><th class="col-num">Осталось дней</th><th class="col-nowrap">Заказ-наряд</th><th class="col-client">Клиент</th><th class="col-nowrap">Телефон</th><th class="col-car">Автомобиль</th><th class="col-nowrap">До</th></tr></thead><tbody>' +
    (rows.map((order) => '<tr class="clickable" data-action="open-order" data-id="' + escapeHtml(order.id) + '"><td class="col-nowrap"><span class="status ' + statusClass(order.warrantyMeta.label) + '">' + escapeHtml(order.warrantyMeta.label) + '</span></td><td class="col-nowrap"><span class="warranty-term-badge">' + escapeHtml(order.warrantyTermBadge) + '</span></td><td class="col-num">' + (order.warrantyMeta.days == null ? "—" : order.warrantyMeta.days) + '</td><td class="col-nowrap"><strong>' + escapeHtml(order.number) + '</strong></td><td class="col-client">' + escapeHtml(order.clientName || "—") + '</td><td class="col-nowrap">' + escapeHtml(order.clientPhone || "—") + '</td><td class="col-car">' + renderCarCell(order.car) + '</td><td class="col-nowrap">' + formatDate(order.warrantyEnd) + "</td></tr>").join("") || "<tr><td colspan='8'>Гарантийных заказ-нарядов нет</td></tr>") +
    "</tbody></table></div>"
  );
}

function renderClients() {
  const filtered = state.clients.filter((client) => matchesQuery([client.name, client.phone, client.email, client.inn, (client.cars || []).map((c) => carLabel(c) + " " + (c.transmission || "")).join(" ")].join(" "), state.filters.clientsQuery))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ru"));
  const page = paginate(filtered, state.filters.clientsPage, 50);
  const selected = state.selectedClientId ? clientById(state.selectedClientId) : null;
  return (
    '<h1 class="page-title">CRM → Клиенты и Автомобили</h1>' +
    '<div class="toolbar"><input type="search" data-filter="clientsQuery" placeholder="Поиск клиента, телефона, госномера, VIN, КПП" value="' + escapeHtml(state.filters.clientsQuery) + '"><button class="btn" data-action="new-client">Добавить клиента</button></div>' +
    '<div class="table-container"><table><thead><tr><th class="col-client">Клиент</th><th class="col-nowrap">Тип</th><th class="col-nowrap">Телефон</th><th>Email</th><th class="col-nowrap">ИНН</th><th class="col-num">Скидка</th><th class="col-num">Баланс</th><th class="col-car">Автомобили</th></tr></thead><tbody>' +
    (page.rows.map((client) => '<tr class="clickable" data-action="open-client" data-id="' + escapeHtml(client.id) + '"><td class="col-client"><strong>' + escapeHtml(client.name) + '</strong></td><td class="col-nowrap">' + escapeHtml(client.type || "") + '</td><td class="col-nowrap">' + escapeHtml(client.phone || "") + "</td><td>" + escapeHtml(client.email || "") + '</td><td class="col-nowrap">' + escapeHtml(client.inn || "") + '</td><td class="col-num">' + escapeHtml(client.discount || 0) + '%</td><td class="col-num">' + formatMoney(client.balance || 0) + '</td><td class="col-car">' + renderClientCarsCell(client.cars) + "</td></tr>").join("") || "<tr><td colspan='8'>Клиентов нет</td></tr>") +
    "</tbody></table></div>" + pagerHtml(page, "clients-page") +
    (selected ? renderClientDrawer(selected) : "")
  );
}

function renderClientDrawer(client) {
  const orders = state.workOrders.filter((order) => order.clientId === client.id || order.clientName === client.name);
  const revenue = orders.reduce((sum, order) => sum + calc.num(order.total), 0);
  const balance = orders.reduce((sum, order) => sum + calc.num(order.balance), 0);
  return (
    '<div class="drawer"><div class="toolbar"><strong>' + escapeHtml(client.name) + '</strong><button class="btn btn-secondary" data-action="close-client">Закрыть</button><button class="btn" data-action="edit-client" data-id="' + escapeHtml(client.id) + '">Изменить</button></div>' +
    "<p>" + escapeHtml(client.phone || "—") + (client.email ? " · " + escapeHtml(client.email) : "") + "</p>" +
    "<p>Выручка: " + formatMoney(revenue) + " · Баланс: " + formatMoney(balance) + "</p>" +
    "<h3 style='margin-top:12px'>Автомобили</h3><ul style='padding-left:18px;margin-top:6px'>" + ((client.cars || []).map((car) => "<li>" + escapeHtml(carLabel(car) + (car.year ? " · " + car.year : "") + (car.color ? " · " + car.color : "") + (car.transmission ? " · КПП: " + car.transmission : "")) + "</li>").join("") || "<li>Нет автомобилей</li>") + "</ul>" +
    "<h3 style='margin-top:12px'>Заказ-наряды</h3>" + (orders.map((order) => '<p style="margin-top:6px"><button type="button" class="chip-btn" data-action="open-order" data-id="' + escapeHtml(order.id) + '">' + escapeHtml(order.number) + " · " + formatDate(order.acceptedAt) + " · " + formatMoney(order.total) + "</button></p>").join("") || "<p class='muted'>Нет заказ-нарядов</p>") +
    "</div>"
  );
}

function renderParts() {
  const stockMode = state.filters.partsStock || "";
  const filtered = state.partsCatalog.filter((part) => {
    if (!matchesQuery([part.name, part.sku, part.originalNumber, part.manufacturerNumber, part.barcode, part.manufacturer, part.group].join(" "), state.filters.partsQuery)) return false;
    const qty = calc.num(part.stock);
    if (stockMode === "in" && !(qty > 0)) return false;
    if (stockMode === "low" && !(qty <= 1)) return false;
    return true;
  }).sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ru"));
  const page = paginate(filtered, state.filters.partsPage, 50);
  return (
    '<h1 class="page-title">Склад → Номенклатура</h1>' +
    '<div class="toolbar">' +
      '<input type="search" data-filter="partsQuery" placeholder="Название, ориг. номер, номер производителя, штрихкод, производитель, группа" value="' + escapeHtml(state.filters.partsQuery) + '">' +
      '<button class="btn btn-secondary" data-action="stock-intake">Оприходование</button>' +
      '<button class="btn" data-action="new-part">Добавить позицию</button>' +
    '</div>' +
    '<div class="quick-filter-pills">' +
      [
        ["", "Весь склад"],
        ["in", "В наличии"],
        ["low", "Заканчиваются / нет (≤ 1)"]
      ].map((item) => '<button type="button" class="quick-pill ' + (stockMode === item[0] ? "active" : "") + '" data-action="parts-stock-filter" data-stock="' + escapeHtml(item[0]) + '">' + escapeHtml(item[1]) + "</button>").join("") +
    '</div>' +
    '<div class="table-container"><table><thead><tr><th>Наименование</th><th>Ориг. номер</th><th>Производитель</th><th>Закупка</th><th>Продажа</th><th>Приход</th><th>Расход</th><th>Остаток</th><th>Мин.</th><th></th></tr></thead><tbody>' +
    (page.rows.map((part) => "<tr><td>" + escapeHtml(part.name) + "<div class='muted'>" + escapeHtml(part.group || "") + "</div></td><td>" + escapeHtml(part.originalNumber || part.sku || "") + "</td><td>" + escapeHtml(part.manufacturer || "") + "</td><td>" + formatMoney(part.purchasePrice) + "</td><td>" + formatMoney(part.salePrice) + "</td><td>" + escapeHtml(part.receipts || 0) + "</td><td>" + escapeHtml(part.issues || 0) + "</td><td>" + escapeHtml(part.stock || 0) + " " + escapeHtml(part.unit || "") + "</td><td>" + escapeHtml(part.minStock || 0) + "</td><td><button class='btn btn-secondary btn-sm' data-action='edit-part' data-id='" + escapeHtml(part.id) + "'>Изм.</button></td></tr>").join("") || "<tr><td colspan='10'>Номенклатура пуста</td></tr>") +
    "</tbody></table></div>" + pagerHtml(page, "parts-page")
  );
}

function renderWorks() {
  const filtered = state.worksCatalog.filter((item) => matchesQuery([item.name, item.group].join(" "), state.filters.worksQuery))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ru"));
  return (
    '<h1 class="page-title">Справочники → Работы (Прайс)</h1>' +
    '<div class="toolbar"><input type="search" data-filter="worksQuery" placeholder="Поиск работы по названию или группе" value="' + escapeHtml(state.filters.worksQuery) + '"><button class="btn" data-action="new-work">Добавить работу</button></div>' +
    '<div class="table-container"><table><thead><tr><th>Наименование</th><th>Группа</th><th>Цена</th><th>Нормочасы</th><th></th></tr></thead><tbody>' +
    (filtered.map((item) => "<tr><td>" + escapeHtml(item.name) + "</td><td>" + escapeHtml(item.group || "") + "</td><td>" + formatMoney(item.price) + "</td><td>" + escapeHtml(item.normHours || 0) + "</td><td><button class='btn btn-secondary btn-sm' data-action='edit-work' data-id='" + escapeHtml(item.id) + "'>Изм.</button></td></tr>").join("") || "<tr><td colspan='5'>Прайс пуст</td></tr>") +
    "</tbody></table></div>"
  );
}

function renderEmployees() {
  return (
    '<h1 class="page-title">Справочники → Исполнители</h1>' +
    '<div class="toolbar"><button class="btn" data-action="new-employee">Добавить сотрудника</button></div>' +
    '<div class="table-container"><table><thead><tr><th>ФИО</th><th>Кратко</th><th>Должность</th><th>Отдел</th><th>Дата рождения</th><th>Телефон</th><th>Зарплата %</th><th></th></tr></thead><tbody>' +
    (state.employees.map((item) => "<tr><td>" + escapeHtml(item.fullName) + "</td><td>" + escapeHtml(item.shortName || "") + "</td><td>" + escapeHtml(item.position || "") + "</td><td>" + escapeHtml(item.department || "") + "</td><td>" + formatDate(item.birthDate) + "</td><td>" + escapeHtml(item.phone || "") + "</td><td>" + escapeHtml(item.salaryPercent || 0) + "</td><td><button class='btn btn-secondary btn-sm' data-action='edit-employee' data-id='" + escapeHtml(item.id) + "'>Изм.</button></td></tr>").join("") || "<tr><td colspan='8'>Сотрудников нет</td></tr>") +
    "</tbody></table></div>"
  );
}

function slots() {
  const list = [];
  for (let hour = 8; hour <= 19; hour += 1) {
    list.push(String(hour).padStart(2, "0") + ":00");
    if (hour !== 19) list.push(String(hour).padStart(2, "0") + ":30");
  }
  return list;
}

function shiftDate(iso, days) {
  const date = calc.parseDate(iso) || new Date();
  date.setDate(date.getDate() + days);
  return calc.toIsoDate(date);
}

function renderAppointments() {
  const view = state.filters.calendarView;
  const date = state.filters.calendarDate;
  const posts = state.appSettings.posts || [];
  let body = "";
  if (view === "day") {
    body = '<div class="calendar">' + posts.map((post) => "<h3>" + escapeHtml(post.name) + "</h3>" + slots().map((time) => {
      const item = state.appointments.find((app) => app.date === date && app.time === time && app.postId === post.id);
      return '<div class="slot ' + (item ? "busy" : "") + '" data-action="open-slot" data-date="' + date + '" data-time="' + time + '" data-post="' + escapeHtml(post.id) + '"><strong>' + time + "</strong><div>" + (item ? escapeHtml(item.clientName + " · " + (item.carLabel || "") + (item.master ? " · " + item.master : "")) : "Свободно") + "</div></div>";
    }).join("")).join("") + "</div>";
  } else if (view === "month") {
    const start = calc.parseDate(date);
    const days = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
    body = '<div class="calendar-scroll"><div class="month-grid">' + Array.from({ length: days }, (_, i) => {
      const iso = calc.toIsoDate(new Date(start.getFullYear(), start.getMonth(), i + 1));
      const count = state.appointments.filter((item) => item.date === iso).length;
      return '<div class="day-cell" data-action="calendar-day" data-date="' + iso + '"><strong>' + (i + 1) + "</strong><div>" + count + " записей</div></div>";
    }).join("") + "</div></div>";
  } else {
    const start = calc.parseDate(date);
    const weekday = (start.getDay() + 6) % 7;
    const monday = shiftDate(date, -weekday);
    const days = Array.from({ length: 7 }, (_, i) => shiftDate(monday, i));
    body = '<div class="calendar-scroll"><div class="week-grid"><div></div>' + days.map((iso) => "<strong>" + formatDate(iso) + "</strong>").join("") +
      slots().map((time) => "<div>" + time + "</div>" + days.map((iso) => {
        const items = state.appointments.filter((item) => item.date === iso && item.time === time);
        return '<div class="slot ' + (items.length ? "busy" : "") + '" data-action="open-slot" data-date="' + iso + '" data-time="' + time + '" data-post="' + escapeHtml((posts[0] && posts[0].id) || "post-1") + '">' + (items.map((item) => escapeHtml(item.clientName)).join(", ") || "") + "</div>";
      }).join("")).join("") + "</div></div>";
  }
  return (
    '<h1 class="page-title">Запись на ремонт</h1>' +
    '<div class="toolbar">' +
      '<button class="btn btn-secondary" data-action="calendar-shift" data-days="-1">←</button>' +
      '<input type="date" data-filter="calendarDate" value="' + escapeHtml(date) + '">' +
      '<button class="btn btn-secondary" data-action="calendar-shift" data-days="1">→</button>' +
      '<button class="tab ' + (view === "day" ? "active" : "") + '" data-action="calendar-view" data-view="day">День</button>' +
      '<button class="tab ' + (view === "week" ? "active" : "") + '" data-action="calendar-view" data-view="week">Неделя</button>' +
      '<button class="tab ' + (view === "month" ? "active" : "") + '" data-action="calendar-view" data-view="month">Месяц</button>' +
      '<button class="btn" data-action="open-slot" data-date="' + escapeHtml(date) + '" data-time="10:00" data-post="' + escapeHtml((posts[0] && posts[0].id) || "post-1") + '">Новая запись</button>' +
      '<button class="btn btn-secondary" data-action="edit-posts">Посты</button>' +
    "</div>" + body
  );
}

function renderMoney() {
  const month = state.filters.moneyMonth;
  const rows = state.payments.filter((item) => calc.monthKey(item.date) === month).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const income = rows.filter((item) => item.type !== "expense").reduce((sum, item) => sum + calc.num(item.amount), 0);
  const expense = rows.filter((item) => item.type === "expense").reduce((sum, item) => sum + calc.num(item.amount), 0);
  const debts = state.workOrders.filter((item) => item.hasDebt);
  return (
    '<h1 class="page-title">Деньги</h1>' +
    '<div class="toolbar"><input type="month" data-filter="moneyMonth" value="' + escapeHtml(month) + '"><button class="btn" data-action="new-cash" data-kind="pko">ПКО / приход</button><button class="btn btn-secondary" data-action="new-cash" data-kind="rko">РКО / расход</button></div>' +
    '<div class="cards"><div class="card"><div class="muted">Приход</div><strong>' + formatMoney(income) + '</strong></div><div class="card"><div class="muted">Расход</div><strong>' + formatMoney(expense) + '</strong></div><div class="card"><div class="muted">Итого</div><strong>' + formatMoney(income - expense) + "</strong></div></div>" +
    '<div class="table-container"><table><thead><tr><th>Дата</th><th>Тип</th><th>Способ</th><th>Сумма</th><th>Заказ-наряд</th><th>Клиент</th><th>Комментарий</th></tr></thead><tbody>' +
    (rows.map((item) => "<tr><td>" + formatDate(item.date) + "</td><td>" + escapeHtml(item.kind === "rko" || item.type === "expense" ? "РКО" : "ПКО") + "</td><td>" + escapeHtml(item.method || "Касса") + "</td><td>" + formatMoney(item.amount) + "</td><td>" + escapeHtml(item.workOrderNumber || "—") + "</td><td>" + escapeHtml(item.clientName || "—") + "</td><td>" + escapeHtml(item.comment || "") + "</td></tr>").join("") || "<tr><td colspan='7'>Движений нет</td></tr>") +
    "</tbody></table></div>" +
    "<h2 class='page-title' style='margin-top:20px'>Задолженности клиентов</h2>" +
    '<div class="table-container"><table><thead><tr><th>Заказ-наряд</th><th>Клиент</th><th>Телефон</th><th>Долг</th></tr></thead><tbody>' +
    (debts.map((item) => '<tr class="clickable" data-action="open-order" data-id="' + escapeHtml(item.id) + '"><td>' + escapeHtml(item.number) + "</td><td>" + escapeHtml(item.clientName || "") + "</td><td>" + escapeHtml(item.clientPhone || "") + "</td><td>" + formatMoney(item.balance) + "</td></tr>").join("") || "<tr><td colspan='4'>Долгов нет</td></tr>") +
    "</tbody></table></div>"
  );
}

function reportOrders() {
  return state.workOrders.filter((order) => calc.inDateRange(order.acceptedAt || order.closedAt, state.filters.reportFrom, state.filters.reportTo) && calc.reportIncludesOrder(order, state.filters.reportDrafts));
}

function collectPeriodOrderExpenses(orders) {
  const rows = [];
  (orders || []).forEach((order) => {
    const carText = carLabel(order.car) || "—";
    (order.expenses || []).forEach((exp) => {
      if (!exp) return;
      rows.push({
        date: exp.date || order.acceptedAt || "",
        orderNumber: order.number || "",
        car: carText,
        title: exp.title || "",
        category: exp.category || "Прочее",
        buyer: exp.buyer || "",
        note: exp.note || "",
        amount: calc.money(exp.amount)
      });
    });
  });
  rows.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  return rows;
}

function renderReportsSummaryKpis(orders) {
  let revenue = 0;
  let partsCostSum = 0;
  let expensesSum = 0;
  let netProfit = 0;
  (orders || []).forEach((order) => {
    const totals = calc.orderTotals(order, paymentsFor(order.id));
    revenue += totals.total;
    partsCostSum += totals.cost;
    expensesSum += totals.expensesTotal;
    netProfit += totals.profit;
  });
  const profitCls = netProfit >= 0 ? "kpi-profit-pos" : "kpi-profit-neg";
  return (
    '<div class="report-kpi-grid">' +
      '<div class="report-kpi"><div class="report-kpi-label">Выручка (ЗН: ' + (orders || []).length + ')</div><div class="report-kpi-val">' + formatMoney(revenue) + "</div></div>" +
      '<div class="report-kpi"><div class="report-kpi-label">Себестоимость запчастей</div><div class="report-kpi-val">' + formatMoney(partsCostSum) + "</div></div>" +
      '<div class="report-kpi report-kpi-internal"><div class="report-kpi-label">🔒 Внутренние расходы по ЗН</div><div class="report-kpi-val">' + formatMoney(expensesSum) + "</div></div>" +
      '<div class="report-kpi"><div class="report-kpi-label">Чистая прибыль</div><div class="report-kpi-val ' + profitCls + '">' + formatMoney(netProfit) + "</div></div>" +
    "</div>"
  );
}

function renderReports() {
  const kinds = [
    ["registry", "Реестр заказ-нарядов"],
    ["expenses", "🔒 Внутренние расходы по ЗН"],
    ["works", "Выполненные работы"],
    ["goods", "Реализация товаров"],
    ["salary", "Исполнители / зарплата"],
    ["cash", "Движение денежных средств"],
    ["debts", "Задолженности"]
  ];
  const orders = reportOrders();
  return (
    '<h1 class="page-title">Отчёты</h1>' +
    '<div class="tabs">' + kinds.map((item) => '<button class="tab ' + (item[0] === "expenses" ? "tab-internal " : "") + (state.reportKind === item[0] ? "active" : "") + '" data-action="report-kind" data-kind="' + item[0] + '">' + item[1] + "</button>").join("") + "</div>" +
    '<div class="filters"><input type="date" data-filter="reportFrom" value="' + escapeHtml(state.filters.reportFrom) + '"><input type="date" data-filter="reportTo" value="' + escapeHtml(state.filters.reportTo) + '"><label><input type="checkbox" data-filter="reportDrafts" ' + (state.filters.reportDrafts ? "checked" : "") + "> Черновики + проведённые</label><button class='btn' data-action='export-report' data-format='csv'>CSV</button><button class='btn btn-secondary' data-action='export-report' data-format='excel'>Excel</button></div>" +
    renderReportsSummaryKpis(orders) +
    renderReportTable()
  );
}

function reportData() {
  const orders = reportOrders();
  if (state.reportKind === "works") {
    const rows = [];
    orders.forEach((order) => (order.works || []).forEach((work) => rows.push([order.number, formatDate(order.acceptedAt), order.status, work.name, work.qty, work.price, work.total || calc.lineTotal(work.qty, work.price, work.discount), work.executorName || ""])));
    return { headers: ["Заказ-наряд", "Дата", "Статус", "Работа", "Кол-во", "Цена", "Сумма", "Исполнитель"], rows };
  }
  if (state.reportKind === "goods") {
    const rows = [];
    orders.forEach((order) => (order.parts || []).forEach((part) => rows.push([order.number, formatDate(order.acceptedAt), order.status, part.name, part.sku || "", part.qty, part.price, part.total || calc.lineTotal(part.qty, part.price, part.discount)])));
    return { headers: ["Заказ-наряд", "Дата", "Статус", "Товар", "Артикул", "Кол-во", "Цена", "Сумма"], rows };
  }
  if (state.reportKind === "salary") {
    return {
      headers: ["Сотрудник", "Работы", "Нормочасы", "%", "Начислено"],
      rows: state.employees.map((emp) => {
        const salary = calc.salaryForExecutor(orders, emp, true);
        return [emp.fullName, salary.worksSum, salary.hours, emp.salaryPercent || 0, salary.salary];
      })
    };
  }
  if (state.reportKind === "cash") {
    const rows = state.payments.filter((item) => calc.inDateRange(item.date, state.filters.reportFrom, state.filters.reportTo))
      .map((item) => [formatDate(item.date), item.type === "expense" ? "Расход" : "Приход", item.method || "Касса", item.amount, item.workOrderNumber || "", item.clientName || "", item.comment || ""]);
    return { headers: ["Дата", "Тип", "Способ", "Сумма", "Заказ-наряд", "Клиент", "Комментарий"], rows };
  }
  if (state.reportKind === "expenses") {
    const expRows = collectPeriodOrderExpenses(orders);
    return {
      headers: ["Дата", "ЗН", "Авто", "Расход", "Категория", "Кто купил", "Комментарий", "Сумма"],
      rows: expRows.map((item) => [formatDate(item.date), item.orderNumber, item.car, item.title, item.category, item.buyer || "—", item.note || "—", item.amount]),
      totalAmount: calc.expensesTotal(expRows)
    };
  }
  if (state.reportKind === "debts") {
    return {
      headers: ["Заказ-наряд", "Клиент", "Телефон", "Сумма", "Оплачено", "Долг"],
      rows: state.workOrders.filter((item) => item.hasDebt).map((item) => [item.number, item.clientName, item.clientPhone, item.total, item.paid, item.balance])
    };
  }
  return {
    headers: ["Номер", "Дата", "Клиент", "Статус", "Работы", "Товары", "Скидка", "Внутр. расходы", "Прибыль", "Сумма", "Баланс"],
    rows: orders.map((order) => {
      const totals = calc.orderTotals(order, paymentsFor(order.id));
      return [order.number, formatDate(order.acceptedAt), order.clientName, order.status, totals.worksSum, totals.partsSum, totals.discountTotal, totals.expensesTotal, totals.profit, totals.total, totals.balance];
    })
  };
}

function renderPeriodExpensesBreakdown(orders) {
  const expRows = collectPeriodOrderExpenses(orders);
  const totalExp = calc.expensesTotal(expRows);
  return (
    '<div class="card report-expenses-card">' +
      '<div class="toolbar" style="justify-content:space-between;margin-bottom:10px;">' +
        '<h2 style="margin:0;font-size:16px;">🔒 Внутренние расходы по заказ-нарядам за период</h2>' +
        '<strong>Итого: ' + formatMoney(totalExp) + "</strong>" +
      "</div>" +
      '<div class="table-container"><table><thead><tr><th>Дата</th><th>ЗН</th><th>Авто</th><th>Расход</th><th>Кто купил</th><th class="col-num">Сумма</th></tr></thead><tbody>' +
      (expRows.length
        ? expRows.map((item) =>
            "<tr>" +
              '<td class="col-nowrap">' + formatDate(item.date) + "</td>" +
              '<td class="col-nowrap"><strong>' + escapeHtml(item.orderNumber) + "</strong></td>" +
              "<td>" + escapeHtml(item.car) + "</td>" +
              "<td>" + escapeHtml(item.title) + (item.category ? ' <span class="muted">(' + escapeHtml(item.category) + ")</span>" : "") + (item.note ? '<div class="muted">' + escapeHtml(item.note) + "</div>" : "") + "</td>" +
              "<td>" + escapeHtml(item.buyer || "—") + "</td>" +
              '<td class="col-num"><strong>' + formatMoney(item.amount) + "</strong></td>" +
            "</tr>"
          ).join("") +
          '<tr class="expense-total-row"><td colspan="5" style="text-align:right"><strong>Итого внутренних расходов:</strong></td><td class="col-num"><strong>' + formatMoney(totalExp) + "</strong></td></tr>"
        : '<tr><td colspan="6" class="muted">Внутренних расходов за выбранный период нет</td></tr>') +
      "</tbody></table></div>" +
    "</div>"
  );
}

function renderReportTable() {
  const data = reportData();
  const totals = data.rows.length && state.reportKind === "registry"
    ? "<p>Документов: " + data.rows.length + "</p>"
    : (data.rows.length && state.reportKind === "expenses"
      ? "<p>Записей: " + data.rows.length + " · Итого внутренних расходов: <strong>" + formatMoney(data.totalAmount || 0) + "</strong></p>"
      : "");
  const mainTable = totals + '<div class="table-container"><table><thead><tr>' + data.headers.map((item) => "<th>" + escapeHtml(item) + "</th>").join("") + "</tr></thead><tbody>" +
    (data.rows.map((row) => "<tr>" + row.map((cell) => "<td>" + escapeHtml(cell) + "</td>").join("") + "</tr>").join("") || "<tr><td colspan='" + data.headers.length + "'>Нет данных</td></tr>") +
    "</tbody></table></div>";
  if (state.reportKind === "registry") {
    return mainTable + renderPeriodExpensesBreakdown(reportOrders());
  }
  return mainTable;
}

function visibleUserEmail(user) {
  const raw = user && typeof user.email === "string" ? user.email.trim() : "";
  return raw && !raw.toLowerCase().endsWith("@phone.avtomaster.local") ? raw : "";
}

function renderManage() {
  const user = state.user || {};
  const realEmail = visibleUserEmail(user);
  const emailHint = realEmail
    ? "Обновите пароль для входа по почте <strong>" + escapeHtml(realEmail) + "</strong> или телефону."
    : (user.phoneNumber
      ? "Задайте пароль для входа по телефону <strong>" + escapeHtml(user.phoneNumber) + "</strong> (email можно указать по желанию)."
      : "Укажите email и задайте пароль, чтобы входить по почте и паролю.");
  return (
    '<h1 class="page-title">Управление</h1>' +
    '<div class="card" id="manage-account">' +
      "<p><strong>Текущий пользователь</strong></p>" +
      "<p>UID: " + escapeHtml(user.uid || "") + "</p>" +
      '<p>Email: <span id="manage-account-email">' + escapeHtml(realEmail || "—") + "</span></p>" +
      "<p>Телефон: " + escapeHtml(user.phoneNumber || "—") + "</p>" +
      "<p>Клиентов: " + state.clients.length + ", заказ-нарядов: " + state.workOrders.length + ", запчастей: " + state.partsCatalog.length + ".</p>" +
      "<p>Бизнес-данные хранятся в Cloud Firestore.</p>" +
    "</div>" +
    '<div class="card" id="manage-security" style="margin:14px 0;">' +
      "<p><strong>Безопасность и пароль</strong></p>" +
      '<p class="muted" style="margin:6px 0 12px;">' + emailHint + "</p>" +
      (realEmail ? "" : '<div style="margin-bottom:10px;">' + field(user.phoneNumber ? "Email для входа (необязательно)" : "Email для входа", '<input type="email" id="settings-password-email" placeholder="name@example.ru" autocomplete="email">') + "</div>") +
      '<div class="grid-2">' +
        field("Новый пароль (от 6 символов)", '<input type="password" id="settings-new-password" placeholder="Минимум 6 символов" autocomplete="new-password">') +
        field("Повторите пароль", '<input type="password" id="settings-confirm-password" placeholder="Повторите новый пароль" autocomplete="new-password">') +
      "</div>" +
      '<div id="settings-password-msg" class="auth-error" style="margin-top:8px;display:none;"></div>' +
      '<div class="toolbar" style="margin-top:12px;margin-bottom:0;"><button type="button" class="btn" id="settings-save-password-btn" data-action="save-password">Сохранить пароль</button></div>' +
    "</div>" +
    '<div class="card" id="manage-enterprises" style="margin-top:16px">' +
      '<div class="toolbar" style="justify-content:space-between;margin-bottom:10px;"><h2 style="margin:0;font-size:17px;">Предприятия</h2><button type="button" class="btn btn-secondary" data-action="add-enterprise">+ Добавить предприятие</button></div>' +
      '<div class="enterprises-list">' +
        enterpriseObjects().map((ent, idx, arr) => {
          const metaParts = [
            ent.inn ? "ИНН: " + ent.inn : "",
            ent.address ? "Адрес: " + ent.address : "",
            ent.phone ? "Тел.: " + ent.phone : "",
            ent.master ? "Мастер-приёмщик: " + ent.master : ""
          ].filter(Boolean);
          return (
            '<div class="enterprise-item">' +
              '<div>' +
                '<strong>' + escapeHtml(ent.name) + '</strong>' +
                '<div class="enterprise-meta">' + (metaParts.length ? escapeHtml(metaParts.join(" · ")) : "Реквизиты не заполнены") + '</div>' +
              '</div>' +
              '<div class="toolbar" style="margin:0">' +
                '<button type="button" class="btn btn-secondary" data-action="edit-enterprise" data-index="' + idx + '">Изменить</button>' +
                (arr.length > 1 ? '<button type="button" class="btn btn-secondary" data-action="delete-enterprise" data-index="' + idx + '">Удалить</button>' : '') +
              '</div>' +
            '</div>'
          );
        }).join("") +
      '</div>' +
    "</div>" +
    '<div class="card" style="margin-top:16px">' +
      '<h2 style="margin:0 0 8px;font-size:17px;">Настройки гарантии</h2>' +
      '<div class="grid-2">' +
        field("Срок гарантии по умолчанию (для новых ЗН)", '<select id="settings-warranty-preset">' + calc.WARRANTY_PRESETS.map((p) => '<option value="' + escapeHtml(p.code) + '" ' + (p.code === defaultWarrantyPreset() ? "selected" : "") + ">" + escapeHtml(p.label) + "</option>").join("") + "</select>") +
        field("Ограничение по пробегу по умолчанию (км)", '<input type="number" min="0" step="500" id="settings-warranty-mileage" placeholder="0 — без ограничения" value="' + (defaultWarrantyMileage() > 0 ? escapeHtml(String(defaultWarrantyMileage())) : "") + '">') +
      "</div>" +
      field("Основной шаблон гарантийных обязательств", '<textarea id="settings-warranty" style="min-height:220px">' + escapeHtml(defaultWarrantyBaseText()) + "</textarea>") +
      '<div class="toolbar"><button type="button" class="btn" data-action="save-warranty-settings">Сохранить настройки гарантии</button></div>' +
      '<div style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px;">' +
        '<div class="toolbar" style="justify-content:space-between;margin-bottom:8px;"><strong>Свои шаблоны гарантии</strong><button type="button" class="btn btn-secondary" data-action="add-warranty-template">+ Добавить шаблон</button></div>' +
        ((Array.isArray(state.warranty.customTemplates) && state.warranty.customTemplates.length)
          ? '<div class="custom-templates-list">' + state.warranty.customTemplates.map((tpl) => {
              const p = calc.getWarrantyPreset(tpl.preset);
              const badge = (p ? p.shortLabel : "6 мес") + (calc.num(tpl.mileageLimit) > 0 ? " / " + calc.formatWarrantyMileage(tpl.mileageLimit) : "");
              return '<div class="custom-template-item"><div><strong>' + escapeHtml(tpl.name) + '</strong> <span class="warranty-term-badge">' + escapeHtml(badge) + '</span></div><div class="toolbar" style="margin:0"><button type="button" class="btn btn-secondary" data-action="edit-warranty-template" data-id="' + escapeHtml(tpl.id) + '">Изменить</button><button type="button" class="btn btn-secondary" data-action="delete-warranty-template" data-id="' + escapeHtml(tpl.id) + '">Удалить</button></div></div>';
            }).join("") + "</div>"
          : '<p class="muted" style="margin:0">Встроенные шаблоны (АКПП 6/12 мес, частичный ремонт 3 мес, РТИ 1–2 мес, без гарантии) уже доступны в каждом заказ-наряде. Здесь можно добавить дополнительные шаблоны.</p>') +
      "</div>" +
    "</div>"
  );
}

function collectOrderFromDom(order) {
  if (!order) return order;
  document.querySelectorAll("[data-order]").forEach((el) => {
    const key = el.dataset.order;
    order[key] = el.type === "checkbox" ? el.checked : el.value;
  });
  document.querySelectorAll("[data-car]").forEach((el) => {
    order.car = order.car || emptyCar();
    order.car[el.dataset.car] = el.value;
  });
  document.querySelectorAll("[data-line]").forEach((el) => {
    const kind = el.dataset.line;
    const index = Number(el.dataset.index);
    const key = el.dataset.key;
    const list = kind === "work" ? order.works : currentParts(order);
    if (!list[index]) return;
    list[index][key] = ["qty", "price", "discount", "purchasePrice"].includes(key) ? calc.num(el.value) : el.value;
    list[index].total = calc.lineTotal(list[index].qty, list[index].price, list[index].discount);
  });
  if (document.querySelector('[data-order="warrantyPreset"]')) {
    order.warrantyEnabled = order.warrantyPreset !== "none";
    order.warrantyMileageLimit = calc.num(order.warrantyMileageLimit);
    if (!order.warrantyEnabled) {
      order.warrantyStart = "";
      order.warrantyEnd = "";
    } else if (order.warrantyStart && !order.warrantyEnd && order.warrantyPreset !== "custom") {
      order.warrantyEnd = calc.warrantyEndForPreset(order.warrantyStart, order.warrantyPreset);
    }
  } else if (order.warrantyEnabled && order.warrantyStart && !order.warrantyEnd) {
    order.warrantyEnd = calc.warrantyEndForPreset(order.warrantyStart, order.warrantyPreset || defaultWarrantyPreset());
  }
  refreshOrderMoney(order);
  return order;
}

async function persistOrder(order) {
  if (!order) return;
  collectOrderFromDom(order);
  order.updatedAt = new Date().toISOString();
  await saveDoc("workOrders", order.id, order);
  markOrderSaved(order);
  renderWorkspaceTabs();
  toast("Заказ-наряд сохранён");
}

function renderClientCarRow(car, index) {
  const c = Object.assign(emptyCar(), car || {});
  return (
    '<div class="car-edit-card" data-client-car-idx="' + index + '">' +
      '<div class="car-edit-head"><span>Автомобиль #' + (index + 1) + '</span>' +
      (index > 0 ? '<button type="button" class="btn btn-danger btn-sm" data-action="remove-client-car" data-idx="' + index + '">Удалить</button>' : "") +
      "</div>" +
      '<div class="grid-3">' +
        field("Марка", '<input data-cc="make" placeholder="Марка" value="' + escapeHtml(c.make || "") + '">') +
        field("Модель", '<input data-cc="model" placeholder="Модель" value="' + escapeHtml(c.model || "") + '">') +
        field("КПП (модель)", '<input data-cc="transmission" placeholder="8HP45, DQ200…" value="' + escapeHtml(c.transmission || "") + '">') +
        field("Госномер", '<input data-cc="plate" placeholder="А123ВС777" value="' + escapeHtml(c.plate || "") + '">') +
        field("VIN", '<div class="vin-row"><input data-cc="vin" maxlength="17" placeholder="17 символов" value="' + escapeHtml(c.vin || "") + '"><button type="button" class="btn btn-secondary btn-sm" data-action="decode-client-vin" data-idx="' + index + '">По VIN</button></div>') +
        field("Год", '<input data-cc="year" placeholder="2020" value="' + escapeHtml(c.year || "") + '">') +
        field("Цвет", '<input data-cc="color" placeholder="Цвет" value="' + escapeHtml(c.color || "") + '">') +
      "</div>" +
      '<div class="client-vin-hint" data-cc-hint="' + index + '"></div>' +
    "</div>"
  );
}

function clientForm(client) {
  const item = client || { name: "", type: "Физ. лицо", phone: "", email: "", inn: "", discount: 0, balance: 0, cars: [emptyCar()] };
  const cars = (item.cars && item.cars.length) ? item.cars : [emptyCar()];
  const types = Array.from(new Set(CLIENT_TYPES.concat(item.type ? [item.type] : [])));
  return (
    '<div class="grid-2">' +
      field("Наименование / ФИО", '<input id="f-name" value="' + escapeHtml(item.name || "") + '">') +
      field("Тип", '<select id="f-type">' + types.map((t) => "<option " + ((item.type || "Физ. лицо") === t ? "selected" : "") + ">" + escapeHtml(t) + "</option>").join("") + "</select>") +
      field("Телефон", '<input id="f-phone" value="' + escapeHtml(item.phone || "") + '">') +
      field("Email", '<input id="f-email" type="email" value="' + escapeHtml(item.email || "") + '">') +
      field("ИНН", '<input id="f-inn" value="' + escapeHtml(item.inn || "") + '">') +
      field("Скидка %", '<input id="f-discount" type="number" step="any" value="' + escapeHtml(item.discount || 0) + '">') +
    "</div>" +
    '<div style="margin-top:12px" id="client-cars-list">' +
      cars.map((car, idx) => renderClientCarRow(car, idx)).join("") +
    "</div>" +
    '<div class="toolbar" style="margin-top:8px">' +
      '<button type="button" class="btn btn-secondary" data-action="add-client-car">+ Добавить автомобиль</button>' +
      '<button type="button" class="btn" data-action="save-client" data-id="' + escapeHtml(item.id || "") + '">Сохранить</button>' +
    "</div>"
  );
}

function collectClientCarsFromModal() {
  const cards = document.querySelectorAll("#client-cars-list .car-edit-card");
  const list = [];
  cards.forEach((card) => {
    const val = (k) => {
      const el = card.querySelector('[data-cc="' + k + '"]');
      return el ? el.value.trim() : "";
    };
    const car = {
      make: val("make"),
      model: val("model"),
      transmission: val("transmission"),
      plate: val("plate"),
      vin: normalizeVin(val("vin")),
      year: val("year"),
      color: val("color")
    };
    if (car.make || car.model || car.plate || car.vin || car.transmission) list.push(car);
  });
  return list;
}

async function saveClientFromModal(id) {
  const existing = id ? clientById(id) : null;
  const client = {
    name: $("f-name").value.trim(),
    type: $("f-type").value.trim() || "Физ. лицо",
    phone: $("f-phone").value.trim(),
    email: $("f-email").value.trim(),
    inn: $("f-inn").value.trim(),
    discount: calc.num($("f-discount").value),
    balance: existing ? calc.num(existing.balance) : 0,
    cars: collectClientCarsFromModal()
  };
  if (!client.name) {
    toast("Укажите имя клиента", "bad");
    return null;
  }
  const docId = id || newId("client");
  await saveDoc("clients", docId, client);
  closeCombobox();
  closeModal();
  toast("Клиент сохранён");
  return Object.assign({ id: docId }, client);
}

function clientPickerOptions() {
  return state.clients.map((client) => {
    const carsText = (client.cars || []).map(carLabel).filter((s) => s && s !== "—").join("; ");
    const vins = (client.cars || []).map((c) => [c.plate, c.vin, c.make, c.model].filter(Boolean).join(" ")).join(" ");
    return {
      value: client.name || "",
      label: client.name || "Без имени",
      meta: [client.phone, carsText].filter(Boolean).join(" · "),
      search: [client.name, client.phone, client.email, client.inn, vins].filter(Boolean).join(" "),
      data: client
    };
  });
}

function workPickerOptions() {
  return state.worksCatalog.map((item) => ({
    value: item.name || "",
    label: item.name || "",
    meta: formatMoney(item.price) + (item.normHours ? " · " + item.normHours + " н/ч" : ""),
    group: item.group || "",
    search: [item.name, item.group].filter(Boolean).join(" "),
    data: item
  }));
}

function partPickerOptions() {
  return state.partsCatalog.map((item) => {
    const code = item.originalNumber || item.sku || item.manufacturerNumber || "";
    return {
      value: item.name || "",
      label: item.name || "",
      meta: "Ост: " + (item.stock || 0) + " · " + formatMoney(item.salePrice) + (code ? " · " + code : ""),
      group: item.group || "",
      search: [item.name, item.sku, item.originalNumber, item.manufacturerNumber, item.barcode, item.manufacturer, item.group].filter(Boolean).join(" "),
      data: item
    };
  });
}

function orderPickerOptions() {
  return state.workOrders.map((order) => ({
    value: order.number || "",
    label: order.number + " — " + (order.clientName || "Без клиента"),
    meta: formatMoney(order.total) + (order.balance > 0 ? " (долг " + formatMoney(order.balance) + ")" : ""),
    search: [order.number, order.clientName, order.clientPhone, carLabel(order.car)].filter(Boolean).join(" "),
    data: order
  }));
}

function bindCarComboboxesInContainer(container, makeSelector, modelSelector, transSelector, yearSelector, colorSelector) {
  if (!container) return;
  const makeEl = container.querySelector(makeSelector);
  const modelEl = container.querySelector(modelSelector);
  const transEl = container.querySelector(transSelector);
  const yearEl = yearSelector ? container.querySelector(yearSelector) : null;
  const colorEl = colorSelector ? container.querySelector(colorSelector) : null;

  if (makeEl) {
    attachCombobox(makeEl, {
      getOptions: () => getMakeOptions(state.clients, state.workOrders)
    });
  }
  if (modelEl) {
    attachCombobox(modelEl, {
      getOptions: () => getModelOptions(makeEl ? makeEl.value : "", state.clients, state.workOrders)
    });
  }
  if (transEl) {
    attachCombobox(transEl, {
      getOptions: () => getTransmissionOptions(makeEl ? makeEl.value : "", modelEl ? modelEl.value : "", state.clients, state.workOrders),
      emptyText: "КПП не найдена — введите свой код"
    });
  }
  if (yearEl) {
    attachCombobox(yearEl, {
      getOptions: () => getYearOptions()
    });
  }
  if (colorEl) {
    attachCombobox(colorEl, {
      getOptions: () => getColorOptions()
    });
  }
}

function bindPageComboboxes(root) {
  if (!root) return;
  const order = state.selectedOrderId ? orderById(state.selectedOrderId) : null;

  const clientPicker = root.querySelector("#client-picker");
  if (clientPicker && order) {
    attachCombobox(clientPicker, {
      getOptions: clientPickerOptions,
      showAllOnExact: true,
      emptyText: "Клиент не найден — нажмите «Быстро создать клиента»",
      onSelect: (item) => {
        const found = item.data;
        if (!found) return;
        collectOrderFromDom(order);
        order.clientId = found.id;
        order.clientName = found.name || "";
        order.clientPhone = found.phone || "";
        order.clientDiscount = calc.num(found.discount);
        if (found.cars && found.cars.length === 1) {
          order.car = Object.assign(emptyCar(), found.cars[0]);
        } else if (found.cars && found.cars.length > 1 && !(order.car && (order.car.make || order.car.plate || order.car.vin))) {
          order.car = Object.assign(emptyCar(), found.cars[0]);
        }
        state.vinHint = null;
        forceRender();
      }
    });
  }

  bindCarComboboxesInContainer(
    root,
    '[data-car="make"]',
    '[data-car="model"]',
    '[data-car="transmission"]',
    '[data-car="year"]',
    '[data-car="color"]'
  );

  const workPicker = root.querySelector("#work-picker");
  if (workPicker && order) {
    attachCombobox(workPicker, {
      getOptions: workPickerOptions,
      clearOnSelect: true,
      showAllOnExact: true,
      emptyText: "Работа не найдена — нажмите «Своя работа»",
      onSelect: (item) => {
        const found = item.data;
        if (!found) return;
        collectOrderFromDom(order);
        const discount = calc.num(order.clientDiscount);
        const price = calc.num(found.price);
        order.works.push({
          name: found.name,
          qty: 1,
          price,
          discount,
          total: calc.lineTotal(1, price, discount),
          executorName: order.responsible || "",
          normHours: calc.num(found.normHours)
        });
        forceRender();
      }
    });
  }

  const partPicker = root.querySelector("#part-picker");
  if (partPicker && order) {
    attachCombobox(partPicker, {
      getOptions: partPickerOptions,
      clearOnSelect: true,
      showAllOnExact: true,
      emptyText: "Запчасть не найдена — нажмите «Своя позиция»",
      onSelect: (item) => {
        const found = item.data;
        if (!found) return;
        collectOrderFromDom(order);
        const discount = calc.num(order.clientDiscount);
        const price = calc.num(found.salePrice);
        order.parts.push({
          name: found.name,
          sku: found.originalNumber || found.sku || found.manufacturerNumber || "",
          qty: 1,
          price,
          purchasePrice: calc.num(found.purchasePrice),
          discount,
          total: calc.lineTotal(1, price, discount),
          warehouse: found.warehouse || "Основной",
          kind: state.partsTab === "parts" ? "stock" : state.partsTab
        });
        forceRender();
      }
    });
  }

  const expTitle = root.querySelector("#exp-title");
  if (expTitle) {
    attachCombobox(expTitle, {
      getOptions: () => {
        const workOpts = state.worksCatalog.map((work) => ({
          value: work.name || "",
          label: work.name || "",
          sub: ["Работа", work.group || "", calc.num(work.price) > 0 ? formatMoney(work.price) : ""].filter(Boolean).join(" · "),
          data: { kind: "work", item: work }
        }));
        const partOpts = state.partsCatalog.map((part) => {
          const buy = calc.num(part.purchasePrice);
          const sale = calc.num(part.salePrice);
          const priceSub = buy > 0 ? "закуп " + formatMoney(buy) : (sale > 0 ? formatMoney(sale) : "");
          return {
            value: part.name || "",
            label: part.name || "",
            sub: ["Запчасть", part.originalNumber || part.sku || "", priceSub].filter(Boolean).join(" · "),
            data: { kind: "part", item: part }
          };
        });
        return workOpts.concat(partOpts);
      },
      showAllOnExact: false,
      emptyText: "",
      onSelect: (item) => {
        expTitle.value = item.value || "";
        const catEl = root.querySelector("#exp-category");
        const amountEl = root.querySelector("#exp-amount");
        if (!item.data) return;
        if (item.data.kind === "work") {
          if (catEl) catEl.value = "Работы";
          const price = calc.num(item.data.item && item.data.item.price);
          if (amountEl && !amountEl.value && price > 0) {
            amountEl.value = String(price);
          }
        } else if (item.data.kind === "part") {
          if (catEl) catEl.value = "Запчасти";
          const buy = calc.num(item.data.item && item.data.item.purchasePrice);
          const sale = calc.num(item.data.item && item.data.item.salePrice);
          const suggested = buy > 0 ? buy : sale;
          if (amountEl && !amountEl.value && suggested > 0) {
            amountEl.value = String(suggested);
          }
        }
      }
    });
  }

  const expBuyer = root.querySelector("#exp-buyer");
  if (expBuyer) {
    attachCombobox(expBuyer, {
      getOptions: () => state.employees.map((emp) => ({
        value: emp.fullName || "",
        label: emp.fullName || "",
        sub: emp.position || ""
      })),
      showAllOnExact: true,
      emptyText: "",
      onSelect: (item) => {
        expBuyer.value = item.value || "";
      }
    });
  }
}

function bindModalComboboxes(modalRoot) {
  if (!modalRoot) return;

  // Client modal cars
  modalRoot.querySelectorAll(".car-edit-card").forEach((card) => {
    bindCarComboboxesInContainer(
      card,
      '[data-cc="make"]',
      '[data-cc="model"]',
      '[data-cc="transmission"]',
      '[data-cc="year"]',
      '[data-cc="color"]'
    );
  });

  // Appointment modal
  const appClient = modalRoot.querySelector("#a-client");
  if (appClient) {
    attachCombobox(appClient, {
      getOptions: clientPickerOptions,
      showAllOnExact: true,
      onSelect: (item) => {
        const found = item.data;
        if (!found) return;
        if ($("a-client-id")) $("a-client-id").value = found.id;
        if ($("a-phone") && found.phone) $("a-phone").value = found.phone;
        if (found.cars && found.cars[0]) {
          const c = found.cars[0];
          if ($("a-make")) $("a-make").value = c.make || "";
          if ($("a-model")) $("a-model").value = c.model || "";
          if ($("a-plate")) $("a-plate").value = c.plate || "";
          if ($("a-trans")) $("a-trans").value = c.transmission || "";
        }
      }
    });
    bindCarComboboxesInContainer(modalRoot, "#a-make", "#a-model", "#a-trans", null, null);
  }

  // Part modal
  const pGroup = modalRoot.querySelector("#p-group");
  if (pGroup) {
    attachCombobox(pGroup, {
      getOptions: () => uniqueValues(state.partsCatalog, (p) => p.group, ["Масла и жидкости", "Фильтры АКПП", "Прокладки и сальники", "Фрикционы и сталь", "Соленоиды", "Гидроблок", "Расходники"]).map((v) => ({ value: v, label: v }))
    });
  }
  const pMaker = modalRoot.querySelector("#p-maker");
  if (pMaker) {
    attachCombobox(pMaker, {
      getOptions: () => uniqueValues(state.partsCatalog, (p) => p.manufacturer, ["ZF", "Aisin", "Jatco", "BorgWarner", "VAG", "Toyota", "Hyundai/Kia", "Alto", "Exedy", "Precision", "TransTec", "Sonnax"]).map((v) => ({ value: v, label: v }))
    });
  }
  const pWarehouse = modalRoot.querySelector("#p-warehouse");
  if (pWarehouse) {
    attachCombobox(pWarehouse, {
      getOptions: () => uniqueValues(state.partsCatalog, (p) => p.warehouse, ["Основной"]).map((v) => ({ value: v, label: v }))
    });
  }

  // Work modal
  const wGroup = modalRoot.querySelector("#w-group");
  if (wGroup) {
    attachCombobox(wGroup, {
      getOptions: () => uniqueValues(state.worksCatalog, (w) => w.group, ["Диагностика", "Снятие / установка АКПП", "Ремонт АКПП", "Ремонт гидротрансформатора", "Ремонт гидроблока", "Замена масла АКПП", "Адаптация"]).map((v) => ({ value: v, label: v }))
    });
  }

  // Employee modal
  const ePos = modalRoot.querySelector("#e-pos");
  if (ePos) {
    attachCombobox(ePos, {
      getOptions: () => uniqueValues(state.employees, (e) => e.position, EMPLOYEE_POSITIONS).map((v) => ({ value: v, label: v }))
    });
  }
  const eDep = modalRoot.querySelector("#e-dep");
  if (eDep) {
    attachCombobox(eDep, {
      getOptions: () => uniqueValues(state.employees, (e) => e.department, EMPLOYEE_DEPARTMENTS).map((v) => ({ value: v, label: v }))
    });
  }

  // Cash modal (optional order link)
  const cOrder = modalRoot.querySelector("#c-order");
  if (cOrder) {
    attachCombobox(cOrder, {
      getOptions: orderPickerOptions,
      showAllOnExact: true,
      onSelect: (item) => {
        const order = item.data;
        if (!order) return;
        if ($("c-order-id")) $("c-order-id").value = order.id;
        if ($("c-client-name")) $("c-client-name").value = order.clientName || "";
        if ($("c-amount") && !$("c-amount").value && order.balance > 0) $("c-amount").value = order.balance;
      }
    });
  }
}

async function runOrderVinDecode(vinRaw, fillFields) {
  const order = orderById(state.selectedOrderId);
  if (!order) return;
  const check = validateVin(vinRaw);
  if (!check.valid) {
    state.vinHint = { error: check.reason };
    const hintBox = $("order-vin-hint");
    if (hintBox) hintBox.innerHTML = renderVinHintHtml(state.vinHint, "");
    return;
  }
  const hintBox = $("order-vin-hint");
  if (hintBox) hintBox.innerHTML = '<div class="vin-hint">Расшифровка VIN ' + escapeHtml(check.vin) + "…</div>";
  const result = await decodeVin(check.vin);
  state.vinHint = result;
  if (fillFields && result.valid) {
    const makeEl = document.querySelector('[data-car="make"]');
    const modelEl = document.querySelector('[data-car="model"]');
    const yearEl = document.querySelector('[data-car="year"]');
    if (result.make && makeEl) { makeEl.value = result.make; order.car.make = result.make; }
    if (result.model && modelEl) { modelEl.value = result.model; order.car.model = result.model; }
    if (result.year && yearEl) { yearEl.value = result.year; order.car.year = result.year; }
  }
  if (hintBox) hintBox.innerHTML = renderVinHintHtml(result, "");
}

function openPaymentModal(order, defaultAmount) {
  const amt = defaultAmount != null && defaultAmount > 0 ? defaultAmount : "";
  openModal(
    "Добавить оплату — " + order.number,
    field("Сумма", '<input id="pay-amount" type="number" step="0.01" value="' + escapeHtml(amt) + '">') +
    field("Дата", '<input id="pay-date" type="date" value="' + calc.toIsoDate(new Date()) + '">') +
    field("Способ оплаты", '<select id="pay-method">' + PAYMENT_METHODS.map((m) => "<option>" + escapeHtml(m) + "</option>").join("") + "</select>") +
    field("Комментарий", '<input id="pay-comment" value="Оплата ' + escapeHtml(order.number) + '">') +
    '<div class="toolbar" style="margin-top:12px"><button type="button" class="btn" data-action="save-payment" data-order-id="' + escapeHtml(order.id) + '">Сохранить оплату</button></div>'
  );
}

function openAppointmentModal(date, time, postId, prefill) {
  const existing = prefill ? null : state.appointments.find((item) => item.date === date && item.time === time && item.postId === postId);
  const posts = state.appSettings.posts || DEFAULT_POSTS;
  const timeList = slots();
  const src = existing || prefill || {};
  const curDate = src.date || date;
  const curPost = src.postId || postId || (posts[0] && posts[0].id) || "post-1";
  let curTime = src.time || time || "10:00";
  if (prefill && !src.time) {
    const freeSlot = timeList.find((t) => !state.appointments.some((a) => a.date === curDate && a.time === t && a.postId === curPost));
    if (freeSlot) curTime = freeSlot;
  }
  const curMaster = src.master || "";
  const modal = openModal(
    existing ? "Редактировать запись" : "Новая запись на ремонт",
    '<input type="hidden" id="a-client-id" value="' + escapeHtml(src.clientId || "") + '">' +
    '<div class="grid-3">' +
      field("Дата", '<input id="a-date" type="date" value="' + escapeHtml(curDate) + '">') +
      field("Время", '<select id="a-time">' + timeList.map((t) => "<option " + (t === curTime ? "selected" : "") + ">" + t + "</option>").join("") + "</select>") +
      field("Пост", '<select id="a-post">' + posts.map((p) => '<option value="' + escapeHtml(p.id) + '" ' + (p.id === curPost ? "selected" : "") + ">" + escapeHtml(p.name) + "</option>").join("") + "</select>") +
    "</div>" +
    '<div class="grid-2" style="margin-top:8px">' +
      field("Клиент", '<input id="a-client" placeholder="Поиск клиента или введите имя" value="' + escapeHtml(src.clientName || "") + '">') +
      field("Телефон", '<input id="a-phone" placeholder="+7…" value="' + escapeHtml(src.phone || "") + '">') +
    "</div>" +
    '<div class="grid-2" style="margin-top:8px">' +
      field("Марка", '<input id="a-make" placeholder="Марка" value="' + escapeHtml(src.carMake || "") + '">') +
      field("Модель", '<input id="a-model" placeholder="Модель" value="' + escapeHtml(src.carModel || "") + '">') +
      field("Госномер", '<input id="a-plate" placeholder="А123ВС777" value="' + escapeHtml(src.carPlate || "") + '">') +
      field("КПП (модель)", '<input id="a-trans" placeholder="8HP45, DQ200…" value="' + escapeHtml(src.carTransmission || "") + '">') +
    "</div>" +
    (existing && existing.carLabel && !existing.carMake ? '<p class="inline-hint">Авто (старая запись): ' + escapeHtml(existing.carLabel) + "</p>" : "") +
    '<div class="grid-2" style="margin-top:8px">' +
      field("Мастер", '<select id="a-master"><option value="">—</option>' + state.employees.map((e) => "<option " + (e.fullName === curMaster ? "selected" : "") + ">" + escapeHtml(e.fullName) + "</option>").join("") + "</select>") +
      field("Комментарий / причина", '<input id="a-comment" value="' + escapeHtml(src.comment || "") + '">') +
    "</div>" +
    '<div class="toolbar" style="margin-top:12px">' +
      '<button type="button" class="btn" data-action="save-appointment" data-id="' + escapeHtml((existing && existing.id) || "") + '">Сохранить</button>' +
      (existing ? '<button type="button" class="btn btn-secondary" data-action="appointment-to-order" data-id="' + escapeHtml(existing.id) + '">Создать заказ-наряд</button>' : "") +
      (existing ? '<button type="button" class="btn btn-danger" data-action="delete-appointment" data-id="' + escapeHtml(existing.id) + '">Удалить</button>' : "") +
    "</div>",
    true
  );
  bindModalComboboxes(modal);
}


function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return formatDate(value);
  return d.toLocaleString("ru-RU", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

function createNewOrder() {
  const order = emptyOrder();
  openOrderTab(order.id, { initialOrder: order, isNew: true });
}

function openPartModal(partObj) {
  const part = partObj || {};
  const units = Array.from(new Set(PART_UNITS.concat(part.unit ? [part.unit] : [])));
  const modal = openModal(
    part.id ? "Редактировать позицию" : "Новая позиция номенклатуры",
    '<div class="grid-2">' +
      field("Наименование", '<input id="p-name" value="' + escapeHtml(part.name || "") + '">') +
      field("Группа", '<input id="p-group" placeholder="Выберите или введите" value="' + escapeHtml(part.group || "") + '">') +
      field("Оригинальный номер", '<input id="p-orig" value="' + escapeHtml(part.originalNumber || "") + '">') +
      field("Номер производителя", '<input id="p-man" value="' + escapeHtml(part.manufacturerNumber || "") + '">') +
      field("Штрихкод", '<input id="p-bar" value="' + escapeHtml(part.barcode || "") + '">') +
      field("Производитель", '<input id="p-maker" placeholder="ZF, Aisin, VAG…" value="' + escapeHtml(part.manufacturer || "") + '">') +
      field("Ед. изм.", '<select id="p-unit">' + units.map((u) => "<option " + ((part.unit || "шт") === u ? "selected" : "") + ">" + escapeHtml(u) + "</option>").join("") + "</select>") +
      field("Склад", '<input id="p-warehouse" value="' + escapeHtml(part.warehouse || "Основной") + '">') +
      field("Закупка", '<input id="p-buy" type="number" step="any" value="' + escapeHtml(part.purchasePrice || 0) + '">') +
      field("Продажа", '<input id="p-sale" type="number" step="any" value="' + escapeHtml(part.salePrice || 0) + '">') +
      field("Остаток", '<input id="p-stock" type="number" step="any" value="' + escapeHtml(part.stock || 0) + '">') +
      field("Мин. остаток", '<input id="p-min" type="number" step="any" value="' + escapeHtml(part.minStock || 0) + '">') +
    "</div>" +
    '<div class="toolbar" style="margin-top:12px">' +
      '<button type="button" class="btn" data-action="save-part" data-id="' + escapeHtml(part.id || "") + '">Сохранить</button>' +
      (part.id ? '<button type="button" class="btn btn-danger" data-action="delete-part" data-id="' + escapeHtml(part.id) + '">Удалить</button>' : "") +
    "</div>",
    true
  );
  bindModalComboboxes(modal);
}

function openStockIntakeModal() {
  const parts = state.partsCatalog.slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ru"));
  const optionsHtml = parts.map((p) => {
    const label = p.name + (p.originalNumber || p.sku ? " · " + (p.originalNumber || p.sku) : "") + " (остаток: " + calc.num(p.stock) + " " + (p.unit || "шт") + ")";
    return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(label) + "</option>";
  }).join("");
  openModal(
    "Оприходование / Приход на склад",
    (parts.length
      ? field("Позиция номенклатуры", '<select id="intake-part-id">' + optionsHtml + "</select>") +
        '<div class="grid-2" style="margin-top:8px">' +
          field("Количество (приход)", '<input id="intake-qty" type="number" step="any" min="0.01" value="1">') +
          field("Цена закупки (необяз.)", '<input id="intake-buy" type="number" step="any" placeholder="Оставить текущую">') +
        "</div>" +
        '<div class="toolbar" style="margin-top:14px">' +
          '<button type="button" class="btn" data-action="save-stock-intake">Оприходовать</button>' +
          '<button type="button" class="btn btn-secondary" data-action="intake-new-part">+ Создать новую позицию</button>' +
        "</div>"
      : '<p class="muted" style="margin-bottom:12px">В номенклатуре пока нет позиций. Создайте первую позицию, чтобы оприходовать товар.</p>' +
        '<div class="toolbar"><button type="button" class="btn" data-action="intake-new-part">+ Создать новую позицию</button></div>')
  );
}

function isOrderPosted(order) {
  return Boolean(order && ["Выполнен", "Проведен", "Проведён"].includes(order.status));
}

async function toggleOrderPosted(order) {
  if (!order) return;
  const posted = isOrderPosted(order);
  const nextStatus = posted ? "В работе" : "Выполнен";
  order.status = nextStatus;
  if (!posted) {
    order.postedAt = new Date().toISOString();
    if (!order.closedAt) order.closedAt = calc.toIsoDate(new Date());
  } else {
    order.postedAt = "";
  }
  order.updatedAt = new Date().toISOString();
  refreshOrderMoney(order);
  await saveDoc("workOrders", order.id, order);
  markOrderSaved(order);
  renderWorkspaceTabs();
  toast(posted ? "Проведение снято: " + order.number : "Заказ-наряд проведён: " + order.number);
}

function openOrderHistoryModal(order) {
  if (!order) return;
  refreshOrderMoney(order);
  const pays = paymentsFor(order.id).slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const plate = (order.car && order.car.plate || "").trim().toLowerCase();
  const vin = (order.car && order.car.vin || "").trim().toLowerCase();
  const related = state.workOrders.filter((o) => {
    if (o.id === order.id) return false;
    if (order.clientId && o.clientId === order.clientId) return true;
    if (order.clientName && o.clientName && o.clientName === order.clientName) return true;
    if (plate && o.car && String(o.car.plate || "").trim().toLowerCase() === plate) return true;
    if (vin && o.car && String(o.car.vin || "").trim().toLowerCase() === vin) return true;
    return false;
  }).sort((a, b) => String(b.acceptedAt || "").localeCompare(String(a.acceptedAt || "")));

  const timeline = [];
  timeline.push({ label: "Принят в работу (дата приёма)", date: formatDate(order.acceptedAt) });
  if (order.createdAt) timeline.push({ label: "Создан в системе", date: formatDateTime(order.createdAt) });
  if (order.updatedAt) timeline.push({ label: "Последнее обновление", date: formatDateTime(order.updatedAt) });
  if (order.postedAt) timeline.push({ label: "Проведён", date: formatDateTime(order.postedAt) });
  if (order.closedAt) timeline.push({ label: "Дата закрытия", date: formatDate(order.closedAt) });
  timeline.push({ label: "Текущий статус: " + (order.status || "—"), date: order.responsible ? "Отв.: " + order.responsible : "" });

  const paymentsHtml = pays.length
    ? '<div class="history-timeline">' + pays.map((p) => {
        const isRefund = p.type === "expense" || p.kind === "rko";
        const kindLabel = isRefund ? "РКО (возврат)" : "ПКО (оплата)";
        const amtStr = (isRefund ? "−" : "+") + formatMoney(p.amount);
        return '<div class="history-event"><span><strong>' + escapeHtml(kindLabel) + "</strong> · " + escapeHtml(p.method || "—") + (p.comment ? " · " + escapeHtml(p.comment) : "") + '</span><span class="history-event-date">' + escapeHtml(formatDate(p.date)) + " · <strong>" + escapeHtml(amtStr) + "</strong></span></div>";
      }).join("") + "</div>"
    : '<p class="muted">Платежей по этому заказ-наряду пока нет</p>';

  const relatedHtml = related.length
    ? '<div class="history-orders-list">' + related.map((o) =>
        '<button type="button" class="history-order-btn" data-action="history-open-order" data-id="' + escapeHtml(o.id) + '">' +
          '<span><strong>' + escapeHtml(o.number) + "</strong> · " + escapeHtml(formatDate(o.acceptedAt)) + " · " + escapeHtml(carLabel(o.car)) + "</span>" +
          '<span><span class="status ' + statusClass(o.status) + '">' + escapeHtml(o.status) + "</span> · " + escapeHtml(formatMoney(o.total)) + "</span>" +
        "</button>"
      ).join("") + "</div>"
    : '<p class="muted">Других заказ-нарядов по этому клиенту / авто не найдено</p>';

  openModal(
    "История — " + order.number,
    '<div class="history-section"><h3>События заказ-наряда</h3><div class="history-timeline">' +
      timeline.map((ev) => '<div class="history-event"><span>' + escapeHtml(ev.label) + '</span><span class="history-event-date">' + escapeHtml(ev.date) + "</span></div>").join("") +
    "</div></div>" +
    '<div class="history-section"><h3>Платежи и возвраты (' + pays.length + ")</h3>" + paymentsHtml + "</div>" +
    '<div class="history-section"><h3>Предыдущие заказ-наряды клиента / авто (' + related.length + ")</h3>" + relatedHtml + "</div>",
    true
  );
}

function openRefundModal(order) {
  if (!order) return;
  refreshOrderMoney(order);
  const paidAmt = order.paid > 0 ? calc.money(order.paid) : "";
  openModal(
    "Создать возврат (РКО) — " + order.number,
    '<p class="muted" style="margin-bottom:10px">Оплачено по заказ-наряду: <strong>' + escapeHtml(formatMoney(order.paid)) + "</strong> · Итого: " + escapeHtml(formatMoney(order.total)) + "</p>" +
    field("Сумма возврата", '<input id="refund-amount" type="number" step="0.01" min="0.01" value="' + escapeHtml(paidAmt) + '">') +
    field("Дата", '<input id="refund-date" type="date" value="' + calc.toIsoDate(new Date()) + '">') +
    field("Способ возврата", '<select id="refund-method">' + PAYMENT_METHODS.map((m) => "<option>" + escapeHtml(m) + "</option>").join("") + "</select>") +
    field("Причина / комментарий", '<input id="refund-comment" value="Возврат по ' + escapeHtml(order.number) + '">') +
    '<div class="toolbar" style="margin-top:12px"><button type="button" class="btn btn-danger" data-action="save-refund" data-order-id="' + escapeHtml(order.id) + '">Оформить возврат</button></div>'
  );
}

function openClientCardModal(client) {
  if (!client) return;
  const orders = state.workOrders.filter((o) => o.clientId === client.id || (client.name && o.clientName === client.name))
    .sort((a, b) => String(b.acceptedAt || "").localeCompare(String(a.acceptedAt || "")));
  const revenue = orders.reduce((sum, o) => sum + calc.num(o.total), 0);
  const balance = orders.reduce((sum, o) => sum + calc.num(o.balance), 0);
  openModal(
    "Клиент: " + (client.name || "Без имени"),
    '<div class="toolbar" style="margin-bottom:10px">' +
      '<button type="button" class="btn" data-action="modal-edit-client" data-id="' + escapeHtml(client.id) + '">Редактировать клиента</button>' +
    "</div>" +
    '<p><strong>Тип:</strong> ' + escapeHtml(client.type || "Физ. лицо") +
      (client.phone ? " · <strong>Тел.:</strong> " + escapeHtml(client.phone) : "") +
      (client.email ? " · <strong>Email:</strong> " + escapeHtml(client.email) : "") +
      (client.inn ? " · <strong>ИНН:</strong> " + escapeHtml(client.inn) : "") +
    "</p>" +
    '<p style="margin-top:6px">Скидка: <strong>' + escapeHtml(client.discount || 0) + '%</strong> · Выручка: <strong>' + escapeHtml(formatMoney(revenue)) + '</strong> · Долг: <strong>' + escapeHtml(formatMoney(balance)) + "</strong></p>" +
    '<div class="history-section" style="margin-top:14px"><h3>Автомобили</h3>' +
      ((client.cars && client.cars.length)
        ? '<ul style="padding-left:18px;font-size:13.5px;line-height:1.6">' + client.cars.map((car) => "<li>" + escapeHtml(carLabel(car) + (car.year ? " · " + car.year : "") + (car.color ? " · " + car.color : "") + (car.transmission ? " · КПП: " + car.transmission : "")) + "</li>").join("") + "</ul>"
        : '<p class="muted">Нет автомобилей</p>') +
    "</div>" +
    '<div class="history-section"><h3>Заказ-наряды (' + orders.length + ")</h3>" +
      (orders.length
        ? '<div class="history-orders-list">' + orders.map((o) =>
            '<button type="button" class="history-order-btn" data-action="history-open-order" data-id="' + escapeHtml(o.id) + '">' +
              '<span><strong>' + escapeHtml(o.number) + "</strong> · " + escapeHtml(formatDate(o.acceptedAt)) + " · " + escapeHtml(carLabel(o.car)) + "</span>" +
              '<span><span class="status ' + statusClass(o.status) + '">' + escapeHtml(o.status) + "</span> · " + escapeHtml(formatMoney(o.total)) + "</span>" +
            "</button>"
          ).join("") + "</div>"
        : '<p class="muted">Нет заказ-нарядов</p>') +
    "</div>",
    true
  );
}

function openInvoicePreviewModal(order) {
  if (!order) return;
  const orderWithPayments = Object.assign({}, order, { _payments: paymentsFor(order.id) });
  const enterprise = enterpriseByName(order.enterprise);
  const html = buildInvoiceHtml(orderWithPayments, enterprise);
  openModal(
    "Счёт-фактура — " + order.number,
    '<div class="toolbar" style="margin-bottom:10px">' +
      '<button type="button" class="btn" data-action="modal-print-invoice" data-order-id="' + escapeHtml(order.id) + '">🖨 Печать / PDF</button>' +
    "</div>" +
    '<div class="invoice-preview">' + html + "</div>",
    true
  );
}

function printExtrasFor(order) {
  return {
    payments: paymentsFor(order.id),
    warrantyText: defaultWarrantyBaseText(),
    enterprises: enterpriseObjects()
  };
}

function openBillPreviewModal(order) {
  if (!order) return;
  const orderWithPayments = Object.assign({}, order, { _payments: paymentsFor(order.id) });
  const enterprise = enterpriseByName(order.enterprise);
  const html = buildBillHtml(orderWithPayments, enterprise);
  openModal(
    "Счёт на оплату — " + order.number,
    '<div class="toolbar" style="margin-bottom:10px">' +
      '<button type="button" class="btn" data-action="modal-print-bill" data-order-id="' + escapeHtml(order.id) + '">Печать / PDF</button>' +
    "</div>" +
    '<div class="invoice-preview">' + html + "</div>",
    true
  );
}

function openOrderNoteModal(order) {
  if (!order) return;
  const currentNote = order.notes || order.note || "";
  openModal(
    "Примечание к заказ-наряду " + order.number,
    '<p class="muted" style="margin-bottom:8px">' + escapeHtml(order.clientName || "Без клиента") + " · " + escapeHtml(carLabel(order.car)) + "</p>" +
    field("Примечание", '<textarea id="order-quick-note" rows="5" placeholder="Введите примечание к заказ-наряду…">' + escapeHtml(currentNote) + "</textarea>") +
    '<div class="toolbar" style="margin-top:12px">' +
      '<button type="button" class="btn" data-action="save-order-note" data-order-id="' + escapeHtml(order.id) + '">Сохранить</button>' +
    "</div>"
  );
}

function openDiagnosticSheetModal(order) {
  if (!order) return;
  const car = order.car || {};
  const diag = order.diagnosticSheet || {};
  openModal(
    "Диагностический лист — " + order.number,
    '<p class="muted" style="margin-bottom:10px">' +
      '<strong>Клиент:</strong> ' + escapeHtml(order.clientName || "—") +
      ' · <strong>Авто:</strong> ' + escapeHtml(carLabel(car)) +
      (car.vin ? " · VIN: " + escapeHtml(car.vin) : "") +
      (car.mileage ? " · Пробег: " + escapeHtml(car.mileage) : "") +
      (car.transmission ? " · КПП: " + escapeHtml(car.transmission) : "") +
    "</p>" +
    '<div class="grid-2">' +
      field("Дата диагностики", '<input id="diag-date" type="date" value="' + escapeHtml(diag.date || calc.toIsoDate(new Date())) + '">') +
      field("Мастер / диагност", '<input id="diag-master" value="' + escapeHtml(diag.master || order.responsible || "") + '">') +
    "</div>" +
    '<div style="margin-top:8px">' +
      field("Жалобы клиента", '<input id="diag-complaints" value="' + escapeHtml(diag.complaints || order.reason || "") + '">') +
    "</div>" +
    '<div class="grid-2" style="margin-top:8px">' +
      field("Компьютерная диагностика (коды ошибок DTC)", '<input id="diag-dtc" placeholder="Ошибок нет / P0730…" value="' + escapeHtml(diag.dtc || "") + '">') +
      field("Уровень и состояние масла АКПП / КПП", '<input id="diag-oil" placeholder="В норме / тёмное, запах гари…" value="' + escapeHtml(diag.oil || "") + '">') +
      field("Тест-драйв (переключения, толчки, пробуксовки)", '<input id="diag-testdrive" placeholder="Переключения плавные / пинок 2-3…" value="' + escapeHtml(diag.testDrive || "") + '">') +
      field("Гидроблок / мехатроник / соленоиды", '<input id="diag-valvebody" placeholder="Давление в норме / требуется ремонт…" value="' + escapeHtml(diag.valveBody || "") + '">') +
    "</div>" +
    '<div style="margin-top:8px">' +
      field("Ходовая, течи, привода, опоры", '<input id="diag-leaks" placeholder="Течей нет / запотевание сальника…" value="' + escapeHtml(diag.leaks || "") + '">') +
    "</div>" +
    '<div style="margin-top:8px">' +
      field("Заключение и рекомендации", '<textarea id="diag-conclusion" rows="4">' + escapeHtml(diag.conclusion || order.recommendations || "") + "</textarea>") +
    "</div>" +
    '<div class="toolbar" style="margin-top:12px">' +
      '<button type="button" class="btn" data-action="save-diagnostic-sheet" data-order-id="' + escapeHtml(order.id) + '">Сохранить</button>' +
      '<button type="button" class="btn btn-secondary" data-action="print-diagnostic-sheet" data-order-id="' + escapeHtml(order.id) + '">Сохранить и распечатать</button>' +
    "</div>",
    true
  );
}

function exportOrderUpdXml(order) {
  if (!order) return;
  const enterprise = order.enterprise || enterprisesList()[0] || "АвтоМастер Онлайн";
  const xml = calc.buildUpdXml(order, enterprise);
  const filename = calc.updXmlFilename(order);
  const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("УПД выгружен для ЭДО: " + filename);
}

async function duplicateOrder(order, targetStatus) {
  if (!order) return;
  const today = calc.toIsoDate(new Date());
  const status = targetStatus || "Новый";
  const copy = JSON.parse(JSON.stringify(order));
  copy.id = newId("order");
  copy.number = calc.nextOrderNumber(allOrders());
  copy.status = status;
  copy.acceptedAt = today;
  copy.closedAt = "";
  copy.postedAt = "";
  copy.createdAt = new Date().toISOString();
  copy.updatedAt = new Date().toISOString();
  copy.expenses = [];
  refreshOrderMoney(copy);
  await saveDoc("workOrders", copy.id, copy);
  openOrderTab(copy.id, { initialOrder: copy, isNew: false });
  toast(status === "Калькуляция" ? "Создана калькуляция: " + copy.number : "Создана копия: " + copy.number);
}

async function deleteOrderWithConfirm(order) {
  if (!order) return;
  if (!window.confirm("Удалить заказ-наряд " + order.number + "?")) return;
  const isDraft = isNewDraftOrder(order.id);
  if (!isDraft) {
    await removeDoc("workOrders", order.id);
  }
  const tabKey = "order:" + order.id;
  state.orderDrafts.delete(tabKey);
  if (state.openTabs.some((t) => t.key === tabKey)) {
    closeTab(tabKey);
  } else {
    forceRender();
  }
  toast("Заказ-наряд удалён");
}

// === Sidebar Hover Flyout Submenus ===
let flyoutEl = null;
let flyoutActiveSection = null;
let flyoutCloseTimer = null;

function flyoutItemsFor(kind) {
  if (kind === "service") {
    const inWorkCount = allOrders().filter((o) => o.status === "В работе").length;
    const calcCount = allOrders().filter((o) => o.status === "Калькуляция").length;
    return {
      title: "Сервис",
      items: [
        { action: "service-orders", label: "Заказ-наряды", badge: state.workOrders.length || "" },
        { action: "service-appointments", label: "Запись на ремонт", badge: state.appointments.length || "" },
        { action: "service-in-work", label: "Ремонт (в работе)", badge: inWorkCount || "" },
        { action: "service-calculations", label: "Калькуляции", badge: calcCount || "" },
        { action: "service-warranties", label: "Гарантии" },
        { divider: true },
        { action: "service-new-order", label: "+ Новый заказ-наряд", accent: true }
      ]
    };
  }
  if (kind === "warehouse") {
    const inStockCount = state.partsCatalog.filter((p) => calc.num(p.stock) > 0).length;
    const lowStockCount = state.partsCatalog.filter((p) => calc.num(p.stock) <= 1).length;
    return {
      title: "Склад",
      items: [
        { action: "warehouse-all", label: "Номенклатура (весь склад)", badge: state.partsCatalog.length || "" },
        { action: "warehouse-in-stock", label: "В наличии", badge: inStockCount || "" },
        { action: "warehouse-low-stock", label: "Заканчиваются / нет в наличии", badge: lowStockCount || "" },
        { action: "warehouse-intake", label: "Оприходование / Приход" },
        { divider: true },
        { action: "warehouse-new-part", label: "+ Добавить позицию", accent: true }
      ]
    };
  }
  return null;
}

function ensureFlyoutEl() {
  if (flyoutEl && document.body.contains(flyoutEl)) return flyoutEl;
  flyoutEl = document.createElement("div");
  flyoutEl.id = "sidebar-flyout";
  flyoutEl.className = "sidebar-flyout";
  flyoutEl.setAttribute("role", "menu");
  flyoutEl.addEventListener("mouseenter", () => {
    clearTimeout(flyoutCloseTimer);
  });
  flyoutEl.addEventListener("mouseleave", () => {
    scheduleCloseSidebarFlyout();
  });
  flyoutEl.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-flyout-action]");
    if (!btn) return;
    const action = btn.dataset.flyoutAction;
    closeSidebarFlyout();
    handleFlyoutAction(action);
  });
  document.body.appendChild(flyoutEl);
  return flyoutEl;
}

function openSidebarFlyout(sectionEl) {
  if (window.innerWidth <= 768) return;
  clearTimeout(flyoutCloseTimer);
  const kind = sectionEl.dataset.flyout;
  const spec = flyoutItemsFor(kind);
  if (!spec) return;
  const el = ensureFlyoutEl();
  el.innerHTML =
    '<div class="flyout-title">' + escapeHtml(spec.title) + "</div>" +
    spec.items.map((item) => {
      if (item.divider) return '<div class="flyout-divider"></div>';
      const cls = "flyout-item" + (item.accent ? " flyout-accent" : "");
      const badge = item.badge !== undefined && item.badge !== "" ? '<span class="flyout-badge">' + escapeHtml(item.badge) + "</span>" : "";
      return '<button type="button" class="' + cls + '" role="menuitem" data-flyout-action="' + escapeHtml(item.action) + '"><span>' + escapeHtml(item.label) + "</span>" + badge + "</button>";
    }).join("");

  if (flyoutActiveSection && flyoutActiveSection !== sectionEl) {
    flyoutActiveSection.classList.remove("flyout-open");
  }
  flyoutActiveSection = sectionEl;
  sectionEl.classList.add("flyout-open");

  const sidebar = $("sidebar");
  const sidebarRect = sidebar ? sidebar.getBoundingClientRect() : { right: 250 };
  const secRect = sectionEl.getBoundingClientRect();
  el.style.left = Math.round(sidebarRect.right + 6) + "px";
  el.style.top = Math.round(Math.max(8, secRect.top)) + "px";
  el.classList.add("open");

  const menuRect = el.getBoundingClientRect();
  if (menuRect.bottom > window.innerHeight - 8) {
    el.style.top = Math.round(Math.max(8, window.innerHeight - menuRect.height - 8)) + "px";
  }
}

function scheduleCloseSidebarFlyout() {
  clearTimeout(flyoutCloseTimer);
  flyoutCloseTimer = setTimeout(() => {
    closeSidebarFlyout();
  }, 180);
}

function closeSidebarFlyout() {
  clearTimeout(flyoutCloseTimer);
  const wasOpen = Boolean(flyoutEl && flyoutEl.classList.contains("open"));
  if (flyoutEl) flyoutEl.classList.remove("open");
  if (flyoutActiveSection) {
    flyoutActiveSection.classList.remove("flyout-open");
    flyoutActiveSection = null;
  }
  return wasOpen;
}

function handleFlyoutAction(action) {
  if (action === "service-orders") {
    state.filters.ordersStatus = "";
    setPage("orders");
  } else if (action === "service-appointments") {
    setPage("appointments");
  } else if (action === "service-in-work") {
    state.filters.ordersStatus = "В работе";
    setPage("orders");
  } else if (action === "service-calculations") {
    state.filters.ordersStatus = "Калькуляция";
    setPage("orders");
  } else if (action === "service-warranties") {
    setPage("warranties");
  } else if (action === "service-new-order") {
    createNewOrder();
  } else if (action === "warehouse-all") {
    state.filters.partsStock = "";
    state.filters.partsPage = 1;
    setPage("parts");
  } else if (action === "warehouse-in-stock") {
    state.filters.partsStock = "in";
    state.filters.partsPage = 1;
    setPage("parts");
  } else if (action === "warehouse-low-stock") {
    state.filters.partsStock = "low";
    state.filters.partsPage = 1;
    setPage("parts");
  } else if (action === "warehouse-intake") {
    if (state.page !== "parts") setPage("parts");
    openStockIntakeModal();
  } else if (action === "warehouse-new-part") {
    if (state.page !== "parts") setPage("parts");
    openPartModal(null);
  }
}

function initSidebarFlyout() {
  document.querySelectorAll(".nav-section[data-flyout]").forEach((section) => {
    section.addEventListener("mouseenter", () => openSidebarFlyout(section));
    section.addEventListener("mouseleave", () => scheduleCloseSidebarFlyout());
  });
}

// === Work Order Context Menu (AutoDealer Online 1-to-1: Right-click + Vertical ⋮ button + Cascading Submenus) ===
let contextMenuEl = null;
let contextSubmenuEl = null;
let contextSubmenuTriggerEl = null;
let contextSubmenuCloseTimer = null;
let contextMenuRowEl = null;

function closeOrderSubmenu() {
  clearTimeout(contextSubmenuCloseTimer);
  if (contextSubmenuEl) {
    contextSubmenuEl.remove();
    contextSubmenuEl = null;
  }
  if (contextSubmenuTriggerEl) {
    contextSubmenuTriggerEl.classList.remove("submenu-open");
    contextSubmenuTriggerEl = null;
  }
}

function scheduleCloseOrderSubmenu() {
  clearTimeout(contextSubmenuCloseTimer);
  contextSubmenuCloseTimer = setTimeout(() => {
    closeOrderSubmenu();
  }, 160);
}

function closeOrderContextMenu() {
  closeOrderSubmenu();
  const wasOpen = Boolean(contextMenuEl);
  if (contextMenuEl) {
    contextMenuEl.remove();
    contextMenuEl = null;
  }
  if (contextMenuRowEl) {
    contextMenuRowEl.classList.remove("row-context-open");
    contextMenuRowEl = null;
  }
  return wasOpen;
}

function orderSubmenuSpec(key) {
  if (key === "create") {
    return [
      { action: "ctx-create-refund", label: "Возврат клиента" },
      { action: "ctx-create-diag", label: "Диагностический лист" },
      { action: "ctx-create-appointment", label: "Запись на ремонт" },
      { action: "ctx-create-calculation", label: "Калькуляцию" },
      { action: "ctx-create-bill", label: "Счет на оплату" },
      { action: "ctx-create-invoice", label: "Счет-фактуру" },
      { divider: true },
      { action: "ctx-create-copy", label: "Копию заказ-наряда" }
    ];
  }
  if (key === "print") {
    return [
      { action: "ctx-print-bundle", label: "Групповая печать" },
      { divider: true },
      { action: "ctx-print-order", label: "Заказ-наряд" },
      { action: "ctx-print-inspect", label: "Акт осмотра ТС (без фото)" },
      { action: "ctx-print-inspect-photo", label: "Акт осмотра ТС (с фото)" },
      { action: "ctx-print-receipt", label: "Расписка" },
      { action: "ctx-print-job", label: "Задание на ремонт" },
      { action: "ctx-print-act", label: "Акт выполненных работ" },
      { action: "ctx-print-upd", label: "УПД" },
      { action: "ctx-print-recommendations", label: "Рекомендации" },
      { action: "ctx-print-warranty", label: "Гарантийный талон" }
    ];
  }
  return null;
}

function openOrderSubmenu(key, triggerEl, orderId) {
  clearTimeout(contextSubmenuCloseTimer);
  if (contextSubmenuEl && contextSubmenuTriggerEl === triggerEl) return;
  closeOrderSubmenu();
  const items = orderSubmenuSpec(key);
  if (!items || !contextMenuEl) return;

  const sub = document.createElement("div");
  sub.id = "order-context-submenu";
  sub.className = "context-submenu";
  sub.setAttribute("role", "menu");
  sub.innerHTML = items.map((item) => {
    if (item.divider) return '<div class="context-menu-divider"></div>';
    return '<button type="button" class="context-menu-item" role="menuitem" data-ctx-action="' + escapeHtml(item.action) + '"><span>' + escapeHtml(item.label) + "</span></button>";
  }).join("");

  sub.addEventListener("mouseenter", () => {
    clearTimeout(contextSubmenuCloseTimer);
  });
  sub.addEventListener("mouseleave", () => {
    scheduleCloseOrderSubmenu();
  });
  sub.addEventListener("click", async (event) => {
    event.stopPropagation();
    const btn = event.target.closest("[data-ctx-action]");
    if (!btn) return;
    const action = btn.dataset.ctxAction;
    closeOrderContextMenu();
    try {
      await handleOrderContextAction(action, orderId);
    } catch (error) {
      toast(error && error.message ? error.message : "Ошибка действия", "bad");
    }
  });

  document.body.appendChild(sub);
  contextSubmenuEl = sub;
  contextSubmenuTriggerEl = triggerEl;
  triggerEl.classList.add("submenu-open");

  const menuRect = contextMenuEl.getBoundingClientRect();
  const trigRect = triggerEl.getBoundingClientRect();
  const subRect = sub.getBoundingClientRect();
  const pad = 8;

  // Prefer opening to the LEFT when near the right edge of the viewport (like AutoDealer Online)
  const spaceRight = window.innerWidth - menuRect.right - pad;
  const spaceLeft = menuRect.left - pad;
  const openLeft = (spaceRight < subRect.width + 6) || (spaceLeft >= subRect.width + 6 && spaceLeft > spaceRight);

  let left = openLeft ? (menuRect.left - subRect.width - 2) : (menuRect.right + 2);
  if (left < pad) left = pad;
  if (left + subRect.width > window.innerWidth - pad) left = window.innerWidth - subRect.width - pad;

  let top = trigRect.top - 6;
  if (top + subRect.height > window.innerHeight - pad) {
    top = window.innerHeight - subRect.height - pad;
  }
  if (top < pad) top = pad;

  sub.classList.add(openLeft ? "open-left" : "open-right");
  sub.style.left = Math.round(left) + "px";
  sub.style.top = Math.round(top) + "px";
}

function openOrderContextMenu(order, anchor, rowEl) {
  closeOrderContextMenu();
  if (!order) return;
  refreshOrderMoney(order);
  const posted = isOrderPosted(order);
  const menu = document.createElement("div");
  menu.id = "order-context-menu";
  menu.className = "context-menu";
  menu.setAttribute("role", "menu");
  menu.dataset.orderId = order.id;

  const items = [
    { action: "ctx-edit", label: "Редактировать" },
    { action: "ctx-toggle-post", label: posted ? "Снять проведение" : "Провести" },
    { action: "ctx-history", label: "История изменений" },
    { action: "ctx-note", label: "Примечание" },
    { divider: true },
    { submenu: "create", label: "Создать" },
    { divider: true },
    { submenu: "print", label: "Печать" },
    { action: "ctx-export-upd-xml", label: "Выгрузка УПД в ЭДО" },
    { divider: true },
    { action: "ctx-delete", label: "Удалить", danger: true }
  ];

  menu.innerHTML = items.map((item) => {
    if (item.divider) return '<div class="context-menu-divider"></div>';
    if (item.submenu) {
      return '<button type="button" class="context-menu-item has-submenu" role="menuitem" aria-haspopup="menu" data-ctx-submenu="' + escapeHtml(item.submenu) + '"><span>' + escapeHtml(item.label) + '</span><span class="context-menu-arrow" aria-hidden="true">▸</span></button>';
    }
    const cls = "context-menu-item" + (item.danger ? " danger" : "");
    return '<button type="button" class="' + cls + '" role="menuitem" data-ctx-action="' + escapeHtml(item.action) + '"><span>' + escapeHtml(item.label) + "</span></button>";
  }).join("");

  menu.addEventListener("mouseover", (event) => {
    const itemBtn = event.target.closest(".context-menu-item");
    if (!itemBtn) return;
    if (itemBtn.dataset.ctxSubmenu) {
      openOrderSubmenu(itemBtn.dataset.ctxSubmenu, itemBtn, order.id);
    } else {
      scheduleCloseOrderSubmenu();
    }
  });

  menu.addEventListener("mouseleave", () => {
    scheduleCloseOrderSubmenu();
  });

  menu.addEventListener("click", async (event) => {
    event.stopPropagation();
    const subBtn = event.target.closest("[data-ctx-submenu]");
    if (subBtn) {
      openOrderSubmenu(subBtn.dataset.ctxSubmenu, subBtn, order.id);
      return;
    }
    const btn = event.target.closest("[data-ctx-action]");
    if (!btn) return;
    const action = btn.dataset.ctxAction;
    const oid = menu.dataset.orderId;
    closeOrderContextMenu();
    try {
      await handleOrderContextAction(action, oid);
    } catch (error) {
      toast(error && error.message ? error.message : "Ошибка действия", "bad");
    }
  });

  document.body.appendChild(menu);
  contextMenuEl = menu;
  if (rowEl) {
    contextMenuRowEl = rowEl;
    rowEl.classList.add("row-context-open");
  }

  const rect = menu.getBoundingClientRect();
  const pad = 8;
  let left = anchor.x;
  let top = anchor.y;
  if (anchor.alignRight) {
    left = anchor.x - rect.width;
  }
  if (left + rect.width > window.innerWidth - pad) {
    left = window.innerWidth - rect.width - pad;
  }
  if (left < pad) left = pad;
  if (top + rect.height > window.innerHeight - pad) {
    top = anchor.flipY != null ? anchor.flipY - rect.height : window.innerHeight - rect.height - pad;
  }
  if (top < pad) top = pad;
  menu.style.left = Math.round(left) + "px";
  menu.style.top = Math.round(top) + "px";
}

async function handleOrderContextAction(action, orderId) {
  const order = orderById(orderId);
  if (!order) return;
  if (action === "ctx-edit") {
    openOrderTab(order.id);
  } else if (action === "ctx-toggle-post") {
    await toggleOrderPosted(order);
  } else if (action === "ctx-history") {
    openOrderHistoryModal(order);
  } else if (action === "ctx-note") {
    openOrderNoteModal(order);
  } else if (action === "ctx-create-refund") {
    openRefundModal(order);
  } else if (action === "ctx-create-diag") {
    openDiagnosticSheetModal(order);
  } else if (action === "ctx-create-appointment") {
    const today = calc.toIsoDate(new Date());
    const posts = state.appSettings.posts || DEFAULT_POSTS;
    const defaultPostId = (posts[0] && posts[0].id) || "post-1";
    const car = order.car || {};
    state.filters.calendarDate = today;
    setPage("appointments");
    openAppointmentModal(today, "10:00", defaultPostId, {
      clientId: order.clientId || "",
      clientName: order.clientName || "",
      phone: order.clientPhone || "",
      carMake: car.make || "",
      carModel: car.model || "",
      carPlate: car.plate || "",
      carTransmission: car.transmission || "",
      master: order.responsible || "",
      comment: "По заказ-наряду " + order.number
    });
  } else if (action === "ctx-create-calculation") {
    await duplicateOrder(order, "Калькуляция");
  } else if (action === "ctx-create-bill") {
    openBillPreviewModal(order);
  } else if (action === "ctx-create-invoice") {
    openInvoicePreviewModal(order);
  } else if (action === "ctx-create-copy") {
    await duplicateOrder(order, "Новый");
  } else if (action === "ctx-print-bundle") {
    printOrder("bundle", order, printExtrasFor(order));
  } else if (action === "ctx-print-order") {
    printOrder("order", order, printExtrasFor(order));
  } else if (action === "ctx-print-inspect") {
    printOrder("inspect", order, printExtrasFor(order));
  } else if (action === "ctx-print-inspect-photo") {
    printOrder("inspect-photo", order, printExtrasFor(order));
  } else if (action === "ctx-print-receipt") {
    printOrder("receipt", order, printExtrasFor(order));
  } else if (action === "ctx-print-job") {
    printOrder("job", order, printExtrasFor(order));
  } else if (action === "ctx-print-act") {
    printOrder("act", order, printExtrasFor(order));
  } else if (action === "ctx-print-upd") {
    printOrder("upd", order, printExtrasFor(order));
  } else if (action === "ctx-print-recommendations") {
    printOrder("recommendations", order, printExtrasFor(order));
  } else if (action === "ctx-print-warranty") {
    printOrder("warranty", order, printExtrasFor(order));
  } else if (action === "ctx-export-upd-xml") {
    exportOrderUpdXml(order);
  } else if (action === "ctx-delete") {
    await deleteOrderWithConfirm(order);
  }
}

function bindRoot() {
  initComboboxGlobals();
  const root = $("page-root");

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (closeOrderContextMenu()) return;
    if (closeSidebarFlyout()) return;
    if (document.querySelector(".cb-dropdown")) return;
    if (document.querySelector(".modal-root")) return;
  });

  window.addEventListener("hashchange", () => {
    if (state.ready && applyOrderHash()) forceRender();
  });

  root.addEventListener("input", (event) => {
    const target = event.target;
    const filter = target.dataset.filter;
    if (filter) {
      const value = target.type === "checkbox" ? target.checked : target.value;
      state.filters[filter] = value;
      if (filter === "clientsQuery") state.filters.clientsPage = 1;
      if (filter === "partsQuery") state.filters.partsPage = 1;
      render();
      const again = root.querySelector('[data-filter="' + filter + '"]');
      if (again && again.type !== "checkbox") {
        again.focus();
        if (again.setSelectionRange && again.value) again.setSelectionRange(again.value.length, again.value.length);
      }
      return;
    }

    // Живой пересчёт строк работ и запчастей без потери фокуса
    if (target.dataset.line) {
      const order = orderById(state.selectedOrderId);
      if (!order) return;
      const kind = target.dataset.line;
      const index = Number(target.dataset.index);
      const key = target.dataset.key;
      const list = kind === "work" ? order.works : currentParts(order);
      if (!list[index]) return;
      list[index][key] = ["qty", "price", "discount", "purchasePrice"].includes(key) ? calc.num(target.value) : target.value;
      list[index].total = calc.lineTotal(list[index].qty, list[index].price, list[index].discount);
      const rowTotalEl = root.querySelector('[data-row-total="' + kind + "-" + index + '"]');
      if (rowTotalEl) rowTotalEl.textContent = formatMoney(list[index].total);
      refreshOrderMoney(order);
      const totalsBar = $("order-totals-bar");
      if (totalsBar) totalsBar.innerHTML = renderTotalsBar(order);
      return;
    }

    // Автоподсказка по VIN при вводе 17 символов (неблокирующая)
    if (target.dataset.car === "vin") {
      const norm = normalizeVin(target.value);
      if (norm.length === 17) {
        const offline = decodeVinOffline(norm);
        if (offline.valid) {
          state.vinHint = offline;
          const hintBox = $("order-vin-hint");
          if (hintBox) hintBox.innerHTML = renderVinHintHtml(offline, "");
        }
      }
    }
  });

  root.addEventListener("change", (event) => {
    const target = event.target;
    const filter = target.dataset.filter;
    if (filter) {
      state.filters[filter] = target.type === "checkbox" ? target.checked : target.value;
      render();
      return;
    }
    if (target.dataset.order === "warrantyPreset") {
      const order = orderById(state.selectedOrderId);
      if (order) {
        collectOrderFromDom(order);
        applyWarrantyPresetToOrder(order, target.value);
        forceRender();
      }
      return;
    }
    if (target.hasAttribute("data-warranty-template")) {
      const order = orderById(state.selectedOrderId);
      if (order) {
        collectOrderFromDom(order);
        applyWarrantyTemplateToOrder(order, target.value);
        forceRender();
      }
      return;
    }
    if (target.hasAttribute("data-warranty-mileage-select")) {
      const order = orderById(state.selectedOrderId);
      if (order) {
        const inputEl = root.querySelector('[data-order="warrantyMileageLimit"]');
        if (target.value === "custom") {
          if (inputEl) inputEl.focus();
          return;
        }
        const km = calc.num(target.value);
        order.warrantyMileageLimit = km;
        if (inputEl) inputEl.value = km > 0 ? String(km) : "";
        const presetCode = calc.inferWarrantyPreset(order, defaultWarrantyPreset());
        const textEl = root.querySelector('[data-order="warrantyText"]');
        const currentText = textEl ? textEl.value : (order.warrantyText || "");
        const updatedText = calc.applyWarrantyTermToText(currentText, presetCode, km);
        order.warrantyText = updatedText;
        if (textEl) textEl.value = updatedText;
      }
      return;
    }
    if (target.dataset.order === "warrantyMileageLimit") {
      const order = orderById(state.selectedOrderId);
      if (order) {
        const km = calc.num(target.value);
        order.warrantyMileageLimit = km;
        const sel = root.querySelector("[data-warranty-mileage-select]");
        if (sel) sel.value = calc.WARRANTY_MILEAGE_PRESETS.includes(km) ? String(km) : "custom";
        const presetCode = calc.inferWarrantyPreset(order, defaultWarrantyPreset());
        const textEl = root.querySelector('[data-order="warrantyText"]');
        const currentText = textEl ? textEl.value : (order.warrantyText || "");
        const updatedText = calc.applyWarrantyTermToText(currentText, presetCode, km);
        order.warrantyText = updatedText;
        if (textEl) textEl.value = updatedText;
      }
      return;
    }
    if (target.dataset.order === "warrantyStart") {
      const order = orderById(state.selectedOrderId);
      if (order && target.value) {
        order.warrantyStart = target.value;
        const presetCode = calc.inferWarrantyPreset(order, defaultWarrantyPreset());
        if (presetCode !== "custom" && presetCode !== "none") {
          const end = calc.warrantyEndForPreset(target.value, presetCode);
          order.warrantyEnd = end;
          const endEl = root.querySelector('[data-order="warrantyEnd"]');
          if (endEl) endEl.value = end;
        }
      }
      return;
    }
    if (target.dataset.order === "warrantyEnd") {
      const order = orderById(state.selectedOrderId);
      if (order) {
        collectOrderFromDom(order);
        order.warrantyEnd = target.value;
        order.warrantyPreset = calc.inferWarrantyPreset(Object.assign({}, order, { warrantyPreset: "" }), "custom");
        forceRender();
      }
      return;
    }
    if (target.dataset.line) {
      const order = orderById(state.selectedOrderId);
      if (!order) return;
      const kind = target.dataset.line;
      const index = Number(target.dataset.index);
      const key = target.dataset.key;
      const list = kind === "work" ? order.works : currentParts(order);
      if (list[index]) list[index][key] = target.value;
    }
  });

  root.addEventListener("contextmenu", (event) => {
    const row = event.target.closest("tr[data-order-row]");
    if (!row) return;
    event.preventDefault();
    const order = orderById(row.dataset.id);
    if (order) {
      openOrderContextMenu(order, { x: event.clientX, y: event.clientY }, row);
    }
  });

  const scrollerEl = root.closest(".content");
  if (scrollerEl) {
    scrollerEl.addEventListener("scroll", () => closeOrderContextMenu(), { passive: true });
  }
  window.addEventListener("scroll", () => closeOrderContextMenu(), { passive: true });
  window.addEventListener("resize", () => {
    closeOrderContextMenu();
    closeSidebarFlyout();
  });

  root.addEventListener("click", async (event) => {
    const rowMenuBtn = event.target.closest('[data-action="order-row-menu"]');
    if (rowMenuBtn) {
      event.stopPropagation();
      const order = orderById(rowMenuBtn.dataset.id);
      if (order) {
        const rect = rowMenuBtn.getBoundingClientRect();
        const row = rowMenuBtn.closest("tr[data-order-row]");
        openOrderContextMenu(order, { x: rect.right, y: rect.bottom + 4, alignRight: true, flipY: rect.top - 4 }, row);
      }
      return;
    }
    if (event.target.closest("[data-no-row-open]")) return;
    const btn = event.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    try {
      if (action === "new-order") {
        createNewOrder();
      } else if (action === "quick-order-status") {
        state.filters.ordersStatus = btn.dataset.status || "";
        forceRender();
      } else if (action === "parts-stock-filter") {
        state.filters.partsStock = btn.dataset.stock || "";
        state.filters.partsPage = 1;
        forceRender();
      } else if (action === "stock-intake") {
        openStockIntakeModal();
      } else if (action === "print-bill") {
        const order = orderById(state.selectedOrderId);
        if (order) {
          collectOrderFromDom(order);
          openBillPreviewModal(order);
        }
      } else if (action === "print-invoice") {
        const order = orderById(state.selectedOrderId);
        if (order) {
          collectOrderFromDom(order);
          openInvoicePreviewModal(order);
        }
      } else if (action === "open-order") {
        openOrderTab(btn.dataset.id);
      } else if (action === "goto-orders-list") {
        openSectionTab("orders");
      } else if (action === "close-order") {
        if (state.selectedOrderId) {
          closeTab("order:" + state.selectedOrderId);
        } else {
          openSectionTab("orders");
        }
      } else if (action === "order-tab") {
        const order = orderById(state.selectedOrderId);
        if (order) collectOrderFromDom(order);
        state.orderTab = btn.dataset.tab;
        const entry = state.orderDrafts.get("order:" + state.selectedOrderId);
        if (entry) entry.orderTab = state.orderTab;
        forceRender();
      } else if (action === "parts-tab") {
        const order = orderById(state.selectedOrderId);
        if (order) collectOrderFromDom(order);
        state.partsTab = btn.dataset.tab;
        forceRender();
      } else if (action === "save-order") {
        await persistOrder(orderById(state.selectedOrderId));
      } else if (action === "quick-client") {
        const order = orderById(state.selectedOrderId);
        if (order) collectOrderFromDom(order);
        state.quickClientForOrder = true;
        const prefill = order ? {
          name: order.clientName || "",
          type: "Физ. лицо",
          phone: order.clientPhone || "",
          email: "",
          inn: "",
          discount: 0,
          balance: 0,
          cars: [Object.assign(emptyCar(), order.car || {})]
        } : null;
        const modal = openModal("Быстрое создание клиента", clientForm(prefill), true);
        bindModalComboboxes(modal);
      } else if (action === "pick-car") {
        const order = orderById(state.selectedOrderId);
        const client = clientById(order.clientId);
        collectOrderFromDom(order);
        order.car = Object.assign(emptyCar(), (client && client.cars && client.cars[Number(btn.dataset.index)]) || {});
        state.vinHint = null;
        forceRender();
      } else if (action === "decode-vin") {
        const vinEl = root.querySelector('[data-car="vin"]');
        if (vinEl) await runOrderVinDecode(vinEl.value, true);
      } else if (action === "pick-trans") {
        const code = btn.dataset.code || "";
        const transEl = root.querySelector('[data-car="transmission"]');
        const order = orderById(state.selectedOrderId);
        if (transEl) transEl.value = code;
        if (order) {
          order.car = order.car || emptyCar();
          order.car.transmission = code;
        }
        toast("Выбрана КПП: " + code);
      } else if (action === "add-custom-work") {
        const order = orderById(state.selectedOrderId);
        collectOrderFromDom(order);
        order.works.push({ name: "", qty: 1, price: 0, discount: calc.num(order.clientDiscount), total: 0, executorName: order.responsible || "" });
        forceRender();
      } else if (action === "add-custom-part") {
        const order = orderById(state.selectedOrderId);
        collectOrderFromDom(order);
        order.parts.push({ name: "", sku: "", qty: 1, price: 0, purchasePrice: 0, discount: calc.num(order.clientDiscount), total: 0, warehouse: "Основной", kind: state.partsTab === "parts" ? "stock" : state.partsTab });
        forceRender();
      } else if (action === "remove-line") {
        const order = orderById(state.selectedOrderId);
        collectOrderFromDom(order);
        if (btn.dataset.kind === "work") order.works.splice(Number(btn.dataset.index), 1);
        else {
          const visible = currentParts(order);
          const target = visible[Number(btn.dataset.index)];
          order.parts = order.parts.filter((item) => item !== target);
        }
        forceRender();
      } else if (action === "add-order-expense") {
        const order = orderById(state.selectedOrderId);
        if (!order) return;
        const titleEl = $("exp-title");
        const amountEl = $("exp-amount");
        const catEl = $("exp-category");
        const buyerEl = $("exp-buyer");
        const dateEl = $("exp-date");
        const noteEl = $("exp-note");
        const rkoEl = $("exp-rko");
        const title = titleEl ? titleEl.value.trim() : "";
        const amount = calc.num(amountEl ? amountEl.value : 0);
        if (!title) {
          toast("Укажите, что купили или на что расход", "bad");
          if (titleEl) titleEl.focus();
          return;
        }
        if (!amount || amount <= 0) {
          toast("Укажите сумму расхода больше 0", "bad");
          if (amountEl) amountEl.focus();
          return;
        }
        const exp = {
          id: newId("exp"),
          date: (dateEl && dateEl.value) || calc.toIsoDate(new Date()),
          title,
          category: (catEl && catEl.value) || "Запчасти",
          amount: calc.money(amount),
          buyer: buyerEl ? buyerEl.value.trim() : "",
          note: noteEl ? noteEl.value.trim() : "",
          paymentId: ""
        };
        if (rkoEl && rkoEl.checked) {
          const payId = newId("pay");
          const rkoComment = exp.title + (exp.buyer ? " (" + exp.buyer + ")" : "") + (exp.note ? " — " + exp.note : "");
          await saveDoc("payments", payId, {
            workOrderId: order.id,
            workOrderNumber: order.number,
            clientName: order.clientName || "",
            date: exp.date,
            amount: exp.amount,
            type: "expense",
            kind: "rko",
            method: "Касса",
            category: "Расход по ЗН",
            internalExpense: true,
            expenseId: exp.id,
            comment: rkoComment
          });
          exp.paymentId = payId;
        }
        order.expenses = Array.isArray(order.expenses) ? order.expenses : [];
        order.expenses.push(exp);
        refreshOrderMoney(order);
        const isDraft = isNewDraftOrder(order.id);
        if (!isDraft) {
          order.updatedAt = new Date().toISOString();
          await saveDoc("workOrders", order.id, order);
        }
        forceRender();
        toast(exp.paymentId ? "Расход добавлен и списан из кассы (РКО)" : "Внутренний расход добавлен");
      } else if (action === "remove-order-expense") {
        const order = orderById(state.selectedOrderId);
        if (!order) return;
        const expId = btn.dataset.id;
        const list = Array.isArray(order.expenses) ? order.expenses : [];
        const target = list.find((item) => item && item.id === expId);
        if (!target) return;
        let removedRko = false;
        if (target.paymentId && window.confirm("Удалить также связанный расход из кассы (РКО)?")) {
          await removeDoc("payments", target.paymentId);
          removedRko = true;
        }
        order.expenses = list.filter((item) => item !== target);
        refreshOrderMoney(order);
        const isDraft = isNewDraftOrder(order.id);
        if (!isDraft) {
          order.updatedAt = new Date().toISOString();
          await saveDoc("workOrders", order.id, order);
        }
        forceRender();
        toast(removedRko ? "Расход и связанный РКО удалены" : "Расход удалён");
      } else if (action === "add-payment") {
        const order = orderById(state.selectedOrderId);
        if (order) {
          collectOrderFromDom(order);
          openPaymentModal(order, null);
        }
      } else if (action === "add-payment-balance") {
        const order = orderById(state.selectedOrderId);
        if (order) {
          collectOrderFromDom(order);
          openPaymentModal(order, calc.money(order.balance));
        }
      } else if (action === "print-order") {
        const order = orderById(state.selectedOrderId);
        collectOrderFromDom(order);
        printOrder(btn.dataset.kind, order, printExtrasFor(order));
      } else if (action === "clients-page") {
        state.filters.clientsPage = Number(btn.dataset.page);
        forceRender();
      } else if (action === "parts-page") {
        state.filters.partsPage = Number(btn.dataset.page);
        forceRender();
      } else if (action === "open-client") {
        state.selectedClientId = btn.dataset.id;
        forceRender();
      } else if (action === "close-client") {
        state.selectedClientId = null;
        forceRender();
      } else if (action === "new-client" || action === "edit-client") {
        state.quickClientForOrder = false;
        const modal = openModal(action === "new-client" ? "Новый клиент" : "Клиент", clientForm(clientById(btn.dataset.id)), true);
        bindModalComboboxes(modal);
      } else if (action === "new-part" || action === "edit-part") {
        const part = state.partsCatalog.find((item) => item.id === btn.dataset.id) || {};
        openPartModal(part);
      } else if (action === "new-work" || action === "edit-work") {
        const item = state.worksCatalog.find((row) => row.id === btn.dataset.id) || {};
        const modal = openModal(
          item.id ? "Редактировать работу" : "Новая работа",
          field("Наименование", '<input id="w-name" value="' + escapeHtml(item.name || "") + '">') +
          field("Группа", '<input id="w-group" placeholder="Выберите или введите" value="' + escapeHtml(item.group || "") + '">') +
          '<div class="grid-2">' +
            field("Цена", '<input id="w-price" type="number" step="any" value="' + escapeHtml(item.price || 0) + '">') +
            field("Нормочасы", '<input id="w-hours" type="number" step="any" value="' + escapeHtml(item.normHours || 0) + '">') +
          "</div>" +
          '<div class="toolbar" style="margin-top:12px">' +
            '<button type="button" class="btn" data-action="save-work" data-id="' + escapeHtml(item.id || "") + '">Сохранить</button>' +
            (item.id ? '<button type="button" class="btn btn-danger" data-action="delete-work" data-id="' + escapeHtml(item.id) + '">Удалить</button>' : "") +
          "</div>"
        );
        bindModalComboboxes(modal);
      } else if (action === "new-employee" || action === "edit-employee") {
        const item = state.employees.find((row) => row.id === btn.dataset.id) || {};
        const modal = openModal(
          item.id ? "Редактировать сотрудника" : "Новый сотрудник",
          '<div class="grid-2">' +
            field("ФИО", '<input id="e-full" value="' + escapeHtml(item.fullName || "") + '">') +
            field("Краткое имя", '<input id="e-short" value="' + escapeHtml(item.shortName || "") + '">') +
            field("Должность", '<input id="e-pos" value="' + escapeHtml(item.position || "") + '">') +
            field("Отдел", '<input id="e-dep" value="' + escapeHtml(item.department || "") + '">') +
            field("Дата рождения", '<input id="e-birth" type="date" value="' + escapeHtml(item.birthDate || "") + '">') +
            field("Телефон", '<input id="e-phone" value="' + escapeHtml(item.phone || "") + '">') +
            field("Зарплата %", '<input id="e-sal" type="number" step="any" value="' + escapeHtml(item.salaryPercent || 0) + '">') +
          "</div>" +
          '<div class="toolbar" style="margin-top:12px">' +
            '<button type="button" class="btn" data-action="save-employee" data-id="' + escapeHtml(item.id || "") + '">Сохранить</button>' +
            (item.id ? '<button type="button" class="btn btn-danger" data-action="delete-employee" data-id="' + escapeHtml(item.id) + '">Удалить</button>' : "") +
          "</div>",
          true
        );
        bindModalComboboxes(modal);
      } else if (action === "calendar-view") {
        state.filters.calendarView = btn.dataset.view;
        forceRender();
      } else if (action === "calendar-shift") {
        const step = state.filters.calendarView === "month" ? 30 : (state.filters.calendarView === "week" ? 7 : 1);
        state.filters.calendarDate = shiftDate(state.filters.calendarDate, Number(btn.dataset.days) * step);
        forceRender();
      } else if (action === "calendar-day") {
        state.filters.calendarDate = btn.dataset.date;
        state.filters.calendarView = "day";
        forceRender();
      } else if (action === "open-slot") {
        openAppointmentModal(btn.dataset.date, btn.dataset.time, btn.dataset.post);
      } else if (action === "edit-posts") {
        openModal("Посты", (state.appSettings.posts || []).map((post) => "<p>" + escapeHtml(post.name) + "</p>").join("") + field("Новый пост", '<input id="post-name" placeholder="Пост 2 — Диагностика">') + '<div class="toolbar" style="margin-top:10px"><button type="button" class="btn" data-action="save-post">Добавить пост</button></div>');
      } else if (action === "new-cash") {
        const kind = btn.dataset.kind || "pko";
        const modal = openModal(
          kind === "rko" ? "РКО / Расход" : "ПКО / Приход",
          '<input type="hidden" id="c-order-id" value="">' +
          '<input type="hidden" id="c-client-name" value="">' +
          '<div class="grid-2">' +
            field("Тип операции", '<select id="c-kind"><option value="pko" ' + (kind === "pko" ? "selected" : "") + '>ПКО (приход)</option><option value="rko" ' + (kind === "rko" ? "selected" : "") + ">РКО (расход)</option></select>") +
            field("Способ оплаты", '<select id="c-method">' + PAYMENT_METHODS.map((m) => "<option>" + escapeHtml(m) + "</option>").join("") + "</select>") +
            field("Сумма", '<input id="c-amount" type="number" step="0.01">') +
            field("Дата", '<input id="c-date" type="date" value="' + calc.toIsoDate(new Date()) + '">') +
          "</div>" +
          field("Заказ-наряд (необязательно)", '<input id="c-order" placeholder="Поиск по номеру или клиенту">') +
          field("Комментарий", '<input id="c-comment">') +
          '<div class="toolbar" style="margin-top:12px"><button type="button" class="btn" data-action="save-cash">Сохранить</button></div>'
        );
        bindModalComboboxes(modal);
      } else if (action === "report-kind") {
        state.reportKind = btn.dataset.kind;
        forceRender();
      } else if (action === "export-report") {
        const data = reportData();
        if (btn.dataset.format === "excel") downloadExcel(state.reportKind + ".xls", data.headers, data.rows);
        else downloadCsv(state.reportKind + ".csv", data.headers, data.rows);
      } else if (action === "set-warranty-preset") {
        const order = orderById(state.selectedOrderId);
        if (order) {
          collectOrderFromDom(order);
          applyWarrantyPresetToOrder(order, btn.dataset.preset);
          forceRender();
        }
      } else if (action === "apply-warranty-template") {
        const order = orderById(state.selectedOrderId);
        if (order) {
          collectOrderFromDom(order);
          const sel = root.querySelector("[data-warranty-template]");
          applyWarrantyTemplateToOrder(order, sel ? sel.value : "default");
          forceRender();
          toast("Шаблон гарантии применён");
        }
      } else if (action === "save-warranty-settings") {
        const text = $("settings-warranty").value;
        const defaultPreset = ($("settings-warranty-preset") && $("settings-warranty-preset").value) || "6m";
        const defaultMileageLimit = calc.num($("settings-warranty-mileage") && $("settings-warranty-mileage").value);
        const presetObj = calc.getWarrantyPreset(defaultPreset);
        const months = presetObj && presetObj.months ? presetObj.months : (defaultPreset === "none" ? 0 : 6);
        const customTemplates = Array.isArray(state.warranty.customTemplates) ? state.warranty.customTemplates : [];
        await saveDoc("settings", "warranty", {
          text,
          months,
          rubberMonths: 2,
          defaultPreset,
          defaultMileageLimit,
          customTemplates
        });
        toast("Настройки гарантии сохранены");
      } else if (action === "add-warranty-template" || action === "edit-warranty-template") {
        const existing = action === "edit-warranty-template"
          ? (state.warranty.customTemplates || []).find((item) => item.id === btn.dataset.id)
          : null;
        const presetOptions = calc.WARRANTY_PRESETS.map((p) =>
          '<option value="' + escapeHtml(p.code) + '" ' + ((existing ? existing.preset : "6m") === p.code ? "selected" : "") + ">" + escapeHtml(p.label) + "</option>"
        ).join("");
        openModal(
          existing ? "Редактировать шаблон гарантии" : "Новый шаблон гарантии",
          '<input type="hidden" id="wt-id" value="' + escapeHtml(existing ? existing.id : "") + '">' +
          field("Название шаблона", '<input id="wt-name" placeholder="Например: Ремонт вариатора — 6 мес / 15 000 км" value="' + escapeHtml(existing ? existing.name : "") + '">') +
          '<div class="grid-2">' +
            field("Срок гарантии", '<select id="wt-preset">' + presetOptions + "</select>") +
            field("Ограничение по пробегу (км)", '<input type="number" min="0" step="500" id="wt-mileage" placeholder="0 — без ограничения" value="' + (existing && calc.num(existing.mileageLimit) > 0 ? escapeHtml(String(existing.mileageLimit)) : "") + '">') +
          "</div>" +
          field("Текст гарантийных обязательств", '<textarea id="wt-text" style="min-height:200px">' + escapeHtml(existing ? existing.text : defaultWarrantyBaseText()) + "</textarea>") +
          '<div class="toolbar" style="margin-top:12px"><button type="button" class="btn" data-action="save-warranty-template-modal">Сохранить шаблон</button></div>',
          true
        );
      } else if (action === "delete-warranty-template") {
        const list = (state.warranty.customTemplates || []).filter((item) => item.id !== btn.dataset.id);
        await saveDoc("settings", "warranty", Object.assign({}, state.warranty, { customTemplates: list }));
        toast("Шаблон удалён");
      } else if (action === "add-enterprise" || action === "edit-enterprise") {
        const idx = action === "edit-enterprise" ? Number(btn.dataset.index) : -1;
        const list = enterpriseObjects();
        const existing = idx >= 0 && list[idx] ? list[idx] : { name: "", inn: "", address: "", phone: "", master: "" };
        openModal(
          existing.name ? "Редактировать предприятие" : "Новое предприятие",
          '<input type="hidden" id="ent-index" value="' + idx + '">' +
          field("Название предприятия (ИП / ООО)", '<input id="ent-name" placeholder="Например: ИП Иванов Иван Иванович" value="' + escapeHtml(existing.name) + '">') +
          '<div class="grid-2">' +
            field("ИНН", '<input id="ent-inn" placeholder="10 или 12 цифр" value="' + escapeHtml(existing.inn) + '">') +
            field("Телефон", '<input id="ent-phone" placeholder="+7 (___) ___-__-__" value="' + escapeHtml(existing.phone) + '">') +
          "</div>" +
          field("Юридический / фактический адрес", '<input id="ent-address" placeholder="Индекс, регион, город, улица, дом" value="' + escapeHtml(existing.address) + '">') +
          field("Мастер-приёмщик (для печати)", '<input id="ent-master" placeholder="Например: ИВАНОВ И. И." value="' + escapeHtml(existing.master) + '">') +
          '<div class="toolbar" style="margin-top:12px"><button type="button" class="btn" data-action="save-enterprise-modal">Сохранить предприятие</button></div>',
          true
        );
      } else if (action === "delete-enterprise") {
        const idx = Number(btn.dataset.index);
        const list = enterpriseObjects();
        if (list.length <= 1) {
          toast("Должно остаться хотя бы одно предприятие", "bad");
          return;
        }
        const next = list.filter((_, i) => i !== idx);
        await saveDoc("settings", "app", Object.assign({}, state.appSettings, { enterprises: next }));
        toast("Предприятие удалено");
      } else if (action === "save-password") {
        const msgEl = $("settings-password-msg");
        const setMsg = (text, ok) => {
          if (!msgEl) return;
          msgEl.textContent = text || "";
          msgEl.style.display = text ? "block" : "none";
          msgEl.className = ok ? "auth-ok" : "auth-error";
        };
        setMsg("", false);
        const newPass = ($("settings-new-password") && $("settings-new-password").value) || "";
        const confirmPass = ($("settings-confirm-password") && $("settings-confirm-password").value) || "";
        const emailInput = $("settings-password-email");
        const email = emailInput ? emailInput.value.trim() : "";
        const hasRealEmail = !!visibleUserEmail(state.user);
        const hasPhone = !!(state.user && state.user.phoneNumber);
        if (!hasRealEmail && !hasPhone && !email) {
          setMsg("Укажите email, чтобы входить по почте и паролю.", false);
          return;
        }
        if (!newPass.trim()) {
          setMsg("Введите новый пароль.", false);
          return;
        }
        if (newPass.length < 6) {
          setMsg("Пароль должен содержать не меньше 6 символов.", false);
          return;
        }
        if (newPass.length > 128) {
          setMsg("Пароль слишком длинный (максимум 128 символов).", false);
          return;
        }
        if (newPass !== confirmPass) {
          setMsg("Пароли не совпадают.", false);
          return;
        }
        if (!window.AutodilerAuth || typeof window.AutodilerAuth.setPassword !== "function") {
          setMsg("Функция смены пароля недоступна. Обновите страницу.", false);
          return;
        }
        btn.disabled = true;
        const prevText = btn.textContent;
        btn.textContent = "Сохранение…";
        try {
          const result = await window.AutodilerAuth.setPassword({ password: newPass, email });
          if (window.AutodilerAuth.getCurrentUser) {
            const refreshed = window.AutodilerAuth.getCurrentUser();
            if (refreshed) state.user = refreshed;
          }
          if ($("settings-new-password")) $("settings-new-password").value = "";
          if ($("settings-confirm-password")) $("settings-confirm-password").value = "";
          if (result && result.email && $("manage-account-email")) {
            $("manage-account-email").textContent = result.email;
          }
          setMsg("Пароль обновлён! Теперь можно входить по телефону или почте с новым паролем.", true);
          toast("Пароль обновлён!");
        } catch (err) {
          setMsg((err && (err.publicMessage || err.message)) || "Не удалось обновить пароль.", false);
        } finally {
          btn.disabled = false;
          btn.textContent = prevText;
        }
      }
    } catch (error) {
      console.error(error);
      toast(error.message || "Не удалось выполнить действие", "bad");
    }
  });

  document.body.addEventListener("click", async (event) => {
    const inCtx = (contextMenuEl && contextMenuEl.contains(event.target)) || (contextSubmenuEl && contextSubmenuEl.contains(event.target));
    if (contextMenuEl && !inCtx && !event.target.closest('[data-action="order-row-menu"]')) {
      closeOrderContextMenu();
    }
    const btn = event.target.closest("#modal-root [data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    try {
      if (action === "add-client-car") {
        const list = $("client-cars-list");
        if (!list) return;
        const idx = list.querySelectorAll(".car-edit-card").length;
        const wrap = document.createElement("div");
        wrap.innerHTML = renderClientCarRow(emptyCar(), idx);
        const card = wrap.firstElementChild;
        list.appendChild(card);
        bindCarComboboxesInContainer(card, '[data-cc="make"]', '[data-cc="model"]', '[data-cc="transmission"]', '[data-cc="year"]', '[data-cc="color"]');
      } else if (action === "remove-client-car") {
        const card = btn.closest(".car-edit-card");
        if (card) card.remove();
      } else if (action === "decode-client-vin") {
        const card = btn.closest(".car-edit-card");
        if (!card) return;
        const vinEl = card.querySelector('[data-cc="vin"]');
        const hintEl = card.querySelector(".client-vin-hint");
        if (!vinEl) return;
        const check = validateVin(vinEl.value);
        if (!check.valid) {
          if (hintEl) hintEl.innerHTML = renderVinHintHtml({ error: check.reason }, "");
          return;
        }
        if (hintEl) hintEl.innerHTML = '<div class="vin-hint">Расшифровка VIN…</div>';
        const res = await decodeVin(check.vin);
        if (res.valid) {
          if (res.make && card.querySelector('[data-cc="make"]')) card.querySelector('[data-cc="make"]').value = res.make;
          if (res.model && card.querySelector('[data-cc="model"]')) card.querySelector('[data-cc="model"]').value = res.model;
          if (res.year && card.querySelector('[data-cc="year"]')) card.querySelector('[data-cc="year"]').value = res.year;
        }
        if (hintEl) hintEl.innerHTML = renderVinHintHtml(res, ' data-modal-car-idx="' + escapeHtml(card.dataset.clientCarIdx || "0") + '"');
      } else if (action === "pick-trans" && btn.dataset.modalCarIdx != null) {
        const card = btn.closest(".car-edit-card");
        const transEl = card && card.querySelector('[data-cc="transmission"]');
        if (transEl) transEl.value = btn.dataset.code || "";
      } else if (action === "save-client") {
        const saved = await saveClientFromModal(btn.dataset.id);
        if (!saved) return;
        const order = orderById(state.selectedOrderId);
        if (order && state.page === "orders" && state.quickClientForOrder) {
          state.quickClientForOrder = false;
          order.clientId = saved.id;
          order.clientName = saved.name || order.clientName;
          order.clientPhone = saved.phone || order.clientPhone;
          order.clientDiscount = calc.num(saved.discount);
          if (saved.cars && saved.cars[0]) {
            order.car = Object.assign(emptyCar(), saved.cars[0]);
          }
          forceRender();
        }
      } else if (action === "save-part") {
        const existing = state.partsCatalog.find((item) => item.id === btn.dataset.id);
        const id = btn.dataset.id || newId("part");
        await saveDoc("partsCatalog", id, {
          name: $("p-name").value.trim(),
          originalNumber: $("p-orig").value.trim(),
          manufacturerNumber: $("p-man").value.trim(),
          barcode: $("p-bar").value.trim(),
          sku: $("p-orig").value.trim() || $("p-man").value.trim(),
          manufacturer: $("p-maker").value.trim(),
          group: $("p-group").value.trim(),
          unit: ($("p-unit") && $("p-unit").value) || "шт",
          warehouse: ($("p-warehouse") && $("p-warehouse").value.trim()) || "Основной",
          purchasePrice: calc.num($("p-buy").value),
          salePrice: calc.num($("p-sale").value),
          stock: calc.num($("p-stock").value),
          minStock: calc.num($("p-min").value),
          receipts: existing ? calc.num(existing.receipts) : 0,
          issues: existing ? calc.num(existing.issues) : 0
        });
        closeCombobox();
        closeModal();
        toast("Номенклатура сохранена");
      } else if (action === "delete-part") {
        await removeDoc("partsCatalog", btn.dataset.id);
        closeModal();
        toast("Позиция удалена");
      } else if (action === "save-work") {
        await saveDoc("worksCatalog", btn.dataset.id || newId("work"), {
          name: $("w-name").value.trim(),
          group: $("w-group").value.trim(),
          price: calc.num($("w-price").value),
          normHours: calc.num($("w-hours").value)
        });
        closeCombobox();
        closeModal();
        toast("Работа сохранена");
      } else if (action === "delete-work") {
        await removeDoc("worksCatalog", btn.dataset.id);
        closeModal();
        toast("Работа удалена");
      } else if (action === "save-employee") {
        await saveDoc("employees", btn.dataset.id || newId("emp"), {
          fullName: $("e-full").value.trim(),
          shortName: $("e-short").value.trim(),
          position: $("e-pos").value.trim(),
          department: $("e-dep").value.trim(),
          birthDate: $("e-birth").value,
          phone: $("e-phone").value.trim(),
          salaryPercent: calc.num($("e-sal").value)
        });
        closeCombobox();
        closeModal();
        toast("Сотрудник сохранён");
      } else if (action === "delete-employee") {
        await removeDoc("employees", btn.dataset.id);
        closeModal();
        toast("Сотрудник удалён");
      } else if (action === "save-payment") {
        const order = orderById(btn.dataset.orderId || state.selectedOrderId);
        if (!order) return;
        const amount = calc.num($("pay-amount").value);
        if (!amount || amount <= 0) {
          toast("Укажите сумму оплаты", "bad");
          return;
        }
        const payDoc = {
          workOrderId: order.id,
          workOrderNumber: order.number,
          clientName: order.clientName,
          date: $("pay-date").value,
          amount,
          type: "income",
          kind: "pko",
          method: $("pay-method").value,
          comment: ($("pay-comment") && $("pay-comment").value.trim()) || ("Оплата " + order.number)
        };
        await saveDoc("payments", newId("pay"), payDoc);
        const isDraft = isNewDraftOrder(order.id);
        if (!isDraft) {
          const nextTotals = calc.orderTotals(order, paymentsFor(order.id).concat([payDoc]));
          await saveDoc("workOrders", order.id, Object.assign({}, order, {
            paid: nextTotals.paid,
            balance: nextTotals.balance,
            hasDebt: nextTotals.hasDebt,
            updatedAt: new Date().toISOString()
          }));
        }
        closeModal();
        toast("Оплата добавлена");
      } else if (action === "save-refund") {
        const order = orderById(btn.dataset.orderId);
        if (!order) return;
        const amount = calc.num($("refund-amount").value);
        if (!amount || amount <= 0) {
          toast("Укажите сумму возврата", "bad");
          return;
        }
        const refundDoc = {
          workOrderId: order.id,
          workOrderNumber: order.number,
          clientName: order.clientName,
          date: $("refund-date").value,
          amount,
          type: "expense",
          kind: "rko",
          method: $("refund-method").value,
          comment: ($("refund-comment") && $("refund-comment").value.trim()) || ("Возврат по " + order.number)
        };
        await saveDoc("payments", newId("pay"), refundDoc);
        const isDraft = isNewDraftOrder(order.id);
        if (!isDraft) {
          const nextTotals = calc.orderTotals(order, paymentsFor(order.id).concat([refundDoc]));
          await saveDoc("workOrders", order.id, Object.assign({}, order, {
            paid: nextTotals.paid,
            balance: nextTotals.balance,
            hasDebt: nextTotals.hasDebt,
            updatedAt: new Date().toISOString()
          }));
        }
        closeModal();
        toast("Возврат оформлен");
      } else if (action === "save-stock-intake") {
        const partId = $("intake-part-id") && $("intake-part-id").value;
        const qty = calc.num($("intake-qty") && $("intake-qty").value);
        const part = state.partsCatalog.find((p) => p.id === partId);
        if (!part) {
          toast("Выберите позицию", "bad");
          return;
        }
        if (!qty || qty <= 0) {
          toast("Укажите количество больше 0", "bad");
          return;
        }
        const buyRaw = $("intake-buy") && $("intake-buy").value.trim();
        const nextBuy = buyRaw !== "" ? calc.num(buyRaw) : calc.num(part.purchasePrice);
        await saveDoc("partsCatalog", part.id, Object.assign({}, part, {
          stock: calc.num(part.stock) + qty,
          receipts: calc.num(part.receipts) + qty,
          purchasePrice: nextBuy
        }));
        closeModal();
        toast("Оприходовано +" + qty + " " + (part.unit || "шт") + ": " + part.name);
      } else if (action === "intake-new-part") {
        closeModal();
        openPartModal(null);
      } else if (action === "history-open-order") {
        closeModal();
        openOrderTab(btn.dataset.id);
      } else if (action === "modal-edit-client") {
        state.quickClientForOrder = false;
        const modal = openModal("Клиент", clientForm(clientById(btn.dataset.id)), true);
        bindModalComboboxes(modal);
      } else if (action === "modal-print-bill") {
        const order = orderById(btn.dataset.orderId);
        if (order) {
          const orderWithPayments = Object.assign({}, order, { _payments: paymentsFor(order.id) });
          printBill(orderWithPayments, enterpriseByName(order.enterprise));
        }
      } else if (action === "modal-print-invoice") {
        const order = orderById(btn.dataset.orderId);
        if (order) {
          const orderWithPayments = Object.assign({}, order, { _payments: paymentsFor(order.id) });
          printInvoice(orderWithPayments, enterpriseByName(order.enterprise));
        }
      } else if (action === "save-order-note") {
        const order = orderById(btn.dataset.orderId);
        if (!order) return;
        const val = ($("order-quick-note") && $("order-quick-note").value) || "";
        order.notes = val;
        order.note = val;
        order.updatedAt = new Date().toISOString();
        await saveDoc("workOrders", order.id, order);
        markOrderSaved(order);
        renderWorkspaceTabs();
        closeModal();
        toast("Примечание сохранено");
      } else if (action === "save-diagnostic-sheet" || action === "print-diagnostic-sheet") {
        const order = orderById(btn.dataset.orderId);
        if (!order) return;
        order.diagnosticSheet = {
          date: ($("diag-date") && $("diag-date").value) || calc.toIsoDate(new Date()),
          master: ($("diag-master") && $("diag-master").value.trim()) || "",
          complaints: ($("diag-complaints") && $("diag-complaints").value.trim()) || "",
          dtc: ($("diag-dtc") && $("diag-dtc").value.trim()) || "",
          oil: ($("diag-oil") && $("diag-oil").value.trim()) || "",
          testDrive: ($("diag-testdrive") && $("diag-testdrive").value.trim()) || "",
          valveBody: ($("diag-valvebody") && $("diag-valvebody").value.trim()) || "",
          leaks: ($("diag-leaks") && $("diag-leaks").value.trim()) || "",
          conclusion: ($("diag-conclusion") && $("diag-conclusion").value.trim()) || ""
        };
        if (order.diagnosticSheet.conclusion && !order.recommendations) {
          order.recommendations = order.diagnosticSheet.conclusion;
        }
        order.updatedAt = new Date().toISOString();
        await saveDoc("workOrders", order.id, order);
        markOrderSaved(order);
        renderWorkspaceTabs();
        closeModal();
        toast("Диагностический лист сохранён");
        if (action === "print-diagnostic-sheet") {
          printOrder("diagnostic", order, printExtrasFor(order));
        }
      } else if (action === "save-appointment") {
        const carMake = ($("a-make") && $("a-make").value.trim()) || "";
        const carModel = ($("a-model") && $("a-model").value.trim()) || "";
        const carPlate = ($("a-plate") && $("a-plate").value.trim()) || "";
        const carTransmission = ($("a-trans") && $("a-trans").value.trim()) || "";
        const label = [carMake, carModel, carPlate, carTransmission].filter(Boolean).join(" ");
        await saveDoc("appointments", btn.dataset.id || newId("app"), {
          date: $("a-date").value,
          time: $("a-time").value,
          postId: $("a-post").value,
          clientId: ($("a-client-id") && $("a-client-id").value) || "",
          clientName: $("a-client").value.trim(),
          phone: $("a-phone").value.trim(),
          carMake,
          carModel,
          carPlate,
          carTransmission,
          carLabel: label,
          master: ($("a-master") && $("a-master").value) || "",
          comment: $("a-comment").value.trim()
        });
        closeCombobox();
        closeModal();
        toast("Запись сохранена");
      } else if (action === "delete-appointment") {
        await removeDoc("appointments", btn.dataset.id);
        closeModal();
        toast("Запись удалена");
      } else if (action === "appointment-to-order") {
        const appointment = state.appointments.find((item) => item.id === btn.dataset.id);
        const order = emptyOrder();
        order.clientId = appointment.clientId || "";
        order.clientName = appointment.clientName || "";
        order.clientPhone = appointment.phone || "";
        order.responsible = appointment.master || "";
        order.car = Object.assign(emptyCar(), {
          make: appointment.carMake || "",
          model: appointment.carModel || appointment.carLabel || "",
          plate: appointment.carPlate || "",
          transmission: appointment.carTransmission || ""
        });
        order.reason = appointment.comment || "Запись на ремонт";
        order.acceptedAt = appointment.date || order.acceptedAt;
        await saveDoc("workOrders", order.id, order);
        closeCombobox();
        closeModal();
        openOrderTab(order.id, { initialOrder: order, isNew: false });
      } else if (action === "save-warranty-template-modal") {
        const name = ($("wt-name") && $("wt-name").value.trim()) || "";
        if (!name) {
          toast("Укажите название шаблона", "bad");
          return;
        }
        const id = ($("wt-id") && $("wt-id").value) || newId("wtpl");
        const preset = ($("wt-preset") && $("wt-preset").value) || "6m";
        const mileageLimit = calc.num($("wt-mileage") && $("wt-mileage").value);
        const text = ($("wt-text") && $("wt-text").value) || "";
        const existingList = Array.isArray(state.warranty.customTemplates) ? state.warranty.customTemplates.slice() : [];
        const idx = existingList.findIndex((item) => item.id === id);
        const item = { id, name, preset, mileageLimit, text };
        if (idx >= 0) existingList[idx] = item;
        else existingList.push(item);
        await saveDoc("settings", "warranty", Object.assign({}, state.warranty, {
          text: defaultWarrantyBaseText(),
          defaultPreset: defaultWarrantyPreset(),
          defaultMileageLimit: defaultWarrantyMileage(),
          customTemplates: existingList
        }));
        closeModal();
        toast("Шаблон гарантии сохранён");
      } else if (action === "save-enterprise-modal") {
        const name = ($("ent-name") && $("ent-name").value.trim()) || "";
        if (!name) {
          toast("Укажите название предприятия", "bad");
          return;
        }
        const item = {
          name,
          inn: ($("ent-inn") && $("ent-inn").value.trim()) || "",
          address: ($("ent-address") && $("ent-address").value.trim()) || "",
          phone: ($("ent-phone") && $("ent-phone").value.trim()) || "",
          master: ($("ent-master") && $("ent-master").value.trim()) || ""
        };
        const idx = Number($("ent-index") && $("ent-index").value);
        const list = enterpriseObjects().slice();
        if (idx >= 0 && idx < list.length) list[idx] = item;
        else list.push(item);
        await saveDoc("settings", "app", Object.assign({}, state.appSettings, { enterprises: list }));
        closeModal();
        toast("Предприятие сохранено");
      } else if (action === "save-post") {
        const name = $("post-name").value.trim();
        if (!name) return;
        const posts = (state.appSettings.posts || []).concat([{ id: newId("post"), name }]);
        await saveDoc("settings", "app", Object.assign({}, state.appSettings, { posts }));
        closeModal();
        toast("Пост добавлен");
      } else if (action === "save-cash") {
        const kind = ($("c-kind") && $("c-kind").value) || "pko";
        const amount = calc.num($("c-amount").value);
        if (!amount || amount <= 0) {
          toast("Укажите сумму", "bad");
          return;
        }
        const orderId = ($("c-order-id") && $("c-order-id").value) || "";
        const linkedOrder = orderId ? orderById(orderId) : null;
        await saveDoc("payments", newId("pay"), {
          workOrderId: linkedOrder ? linkedOrder.id : "",
          workOrderNumber: linkedOrder ? linkedOrder.number : "",
          clientName: linkedOrder ? (linkedOrder.clientName || "") : (($("c-client-name") && $("c-client-name").value) || ""),
          date: $("c-date").value,
          amount,
          type: kind === "rko" ? "expense" : "income",
          kind,
          method: ($("c-method") && $("c-method").value) || "Касса",
          comment: $("c-comment").value.trim()
        });
        closeCombobox();
        closeModal();
        toast("Операция сохранена");
      }
    } catch (error) {
      console.error(error);
      toast(error.message || "Ошибка сохранения", "bad");
    }
  });
}

export async function startShop(user, firestore) {
  const sessionId = ++shopSessionId;
  stopDb();
  resetState();
  if (!user || !user.uid) {
    render();
    return;
  }
  state.user = user;
  initDb(firestore, user.uid);
  bindNav();
  render();
  try {
    await ensureSeedData();
    if (sessionId !== shopSessionId) return;
    let pending = COLLECTIONS.length + 2;
    const done = () => {
      if (sessionId !== shopSessionId) return;
      pending -= 1;
      if (pending <= 0) {
        state.ready = true;
        applyOrderHash();
        render();
      }
    };
    const onError = (error) => {
      if (sessionId !== shopSessionId) return;
      console.error(error);
      state.error = "Нет доступа к Cloud Firestore. Создайте базу в проекте avtomaster-online и опубликуйте firestore.rules. " + (error && error.message ? error.message : "");
      render();
    };
    COLLECTIONS.forEach((name) => {
      listenCollection(name, (rows) => {
        if (sessionId !== shopSessionId) return;
        state[name] = rows;
        if (state.ready) render();
        else done();
      }, onError);
    });
    listenDoc("settings", "warranty", (doc) => {
      if (sessionId !== shopSessionId) return;
      if (doc) {
        state.warranty = Object.assign(
          { text: DEFAULT_WARRANTY_TEXT, months: 6, rubberMonths: 2, defaultPreset: "6m", defaultMileageLimit: 0, customTemplates: [] },
          doc,
          { text: (doc.text && String(doc.text).trim()) ? doc.text : DEFAULT_WARRANTY_TEXT }
        );
      }
      if (state.ready) render();
      else done();
    }, onError);
    listenDoc("settings", "app", (doc) => {
      if (sessionId !== shopSessionId) return;
      if (doc) state.appSettings = Object.assign({}, state.appSettings, doc);
      if (state.ready) render();
      else done();
    }, onError);
  } catch (error) {
    if (sessionId !== shopSessionId) return;
    state.error = "Не удалось открыть Cloud Firestore. " + (error.message || "");
    render();
  }
}

export function stopShop() {
  shopSessionId += 1;
  stopDb();
  resetState();
  closeCombobox();
  closeOrderContextMenu();
  closeSidebarFlyout();
  const root = $("page-root");
  if (root) root.innerHTML = "";
  const tabsEl = $("workspace-tabs");
  if (tabsEl) tabsEl.innerHTML = "";
  closeModal();
}

let navBound = false;
function bindNav() {
  if (navBound) return;
  navBound = true;
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.addEventListener("click", () => setPage(item.dataset.page));
  });
  const toggle = $("menu-toggle");
  if (toggle) toggle.addEventListener("click", () => $("sidebar").classList.toggle("open"));
  const tabsEl = $("workspace-tabs");
  if (tabsEl) {
    tabsEl.addEventListener("click", (event) => {
      const closeBtn = event.target.closest("[data-close-tab]");
      if (closeBtn) {
        event.stopPropagation();
        closeTab(closeBtn.dataset.closeTab);
        return;
      }
      const tabEl = event.target.closest("[data-tab-key]");
      if (tabEl) {
        activateTab(tabEl.dataset.tabKey);
      }
    });
    tabsEl.addEventListener("mousedown", (event) => {
      if (event.button === 1 && event.target.closest("[data-tab-key]")) {
        event.preventDefault();
      }
    });
    tabsEl.addEventListener("auxclick", (event) => {
      if (event.button !== 1) return;
      const tabEl = event.target.closest("[data-tab-key]");
      if (!tabEl) return;
      event.preventDefault();
      closeTab(tabEl.dataset.tabKey);
    });
  }
  initSidebarFlyout();
  bindRoot();
}

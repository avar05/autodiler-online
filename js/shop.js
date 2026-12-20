import { COLLECTIONS, DEFAULT_POSTS, DEFAULT_WARRANTY_TEXT } from "./defaults.js";
import {
  initDb, stopDb, listenCollection, listenDoc, saveDoc, removeDoc, ensureSeedData, newId
} from "./db.js";
import {
  escapeHtml, formatMoney, formatDate, toast, carLabel, matchesQuery, paginate, pagerHtml,
  downloadCsv, downloadExcel, statusClass, openModal, closeModal, field
} from "./ui.js";
import { printOrder } from "./print.js";

const calc = window.AmoCalc;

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
  warranty: { text: DEFAULT_WARRANTY_TEXT, months: 6, rubberMonths: 2 },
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
    partsPage: 1,
    warrantyQuery: "",
    reportFrom: "",
    reportTo: "",
    reportDrafts: true,
    calendarView: "week",
    calendarDate: calc.toIsoDate(new Date()),
    moneyMonth: calc.monthKey(new Date())
  },
  selectedOrderId: null,
  draftOrder: null,
  selectedClientId: null,
  orderTab: "info",
  partsTab: "stock",
  reportKind: "registry"
};

function $(id) { return document.getElementById(id); }

let shopSessionId = 0;

function enterprisesList() {
  const list = state.appSettings && Array.isArray(state.appSettings.enterprises)
    ? state.appSettings.enterprises.filter(Boolean)
    : [];
  return list.length ? list : ["Основная организация"];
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
  state.warranty = { text: DEFAULT_WARRANTY_TEXT, months: 6, rubberMonths: 2 };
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
    partsPage: 1,
    warrantyQuery: "",
    reportFrom: "",
    reportTo: "",
    reportDrafts: true,
    calendarView: "week",
    calendarDate: calc.toIsoDate(new Date()),
    moneyMonth: calc.monthKey(new Date())
  };
  state.selectedOrderId = null;
  state.draftOrder = null;
  state.selectedClientId = null;
  state.orderTab = "info";
  state.partsTab = "stock";
  state.reportKind = "registry";
}

function paymentsFor(orderId) {
  return state.payments.filter((item) => item.workOrderId === orderId);
}

function orderById(id) {
  if (state.draftOrder && state.draftOrder.id === id) return state.draftOrder;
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
  order.profit = totals.profit;
  return totals;
}

function emptyOrder() {
  const today = calc.toIsoDate(new Date());
  const warranty = calc.defaultWarrantyDates(today, state.warranty.months || 6);
  return {
    id: newId("order"),
    number: calc.nextOrderNumber(state.workOrders),
    acceptedAt: today,
    closedAt: "",
    status: "Новый",
    enterprise: enterprisesList()[0],
    clientId: "",
    clientName: "",
    clientPhone: "",
    car: { make: "", model: "", plate: "", vin: "", year: "", color: "", mileage: "" },
    reason: "",
    notes: "",
    recommendations: "",
    responsible: "",
    works: [],
    parts: [],
    warrantyEnabled: true,
    warrantyStart: warranty.warrantyStart,
    warrantyEnd: warranty.warrantyEnd,
    warrantyText: state.warranty.text || DEFAULT_WARRANTY_TEXT,
    contractExtra: "",
    inspection: ""
  };
}

function renderNav() {
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.page === state.page);
  });
}

function setPage(page) {
  state.page = page;
  state.selectedOrderId = page === "orders" ? state.selectedOrderId : null;
  render();
}

function render() {
  renderNav();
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
  root.innerHTML = (pages[state.page] || renderHome)();
}

function renderHome() {
  const open = state.workOrders.filter((item) => !["Проведен", "Выдан", "Отменен"].includes(item.status)).length;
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
  if (state.draftOrder && !rows.some((item) => item.id === state.draftOrder.id)) rows.unshift(state.draftOrder);
  return rows;
}

function filteredOrders() {
  return allOrders().filter((order) => {
    const hay = [order.number, order.clientName, order.clientPhone, carLabel(order.car), order.status, order.enterprise].join(" ");
    if (!matchesQuery(hay, state.filters.ordersQuery)) return false;
    if (state.filters.ordersStatus && order.status !== state.filters.ordersStatus) return false;
    if (state.filters.ordersEnterprise && order.enterprise !== state.filters.ordersEnterprise) return false;
    if (state.filters.ordersDebt && !order.hasDebt) return false;
    if (!calc.inDateRange(order.acceptedAt, state.filters.ordersFrom, state.filters.ordersTo)) return false;
    return true;
  }).sort((a, b) => String(b.acceptedAt || "").localeCompare(String(a.acceptedAt || "")));
}

function renderOrders() {
  const rows = filteredOrders();
  const selected = state.selectedOrderId ? orderById(state.selectedOrderId) : null;
  const list =
    '<div class="toolbar">' +
      '<input type="search" data-filter="ordersQuery" placeholder="Поиск по номеру, клиенту, телефону, авто" value="' + escapeHtml(state.filters.ordersQuery) + '">' +
      '<button class="btn" data-action="new-order">Создать заказ-наряд</button>' +
    "</div>" +
    '<div class="filters">' +
      '<input type="date" data-filter="ordersFrom" value="' + escapeHtml(state.filters.ordersFrom) + '">' +
      '<input type="date" data-filter="ordersTo" value="' + escapeHtml(state.filters.ordersTo) + '">' +
      '<select data-filter="ordersStatus"><option value="">Все статусы</option>' + calc.ORDER_STATUSES.map((item) => '<option ' + (state.filters.ordersStatus === item ? "selected" : "") + ">" + item + "</option>").join("") + "</select>" +
      '<select data-filter="ordersEnterprise"><option value="">Все предприятия</option>' + enterprisesList().map((item) => '<option ' + (state.filters.ordersEnterprise === item ? "selected" : "") + ">" + escapeHtml(item) + "</option>").join("") + "</select>" +
      '<label><input type="checkbox" data-filter="ordersDebt" ' + (state.filters.ordersDebt ? "checked" : "") + "> Задолженность</label>" +
    "</div>" +
    '<div class="table-container"><table><thead><tr><th>№</th><th>Дата</th><th>Клиент</th><th>Автомобиль</th><th>Статус</th><th>Сумма</th><th>Баланс</th></tr></thead><tbody>' +
    (rows.map((order) => {
      refreshOrderMoney(order);
      return '<tr class="clickable" data-action="open-order" data-id="' + escapeHtml(order.id) + '"><td>' + escapeHtml(order.number) + "</td><td>" + formatDate(order.acceptedAt) + "</td><td>" + escapeHtml(order.clientName || "—") + "<div class='muted'>" + escapeHtml(order.clientPhone || "") + "</div></td><td>" + escapeHtml(carLabel(order.car)) + '</td><td><span class="status ' + statusClass(order.status) + '">' + escapeHtml(order.status) + "</span></td><td>" + formatMoney(order.total) + "</td><td>" + formatMoney(order.balance) + "</td></tr>";
    }).join("") || '<tr><td colspan="7">Заказ-нарядов пока нет</td></tr>') +
    "</tbody></table></div>";
  return '<h1 class="page-title">Сервис → Заказ-наряды</h1><div class="order-layout"><div>' + list + "</div><div>" + (selected ? renderOrderEditor(selected) : "<div class='card'><p>Выберите заказ-наряд или создайте новый.</p></div>") + "</div></div>";
}

function renderOrderEditor(order) {
  refreshOrderMoney(order);
  const tabs = [
    ["info", "Инфо"],
    ["works", "Работы"],
    ["parts", "Товары / Запчасти"],
    ["payments", "Платежи"],
    ["warranty", "Гарантия и договор"],
    ["print", "Печать"]
  ];
  return (
    '<div class="card">' +
      '<div class="toolbar"><strong>' + escapeHtml(order.number) + "</strong><span class='status " + statusClass(order.status) + "'>" + escapeHtml(order.status) + "</span>" +
      '<button class="btn" data-action="save-order">Сохранить</button>' +
      '<button class="btn btn-secondary" data-action="close-order">Закрыть</button></div>' +
      '<div class="tabs">' + tabs.map((tab) => '<button class="tab ' + (state.orderTab === tab[0] ? "active" : "") + '" data-action="order-tab" data-tab="' + tab[0] + '">' + tab[1] + "</button>").join("") + "</div>" +
      renderOrderTab(order) +
      '<div class="totals"><span>Работы: ' + formatMoney(order.worksSum) + "</span><span>Товары: " + formatMoney(order.partsSum) + "</span><span>Итого: " + formatMoney(order.total) + "</span><span>Оплачено: " + formatMoney(order.paid) + "</span><span>Баланс: " + formatMoney(order.balance) + "</span></div>" +
    "</div>"
  );
}

function renderOrderTab(order) {
  if (state.orderTab === "works") return renderWorksTab(order);
  if (state.orderTab === "parts") return renderPartsTab(order);
  if (state.orderTab === "payments") return renderPaymentsTab(order);
  if (state.orderTab === "warranty") return renderWarrantyTab(order);
  if (state.orderTab === "print") {
    return '<div class="toolbar"><button class="btn" data-action="print-order" data-kind="order">Заказ-наряд</button><button class="btn" data-action="print-order" data-kind="warranty">Гарантийный талон</button><button class="btn" data-action="print-order" data-kind="inspect">Акт осмотра ТС</button></div>';
  }
  const cars = ((clientById(order.clientId) || {}).cars) || [];
  return (
    '<div class="grid-2">' +
      field("Номер", '<input data-order="number" value="' + escapeHtml(order.number) + '">') +
      field("Статус", '<select data-order="status">' + calc.ORDER_STATUSES.map((item) => '<option ' + (order.status === item ? "selected" : "") + ">" + item + "</option>").join("") + "</select>") +
      field("Дата приёма", '<input type="date" data-order="acceptedAt" value="' + escapeHtml(order.acceptedAt || "") + '">') +
      field("Дата закрытия", '<input type="date" data-order="closedAt" value="' + escapeHtml(order.closedAt || "") + '">') +
      field("Предприятие", '<select data-order="enterprise">' + Array.from(new Set(enterprisesList().concat(order.enterprise ? [order.enterprise] : []))).map((item) => '<option ' + (order.enterprise === item ? "selected" : "") + ">" + escapeHtml(item) + "</option>").join("") + "</select>") +
      field("Ответственный", '<select data-order="responsible"><option value="">—</option>' + state.employees.map((item) => '<option ' + (order.responsible === item.fullName ? "selected" : "") + ">" + escapeHtml(item.fullName) + "</option>").join("") + "</select>") +
    "</div>" +
    '<div class="toolbar" style="margin-top:10px"><input type="search" id="client-picker" placeholder="Найти клиента по имени или телефону" value="' + escapeHtml(order.clientName || "") + '"><button class="btn btn-secondary" data-action="quick-client">Быстро создать клиента</button></div>' +
    '<div class="grid-2">' +
      field("Клиент", '<input data-order="clientName" value="' + escapeHtml(order.clientName || "") + '">') +
      field("Телефон", '<input data-order="clientPhone" value="' + escapeHtml(order.clientPhone || "") + '">') +
    "</div>" +
    (cars.length ? '<div class="toolbar">' + cars.map((car, index) => '<button class="btn btn-secondary" data-action="pick-car" data-index="' + index + '">' + escapeHtml(carLabel(car)) + "</button>").join("") + "</div>" : "") +
    '<div class="grid-3">' +
      field("Марка", '<input data-car="make" value="' + escapeHtml(order.car.make || "") + '">') +
      field("Модель", '<input data-car="model" value="' + escapeHtml(order.car.model || "") + '">') +
      field("Госномер", '<input data-car="plate" value="' + escapeHtml(order.car.plate || "") + '">') +
      field("VIN", '<input data-car="vin" value="' + escapeHtml(order.car.vin || "") + '">') +
      field("Пробег", '<input data-car="mileage" value="' + escapeHtml(order.car.mileage || "") + '">') +
      field("Год / цвет", '<input data-car="year" value="' + escapeHtml(order.car.year || "") + '" placeholder="Год">') +
    "</div>" +
    field("Причина обращения", '<textarea data-order="reason">' + escapeHtml(order.reason || "") + "</textarea>") +
    field("Особые отметки", '<textarea data-order="notes">' + escapeHtml(order.notes || "") + "</textarea>") +
    field("Рекомендации", '<textarea data-order="recommendations">' + escapeHtml(order.recommendations || "") + "</textarea>")
  );
}

function lineEditor(lines, kind) {
  return '<div class="table-container"><table><thead><tr><th>Наименование</th><th>Кол-во</th><th>Цена</th><th>Скидка</th><th>Сумма</th>' + (kind === "work" ? "<th>Исполнитель</th>" : "<th>Артикул</th><th>Склад</th>") + "<th></th></tr></thead><tbody>" +
    (lines || []).map((line, index) => {
      line.total = calc.lineTotal(line.qty, line.price, line.discount);
      return "<tr><td><input data-line='" + kind + "' data-index='" + index + "' data-key='name' value='" + escapeHtml(line.name || "") + "'></td>" +
        "<td><input data-line='" + kind + "' data-index='" + index + "' data-key='qty' value='" + escapeHtml(line.qty) + "'></td>" +
        "<td><input data-line='" + kind + "' data-index='" + index + "' data-key='price' value='" + escapeHtml(line.price) + "'></td>" +
        "<td><input data-line='" + kind + "' data-index='" + index + "' data-key='discount' value='" + escapeHtml(line.discount || 0) + "'></td>" +
        "<td>" + formatMoney(line.total) + "</td>" +
        (kind === "work"
          ? "<td><select data-line='work' data-index='" + index + "' data-key='executorName'><option value=''>—</option>" + state.employees.map((emp) => "<option " + (line.executorName === emp.fullName ? "selected" : "") + ">" + escapeHtml(emp.fullName) + "</option>").join("") + "</select></td>"
          : "<td><input data-line='part' data-index='" + index + "' data-key='sku' value='" + escapeHtml(line.sku || "") + "'></td><td><input data-line='part' data-index='" + index + "' data-key='warehouse' value='" + escapeHtml(line.warehouse || "Основной") + "'></td>") +
        "<td><button class='btn btn-danger' data-action='remove-line' data-kind='" + kind + "' data-index='" + index + "'>✕</button></td></tr>";
    }).join("") +
    "</tbody></table></div>";
}

function renderWorksTab(order) {
  return (
    '<div class="toolbar"><input type="search" id="work-picker" placeholder="Найти работу в прайсе"><button class="btn btn-secondary" data-action="add-custom-work">Своя работа</button></div>' +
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
    '<div class="tabs">' + tabs.map((tab) => '<button class="tab ' + (state.partsTab === tab[0] ? "active" : "") + '" data-action="parts-tab" data-tab="' + tab[0] + '">' + tab[1] + "</button>").join("") + "</div>" +
    '<div class="toolbar"><input type="search" id="part-picker" placeholder="Найти запчасть по названию, артикулу, производителю"><button class="btn btn-secondary" data-action="add-custom-part">Своя позиция</button></div>' +
    lineEditor(currentParts(order).map((item) => item), "part")
  );
}

function renderPaymentsTab(order) {
  const rows = paymentsFor(order.id);
  return (
    '<div class="toolbar"><button class="btn" data-action="add-payment">Добавить оплату</button></div>' +
    '<div class="table-container"><table><thead><tr><th>Дата</th><th>Сумма</th><th>Способ</th><th>Комментарий</th></tr></thead><tbody>' +
    (rows.map((item) => "<tr><td>" + formatDate(item.date) + "</td><td>" + formatMoney(item.amount) + "</td><td>" + escapeHtml(item.method || "") + "</td><td>" + escapeHtml(item.comment || "") + "</td></tr>").join("") || "<tr><td colspan='4'>Оплат пока нет</td></tr>") +
    "</tbody></table></div>"
  );
}

function renderWarrantyTab(order) {
  return (
    '<label><input type="checkbox" data-order="warrantyEnabled" ' + (order.warrantyEnabled ? "checked" : "") + "> Гарантия включена (по умолчанию 6 месяцев на ремонт АКПП и 2 месяца на резинотехнические изделия)</label>" +
    '<div class="grid-2" style="margin-top:10px">' +
      field("Начало гарантии", '<input type="date" data-order="warrantyStart" value="' + escapeHtml(order.warrantyStart || "") + '">') +
      field("Окончание гарантии", '<input type="date" data-order="warrantyEnd" value="' + escapeHtml(order.warrantyEnd || "") + '">') +
    "</div>" +
    field("Гарантийные обязательства", '<textarea data-order="warrantyText" style="min-height:220px">' + escapeHtml(order.warrantyText || state.warranty.text || "") + "</textarea>") +
    field("Дополнительные условия договора", '<textarea data-order="contractExtra">' + escapeHtml(order.contractExtra || "") + "</textarea>")
  );
}

function renderWarranties() {
  const rows = state.workOrders.filter((order) => order.warrantyEnabled).map((order) => {
    const status = calc.warrantyStatus(order.warrantyEnd);
    return Object.assign({}, order, { warrantyMeta: status });
  }).filter((order) => matchesQuery([order.number, order.clientName, order.clientPhone, carLabel(order.car)].join(" "), state.filters.warrantyQuery));
  return (
    '<h1 class="page-title">Гарантии</h1>' +
    '<div class="toolbar"><input type="search" data-filter="warrantyQuery" placeholder="Поиск по клиенту, телефону, авто, номеру" value="' + escapeHtml(state.filters.warrantyQuery) + '"></div>' +
    '<div class="table-container"><table><thead><tr><th>Статус</th><th>Осталось дней</th><th>Заказ-наряд</th><th>Клиент</th><th>Телефон</th><th>Автомобиль</th><th>До</th></tr></thead><tbody>' +
    (rows.map((order) => '<tr class="clickable" data-action="open-order" data-id="' + escapeHtml(order.id) + '"><td><span class="status ' + statusClass(order.warrantyMeta.label) + '">' + escapeHtml(order.warrantyMeta.label) + "</span></td><td>" + (order.warrantyMeta.days == null ? "—" : order.warrantyMeta.days) + "</td><td>" + escapeHtml(order.number) + "</td><td>" + escapeHtml(order.clientName || "—") + "</td><td>" + escapeHtml(order.clientPhone || "—") + "</td><td>" + escapeHtml(carLabel(order.car)) + "</td><td>" + formatDate(order.warrantyEnd) + "</td></tr>").join("") || "<tr><td colspan='7'>Гарантийных заказ-нарядов нет</td></tr>") +
    "</tbody></table></div>"
  );
}

function renderClients() {
  const filtered = state.clients.filter((client) => matchesQuery([client.name, client.phone, client.email, client.inn, (client.cars || []).map(carLabel).join(" ")].join(" "), state.filters.clientsQuery))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ru"));
  const page = paginate(filtered, state.filters.clientsPage, 50);
  const selected = state.selectedClientId ? clientById(state.selectedClientId) : null;
  return (
    '<h1 class="page-title">CRM → Клиенты и Автомобили</h1>' +
    '<div class="toolbar"><input type="search" data-filter="clientsQuery" placeholder="Поиск клиента, телефона, госномера, VIN" value="' + escapeHtml(state.filters.clientsQuery) + '"><button class="btn" data-action="new-client">Добавить клиента</button></div>' +
    '<div class="table-container"><table><thead><tr><th>Клиент</th><th>Тип</th><th>Телефон</th><th>Email</th><th>ИНН</th><th>Скидка</th><th>Баланс</th><th>Автомобили</th></tr></thead><tbody>' +
    (page.rows.map((client) => '<tr class="clickable" data-action="open-client" data-id="' + escapeHtml(client.id) + '"><td>' + escapeHtml(client.name) + "</td><td>" + escapeHtml(client.type || "") + "</td><td>" + escapeHtml(client.phone || "") + "</td><td>" + escapeHtml(client.email || "") + "</td><td>" + escapeHtml(client.inn || "") + "</td><td>" + escapeHtml(client.discount || 0) + "</td><td>" + formatMoney(client.balance || 0) + "</td><td>" + escapeHtml((client.cars || []).map(carLabel).join("; ") || "—") + "</td></tr>").join("") || "<tr><td colspan='8'>Клиентов нет</td></tr>") +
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
    "<p>" + escapeHtml(client.phone || "") + " · " + escapeHtml(client.email || "") + "</p>" +
    "<p>Выручка: " + formatMoney(revenue) + " · Баланс: " + formatMoney(balance) + "</p>" +
    "<h3>Автомобили</h3><ul>" + ((client.cars || []).map((car) => "<li>" + escapeHtml(carLabel(car) + (car.year ? " · " + car.year : "") + (car.color ? " · " + car.color : "")) + "</li>").join("") || "<li>Нет автомобилей</li>") + "</ul>" +
    "<h3>Заказ-наряды</h3>" + orders.map((order) => "<p>" + escapeHtml(order.number) + " · " + formatDate(order.acceptedAt) + " · " + formatMoney(order.total) + "</p>").join("") +
    "</div>"
  );
}

function renderParts() {
  const filtered = state.partsCatalog.filter((part) => matchesQuery([part.name, part.sku, part.originalNumber, part.manufacturerNumber, part.barcode, part.manufacturer, part.group].join(" "), state.filters.partsQuery))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ru"));
  const page = paginate(filtered, state.filters.partsPage, 50);
  return (
    '<h1 class="page-title">Склад → Номенклатура</h1>' +
    '<div class="toolbar"><input type="search" data-filter="partsQuery" placeholder="Название, ориг. номер, номер производителя, штрихкод, производитель, группа" value="' + escapeHtml(state.filters.partsQuery) + '"><button class="btn" data-action="new-part">Добавить позицию</button></div>' +
    '<div class="table-container"><table><thead><tr><th>Наименование</th><th>Ориг. номер</th><th>Производитель</th><th>Закупка</th><th>Продажа</th><th>Приход</th><th>Расход</th><th>Остаток</th><th>Мин.</th><th></th></tr></thead><tbody>' +
    (page.rows.map((part) => "<tr><td>" + escapeHtml(part.name) + "<div class='muted'>" + escapeHtml(part.group || "") + "</div></td><td>" + escapeHtml(part.originalNumber || part.sku || "") + "</td><td>" + escapeHtml(part.manufacturer || "") + "</td><td>" + formatMoney(part.purchasePrice) + "</td><td>" + formatMoney(part.salePrice) + "</td><td>" + escapeHtml(part.receipts || 0) + "</td><td>" + escapeHtml(part.issues || 0) + "</td><td>" + escapeHtml(part.stock || 0) + "</td><td>" + escapeHtml(part.minStock || 0) + "</td><td><button class=\"btn btn-secondary\" data-action=\"edit-part\" data-id=\"" + escapeHtml(part.id) + "\">Изм.</button></td></tr>").join("") || "<tr><td colspan=\"10\">Номенклатура пуста</td></tr>") +
    "</tbody></table></div>" + pagerHtml(page, "parts-page")
  );
}

function renderWorks() {
  return (
    '<h1 class="page-title">Справочники → Работы (Прайс)</h1>' +
    '<div class="toolbar"><button class="btn" data-action="new-work">Добавить работу</button></div>' +
    '<div class="table-container"><table><thead><tr><th>Наименование</th><th>Группа</th><th>Цена</th><th>Нормочасы</th><th></th></tr></thead><tbody>' +
    (state.worksCatalog.map((item) => "<tr><td>" + escapeHtml(item.name) + "</td><td>" + escapeHtml(item.group || "") + "</td><td>" + formatMoney(item.price) + "</td><td>" + escapeHtml(item.normHours || 0) + "</td><td><button class=\"btn btn-secondary\" data-action=\"edit-work\" data-id=\"" + escapeHtml(item.id) + "\">Изм.</button></td></tr>").join("") || "<tr><td colspan=\"5\">Прайс пуст</td></tr>") +
    "</tbody></table></div>"
  );
}

function renderEmployees() {
  return (
    '<h1 class="page-title">Справочники → Исполнители</h1>' +
    '<div class="toolbar"><button class="btn" data-action="new-employee">Добавить сотрудника</button></div>' +
    '<div class="table-container"><table><thead><tr><th>ФИО</th><th>Кратко</th><th>Должность</th><th>Отдел</th><th>Дата рождения</th><th>Телефон</th><th>Зарплата %</th><th></th></tr></thead><tbody>' +
    (state.employees.map((item) => "<tr><td>" + escapeHtml(item.fullName) + "</td><td>" + escapeHtml(item.shortName || "") + "</td><td>" + escapeHtml(item.position || "") + "</td><td>" + escapeHtml(item.department || "") + "</td><td>" + formatDate(item.birthDate) + "</td><td>" + escapeHtml(item.phone || "") + "</td><td>" + escapeHtml(item.salaryPercent || 0) + "</td><td><button class=\"btn btn-secondary\" data-action=\"edit-employee\" data-id=\"" + escapeHtml(item.id) + "\">Изм.</button></td></tr>").join("") || "<tr><td colspan=\"8\">Сотрудников нет</td></tr>") +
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
      return '<div class="slot ' + (item ? "busy" : "") + '" data-action="open-slot" data-date="' + date + '" data-time="' + time + '" data-post="' + escapeHtml(post.id) + '"><strong>' + time + "</strong><div>" + (item ? escapeHtml(item.clientName + " · " + (item.carLabel || "")) : "Свободно") + "</div></div>";
    }).join("")).join("") + "</div>";
  } else if (view === "month") {
    const start = calc.parseDate(date);
    const first = new Date(start.getFullYear(), start.getMonth(), 1);
    const days = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
    body = '<div class="month-grid">' + Array.from({ length: days }, (_, i) => {
      const iso = calc.toIsoDate(new Date(start.getFullYear(), start.getMonth(), i + 1));
      const count = state.appointments.filter((item) => item.date === iso).length;
      return '<div class="day-cell" data-action="calendar-day" data-date="' + iso + '"><strong>' + (i + 1) + "</strong><div>" + count + " записей</div></div>";
    }).join("") + "</div>";
    void first;
  } else {
    const start = calc.parseDate(date);
    const weekday = (start.getDay() + 6) % 7;
    const monday = shiftDate(date, -weekday);
    const days = Array.from({ length: 7 }, (_, i) => shiftDate(monday, i));
    body = '<div class="week-grid"><div></div>' + days.map((iso) => "<strong>" + formatDate(iso) + "</strong>").join("") +
      slots().map((time) => "<div>" + time + "</div>" + days.map((iso) => {
        const items = state.appointments.filter((item) => item.date === iso && item.time === time);
        return '<div class="slot ' + (items.length ? "busy" : "") + '" data-action="open-slot" data-date="' + iso + '" data-time="' + time + '" data-post="' + escapeHtml((posts[0] && posts[0].id) || "post-1") + '">' + (items.map((item) => escapeHtml(item.clientName)).join(", ") || "") + "</div>";
      }).join("")).join("") + "</div>";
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
      '<button class="btn" data-action="edit-posts">Посты</button>' +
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
    '<div class="table-container"><table><thead><tr><th>Дата</th><th>Тип</th><th>Сумма</th><th>Заказ-наряд</th><th>Клиент</th><th>Комментарий</th></tr></thead><tbody>' +
    (rows.map((item) => "<tr><td>" + formatDate(item.date) + "</td><td>" + escapeHtml(item.kind === "rko" || item.type === "expense" ? "РКО" : "ПКО") + "</td><td>" + formatMoney(item.amount) + "</td><td>" + escapeHtml(item.workOrderNumber || "—") + "</td><td>" + escapeHtml(item.clientName || "—") + "</td><td>" + escapeHtml(item.comment || "") + "</td></tr>").join("") || "<tr><td colspan='6'>Движений нет</td></tr>") +
    "</tbody></table></div>" +
    "<h2 class='page-title' style='margin-top:20px'>Задолженности клиентов</h2>" +
    '<div class="table-container"><table><thead><tr><th>Заказ-наряд</th><th>Клиент</th><th>Телефон</th><th>Долг</th></tr></thead><tbody>' +
    (debts.map((item) => "<tr><td>" + escapeHtml(item.number) + "</td><td>" + escapeHtml(item.clientName || "") + "</td><td>" + escapeHtml(item.clientPhone || "") + "</td><td>" + formatMoney(item.balance) + "</td></tr>").join("") || "<tr><td colspan='4'>Долгов нет</td></tr>") +
    "</tbody></table></div>"
  );
}

function reportOrders() {
  return state.workOrders.filter((order) => calc.inDateRange(order.acceptedAt || order.closedAt, state.filters.reportFrom, state.filters.reportTo) && calc.reportIncludesOrder(order, state.filters.reportDrafts));
}

function renderReports() {
  const kinds = [
    ["registry", "Реестр заказ-нарядов"],
    ["works", "Выполненные работы"],
    ["goods", "Реализация товаров"],
    ["salary", "Исполнители / зарплата"],
    ["cash", "Движение денежных средств"],
    ["debts", "Задолженности"]
  ];
  return (
    '<h1 class="page-title">Отчёты</h1>' +
    '<div class="tabs">' + kinds.map((item) => '<button class="tab ' + (state.reportKind === item[0] ? "active" : "") + '" data-action="report-kind" data-kind="' + item[0] + '">' + item[1] + "</button>").join("") + "</div>" +
    '<div class="filters"><input type="date" data-filter="reportFrom" value="' + escapeHtml(state.filters.reportFrom) + '"><input type="date" data-filter="reportTo" value="' + escapeHtml(state.filters.reportTo) + '"><label><input type="checkbox" data-filter="reportDrafts" ' + (state.filters.reportDrafts ? "checked" : "") + "> Черновики + проведённые</label><button class='btn' data-action='export-report' data-format='csv'>CSV</button><button class='btn btn-secondary' data-action='export-report' data-format='excel'>Excel</button></div>" +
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
      .map((item) => [formatDate(item.date), item.type === "expense" ? "Расход" : "Приход", item.amount, item.workOrderNumber || "", item.clientName || "", item.comment || ""]);
    return { headers: ["Дата", "Тип", "Сумма", "Заказ-наряд", "Клиент", "Комментарий"], rows };
  }
  if (state.reportKind === "debts") {
    return {
      headers: ["Заказ-наряд", "Клиент", "Телефон", "Сумма", "Оплачено", "Долг"],
      rows: state.workOrders.filter((item) => item.hasDebt).map((item) => [item.number, item.clientName, item.clientPhone, item.total, item.paid, item.balance])
    };
  }
  return {
    headers: ["Номер", "Дата", "Клиент", "Статус", "Работы", "Товары", "Скидка", "Прибыль", "Сумма", "Баланс"],
    rows: orders.map((order) => {
      const totals = calc.orderTotals(order, paymentsFor(order.id));
      return [order.number, formatDate(order.acceptedAt), order.clientName, order.status, totals.worksSum, totals.partsSum, totals.discountTotal, totals.profit, totals.total, totals.balance];
    })
  };
}

function renderReportTable() {
  const data = reportData();
  const totals = data.rows.length && state.reportKind === "registry"
    ? "<p>Документов: " + data.rows.length + "</p>"
    : "";
  return totals + '<div class="table-container"><table><thead><tr>' + data.headers.map((item) => "<th>" + escapeHtml(item) + "</th>").join("") + "</tr></thead><tbody>" +
    (data.rows.map((row) => "<tr>" + row.map((cell) => "<td>" + escapeHtml(cell) + "</td>").join("") + "</tr>").join("") || "<tr><td>Нет данных</td></tr>") +
    "</tbody></table></div>";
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
    field("Гарантийные обязательства по умолчанию", '<textarea id="settings-warranty" style="min-height:220px">' + escapeHtml(state.warranty.text || "") + "</textarea>") +
    '<div class="toolbar"><button class="btn" data-action="save-warranty-settings">Сохранить шаблон гарантии</button></div>'
  );
}

function collectOrderFromDom(order) {
  document.querySelectorAll("[data-order]").forEach((el) => {
    const key = el.dataset.order;
    order[key] = el.type === "checkbox" ? el.checked : el.value;
  });
  document.querySelectorAll("[data-car]").forEach((el) => {
    order.car = order.car || {};
    order.car[el.dataset.car] = el.value;
  });
  document.querySelectorAll("[data-line]").forEach((el) => {
    const kind = el.dataset.line;
    const index = Number(el.dataset.index);
    const key = el.dataset.key;
    const list = kind === "work" ? order.works : currentParts(order);
    if (!list[index]) return;
    list[index][key] = ["qty", "price", "discount"].includes(key) ? calc.num(el.value) : el.value;
    list[index].total = calc.lineTotal(list[index].qty, list[index].price, list[index].discount);
  });
  if (order.warrantyEnabled && order.warrantyStart && !order.warrantyEnd) {
    order.warrantyEnd = calc.addMonths(order.warrantyStart, state.warranty.months || 6);
  }
  refreshOrderMoney(order);
  return order;
}

async function persistOrder(order) {
  collectOrderFromDom(order);
  await saveDoc("workOrders", order.id, order);
  if (state.draftOrder && state.draftOrder.id === order.id) state.draftOrder = null;
  toast("Заказ-наряд сохранён");
}

function clientForm(client) {
  const item = client || { name: "", type: "Физ. лицо", phone: "", email: "", inn: "", discount: 0, balance: 0, cars: [{ make: "", model: "", plate: "", vin: "", year: "", color: "" }] };
  return (
    field("Наименование", '<input id="f-name" value="' + escapeHtml(item.name) + '">') +
    field("Тип", '<input id="f-type" value="' + escapeHtml(item.type || "") + '">') +
    field("Телефон", '<input id="f-phone" value="' + escapeHtml(item.phone || "") + '">') +
    field("Email", '<input id="f-email" value="' + escapeHtml(item.email || "") + '">') +
    field("ИНН", '<input id="f-inn" value="' + escapeHtml(item.inn || "") + '">') +
    field("Скидка", '<input id="f-discount" value="' + escapeHtml(item.discount || 0) + '">') +
    field("Автомобиль: марка", '<input id="f-make" value="' + escapeHtml((item.cars[0] && item.cars[0].make) || "") + '">') +
    field("Модель", '<input id="f-model" value="' + escapeHtml((item.cars[0] && item.cars[0].model) || "") + '">') +
    field("Госномер", '<input id="f-plate" value="' + escapeHtml((item.cars[0] && item.cars[0].plate) || "") + '">') +
    field("VIN", '<input id="f-vin" value="' + escapeHtml((item.cars[0] && item.cars[0].vin) || "") + '">') +
    '<div class="toolbar"><button class="btn" data-action="save-client" data-id="' + escapeHtml(item.id || "") + '">Сохранить</button></div>'
  );
}

async function saveClientFromModal(id) {
  const client = {
    name: $("f-name").value.trim(),
    type: $("f-type").value.trim() || "Физ. лицо",
    phone: $("f-phone").value.trim(),
    email: $("f-email").value.trim(),
    inn: $("f-inn").value.trim(),
    discount: calc.num($("f-discount").value),
    balance: 0,
    cars: [{
      make: $("f-make").value.trim(),
      model: $("f-model").value.trim(),
      plate: $("f-plate").value.trim(),
      vin: $("f-vin").value.trim(),
      year: "",
      color: ""
    }].filter((car) => car.make || car.model || car.plate || car.vin)
  };
  const docId = id || newId("client");
  await saveDoc("clients", docId, client);
  closeModal();
  toast("Клиент сохранён");
  return docId;
}

function bindRoot() {
  const root = $("page-root");
  root.addEventListener("input", (event) => {
    const filter = event.target.dataset.filter;
    if (!filter) return;
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    state.filters[filter] = value;
    if (filter === "clientsQuery") state.filters.clientsPage = 1;
    if (filter === "partsQuery") state.filters.partsPage = 1;
    render();
    const again = root.querySelector('[data-filter="' + filter + '"]');
    if (again && again.type !== "checkbox") {
      again.focus();
      if (again.setSelectionRange && again.value) again.setSelectionRange(again.value.length, again.value.length);
    }
  });
  root.addEventListener("change", (event) => {
    const filter = event.target.dataset.filter;
    if (!filter) return;
    state.filters[filter] = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    render();
  });
  root.addEventListener("click", async (event) => {
    const btn = event.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    try {
      if (action === "new-order") {
        const order = emptyOrder();
        state.draftOrder = order;
        state.selectedOrderId = order.id;
        state.orderTab = "info";
        state.page = "orders";
        render();
      } else if (action === "open-order") {
        state.page = "orders";
        state.selectedOrderId = btn.dataset.id;
        state.orderTab = "info";
        render();
      } else if (action === "close-order") {
        state.selectedOrderId = null;
        render();
      } else if (action === "order-tab") {
        const order = orderById(state.selectedOrderId);
        if (order) collectOrderFromDom(order);
        state.orderTab = btn.dataset.tab;
        render();
      } else if (action === "parts-tab") {
        const order = orderById(state.selectedOrderId);
        if (order) collectOrderFromDom(order);
        state.partsTab = btn.dataset.tab;
        render();
      } else if (action === "save-order") {
        await persistOrder(orderById(state.selectedOrderId));
      } else if (action === "quick-client") {
        openModal("Новый клиент", clientForm(null));
      } else if (action === "pick-car") {
        const order = orderById(state.selectedOrderId);
        const client = clientById(order.clientId);
        collectOrderFromDom(order);
        order.car = Object.assign({}, (client.cars || [])[Number(btn.dataset.index)] || {});
        render();
      } else if (action === "add-custom-work") {
        const order = orderById(state.selectedOrderId);
        collectOrderFromDom(order);
        order.works.push({ name: "", qty: 1, price: 0, discount: 0, total: 0, executorName: "" });
        render();
      } else if (action === "add-custom-part") {
        const order = orderById(state.selectedOrderId);
        collectOrderFromDom(order);
        order.parts.push({ name: "", sku: "", qty: 1, price: 0, discount: 0, total: 0, warehouse: "Основной", kind: state.partsTab === "parts" ? "stock" : state.partsTab });
        render();
      } else if (action === "remove-line") {
        const order = orderById(state.selectedOrderId);
        collectOrderFromDom(order);
        if (btn.dataset.kind === "work") order.works.splice(Number(btn.dataset.index), 1);
        else {
          const visible = currentParts(order);
          const target = visible[Number(btn.dataset.index)];
          order.parts = order.parts.filter((item) => item !== target);
        }
        render();
      } else if (action === "add-payment") {
        openModal("Добавить оплату", field("Сумма", '<input id="pay-amount" type="number" step="0.01">') + field("Дата", '<input id="pay-date" type="date" value="' + calc.toIsoDate(new Date()) + '">') + field("Способ", '<input id="pay-method" value="Касса">') + '<button class="btn" data-action="save-payment">Сохранить оплату</button>');
      } else if (action === "print-order") {
        const order = orderById(state.selectedOrderId);
        collectOrderFromDom(order);
        printOrder(btn.dataset.kind, order, { payments: paymentsFor(order.id), warrantyText: state.warranty.text, enterprises: enterprisesList() });
      } else if (action === "clients-page") {
        state.filters.clientsPage = Number(btn.dataset.page);
        render();
      } else if (action === "parts-page") {
        state.filters.partsPage = Number(btn.dataset.page);
        render();
      } else if (action === "open-client") {
        state.selectedClientId = btn.dataset.id;
        render();
      } else if (action === "close-client") {
        state.selectedClientId = null;
        render();
      } else if (action === "new-client" || action === "edit-client") {
        openModal(action === "new-client" ? "Новый клиент" : "Клиент", clientForm(clientById(btn.dataset.id)));
      } else if (action === "new-part" || action === "edit-part") {
        const part = state.partsCatalog.find((item) => item.id === btn.dataset.id) || {};
        openModal("Номенклатура", field("Наименование", '<input id="p-name" value="' + escapeHtml(part.name || "") + '">') + field("Оригинальный номер", '<input id="p-orig" value="' + escapeHtml(part.originalNumber || "") + '">') + field("Номер производителя", '<input id="p-man" value="' + escapeHtml(part.manufacturerNumber || "") + '">') + field("Штрихкод", '<input id="p-bar" value="' + escapeHtml(part.barcode || "") + '">') + field("Производитель", '<input id="p-maker" value="' + escapeHtml(part.manufacturer || "") + '">') + field("Группа", '<input id="p-group" value="' + escapeHtml(part.group || "") + '">') + field("Закупка", '<input id="p-buy" value="' + escapeHtml(part.purchasePrice || 0) + '">') + field("Продажа", '<input id="p-sale" value="' + escapeHtml(part.salePrice || 0) + '">') + field("Остаток", '<input id="p-stock" value="' + escapeHtml(part.stock || 0) + '">') + field("Мин. остаток", '<input id="p-min" value="' + escapeHtml(part.minStock || 0) + '">') + '<button class="btn" data-action="save-part" data-id="' + escapeHtml(part.id || "") + '">Сохранить</button>' + (part.id ? ' <button class="btn btn-danger" data-action="delete-part" data-id="' + escapeHtml(part.id) + '">Удалить</button>' : ""));
      } else if (action === "new-work" || action === "edit-work") {
        const item = state.worksCatalog.find((row) => row.id === btn.dataset.id) || {};
        openModal("Работа", field("Наименование", '<input id="w-name" value="' + escapeHtml(item.name || "") + '">') + field("Группа", '<input id="w-group" value="' + escapeHtml(item.group || "") + '">') + field("Цена", '<input id="w-price" value="' + escapeHtml(item.price || 0) + '">') + field("Нормочасы", '<input id="w-hours" value="' + escapeHtml(item.normHours || 0) + '">') + '<button class="btn" data-action="save-work" data-id="' + escapeHtml(item.id || "") + '">Сохранить</button>');
      } else if (action === "new-employee" || action === "edit-employee") {
        const item = state.employees.find((row) => row.id === btn.dataset.id) || {};
        openModal("Сотрудник", field("ФИО", '<input id="e-full" value="' + escapeHtml(item.fullName || "") + '">') + field("Краткое имя", '<input id="e-short" value="' + escapeHtml(item.shortName || "") + '">') + field("Должность", '<input id="e-pos" value="' + escapeHtml(item.position || "") + '">') + field("Отдел", '<input id="e-dep" value="' + escapeHtml(item.department || "") + '">') + field("Дата рождения", '<input id="e-birth" type="date" value="' + escapeHtml(item.birthDate || "") + '">') + field("Телефон", '<input id="e-phone" value="' + escapeHtml(item.phone || "") + '">') + field("Зарплата %", '<input id="e-sal" value="' + escapeHtml(item.salaryPercent || 0) + '">') + '<button class="btn" data-action="save-employee" data-id="' + escapeHtml(item.id || "") + '">Сохранить</button>');
      } else if (action === "calendar-view") {
        state.filters.calendarView = btn.dataset.view;
        render();
      } else if (action === "calendar-shift") {
        const step = state.filters.calendarView === "month" ? 30 : (state.filters.calendarView === "week" ? 7 : 1);
        state.filters.calendarDate = shiftDate(state.filters.calendarDate, Number(btn.dataset.days) * (step === 1 ? 1 : step));
        render();
      } else if (action === "calendar-day") {
        state.filters.calendarDate = btn.dataset.date;
        state.filters.calendarView = "day";
        render();
      } else if (action === "open-slot") {
        const existing = state.appointments.find((item) => item.date === btn.dataset.date && item.time === btn.dataset.time && item.postId === btn.dataset.post);
        openModal("Запись на ремонт", field("Клиент", '<input id="a-client" value="' + escapeHtml((existing && existing.clientName) || "") + '">') + field("Телефон", '<input id="a-phone" value="' + escapeHtml((existing && existing.phone) || "") + '">') + field("Автомобиль", '<input id="a-car" value="' + escapeHtml((existing && existing.carLabel) || "") + '">') + field("Комментарий", '<input id="a-comment" value="' + escapeHtml((existing && existing.comment) || "") + '">') + '<button class="btn" data-action="save-appointment" data-id="' + escapeHtml((existing && existing.id) || "") + '" data-date="' + btn.dataset.date + '" data-time="' + btn.dataset.time + '" data-post="' + escapeHtml(btn.dataset.post) + '">Сохранить</button>' + (existing ? ' <button class="btn" data-action="appointment-to-order" data-id="' + escapeHtml(existing.id) + '">Создать заказ-наряд</button>' : ""));
      } else if (action === "edit-posts") {
        openModal("Посты", (state.appSettings.posts || []).map((post) => "<p>" + escapeHtml(post.name) + "</p>").join("") + field("Новый пост", '<input id="post-name" placeholder="Пост 2 — Диагностика">') + '<button class="btn" data-action="save-post">Добавить пост</button>');
      } else if (action === "new-cash") {
        openModal(btn.dataset.kind === "rko" ? "РКО" : "ПКО", field("Сумма", '<input id="c-amount" type="number" step="0.01">') + field("Дата", '<input id="c-date" type="date" value="' + calc.toIsoDate(new Date()) + '">') + field("Комментарий", '<input id="c-comment">') + '<button class="btn" data-action="save-cash" data-kind="' + btn.dataset.kind + '">Сохранить</button>');
      } else if (action === "report-kind") {
        state.reportKind = btn.dataset.kind;
        render();
      } else if (action === "export-report") {
        const data = reportData();
        if (btn.dataset.format === "excel") downloadExcel(state.reportKind + ".xls", data.headers, data.rows);
        else downloadCsv(state.reportKind + ".csv", data.headers, data.rows);
      } else if (action === "save-warranty-settings") {
        const text = $("settings-warranty").value;
        await saveDoc("settings", "warranty", { text, months: 6, rubberMonths: 2 });
        toast("Шаблон гарантии сохранён");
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
        if (!hasRealEmail && !hasPhone) {
          if (!email) {
            setMsg("Укажите email, чтобы входить по почте и паролю.", false);
            return;
          }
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
    const btn = event.target.closest("#modal-root [data-action]");
    if (!btn) return;
    try {
      if (btn.dataset.action === "save-client") {
        const id = await saveClientFromModal(btn.dataset.id);
        const order = orderById(state.selectedOrderId);
        if (order && state.page === "orders") {
          const client = clientById(id) || { id, name: $("f-name") && $("f-name").value, phone: "" };
          order.clientId = id;
          order.clientName = client.name || order.clientName;
          order.clientPhone = client.phone || order.clientPhone;
        }
      } else if (btn.dataset.action === "save-part") {
        const id = btn.dataset.id || newId("part");
        await saveDoc("partsCatalog", id, {
          name: $("p-name").value.trim(),
          originalNumber: $("p-orig").value.trim(),
          manufacturerNumber: $("p-man").value.trim(),
          barcode: $("p-bar").value.trim(),
          sku: $("p-orig").value.trim() || $("p-man").value.trim(),
          manufacturer: $("p-maker").value.trim(),
          group: $("p-group").value.trim(),
          purchasePrice: calc.num($("p-buy").value),
          salePrice: calc.num($("p-sale").value),
          stock: calc.num($("p-stock").value),
          minStock: calc.num($("p-min").value),
          receipts: 0,
          issues: 0
        });
        closeModal();
      } else if (btn.dataset.action === "delete-part") {
        await removeDoc("partsCatalog", btn.dataset.id);
        closeModal();
      } else if (btn.dataset.action === "save-work") {
        await saveDoc("worksCatalog", btn.dataset.id || newId("work"), {
          name: $("w-name").value.trim(),
          group: $("w-group").value.trim(),
          price: calc.num($("w-price").value),
          normHours: calc.num($("w-hours").value)
        });
        closeModal();
      } else if (btn.dataset.action === "save-employee") {
        await saveDoc("employees", btn.dataset.id || newId("emp"), {
          fullName: $("e-full").value.trim(),
          shortName: $("e-short").value.trim(),
          position: $("e-pos").value.trim(),
          department: $("e-dep").value.trim(),
          birthDate: $("e-birth").value,
          phone: $("e-phone").value.trim(),
          salaryPercent: calc.num($("e-sal").value)
        });
        closeModal();
      } else if (btn.dataset.action === "save-payment") {
        const order = orderById(state.selectedOrderId);
        const amount = calc.num($("pay-amount").value);
        await saveDoc("payments", newId("pay"), {
          workOrderId: order.id,
          workOrderNumber: order.number,
          clientName: order.clientName,
          date: $("pay-date").value,
          amount,
          type: "income",
          kind: "pko",
          method: $("pay-method").value,
          comment: "Оплата " + order.number
        });
        closeModal();
        toast("Оплата добавлена");
      } else if (btn.dataset.action === "save-appointment") {
        await saveDoc("appointments", btn.dataset.id || newId("app"), {
          date: btn.dataset.date,
          time: btn.dataset.time,
          postId: btn.dataset.post,
          clientName: $("a-client").value.trim(),
          phone: $("a-phone").value.trim(),
          carLabel: $("a-car").value.trim(),
          comment: $("a-comment").value.trim()
        });
        closeModal();
      } else if (btn.dataset.action === "appointment-to-order") {
        const appointment = state.appointments.find((item) => item.id === btn.dataset.id);
        const order = emptyOrder();
        order.clientName = appointment.clientName;
        order.clientPhone = appointment.phone;
        order.car.model = appointment.carLabel;
        order.reason = appointment.comment || "Запись на ремонт";
        order.acceptedAt = appointment.date;
        await saveDoc("workOrders", order.id, order);
        closeModal();
        state.page = "orders";
        state.selectedOrderId = order.id;
        render();
      } else if (btn.dataset.action === "save-post") {
        const posts = (state.appSettings.posts || []).concat([{ id: newId("post"), name: $("post-name").value.trim() }]);
        await saveDoc("settings", "app", Object.assign({}, state.appSettings, { posts }));
        closeModal();
      } else if (btn.dataset.action === "save-cash") {
        await saveDoc("payments", newId("pay"), {
          date: $("c-date").value,
          amount: calc.num($("c-amount").value),
          type: btn.dataset.kind === "rko" ? "expense" : "income",
          kind: btn.dataset.kind,
          method: "Касса",
          comment: $("c-comment").value.trim()
        });
        closeModal();
      }
    } catch (error) {
      console.error(error);
      toast(error.message || "Ошибка сохранения", "bad");
    }
  });

  root.addEventListener("change", (event) => {
    if (event.target.id === "work-picker" || event.target.id === "part-picker" || event.target.id === "client-picker") return;
  });
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    if (event.target.id === "client-picker") {
      const query = event.target.value;
      const found = state.clients.find((client) => matchesQuery([client.name, client.phone].join(" "), query));
      const order = orderById(state.selectedOrderId);
      if (found && order) {
        collectOrderFromDom(order);
        order.clientId = found.id;
        order.clientName = found.name;
        order.clientPhone = found.phone;
        if (found.cars && found.cars[0]) order.car = Object.assign({}, found.cars[0]);
        render();
      }
    }
    if (event.target.id === "work-picker") {
      const found = state.worksCatalog.find((item) => matchesQuery(item.name, event.target.value));
      const order = orderById(state.selectedOrderId);
      if (found && order) {
        collectOrderFromDom(order);
        order.works.push({ name: found.name, qty: 1, price: found.price, discount: 0, total: found.price, executorName: "", normHours: found.normHours });
        render();
      }
    }
    if (event.target.id === "part-picker") {
      const found = state.partsCatalog.find((item) => matchesQuery([item.name, item.sku, item.originalNumber, item.manufacturerNumber, item.barcode, item.manufacturer].join(" "), event.target.value));
      const order = orderById(state.selectedOrderId);
      if (found && order) {
        collectOrderFromDom(order);
        order.parts.push({ name: found.name, sku: found.sku || found.originalNumber, qty: 1, price: found.salePrice, discount: 0, total: found.salePrice, warehouse: found.warehouse || "Основной", kind: state.partsTab, purchasePrice: found.purchasePrice });
        render();
      }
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
      if (doc) state.warranty = doc;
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
  const root = $("app-main");
  if (root) root.innerHTML = "";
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
  bindRoot();
}

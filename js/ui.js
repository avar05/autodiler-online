export function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatMoney(value) {
  const num = Number(value) || 0;
  return num.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₽";
}

export function formatDate(value) {
  if (!value) return "—";
  const calc = window.AmoCalc;
  const iso = calc ? calc.toIsoDate(value) : String(value).slice(0, 10);
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return d + "." + m + "." + y;
}

export function toast(message, kind) {
  let box = document.getElementById("toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "toast";
    document.body.appendChild(box);
  }
  box.textContent = message;
  box.className = "toast show " + (kind || "ok");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { box.className = "toast"; }, 3200);
}

export function carLabel(car) {
  if (!car) return "—";
  return [car.make, car.model, car.plate, car.vin].filter(Boolean).join(" ") || "—";
}

export function matchesQuery(haystack, query) {
  if (!query) return true;
  return String(haystack || "").toLowerCase().includes(String(query).trim().toLowerCase());
}

export function paginate(rows, page, pageSize) {
  const size = pageSize || 50;
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page || 1), pages);
  const start = (current - 1) * size;
  return {
    rows: rows.slice(start, start + size),
    page: current,
    pages,
    total,
    pageSize: size
  };
}

export function pagerHtml(info, action) {
  return (
    '<div class="pager">' +
      '<span>' + info.total + ' записей</span>' +
      '<button type="button" class="btn btn-secondary" data-action="' + action + '" data-page="' + (info.page - 1) + '" ' + (info.page <= 1 ? "disabled" : "") + '>Назад</button>' +
      '<span>' + info.page + " / " + info.pages + "</span>" +
      '<button type="button" class="btn btn-secondary" data-action="' + action + '" data-page="' + (info.page + 1) + '" ' + (info.page >= info.pages ? "disabled" : "") + '>Вперёд</button>' +
    "</div>"
  );
}

export function downloadCsv(filename, headers, rows) {
  const escape = (value) => {
    const text = String(value == null ? "" : value).replace(/"/g, '""');
    return '"' + text + '"';
  };
  const lines = [headers.map(escape).join(";")].concat(rows.map((row) => row.map(escape).join(";")));
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.replace(/\.xlsx$/i, ".csv");
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadExcel(filename, headers, rows) {
  const html = [
    "<html><head><meta charset='UTF-8'></head><body><table>",
    "<tr>" + headers.map((item) => "<th>" + escapeHtml(item) + "</th>").join("") + "</tr>",
    rows.map((row) => "<tr>" + row.map((item) => "<td>" + escapeHtml(item) + "</td>").join("") + "</tr>").join(""),
    "</table></body></html>"
  ].join("");
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.replace(/\.csv$/i, ".xls");
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function statusClass(status) {
  const map = {
    "Черновик": "status-draft",
    "Калькуляция": "status-calc",
    "Новый": "status-new",
    "В работе": "status-work",
    "Ожидание запчастей": "status-wait",
    "Готов": "status-ready",
    "Выполнен": "status-done",
    "Выдан": "status-issued",
    "Проведен": "status-done",
    "Проведён": "status-done",
    "Закрыт": "status-done",
    "Отменен": "status-cancel",
    "Отменён": "status-cancel",
    "Активна": "status-done",
    "Истекает скоро": "status-work",
    "Истекла": "status-cancel"
  };
  return map[status] || "status-draft";
}

export function openModal(title, bodyHtml, wide) {
  closeModal();
  const wrap = document.createElement("div");
  wrap.id = "modal-root";
  wrap.className = "modal-root";
  wrap.innerHTML =
    '<div class="modal ' + (wide ? "modal-wide" : "") + '">' +
      '<div class="modal-head"><strong>' + escapeHtml(title) + '</strong><button type="button" class="icon-btn" data-close-modal>✕</button></div>' +
      '<div class="modal-body">' + bodyHtml + "</div>" +
    "</div>";
  document.body.appendChild(wrap);
  wrap.addEventListener("click", (event) => {
    if (event.target === wrap || event.target.closest("[data-close-modal]")) closeModal();
  });
  return wrap;
}

export function closeModal() {
  const wrap = document.getElementById("modal-root");
  if (wrap) wrap.remove();
}

export function field(label, inputHtml) {
  return '<label class="field"><span>' + escapeHtml(label) + "</span>" + inputHtml + "</label>";
}

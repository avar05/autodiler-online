// Универсальный выпадающий список с поиском (Combobox)
// Не использует нативный <datalist> (который не открывается по клику в Safari / Яндекс Браузере).
// Рендерится в document.body с position: fixed, чтобы не обрезаться внутри модалок, таблиц и карточек.

let activePopup = null;
let activeInput = null;
let activeHandlers = null;

function ensurePopup() {
  if (activePopup && document.body.contains(activePopup)) return activePopup;
  const el = document.createElement("div");
  el.className = "cb-dropdown";
  el.setAttribute("role", "listbox");
  el.style.display = "none";
  document.body.appendChild(el);
  activePopup = el;
  return el;
}

export function closeCombobox() {
  if (activePopup) {
    activePopup.style.display = "none";
    activePopup.innerHTML = "";
  }
  activeInput = null;
  activeHandlers = null;
}

function positionPopup(input, popup) {
  const rect = input.getBoundingClientRect();
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const width = Math.max(rect.width, 220);
  const left = Math.max(8, Math.min(rect.left, vw - width - 8));
  const spaceBelow = vh - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
  const maxHeight = Math.max(120, Math.min(280, openUp ? spaceAbove : spaceBelow));

  popup.style.width = Math.min(width, vw - 16) + "px";
  popup.style.left = left + "px";
  popup.style.maxHeight = maxHeight + "px";
  if (openUp) {
    popup.style.top = "auto";
    popup.style.bottom = (vh - rect.top + 4) + "px";
  } else {
    popup.style.bottom = "auto";
    popup.style.top = (rect.bottom + 4) + "px";
  }
}

function escapeHtml(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function filterItems(items, query, showAllOnExact) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return items;
  if (showAllOnExact && items.some((it) => String(it.label || "").toLowerCase() === q || String(it.value || "").toLowerCase() === q)) {
    return items;
  }
  const tokens = q.split(/s+/).filter(Boolean);
  return items.filter((item) => {
    const hay = [item.label, item.value, item.meta, item.search].filter(Boolean).join(" ").toLowerCase();
    return tokens.every((tok) => hay.includes(tok));
  });
}

/**
 * Привязывает выпадающий список с поиском к <input>.
 * @param {HTMLInputElement} input
 * @param {Object} config
 * @param {() => Array<{value:string, label:string, meta?:string, group?:string, search?:string, data?:any}>} config.getOptions
 * @param {(item: any) => void} [config.onSelect]
 * @param {boolean} [config.clearOnSelect=false]
 * @param {boolean} [config.showAllOnExact=true]
 * @param {number} [config.maxItems=80]
 * @param {string} [config.emptyText="Ничего не найдено"]
 */
export function attachCombobox(input, config) {
  if (!input || input.dataset.cbBound === "1") return;
  input.dataset.cbBound = "1";
  input.setAttribute("autocomplete", "off");
  input.classList.add("cb-input");

  let highlighted = -1;
  let currentFiltered = [];

  const renderList = (showAllOnExact) => {
    const popup = ensurePopup();
    const raw = (config.getOptions && config.getOptions()) || [];
    const maxItems = config.maxItems || 80;
    const matched = filterItems(raw, input.value, showAllOnExact);
    currentFiltered = matched.slice(0, maxItems);
    highlighted = currentFiltered.length ? 0 : -1;

    if (!currentFiltered.length) {
      popup.innerHTML = '<div class="cb-empty">' + escapeHtml(config.emptyText || "Ничего не найдено") + "</div>";
    } else {
      let lastGroup = "";
      const parts = [];
      currentFiltered.forEach((item, idx) => {
        if (item.group && item.group !== lastGroup) {
          lastGroup = item.group;
          parts.push('<div class="cb-group">' + escapeHtml(item.group) + "</div>");
        }
        parts.push(
          '<div class="cb-item' + (idx === highlighted ? " active" : "") + '" role="option" data-cb-idx="' + idx + '">' +
            '<span class="cb-label">' + escapeHtml(item.label) + "</span>" +
            (item.meta ? '<span class="cb-meta">' + escapeHtml(item.meta) + "</span>" : "") +
          "</div>"
        );
      });
      if (matched.length > maxItems) {
        parts.push('<div class="cb-more">Показано ' + maxItems + " из " + matched.length + " — уточните поиск</div>");
      }
      popup.innerHTML = parts.join("");
    }

    popup.style.display = "block";
    positionPopup(input, popup);
    activeInput = input;
    activeHandlers = { selectIndex, reposition: () => positionPopup(input, popup) };
  };

  const selectIndex = (idx) => {
    const item = currentFiltered[idx];
    if (!item) return;
    if (config.clearOnSelect) {
      input.value = "";
    } else {
      input.value = item.value;
    }
    closeCombobox();
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    if (config.onSelect) config.onSelect(item);
  };

  const updateHighlight = (next) => {
    if (!currentFiltered.length || !activePopup) return;
    highlighted = (next + currentFiltered.length) % currentFiltered.length;
    const nodes = activePopup.querySelectorAll(".cb-item");
    nodes.forEach((node) => {
      const active = Number(node.dataset.cbIdx) === highlighted;
      node.classList.toggle("active", active);
      if (active && node.scrollIntoView) {
        node.scrollIntoView({ block: "nearest" });
      }
    });
  };

  input.addEventListener("focus", () => {
    renderList(config.showAllOnExact !== false);
  });

  input.addEventListener("click", () => {
    renderList(config.showAllOnExact !== false);
  });

  input.addEventListener("input", () => {
    if (document.activeElement === input) {
      renderList(false);
    }
  });

  input.addEventListener("keydown", (event) => {
    if (activeInput !== input) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        renderList(config.showAllOnExact !== false);
      }
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      updateHighlight(highlighted + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      updateHighlight(highlighted - 1);
    } else if (event.key === "Enter") {
      if (highlighted >= 0 && currentFiltered[highlighted]) {
        event.preventDefault();
        event.stopPropagation();
        selectIndex(highlighted);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeCombobox();
    } else if (event.key === "Tab") {
      closeCombobox();
    }
  });
}

let globalBound = false;
export function initComboboxGlobals() {
  if (globalBound) return;
  globalBound = true;

  document.addEventListener("mousedown", (event) => {
    if (!activePopup || activePopup.style.display === "none") return;
    const itemEl = event.target.closest(".cb-item");
    if (itemEl && activePopup.contains(itemEl) && activeHandlers) {
      event.preventDefault();
      activeHandlers.selectIndex(Number(itemEl.dataset.cbIdx));
      return;
    }
    if (activePopup.contains(event.target) || event.target === activeInput) return;
    closeCombobox();
  });

  window.addEventListener("resize", () => {
    if (activeInput && activeHandlers && activePopup && activePopup.style.display !== "none") {
      activeHandlers.reposition();
    }
  });

  window.addEventListener("scroll", () => {
    if (activeInput && activeHandlers && activePopup && activePopup.style.display !== "none") {
      if (!document.body.contains(activeInput)) {
        closeCombobox();
      } else {
        activeHandlers.reposition();
      }
    }
  }, true);
}

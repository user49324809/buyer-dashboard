const currency = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0
});

const scenarioCopy = {
  matching: {
    step: 1,
    overline: "ТЕКУЩИЙ ЭТАП · 2 ИЗ 4",
    title: "Подбор почти завершён",
    pill: "В работе",
    message: "Подобрали 9 из 10 позиций. По одной позиции уточняем доступность у поставщика — итоговая сумма может измениться.",
    next: "Получим ответ по последней позиции и обновим предложение. От вас сейчас ничего не требуется.",
    caption: "Подбор товаров",
    payment: "Не оплачено",
    paymentFoot: "Ждём окончательный расчёт"
  },
  invoice: {
    step: 2,
    overline: "ДЕМОНСТРАЦИЯ · 3 ИЗ 4",
    title: "Предварительный счёт готов",
    pill: "Можно скачать",
    message: "Подготовили учебный счёт по 9 оценённым позициям. Одно предложение ещё уточняется, поэтому сумма пока предварительная.",
    next: "Дождитесь итогового расчёта. Учебный PDF можно скачать для просмотра, оплачивать его не нужно.",
    caption: "Счёт подготовлен",
    payment: "Не оплачено",
    paymentFoot: "Оплата не выполняется в прототипе"
  },
  shipping: {
    step: 3,
    overline: "ДЕМОНСТРАЦИЯ · 4 ИЗ 4",
    title: "Пример: передано в отгрузку",
    pill: "Демо-статус",
    message: "Это пример финального состояния: после согласования заказа и поступления оплаты компания передаёт товары в отгрузку.",
    next: "Ожидайте уведомление с датой доставки и документами отгрузки.",
    caption: "Отгрузка",
    payment: "Оплачено · демо",
    paymentFoot: "Только демонстрационное состояние"
  }
};

let order = null;
let activeFilter = "all";
let activeScenario = "matching";
let searchQuery = "";
let toastTimer = null;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[character]);
}

function money(kopecks) {
  return kopecks == null ? "—" : currency.format(kopecks / 100);
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2400);
}

function filteredItems() {
  const needle = searchQuery.trim().toLocaleLowerCase("ru-RU");
  return order.items.filter((item) => {
    const filterMatches = activeFilter === "all" || item.status === activeFilter;
    const searchable = [item.clientName, item.supplierName, item.supplierSku].filter(Boolean).join(" ").toLocaleLowerCase("ru-RU");
    return filterMatches && (!needle || searchable.includes(needle));
  });
}

function renderRows() {
  const rows = filteredItems();
  const tbody = document.querySelector("#items-body");
  tbody.innerHTML = rows.map((item) => {
    const matched = item.status === "matched";
    const supplier = matched
      ? `<span class="supplier-copy">Подобрано: ${escapeHTML(item.supplierName)}</span><span class="supplier-sku">Артикул ${escapeHTML(item.supplierSku)}</span>`
      : `<span class="supplier-pending"><span class="pending-ring" aria-hidden="true"></span>Поставщик уточняется</span><span class="supplier-sku pending-subcopy">Ожидаем подбор по вашей позиции</span>`;
    const eta = item.shippingEta ? escapeHTML(item.shippingEta) : "После подбора";
    return `<tr class="${matched ? "" : "pending-row"}">
      <td class="item-cell" data-label="Позиция"><div class="item-client">${escapeHTML(item.clientName)}</div><div class="supplier-match">${supplier}</div></td>
      <td class="quantity-cell" data-label="Количество"><span class="quantity-value">${item.quantity} ${escapeHTML(item.unit)}</span></td>
      <td class="price-cell" data-label="Цена">${money(item.unitPriceKopecks)}</td>
      <td class="sum-cell" data-label="Сумма">${money(item.lineTotalKopecks)}</td>
      <td class="eta-cell" data-label="Отгрузка">${eta}</td>
    </tr>`;
  }).join("");
  document.querySelector("#visible-count").textContent = `Показано ${rows.length} из ${order.items.length} позиций`;
  document.querySelector("#items-title-count").textContent = String(rows.length);
  if (!rows.length) {
    tbody.innerHTML = `<tr><td class="empty-state" colspan="5"><span class="empty-icon" aria-hidden="true">⌕</span><strong>Ничего не найдено</strong><span>Попробуйте изменить запрос или фильтр.</span></td></tr>`;
  }
}

function renderProgress() {
  const state = scenarioCopy[activeScenario];
  const steps = ["Заявка", "Подбор", "Счёт", "Отгрузка"];
  document.querySelector("#progress-track").innerHTML = steps.map((label, index) => {
    const complete = index < state.step;
    const current = index === state.step;
    const className = complete ? "complete" : current ? "current" : "upcoming";
    const marker = complete ? "✓" : String(index + 1).padStart(2, "0");
    return `<div class="progress-step ${className}" role="listitem" aria-current="${current ? "step" : "false"}">
      <span class="step-marker">${marker}</span><span class="step-label">${label}</span>
    </div>${index < steps.length - 1 ? `<span class="progress-connector ${index < state.step ? "filled" : ""}" aria-hidden="true"></span>` : ""}`;
  }).join("");
}

function renderScenario() {
  const state = scenarioCopy[activeScenario];
  document.querySelector("#status-overline").textContent = state.overline;
  document.querySelector("#status-title").textContent = state.title;
  document.querySelector("#status-message").textContent = state.message;
  document.querySelector("#status-pill").innerHTML = `<span></span>${escapeHTML(state.pill)}`;
  document.querySelector("#status-next").innerHTML = `<span class="next-arrow" aria-hidden="true">↗</span><span><strong>Что дальше</strong> ${escapeHTML(state.next)}</span>`;
  document.querySelector("#progress-caption-value").textContent = state.caption;
  document.querySelector("#payment-value").textContent = state.payment;
  document.querySelector("#payment-foot").textContent = state.paymentFoot;
  document.querySelector("#scenario-demo-note").hidden = activeScenario === "matching";
  document.querySelectorAll(".scenario-button").forEach((button) => {
    const selected = button.dataset.scenario === activeScenario;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.querySelector("#status-pill").classList.toggle("pill-ready", activeScenario === "invoice");
  document.querySelector("#status-pill").classList.toggle("pill-shipping", activeScenario === "shipping");
  document.querySelector("#payment-value").classList.toggle("paid-demo", activeScenario === "shipping");
  renderProgress();
}

function renderSummary() {
  const matched = order.items.filter((item) => item.status === "matched").length;
  const pending = order.items.length - matched;
  document.querySelector("#page-title").textContent = `Заявка № ${order.number}`;
  document.querySelector("#matched-count").textContent = String(matched);
  document.querySelector("#matched-foot").textContent = pending ? `Ещё ${pending} позиция ожидает подбора` : "Все позиции подобраны";
  document.querySelector("#mini-progress-fill").style.width = `${(matched / order.items.length) * 100}%`;
  document.querySelector("#estimate-total").textContent = money(order.totalKopecks);
  document.querySelector("#invoice-total").textContent = money(order.totalKopecks);
  document.querySelector("#invoice-number").textContent = order.invoice.number;
  document.querySelector("#payer-name").textContent = order.payer.name;
  document.querySelector("#payer-inn").textContent = order.payer.inn;
  document.querySelector("#payer-kpp").textContent = order.payer.kpp;
  document.querySelector("#payer-address").textContent = order.payer.address;
  document.querySelector("#payer-email").textContent = order.payer.email;
  document.querySelector("#invoice-download").href = order.invoice.url;
  document.querySelector("#filter-all-count").textContent = String(order.items.length);
  document.querySelector("#filter-matched-count").textContent = String(matched);
  document.querySelector("#filter-pending-count").textContent = String(pending);
  renderRows();
  renderScenario();
}

function bindControls() {
  document.querySelectorAll(".scenario-button").forEach((button) => {
    button.addEventListener("click", () => {
      activeScenario = button.dataset.scenario;
      renderScenario();
    });
  });

  document.querySelectorAll(".filter-button").forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      document.querySelectorAll(".filter-button").forEach((filterButton) => {
        const selected = filterButton === button;
        filterButton.classList.toggle("active", selected);
        filterButton.setAttribute("aria-pressed", String(selected));
      });
      renderRows();
    });
  });

  document.querySelector("#item-search").addEventListener("input", (event) => {
    searchQuery = event.target.value;
    renderRows();
  });

  document.querySelector("#copy-order").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(order.number);
      showToast(`Номер заявки ${order.number} скопирован`);
    } catch (error) {
      showToast(`Номер заявки: ${order.number}`);
    }
  });

  document.querySelector("#mobile-menu").addEventListener("click", (event) => {
    const button = event.currentTarget;
    const expanded = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!expanded));
    button.setAttribute("aria-label", expanded ? "Открыть меню" : "Закрыть меню");
    document.body.classList.toggle("menu-open", !expanded);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      event.preventDefault();
      document.querySelector("#item-search").focus();
    }
    if (event.key === "Escape") {
      document.body.classList.remove("menu-open");
      document.querySelector("#mobile-menu").setAttribute("aria-expanded", "false");
    }
  });
}

async function init() {
  try {
    const response = await fetch("./data/order.json");
    if (!response.ok) throw new Error("Не удалось загрузить учебную заявку");
    order = await response.json();
    renderSummary();
    bindControls();
  } catch (error) {
    document.querySelector("#items-body").innerHTML = `<tr><td colspan="5" class="empty-state"><strong>Не удалось загрузить заявку</strong><span>Запустите проект через локальный веб-сервер, а не как файл.</span></td></tr>`;
    showToast("Не удалось открыть учебные данные");
  }
}

init();

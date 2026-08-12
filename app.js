/* ============================================================
   S.E.T. — App Logic (vanilla JS, no build step)
   ============================================================ */

/* ---------------------------------------------------------
   SUPABASE SETUP (fill in when the backend is ready)
   ---------------------------------------------------------
   const SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
   const SUPABASE_ANON_KEY = "YOUR_ANON_KEY";
   const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

   Expected tables:
   - expenses (id, item_name, amount, category, date, created_at)
   - settings  (id, daily_budget)

   Until Supabase is connected, the app runs on the in-memory
   mock data below so the UI is fully testable on its own.
   Every place a real Supabase call belongs is marked TODO.
--------------------------------------------------------- */

const CATEGORIES = ["Food", "Academics", "Transport", "Wants"];
const CATEGORY_COLORS = {
  Food: "#4ade80",
  Academics: "#a3e635",
  Transport: "#2dd4bf",
  Wants: "#94a3b8",
};
const CATEGORY_ICONS = {
  Food: "restaurant",
  Academics: "school",
  Transport: "directions_car",
  Wants: "shopping_bag",
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/* ---------------- State ---------------- */
let state = {
  dailyBudget: 500,
  expenses: [
    // { id, item_name, amount, category, date }
    { id: 1, item_name: "Starbucks", amount: 180, category: "Food", date: todayISO() },
    { id: 2, item_name: "Jeepney Fare", amount: 15, category: "Transport", date: todayISO() },
  ],
  selectedCategory: null,
};
let nextId = 3;
let categoryChart = null;

/* ---------------- Data Access Layer ----------------
   Swap these for real Supabase calls once configured.
   Keeping them as separate async functions now means the
   render logic below never has to change. */

async function fetchExpenses() {
  // TODO (Supabase): const { data, error } = await supabase.from('expenses').select('*').order('date', { ascending: false });
  return state.expenses;
}

async function fetchBudget() {
  // TODO (Supabase): const { data } = await supabase.from('settings').select('daily_budget').single();
  return state.dailyBudget;
}

async function saveBudget(amount) {
  // TODO (Supabase): await supabase.from('settings').update({ daily_budget: amount }).eq('id', 1);
  state.dailyBudget = amount;
}

async function addExpense(expense) {
  // TODO (Supabase): const { data, error } = await supabase.from('expenses').insert(expense).select();
  state.expenses.unshift({ id: nextId++, ...expense });
}

async function deleteExpense(id) {
  // TODO (Supabase): await supabase.from('expenses').delete().eq('id', id);
  state.expenses = state.expenses.filter((e) => e.id !== id);
}

/* ---------------- Helpers ---------------- */

function formatPeso(amount) {
  return "₱" + Number(amount).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function todaysExpenses(expenses) {
  const today = todayISO();
  return expenses.filter((e) => e.date === today);
}

function formatRelativeDate(dateStr) {
  const today = todayISO();
  if (dateStr === today) return "Today";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

/* ---------------- Render: Budget + Alert + Stats ---------------- */

async function renderBudgetSection() {
  const budget = await fetchBudget();
  const expenses = await fetchExpenses();
  const todayList = todaysExpenses(expenses);
  const spentToday = todayList.reduce((sum, e) => sum + Number(e.amount), 0);
  const remaining = budget - spentToday;
  const percent = budget > 0 ? Math.round((spentToday / budget) * 100) : 0;
  const isOver = spentToday > budget;

  document.getElementById("budget-amount-value").textContent = Number(budget).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Progress bar
  const fill = document.getElementById("budget-progress-fill");
  fill.style.width = Math.min(percent, 100) + "%";
  fill.classList.toggle("over-budget", isOver);
  document.getElementById("budget-progress-percent").textContent = `${percent}% used`;
  document.getElementById("budget-progress-note").textContent = isOver
    ? `Over by ${formatPeso(spentToday - budget)}`
    : `${formatPeso(Math.max(remaining, 0))} left`;

  // Alert banner
  const banner = document.getElementById("alert-banner");
  banner.classList.toggle("hidden", !isOver);
  document.getElementById("alert-percent").textContent = percent;

  // Stat cards
  document.getElementById("stat-spending").textContent = formatPeso(spentToday);
  const remainingEl = document.getElementById("stat-remaining");
  remainingEl.textContent = formatPeso(remaining);
  remainingEl.classList.toggle("negative", remaining < 0);
  document.getElementById("stat-count").textContent = todayList.length;
}

/* ---------------- Render: Category Chart ---------------- */

async function renderCategoryChart() {
  const expenses = await fetchExpenses();
  const totals = {};
  CATEGORIES.forEach((c) => (totals[c] = 0));
  expenses.forEach((e) => {
    totals[e.category] = (totals[e.category] || 0) + Number(e.amount);
  });
  const total = Object.values(totals).reduce((a, b) => a + b, 0);

  document.getElementById("chart-total").textContent = "₱" + Math.round(total).toLocaleString("en-PH");

  const labels = CATEGORIES.filter((c) => totals[c] > 0);
  const data = labels.map((c) => totals[c]);
  const colors = labels.map((c) => CATEGORY_COLORS[c]);

  const ctx = document.getElementById("category-chart").getContext("2d");
  const chartData = labels.length
    ? { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0 }] }
    : { labels: ["No data"], datasets: [{ data: [1], backgroundColor: ["#1f2220"], borderWidth: 0 }] };

  if (categoryChart) {
    categoryChart.data = chartData;
    categoryChart.update();
  } else {
    categoryChart = new Chart(ctx, {
      type: "doughnut",
      data: chartData,
      options: {
        cutout: "72%",
        plugins: { legend: { display: false }, tooltip: { enabled: labels.length > 0 } },
      },
    });
  }

  // Legend
  const legendEl = document.getElementById("category-legend");
  legendEl.innerHTML = "";
  CATEGORIES.forEach((c) => {
    if (totals[c] <= 0) return;
    const pct = total > 0 ? Math.round((totals[c] / total) * 100) : 0;
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="legend-left">
        <span class="legend-dot" style="background-color:${CATEGORY_COLORS[c]}"></span>
        ${c}
      </span>
      <span>
        <span style="color: var(--color-text-muted); margin-right: 10px;">${pct}%</span>
        <span class="legend-amount">${formatPeso(totals[c])}</span>
      </span>
    `;
    legendEl.appendChild(li);
  });
}

/* ---------------- Render: Transaction List ---------------- */

async function renderTransactionList() {
  const expenses = await fetchExpenses();
  const listEl = document.getElementById("transaction-list");
  const emptyEl = document.getElementById("transactions-empty");
  const recent = [...expenses]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 20);

  listEl.innerHTML = "";
  emptyEl.classList.toggle("hidden", recent.length > 0);

  recent.forEach((e) => {
    const li = document.createElement("li");
    li.className = "transaction-item";
    li.innerHTML = `
      <div class="tx-left">
        <div class="tx-icon bg-cat-${e.category}">
          <span class="material-symbols-outlined cat-${e.category}">${CATEGORY_ICONS[e.category]}</span>
        </div>
        <div class="tx-info">
          <span class="tx-name">${e.item_name}</span>
          <span class="tx-meta">${formatRelativeDate(e.date)} · ${e.category}</span>
        </div>
      </div>
      <div style="display:flex; align-items:center;">
        <span class="tx-amount">-${formatPeso(e.amount)}</span>
        <button class="tx-delete" aria-label="Delete transaction" data-id="${e.id}">
          <span class="material-symbols-outlined">delete</span>
        </button>
      </div>
    `;
    listEl.appendChild(li);
  });

  listEl.querySelectorAll(".tx-delete").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await deleteExpense(Number(btn.dataset.id));
      await renderAll();
    });
  });
}

/* ---------------- Render: Profile ---------------- */

async function renderProfile() {
  const budget = await fetchBudget();
  const expenses = await fetchExpenses();

  document.getElementById("profile-budget-readout").textContent = `${formatPeso(budget)} / day`;

  // This month
  const now = new Date();
  const monthPrefix = now.toISOString().slice(0, 7); // "YYYY-MM"
  const monthExpenses = expenses.filter((e) => e.date.startsWith(monthPrefix));
  const monthTotal = monthExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
  document.getElementById("summary-month-total").textContent = formatPeso(monthTotal);

  // Average daily spend (across days that actually have an expense)
  const spendByDay = {};
  expenses.forEach((e) => {
    spendByDay[e.date] = (spendByDay[e.date] || 0) + Number(e.amount);
  });
  const daysWithSpend = Object.keys(spendByDay);
  const avgDaily = daysWithSpend.length
    ? daysWithSpend.reduce((sum, d) => sum + spendByDay[d], 0) / daysWithSpend.length
    : 0;
  document.getElementById("summary-avg-daily").textContent = formatPeso(avgDaily);

  // Highest spending day
  let highestDay = null;
  let highestAmount = 0;
  daysWithSpend.forEach((d) => {
    if (spendByDay[d] > highestAmount) {
      highestAmount = spendByDay[d];
      highestDay = d;
    }
  });
  document.getElementById("summary-highest-day").textContent = highestDay
    ? `${formatRelativeDate(highestDay)} (${formatPeso(highestAmount)})`
    : "—";

  // Days under budget (consecutive streak ending today, based on days that have data)
  const sortedDays = daysWithSpend.sort((a, b) => (a < b ? 1 : -1)); // newest first
  let streak = 0;
  for (const d of sortedDays) {
    if (spendByDay[d] <= budget) streak++;
    else break;
  }
  document.getElementById("summary-under-budget-streak").textContent = streak;
}

/* ---------------- Render: everything ---------------- */

async function renderAll() {
  await Promise.all([renderBudgetSection(), renderCategoryChart(), renderTransactionList(), renderProfile()]);
}

/* ---------------- Budget Edit Toggle ---------------- */

function setupBudgetEdit() {
  const displayEl = document.getElementById("budget-display");
  const editEl = document.getElementById("budget-edit");
  const input = document.getElementById("budget-input");

  document.getElementById("btn-edit-budget").addEventListener("click", async () => {
    input.value = await fetchBudget();
    displayEl.classList.add("hidden");
    editEl.classList.remove("hidden");
    input.focus();
  });

  document.getElementById("btn-cancel-budget").addEventListener("click", () => {
    editEl.classList.add("hidden");
    displayEl.classList.remove("hidden");
  });

  document.getElementById("btn-save-budget").addEventListener("click", async () => {
    const value = parseFloat(input.value);
    if (isNaN(value) || value < 0) return;
    await saveBudget(value);
    editEl.classList.add("hidden");
    displayEl.classList.remove("hidden");
    await renderAll();
  });
}

/* ---------------- Add Expense Modal ---------------- */

function setupExpenseModal() {
  const modal = document.getElementById("add-expense-modal");
  const form = document.getElementById("expense-form");
  const chips = document.querySelectorAll(".chip");
  const categoryInput = document.getElementById("input-category");
  const dateInput = document.getElementById("input-date");

  function openModal() {
    form.reset();
    chips.forEach((c) => c.classList.remove("selected"));
    categoryInput.value = "";
    dateInput.value = todayISO();
    modal.classList.remove("hidden");
  }
  function closeModal() {
    modal.classList.add("hidden");
  }

  document.getElementById("btn-open-modal").addEventListener("click", openModal);
  document.getElementById("btn-close-modal").addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      chips.forEach((c) => c.classList.remove("selected"));
      chip.classList.add("selected");
      categoryInput.value = chip.dataset.category;
    });
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const amount = parseFloat(document.getElementById("input-amount").value);
    const item_name = document.getElementById("input-item").value.trim();
    const category = categoryInput.value;
    const date = dateInput.value;

    if (!amount || amount <= 0 || !item_name || !category || !date) {
      return; // native "required" attrs cover most cases; this is a final guard
    }

    await addExpense({ item_name, amount, category, date });
    closeModal();
    await renderAll();
  });
}

/* ---------------- Bottom Nav / View Switching ---------------- */

const VIEW_IDS = { home: "view-dashboard", trends: "view-trends", profile: "view-profile" };

function switchView(name) {
  Object.entries(VIEW_IDS).forEach(([key, id]) => {
    document.getElementById(id).classList.toggle("hidden", key !== name);
  });
  document.querySelectorAll(".nav-item[data-nav]").forEach((b) => {
    b.classList.toggle("active", b.dataset.nav === name);
  });
}

function setupBottomNav() {
  document.querySelectorAll(".nav-item[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.nav));
  });

  // Profile's budget shortcut jumps to the dashboard and opens the edit row
  document.getElementById("btn-profile-edit-budget").addEventListener("click", () => {
    switchView("home");
    document.getElementById("btn-edit-budget").click();
  });
}

/* ---------------- Init ---------------- */

document.addEventListener("DOMContentLoaded", () => {
  setupBudgetEdit();
  setupExpenseModal();
  setupBottomNav();
  renderAll();
});
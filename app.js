const RANKS = ["A", "K", "Q", "J", "T", "9", "8", "7", "6", "5", "4", "3", "2"];
const TOTAL_COMBOS = 1326;

const state = {
  actions: {},
  charts: [],
  filteredCharts: [],
  activeChartId: null,
  selectedHand: null,
  displayMode: "simplified",
};

const els = {
  headerStats: document.getElementById("header-stats"),
  chartCount: document.getElementById("chart-count"),
  chartList: document.getElementById("chart-list"),
  emptyState: document.getElementById("empty-state"),
  chartView: document.getElementById("chart-view"),
  chartTitle: document.getElementById("chart-title"),
  sampleBadge: document.getElementById("sample-badge"),
  chartBadges: document.getElementById("chart-badges"),
  modeButtons: document.querySelectorAll(".mode-btn"),
  viewPhotoBtn: document.getElementById("view-photo-btn"),
  handMatrix: document.getElementById("hand-matrix"),
  actionLegend: document.getElementById("action-legend"),
  handInspector: document.getElementById("hand-inspector"),
  notesCard: document.getElementById("notes-card"),
  chartNotes: document.getElementById("chart-notes"),
  photoModal: document.getElementById("photo-modal"),
  modalBackdrop: document.getElementById("modal-backdrop"),
  closeModalBtn: document.getElementById("close-modal-btn"),
  modalTitle: document.getElementById("modal-title"),
  modalImage: document.getElementById("modal-image"),
};

function getHandInfo(row, col) {
  const r1 = RANKS[row];
  const r2 = RANKS[col];
  if (row === col) {
    return { hand: `${r1}${r2}`, combos: 6, category: "Pocket Pair" };
  }
  if (row < col) {
    return { hand: `${r1}${r2}s`, combos: 4, category: "Suited" };
  }
  return { hand: `${r2}${r1}o`, combos: 12, category: "Offsuit" };
}

function normalizeHandFreqs(rawFreqs) {
  const freqs = { ...(rawFreqs || {}) };
  let sum = 0;
  for (const [action, pct] of Object.entries(freqs)) {
    if (action !== "fold" && pct > 0) {
      sum += pct;
    }
  }
  const foldPct = freqs.fold !== undefined ? freqs.fold : Math.max(0, 100 - sum);
  if (foldPct > 0) {
    freqs.fold = foldPct;
  }
  return freqs;
}

function buildCellGradient(freqs) {
  const order = [...Object.keys(state.actions).filter((k) => k !== "fold"), "fold"];
  const stops = [];
  let cursor = 0;

  for (const actionKey of order) {
    const pct = freqs[actionKey] || 0;
    if (pct <= 0) continue;
    const color = state.actions[actionKey]?.color || "#334155";
    const next = Math.min(100, cursor + pct);
    stops.push(`${color} ${cursor}% ${next}%`);
    cursor = next;
  }

  if (stops.length === 0) {
    return state.actions.fold?.color || "#1e293b";
  }
  if (stops.length === 1) {
    return stops[0].split(" ")[0];
  }
  return `linear-gradient(to right, ${stops.join(", ")})`;
}

function getDominantAction(freqs) {
  const priority = ["fourbet", "threebet", "raise", "call", "fold"];
  let bestAction = "fold";
  let bestPct = -1;

  for (const key of priority) {
    const pct = freqs[key] || 0;
    if (pct > bestPct) {
      bestPct = pct;
      bestAction = key;
    }
  }
  return bestAction;
}

function renderChartList() {
  els.chartCount.textContent = String(state.filteredCharts.length);
  els.headerStats.textContent = `${state.charts.length} chart${state.charts.length === 1 ? "" : "s"} loaded`;
  els.chartList.innerHTML = "";

  for (const chart of state.filteredCharts) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chart-item${chart.id === state.activeChartId ? " active" : ""}`;
    btn.addEventListener("click", () => {
      state.activeChartId = chart.id;
      state.selectedHand = null;
      renderChartList();
      renderActiveChart();
    });

    const title = document.createElement("div");
    title.className = "chart-item-title";
    title.textContent = chart.title;

    const meta = document.createElement("div");
    meta.className = "chart-item-meta";
    const parts = [chart.format, chart.stack, chart.spot, chart.heroPosition].filter(Boolean);
    if (chart.villainPosition) parts.push(`vs ${chart.villainPosition}`);
    meta.textContent = parts.join(" · ");

    btn.append(title, meta);
    li.appendChild(btn);
    els.chartList.appendChild(li);
  }
}

function renderHandInspector(info, freqs) {
  if (!info) {
    els.handInspector.innerHTML =
      '<p class="muted">Hover or click any cell in the matrix to inspect frequencies and combos.</p>';
    return;
  }

  const rowsHtml = Object.entries(freqs)
    .filter(([, pct]) => pct > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([actionKey, pct]) => {
      const actionMeta = state.actions[actionKey] || { label: actionKey, color: "#64748b" };
      const weightedCombos = ((info.combos * pct) / 100).toFixed(2).replace(/\.00$/, "");
      return `
        <div class="inspector-row">
          <span class="legend-label">
            <span class="legend-swatch" style="background:${actionMeta.color}"></span>
            <span>${actionMeta.label}</span>
          </span>
          <span class="legend-metrics">${pct}% (${weightedCombos} combos)</span>
        </div>
      `;
    })
    .join("");

  els.handInspector.innerHTML = `
    <div class="hand-inspector-title">
      <strong>${info.hand}</strong>
      <span>${info.category} · ${info.combos} combos</span>
    </div>
    <div class="inspector-bars">${rowsHtml}</div>
  `;
}

function renderActiveChart() {
  const chart = state.filteredCharts.find((c) => c.id === state.activeChartId);
  if (!chart) {
    els.emptyState.classList.remove("hidden");
    els.chartView.classList.add("hidden");
    return;
  }

  els.emptyState.classList.add("hidden");
  els.chartView.classList.remove("hidden");

  els.chartTitle.textContent = chart.title;
  els.sampleBadge.classList.toggle("hidden", !chart.isSample);

  const badgeValues = [
    chart.format,
    chart.stack,
    chart.spot,
    chart.heroPosition ? `Hero: ${chart.heroPosition}` : null,
    chart.villainPosition ? `Villain: ${chart.villainPosition}` : null,
  ].filter(Boolean);

  els.chartBadges.innerHTML = "";
  for (const text of badgeValues) {
    const span = document.createElement("span");
    span.className = "badge";
    span.textContent = text;
    els.chartBadges.appendChild(span);
  }

  if (chart.sourceImage) {
    els.viewPhotoBtn.classList.remove("hidden");
    els.viewPhotoBtn.onclick = () => openPhotoModal(chart);
  } else {
    els.viewPhotoBtn.classList.add("hidden");
    els.viewPhotoBtn.onclick = null;
  }

  if (chart.notes) {
    els.notesCard.classList.remove("hidden");
    els.chartNotes.textContent = chart.notes;
  } else {
    els.notesCard.classList.add("hidden");
  }

  const comboTotals = {};
  for (const key of Object.keys(state.actions)) {
    comboTotals[key] = 0;
  }

  els.handMatrix.innerHTML = "";
  let selectedInfo = null;
  let selectedFreqs = null;

  for (let r = 0; r < 13; r++) {
    for (let c = 0; c < 13; c++) {
      const info = getHandInfo(r, c);
      const freqs = normalizeHandFreqs(chart.hands?.[info.hand]);

      for (const [actionKey, pct] of Object.entries(freqs)) {
        comboTotals[actionKey] = (comboTotals[actionKey] || 0) + (info.combos * pct) / 100;
      }

      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "hand-cell";

      if (state.displayMode === "simplified") {
        const dominant = getDominantAction(freqs);
        if (dominant === "fold") {
          cell.classList.add("pure-fold");
        }
        cell.style.background = state.actions[dominant]?.color || "#1e293b";
      } else {
        if ((freqs.fold || 0) === 100) {
          cell.classList.add("pure-fold");
        }
        cell.style.background = buildCellGradient(freqs);
      }

      if (state.selectedHand === info.hand) {
        cell.classList.add("selected");
        selectedInfo = info;
        selectedFreqs = freqs;
      }

      cell.textContent = info.hand;
      cell.setAttribute("aria-label", `${info.hand}`);

      cell.addEventListener("mouseenter", () => {
        if (!state.selectedHand) {
          renderHandInspector(info, freqs);
        }
      });

      cell.addEventListener("click", () => {
        state.selectedHand = state.selectedHand === info.hand ? null : info.hand;
        renderActiveChart();
        if (state.selectedHand) {
          renderHandInspector(info, freqs);
        } else {
          renderHandInspector(null, null);
        }
      });

      els.handMatrix.appendChild(cell);
    }
  }

  els.handMatrix.onmouseleave = () => {
    if (!state.selectedHand) {
      renderHandInspector(null, null);
    }
  };

  renderLegend(comboTotals);
  renderHandInspector(selectedInfo, selectedFreqs);
}

function renderLegend(comboTotals) {
  els.actionLegend.innerHTML = "";
  const entries = Object.entries(state.actions);
  for (const [key, meta] of entries) {
    const combos = comboTotals[key] || 0;
    if (combos === 0 && key !== "fold") continue;
    const pct = ((combos / TOTAL_COMBOS) * 100).toFixed(1);

    const row = document.createElement("div");
    row.className = "legend-row";
    row.innerHTML = `
      <span class="legend-label">
        <span class="legend-swatch" style="background:${meta.color}"></span>
        <span>${meta.label}</span>
      </span>
      <span class="legend-metrics">${pct}% (${combos.toFixed(1).replace(/\.0$/, "")})</span>
    `;
    els.actionLegend.appendChild(row);
  }
}

function openPhotoModal(chart) {
  els.modalTitle.textContent = `${chart.title} — Original Photo`;
  els.modalImage.src = chart.sourceImage;
  els.photoModal.classList.remove("hidden");
}

function closePhotoModal() {
  els.photoModal.classList.add("hidden");
  els.modalImage.src = "";
}

async function init() {
  try {
    const res = await fetch("data/charts.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.actions = data.actions || {};
    state.charts = data.charts || [];
    state.filteredCharts = state.charts;
    state.activeChartId = state.filteredCharts[0]?.id || null;
    renderChartList();
    renderActiveChart();
  } catch (err) {
    els.emptyState.classList.remove("hidden");
    els.emptyState.innerHTML = `
      <h2>Could not load charts</h2>
      <p>Run a local web server from the project folder (e.g. <code>python3 -m http.server 8080</code>) and open <code>http://localhost:8080</code>.</p>
    `;
    console.error("Failed to load charts.json:", err);
  }
}

els.modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    if (!mode || mode === state.displayMode) return;
    state.displayMode = mode;
    els.modeButtons.forEach((b) => b.classList.toggle("active", b === btn));
    renderActiveChart();
  });
});

els.modalBackdrop.addEventListener("click", closePhotoModal);
els.closeModalBtn.addEventListener("click", closePhotoModal);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !els.photoModal.classList.contains("hidden")) {
    closePhotoModal();
  }
});

init();

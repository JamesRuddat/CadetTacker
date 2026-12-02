"use strict";

function hasAnyCompletedItem(r) {
  return Boolean(
    r.ptDate ||
    r.leadPassedExam ||
    r.leadIntDate ||
    r.aePassedExam ||
    r.aeIntDate ||
    r.cdDate ||
    r.drillDate ||
    r.aprDate
  );
}

function getLatestMatchingRow(sortedRows, predicate) {
  for (let i = sortedRows.length - 1; i >= 0; i--) {
    if (predicate(sortedRows[i])) return sortedRows[i];
  }
  return null;
}

function renderStatsPage(allEvaluated) {
  const isAllTime = state.statsScope === "all";
  const unitPrefix = state.unit ? `${state.unit} — ` : "";
  document.getElementById("sheetTitle").textContent = `${unitPrefix}Unit Promotion Statistics`;
  document.getElementById("statsScopeLabel").textContent =
    isAllTime ? "All-Time History (All Rows)" : "Current & Latest Promotions";

  // Group ALL rows by cadet sorted chronologically by achievement order
  const byCadet = new Map();
  allEvaluated.forEach(r => {
    if (!byCadet.has(r.CAPID)) byCadet.set(r.CAPID, []);
    byCadet.get(r.CAPID).push(r);
  });
  byCadet.forEach(rows => rows.sort((a, b) => a.achvSortOrder - b.achvSortOrder));

  // Scope A: Active/Latest work (used for tests, interactive modules, item pace, and leaderboards)
  // Uses current unapproved row if the cadet has completed at least one item on it;
  // otherwise falls back to their last completed promotion.
  const currentActiveRows = [];

  // Scope B: Completed promotions (used specifically for Days Between Promotions)
  // Always picks each cadet's LAST completed promotion (with an aprDate) in Current mode,
  // regardless of whether they have already started items on their next achievement.
  const lastCompletedPromoRows = [];

  byCadet.forEach(rows => {
    const workingRow = getLatestMatchingRow(rows, r => !r.isApprovedOld);
    const lastApprovedRow = getLatestMatchingRow(rows, r => Boolean(r.aprDate));

    if (lastApprovedRow) {
      lastCompletedPromoRows.push(lastApprovedRow);
    }

    if (workingRow && (hasAnyCompletedItem(workingRow) || !lastApprovedRow)) {
      currentActiveRows.push(workingRow);
    } else if (lastApprovedRow) {
      currentActiveRows.push(lastApprovedRow);
    } else if (rows.length > 0) {
      currentActiveRows.push(rows[rows.length - 1]);
    }
  });

  const activeScopeRows = isAllTime ? allEvaluated : currentActiveRows;
  const activeScopeSet = new Set(activeScopeRows);
  const promoScopeSet = new Set(isAllTime ? allEvaluated.filter(r => Boolean(r.aprDate)) : lastCompletedPromoRows);

  // 1. Calculate Interactive vs. Written Test Counts (Scoped to activeScopeRows)
  let leadTests = 0;
  let leadInts = 0;
  let aeTests = 0;
  let aeInts = 0;

  activeScopeRows.forEach(r => {
    if (r.leadPassedExam) leadTests++;
    if (r.leadIntDate) leadInts++;
    if (r.aePassedExam) aeTests++;
    if (r.aeIntDate) aeInts++;
  });

  const totalTests = leadTests + aeTests;
  const totalInts = leadInts + aeInts;
  const totalLeAe = totalTests + totalInts;
  const testPct = totalLeAe > 0 ? Math.round((totalTests / totalLeAe) * 100) : 0;

  document.getElementById("statTestVsIntVal").textContent = `${totalTests} vs ${totalInts}`;
  document.getElementById("statTestVsIntPct").textContent = `Tests: ${testPct}%`;
  document.getElementById("chartTestSummary").textContent = `${totalLeAe} completions (${totalTests} tests, ${totalInts} interactive)`;

  // Render Graph 1: Donut + Horizontal Split Graph (CAP Brand Colors)
  const testChartEl = document.getElementById("chartTestVsIntContainer");
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const testArc = totalLeAe > 0 ? (totalTests / totalLeAe) * circumference : 0;

  const subjects = [
    { label: "Leadership", tests: leadTests, ints: leadInts },
    { label: "Aerospace", tests: aeTests, ints: aeInts },
    { label: "Combined", tests: totalTests, ints: totalInts }
  ];

  const subjectBarsHtml = subjects.map(s => {
    const sum = s.tests + s.ints;
    const tPct = sum > 0 ? Math.round((s.tests / sum) * 100) : 0;
    const iPct = sum > 0 ? 100 - tPct : 0;
    return `
      <div class="bar-row">
        <div class="bar-label">${s.label}</div>
        <div class="bar-track-wrap">
          <div class="bar-track-inner">
            <div class="bar-fill-test" style="width:${tPct}%" title="Tests: ${s.tests} (${tPct}%)"></div>
            <div class="bar-fill-int" style="width:${iPct}%" title="Interactive: ${s.ints} (${iPct}%)"></div>
          </div>
        </div>
        <div class="bar-val">${s.tests} / ${s.ints} (${tPct}%)</div>
      </div>
    `;
  }).join("");

  testChartEl.innerHTML = `
    <div class="donut-layout">
      <div class="donut-wrap">
        <svg class="donut-svg" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#e2e6ea" stroke-width="12"></circle>
          ${totalLeAe > 0 ? `
            <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#0284c7" stroke-width="12"
              stroke-dasharray="${circumference} ${circumference}" stroke-dashoffset="0"></circle>
            <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#001489" stroke-width="12"
              stroke-dasharray="${testArc} ${circumference}" stroke-dashoffset="0"></circle>
          ` : ""}
        </svg>
        <div class="donut-center">
          <span class="donut-pct">${testPct}%</span>
          <span class="donut-lbl">Tests</span>
        </div>
      </div>

      <div class="donut-bars">
        ${subjectBarsHtml}
        <div class="chart-legend">
          <span class="legend-item"><span class="legend-swatch" style="background:#001489"></span>Test (${totalTests})</span>
          <span class="legend-item"><span class="legend-swatch" style="background:#0284c7"></span>Interactive (${totalInts})</span>
        </div>
      </div>
    </div>
  `;

  // 2. Calculate Average Promotion Time & Time-to-Complete Each Item
  const promoDurationsByAward = new Map();
  const allPromoDurations = [];
  const itemDurations = {
    "PT Test": [],
    "Leadership": [],
    "Aerospace": [],
    "Character Dev": [],
    "Drill Test": []
  };

  byCadet.forEach(rows => {
    for (let i = 0; i < rows.length; i++) {
      const cur = rows[i];
      const prev = i > 0 ? rows[i - 1] : null;
      const cycleStart = (prev && prev.aprDate) ? prev.aprDate : cur.joinDate;
      if (!cycleStart) continue;

      // Promotion duration: uses promoScopeSet (Last completed promotion per cadet OR all-time completed promotions)
      if (promoScopeSet.has(cur) && cur.aprDate) {
        const dPromo = diffDays(cur.aprDate, cycleStart);
        if (dPromo >= 1 && dPromo <= 1095) {
          allPromoDurations.push(dPromo);
          if (!promoDurationsByAward.has(cur.achvName)) promoDurationsByAward.set(cur.achvName, []);
          promoDurationsByAward.get(cur.achvName).push(dPromo);
        }
      }

      // Item completion pace: uses activeScopeSet
      if (activeScopeSet.has(cur)) {
        const recordItem = (key, dt) => {
          if (!dt) return;
          const d = diffDays(dt, cycleStart);
          if (d >= 0 && d <= 730) itemDurations[key].push(d);
        };

        recordItem("PT Test", cur.ptDate);
        recordItem("Leadership", cur.leadExamDate || cur.leadIntDate);
        recordItem("Aerospace", cur.aeExamDate || cur.aeIntDate);
        recordItem("Character Dev", cur.cdDate);
        recordItem("Drill Test", cur.drillDate);
      }
    }
  });

  const avgOf = arr => arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
  const overallAvgPromo = avgOf(allPromoDurations);
  document.getElementById("statAvgPromoDays").textContent = overallAvgPromo !== null ? `${overallAvgPromo} Day(s)` : "—";

  // Render Graph 2: Horizontal Bar Graph per Requirement Item (with 56-day marker)
  const itemEntries = Object.keys(itemDurations).map(k => ({
    label: k,
    avg: avgOf(itemDurations[k]),
    count: itemDurations[k].length
  }));
  const maxItemDays = Math.max(65, ...itemEntries.map(e => e.avg || 0));
  const marker56ItemPct = Math.min(100, Math.round((56 / maxItemDays) * 100));

  document.getElementById("chartItemPaceContainer").innerHTML = itemEntries.map(e => {
    const pct = e.avg !== null ? Math.max(4, Math.round((e.avg / maxItemDays) * 100)) : 0;
    const valText = e.avg !== null ? `${e.avg} Days (${e.count})` : "No data";
    const fillClass = e.avg !== null && e.avg <= 56 ? "bar-fill-fast" : "bar-fill-pace";
    return `
      <div class="bar-row">
        <div class="bar-label">${e.label}</div>
        <div class="bar-track-wrap">
          <div class="bar-track-inner">
            <div class="${fillClass}" style="width:${pct}%"></div>
          </div>
          <div class="benchmark-line-v" style="left:${marker56ItemPct}%" title="56-day promotion cycle"></div>
        </div>
        <div class="bar-val">${valText}</div>
      </div>
    `;
  }).join("");

  // Render Graph 3: Vertical Column Graph by Award (with 56-day target line + rank icons below)
  const awardEntries = ALL_CAP_PROMOTIONS
    .filter(p => promoDurationsByAward.has(p.name))
    .map(p => {
      const list = promoDurationsByAward.get(p.name);
      return { name: p.name, avg: avgOf(list), count: list.length };
    });

  const shortAwardLabel = name => {
    if (name.startsWith("Achievement ")) return "Achv " + name.replace("Achievement ", "");
    if (name === "Wright Brothers") return "Wright";
    if (name === "Billy Mitchell") return "Mitchell";
    if (name === "Amelia Earhart") return "Earhart";
    if (name === "Ira C. Eaker") return "Eaker";
    if (name === "General Carl A. Spaatz") return "Spaatz";
    return name;
  };

  const promoPaceEl = document.getElementById("chartPromoPaceContainer");
  const promoPanelHead = promoPaceEl.closest(".stat-panel")?.querySelector(".stat-panel-head h3");
  if (promoPanelHead) {
    promoPanelHead.textContent = isAllTime
      ? "All-Time Average Promotion Time (Days Between Promotions)"
      : "Last Completed Promotion Time (Days Since Prior Promotion)";
  }

  if (awardEntries.length === 0) {
    promoPaceEl.innerHTML = `<div class="empty-row">Upload a full-history report with approved promotion dates (AprDate) to see promotion pace.</div>`;
  } else {
    const maxAwardDays = Math.max(70, ...awardEntries.map(e => e.avg || 0));
    const line56BottomPct = Math.min(100, Math.round((56 / maxAwardDays) * 100));

    const columnsHtml = awardEntries.map(e => {
      const hPct = Math.max(6, Math.round((e.avg / maxAwardDays) * 100));
      const colClass = e.avg <= 70 ? "col-bar col-bar-fast" : "col-bar col-bar-pace";
      const unitWord = e.count === 1 ? "cadet" : "promotions";
      return `
        <div class="col-item" title="${escapeHtml(e.name)}: ${e.avg} days avg (${e.count} ${unitWord})">
          <span class="col-val">${e.avg}</span>
          <div class="${colClass}" style="height:${hPct}%"></div>
        </div>
      `;
    }).join("");

    const labelsHtml = awardEntries.map(e => {
      const meta = getPromotionMeta(e.name);
      const imgHtml = meta.icon
        ? `<img src="${escapeHtml(meta.icon)}" alt="${escapeHtml(meta.grade || e.name)}" class="col-rank-icon" onerror="this.style.display='none'" />`
        : "";
      return `
        <div class="col-lbl" title="${escapeHtml(e.name)} (${escapeHtml(meta.grade)}) — ${e.count} recorded">
          ${imgHtml}
          <span>${escapeHtml(shortAwardLabel(e.name))}</span>
        </div>
      `;
    }).join("");

    promoPaceEl.innerHTML = `
      <div class="col-chart-wrap">
        <div class="col-chart-grid">
          <div class="benchmark-line-h" style="bottom:${line56BottomPct}%">
            <span class="benchmark-tag">56 Days (8-weeks)</span>
          </div>
          ${columnsHtml}
        </div>
        <div class="col-labels-row">
          ${labelsHtml}
        </div>
      </div>
    `;
  }

  // 3. Cadets per Phase (Active roster uses current unapproved target promotion; All-Time uses all records)
  const phaseSourceRows = isAllTime
    ? allEvaluated
    : allEvaluated.filter(r => !r.isApprovedOld);

  const phaseOrder = [
    { key: "Phase I", label: "Phase I (Learning)" },
    { key: "Phase II", label: "Phase II (Leadership)" },
    { key: "Phase III", label: "Phase III (Command)" },
    { key: "Phase IV", label: "Phase IV (Executive)" }
  ];

  const phaseCounts = { "Phase I": 0, "Phase II": 0, "Phase III": 0, "Phase IV": 0 };
  phaseSourceRows.forEach(c => {
    if (phaseCounts[c.phase] !== undefined) {
      phaseCounts[c.phase]++;
    }
  });

  const totalPhaseRows = phaseSourceRows.length;
  const phaseChartEl = document.getElementById("chartCadetsPerPhaseContainer");
  if (phaseChartEl) {
    const phasePanelHead = phaseChartEl.closest(".stat-panel")?.querySelector(".stat-panel-head h3");
    if (phasePanelHead) {
      phasePanelHead.textContent = isAllTime ? "All-Time Achievements by Phase" : "Current Cadets by Phase";
    }

    const phaseSummaryEl = document.getElementById("phaseTotalSummary");
    if (phaseSummaryEl) {
      phaseSummaryEl.textContent = isAllTime
        ? `${totalPhaseRows} total records`
        : `${totalPhaseRows} active cadets`;
    }

    phaseChartEl.innerHTML = phaseOrder.map(p => {
      const cnt = phaseCounts[p.key] || 0;
      const pct = totalPhaseRows > 0 ? Math.round((cnt / totalPhaseRows) * 100) : 0;
      return `
        <div class="bar-row">
          <div class="bar-label">${p.label}</div>
          <div class="bar-track-wrap">
            <div class="bar-track-inner">
              <div class="bar-fill-pace" style="width:${pct}%"></div>
            </div>
          </div>
          <div class="bar-val">${cnt} (${pct}%)</div>
        </div>
      `;
    }).join("");
  }

  // 4. Top Scorers & Honor Credit Leaderboard (Scoped to activeScopeRows)
  const cadetStatsMap = new Map();
  const singleExamEntries = [];
  let totalHonorCredits = 0;

  activeScopeRows.forEach(r => {
    if (!cadetStatsMap.has(r.CAPID)) {
      cadetStatsMap.set(r.CAPID, {
        CAPID: r.CAPID,
        fullName: r.fullName,
        scores: [],
        interactiveCount: 0,
        honorCount: 0
      });
    }
    const entry = cadetStatsMap.get(r.CAPID);

    if (r.hasAchievementHonor) {
      entry.honorCount++;
      totalHonorCredits++;
    }
    if (r.leadIntDate) entry.interactiveCount++;
    if (r.aeIntDate) entry.interactiveCount++;

    if (r.leadPassedExam && r.leadScore > 0) {
      entry.scores.push(r.leadScore);
      singleExamEntries.push({
        CAPID: r.CAPID,
        fullName: r.fullName,
        awardSubject: `${r.achvName} — Lead`,
        score: r.leadScore,
        date: r.leadExamDate,
        hasHonor: r.hasAchievementHonor
      });
    }
    if (r.aePassedExam && r.aeScore > 0) {
      entry.scores.push(r.aeScore);
      singleExamEntries.push({
        CAPID: r.CAPID,
        fullName: r.fullName,
        awardSubject: `${r.achvName} — AE`,
        score: r.aeScore,
        date: r.aeExamDate,
        hasHonor: r.hasAchievementHonor
      });
    }
  });

  document.getElementById("statHonorCount").textContent = totalHonorCredits;
  document.getElementById("statTotalExams").textContent = singleExamEntries.length;

  const avgBody = document.getElementById("topAvgScorersBody");
  const avgPanelHead = avgBody.closest(".stat-panel")?.querySelector(".stat-panel-head h3");
  if (avgPanelHead) {
    avgPanelHead.textContent = isAllTime ? "Top All-Time Average" : "Top Current / Latest Average";
  }

  const avgRankings = Array.from(cadetStatsMap.values())
    .filter(c => c.scores.length > 0)
    .map(c => ({
      ...c,
      avgScore: Number((c.scores.reduce((a, b) => a + b, 0) / c.scores.length).toFixed(1))
    }))
    .sort((a, b) => b.avgScore - a.avgScore || b.honorCount - a.honorCount || b.scores.length - a.scores.length || a.fullName.localeCompare(b.fullName))
    .slice(0, 15);

  if (avgRankings.length === 0) {
    avgBody.innerHTML = `<tr><td colspan="6" class="empty-row">No scored exams found in selected scope.</td></tr>`;
  } else {
    avgBody.innerHTML = avgRankings.map((c, idx) => {
      const star = c.honorCount > 0 ? `${renderHonorStarHtml("Honor Credit Earned")} ` : "";
      const honorCell = c.honorCount > 0
        ? `<span class="">${renderHonorStarHtml("Honor Credit")} ${c.honorCount}</span>`
        : `<span class="st-na"></span>`;
      return `
        <tr>
          <td class="col-num">${idx + 1}</td>
          <td>${star}<span class="cadet-name">${escapeHtml(c.fullName)}</span></td>
          <td class="cell-center"><strong>${c.avgScore}%</strong></td>
          <td class="cell-center">${c.scores.length}</td>
          <td class="cell-center">${c.interactiveCount}</td>
          <td class="cell-center">${honorCell}</td>
        </tr>
      `;
    }).join("");
  }

  const singleBody = document.getElementById("topSingleScorersBody");
  const singlePanelHead = singleBody.closest(".stat-panel")?.querySelector(".stat-panel-head h3");
  if (singlePanelHead) {
    singlePanelHead.textContent = isAllTime ? "Top All-Time Single Exams" : "Top Current / Latest Single Exams";
  }

  const singleRankings = singleExamEntries
    .sort((a, b) => b.score - a.score || (b.hasHonor ? 1 : 0) - (a.hasHonor ? 1 : 0) || a.fullName.localeCompare(b.fullName))
    .slice(0, 15);

  if (singleRankings.length === 0) {
    singleBody.innerHTML = `<tr><td colspan="5" class="empty-row">No single exam scores found in selected scope.</td></tr>`;
  } else {
    singleBody.innerHTML = singleRankings.map((e, idx) => {
      const star = e.hasHonor ? `${renderHonorStarHtml("Honor Credit Earned")} ` : "";
      const honorCell = e.hasHonor
        ? `<span class="">${renderHonorStarHtml("Honor Credit")}</span>`
        : `<span class="st-na"></span>`;
      return `
        <tr>
          <td class="col-num">${idx + 1}</td>
          <td>${star}<span class="cadet-name">${escapeHtml(e.fullName)}</span></td>
          <td>${escapeHtml(e.awardSubject)}</td>
          <td class="cell-center"><strong>${e.score}%</strong></td>
          <td class="cell-center">${honorCell}</td>
        </tr>
      `;
    }).join("");
  }
}

window.renderPage = function () {
  if (!updateCommonChrome()) return;

  const allEvaluated = state.rawCadets.map(c => evaluateCadet(c, state.reportDate));
  renderStatsPage(allEvaluated);
};

document.addEventListener("DOMContentLoaded", () => {
  initSharedEvents("Unit_Stats");

  const scopeCurrentBtn = document.getElementById("scopeCurrentBtn");
  const scopeAllBtn = document.getElementById("scopeAllBtn");
  if (scopeCurrentBtn && scopeAllBtn) {
    scopeCurrentBtn.addEventListener("click", () => {
      state.statsScope = "current";
      syncSharedControls();
      saveSessionState();
      window.renderPage();
    });
    scopeAllBtn.addEventListener("click", () => {
      state.statsScope = "all";
      syncSharedControls();
      saveSessionState();
      window.renderPage();
    });
  }
});
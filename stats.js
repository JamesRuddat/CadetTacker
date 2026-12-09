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

function getCycleStartDate(cur, prev) {
  if (prev && prev.aprDate) return prev.aprDate;
  if (cur.joinDate) return cur.joinDate;
  if (cur.eligDate) return addDays(cur.eligDate, -56);
  return null;
}

function computeDatasetMetrics(ds, reportDate, isAllTime) {
  const evaluated = ds.rawCadets.map(c => evaluateCadet(c, reportDate));

  const byCadet = new Map();
  evaluated.forEach(r => {
    if (!byCadet.has(r.CAPID)) byCadet.set(r.CAPID, []);
    byCadet.get(r.CAPID).push(r);
  });
  byCadet.forEach(rows => rows.sort((a, b) => a.achvSortOrder - b.achvSortOrder));

  const currentActiveRows = [];
  const lastCompletedPromoRows = [];

  byCadet.forEach(rows => {
    const workingRow = getLatestMatchingRow(rows, r => !r.isApprovedOld);
    const lastApprovedRow = getLatestMatchingRow(rows, r => Boolean(r.aprDate));

    if (lastApprovedRow) lastCompletedPromoRows.push(lastApprovedRow);

    if (workingRow && (hasAnyCompletedItem(workingRow) || !lastApprovedRow)) {
      currentActiveRows.push(workingRow);
    } else if (lastApprovedRow) {
      currentActiveRows.push(lastApprovedRow);
    } else if (rows.length > 0) {
      currentActiveRows.push(rows[rows.length - 1]);
    }
  });

  const activeScopeRows = isAllTime ? evaluated : currentActiveRows;
  const promoScopeSet = new Set(isAllTime ? evaluated.filter(r => Boolean(r.aprDate)) : lastCompletedPromoRows);

  const promoDurationsByAward = new Map();
  const allPromoDurations = [];

  byCadet.forEach(rows => {
    for (let i = 0; i < rows.length; i++) {
      const cur = rows[i];
      const prev = i > 0 ? rows[i - 1] : null;
      const cycleStart = getCycleStartDate(cur, prev);
      if (!cycleStart) continue;

      if (promoScopeSet.has(cur) && cur.aprDate) {
        const dPromo = diffDays(cur.aprDate, cycleStart);
        if (dPromo >= 0 && dPromo <= 1095) {
          allPromoDurations.push(dPromo);
          if (!promoDurationsByAward.has(cur.achvName)) promoDurationsByAward.set(cur.achvName, []);
          promoDurationsByAward.get(cur.achvName).push({
            days: dPromo,
            name: cur.fullName
          });
        }
      }
    }
  });

  const mean = allPromoDurations.length > 0
    ? allPromoDurations.reduce((a, b) => a + b, 0) / allPromoDurations.length
    : null;

  const stdDev = allPromoDurations.length > 1
    ? Math.sqrt(allPromoDurations.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / allPromoDurations.length)
    : (mean !== null ? 14 : null);

  return {
    id: ds.id,
    label: ds.label,
    color: ds.color,
    evaluated,
    byCadet,
    activeScopeRows,
    promoScopeSet,
    promoDurationsByAward,
    allPromoDurations,
    mean,
    stdDev
  };
}

function renderMultiUnitBellCurve(unitMetricsList) {
  const container = document.getElementById("chartBellCurveContainer");
  const summaryEl = document.getElementById("bellCurveSummary");
  if (!container) return;

  const validUnits = unitMetricsList.filter(u => u.allPromoDurations.length >= 2);
  if (validUnits.length === 0) {
    container.innerHTML = `<div class="empty-row">Need at least 2 completed promotions with valid dates to plot a distribution bell curve.</div>`;
    if (summaryEl) summaryEl.textContent = "Insufficient promotion date pairs";
    return;
  }

  const allVals = validUnits.flatMap(u => u.allPromoDurations);
  const minX = Math.max(0, Math.min(35, Math.floor(Math.min(...allVals) / 10) * 10));
  const maxX = Math.max(140, Math.ceil(Math.max(...allVals) / 20) * 20);

  const gaussian = (x, mu, sigma) => {
    const safeSigma = Math.max(sigma, 6);
    const coeff = 1 / (safeSigma * Math.sqrt(2 * Math.PI));
    return coeff * Math.exp(-0.5 * Math.pow((x - mu) / safeSigma, 2));
  };

  const steps = 90;
  const stepSize = (maxX - minX) / steps;

  const curves = validUnits.map(u => {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const x = minX + i * stepSize;
      pts.push({ x, y: gaussian(x, u.mean, u.stdDev) });
    }
    return { ...u, pts };
  });

  const maxY = Math.max(...curves.flatMap(c => c.pts.map(p => p.y)), 0.001);

  const W = 820, H = 200, padL = 36, padR = 24, padT = 28, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toSvgX = x => padL + ((x - minX) / (maxX - minX)) * plotW;
  const toSvgY = y => padT + plotH - (y / maxY) * plotH;

  const makePath = pts => pts.map((p, idx) => `${idx === 0 ? "M" : "L"}${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`).join(" ");
  const makeArea = pts => {
    const line = makePath(pts);
    return `${line} L${toSvgX(pts[pts.length - 1].x).toFixed(1)},${(padT + plotH).toFixed(1)} L${toSvgX(pts[0].x).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
  };

  let xTicksHtml = "";
  for (let tick = Math.ceil(minX / 30) * 30; tick <= maxX; tick += 30) {
    const tx = toSvgX(tick);
    xTicksHtml += `
      <line x1="${tx}" y1="${padT + plotH}" x2="${tx}" y2="${padT + plotH + 4}" stroke="#9ea2a2" stroke-width="1" />
      <text x="${tx}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#475569" font-weight="600">${tick}d</text>
    `;
  }

  const x56 = toSvgX(56);
  const benchmark56Html = (56 >= minX && 56 <= maxX) ? `
    <line x1="${x56}" y1="${padT - 6}" x2="${x56}" y2="${padT + plotH}" stroke="#ffcd00" stroke-width="2" stroke-dasharray="4,3" />
    <rect x="${x56 - 26}" y="2" width="52" height="14" rx="2" fill="#ffcd00" />
    <text x="${x56}" y="12" text-anchor="middle" font-size="9" font-weight="700" fill="#001871">56d Target</text>
  ` : "";

  const curvesSvgHtml = curves.map((c, idx) => {
    const mx = toSvgX(c.mean);
    const labelY = padT - 4 + (idx % 2) * 11;
    return `
      <path d="${makeArea(c.pts)}" fill="${c.color.tint}" />
      <path d="${makePath(c.pts)}" fill="none" stroke="${c.color.hex}" stroke-width="2.4" />
      <line x1="${mx}" y1="${labelY + 2}" x2="${mx}" y2="${padT + plotH}" stroke="${c.color.hex}" stroke-width="1.4" stroke-dasharray="2,2" />
      <text x="${mx}" y="${labelY}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${c.color.hex}">
        ${escapeHtml(c.label)}: ${Math.round(c.mean)}d
      </text>
    `;
  }).join("");

  const legendHtml = curves.map(c => `
    <span class="legend-item">
      <span class="legend-swatch" style="background:${c.color.hex}"></span>
      <strong>${escapeHtml(c.label)}</strong>: Mean ${Math.round(c.mean)}d, σ=±${Math.round(c.stdDev)}d (n=${c.allPromoDurations.length})
    </span>
  `).join("");

  if (summaryEl) {
    summaryEl.textContent = curves.map(c => `${c.label}: ${Math.round(c.mean)}d avg`).join(" • ");
  }

  container.innerHTML = `
    <div style="width:100%; overflow-x:auto;">
      <svg viewBox="0 0 ${W} ${H}" style="width:100%; max-height:215px; display:block;">
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#9ea2a2" stroke-width="1" />
        ${xTicksHtml}
        ${benchmark56Html}
        ${curvesSvgHtml}
      </svg>
      <div class="chart-legend" style="margin-top:6px;">
        ${legendHtml}
      </div>
    </div>
  `;
}

function renderStatsPage(allEvaluated) {
  const isAllTime = state.statsScope === "all";
  const unitPrefix = state.unit ? `${state.unit} — ` : "";
  document.getElementById("sheetTitle").textContent = `${unitPrefix}Unit Promotion Statistics`;
  document.getElementById("statsScopeLabel").textContent =
    isAllTime ? "All-Time History (All Rows)" : "Current & Latest Promotions";

  const refDt = parseDateSafe(state.reportDate) || new Date();

  const activeDatasets = (state.datasets || []).filter(d => d.enabled);
  const unitMetricsList = activeDatasets.map(ds => computeDatasetMetrics(ds, state.reportDate, isAllTime));
  const isMultiUnit = unitMetricsList.length > 1;

  // Render Overlaid Bell Curve
  renderMultiUnitBellCurve(unitMetricsList);

  const byCadet = new Map();
  allEvaluated.forEach(r => {
    const key = `${r.unitLabel}::${r.CAPID}`;
    if (!byCadet.has(key)) byCadet.set(key, []);
    byCadet.get(key).push(r);
  });
  byCadet.forEach(rows => rows.sort((a, b) => a.achvSortOrder - b.achvSortOrder));

  const activeScopeRows = unitMetricsList.flatMap(u => u.activeScopeRows);
  const promoScopeSet = new Set(unitMetricsList.flatMap(u => Array.from(u.promoScopeSet)));

  // 1. Calculate Interactive vs. Written Test & 3-Way Method Split
  let leadTests = 0, leadInts = 0, aeTests = 0, aeInts = 0;
  let testOnlySubjects = 0, intOnlySubjects = 0, bothSubjects = 0;

  activeScopeRows.forEach(r => {
    if (r.leadPassedExam) leadTests++;
    if (r.leadIntDate) leadInts++;
    if (r.aePassedExam) aeTests++;
    if (r.aeIntDate) aeInts++;

    if (r.leadPassedExam && r.leadIntDate) bothSubjects++;
    else if (r.leadPassedExam) testOnlySubjects++;
    else if (r.leadIntDate) intOnlySubjects++;

    if (r.aePassedExam && r.aeIntDate) bothSubjects++;
    else if (r.aePassedExam) testOnlySubjects++;
    else if (r.aeIntDate) intOnlySubjects++;
  });

  const totalTests = leadTests + aeTests;
  const totalInts = leadInts + aeInts;
  const totalLeAe = totalTests + totalInts;
  const testPct = totalLeAe > 0 ? Math.round((totalTests / totalLeAe) * 100) : 0;

  const totalSubjectPairs = testOnlySubjects + intOnlySubjects + bothSubjects;
  const bothPct = totalSubjectPairs > 0 ? Math.round((bothSubjects / totalSubjectPairs) * 100) : 0;
  const testOnlyPct = totalSubjectPairs > 0 ? Math.round((testOnlySubjects / totalSubjectPairs) * 100) : 0;
  const intOnlyPct = totalSubjectPairs > 0 ? Math.max(0, 100 - bothPct - testOnlyPct) : 0;

  document.getElementById("statTestVsIntVal").textContent = `${totalTests} vs ${totalInts}`;
  document.getElementById("statTestVsIntPct").textContent = `Tests: ${testPct}%`;
  document.getElementById("chartTestSummary").textContent = `${totalLeAe} completions (${bothSubjects} both, ${testOnlySubjects} test-only, ${intOnlySubjects} int-only)`;

  const testChartEl = document.getElementById("chartTestVsIntContainer");
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const bothArc = totalSubjectPairs > 0 ? (bothSubjects / totalSubjectPairs) * circumference : 0;
  const testOnlyArc = totalSubjectPairs > 0 ? (testOnlySubjects / totalSubjectPairs) * circumference : 0;
  const intOnlyArc = totalSubjectPairs > 0 ? (intOnlySubjects / totalSubjectPairs) * circumference : 0;
  const singleOnlyCount = testOnlySubjects + intOnlySubjects;

  const subjectBars = [
    { label: "Leadership", leftVal: leadTests, rightVal: leadInts, leftClass: "bar-fill-test", rightClass: "bar-fill-int", leftTip: `Tests: ${leadTests}`, rightTip: `Interactive: ${leadInts}`, valText: `${leadTests} Test / ${leadInts} Int.` },
    { label: "Aerospace", leftVal: aeTests, rightVal: aeInts, leftClass: "bar-fill-test", rightClass: "bar-fill-int", leftTip: `Tests: ${aeTests}`, rightTip: `Interactive: ${aeInts}`, valText: `${aeTests} Test / ${aeInts} Int.` },
    { label: "Honor Credit", leftVal: bothSubjects, rightVal: singleOnlyCount, leftClass: "bar-fill-honor", rightClass: "bar-fill-pace", leftTip: `Both: ${bothSubjects}`, rightTip: `Single: ${singleOnlyCount}`, valText: `${bothSubjects} Both (${bothPct}%)` }
  ];

  const subjectBarsHtml = subjectBars.map(s => {
    const sum = s.leftVal + s.rightVal;
    const lPct = sum > 0 ? Math.round((s.leftVal / sum) * 100) : 0;
    const rPct = sum > 0 ? 100 - lPct : 0;
    return `
      <div class="bar-row">
        <div class="bar-label">${s.label}</div>
        <div class="bar-track-wrap">
          <div class="bar-track-inner">
            <div class="${s.leftClass}" style="width:${lPct}%" data-tip="${s.leftTip} (${lPct}%)"></div>
            <div class="${s.rightClass}" style="width:${rPct}%" data-tip="${s.rightTip} (${rPct}%)"></div>
          </div>
        </div>
        <div class="bar-val">${s.valText}</div>
      </div>
    `;
  }).join("");

  testChartEl.innerHTML = `
    <div class="donut-layout">
      <div class="donut-wrap">
        <svg class="donut-svg" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#e2e6ea" stroke-width="12"></circle>
          ${totalSubjectPairs > 0 ? `
            <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#ffcd00" stroke-width="12" stroke-dasharray="${bothArc} ${circumference}" stroke-dashoffset="0"><title>Both: ${bothSubjects} (${bothPct}%)</title></circle>
            <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#001871" stroke-width="12" stroke-dasharray="${testOnlyArc} ${circumference}" stroke-dashoffset="${-bothArc}"><title>Test Only: ${testOnlySubjects} (${testOnlyPct}%)</title></circle>
            <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#ba0c2f" stroke-width="12" stroke-dasharray="${intOnlyArc} ${circumference}" stroke-dashoffset="${-(bothArc + testOnlyArc)}"><title>Interactive Only: ${intOnlySubjects} (${intOnlyPct}%)</title></circle>
          ` : ""}
        </svg>
        <div class="donut-center">
          <span class="donut-pct">${bothPct}%</span>
          <span class="donut-lbl">Both</span>
        </div>
      </div>
      <div class="donut-bars">
        ${subjectBarsHtml}
        <div class="chart-legend">
          <span class="legend-item"><span class="legend-swatch" style="background:#ffcd00"></span>Both (${bothSubjects})</span>
          <span class="legend-item"><span class="legend-swatch" style="background:#001871"></span>Test Only (${testOnlySubjects})</span>
          <span class="legend-item"><span class="legend-swatch" style="background:#ba0c2f"></span>Int. Only (${intOnlySubjects})</span>
        </div>
      </div>
    </div>
  `;

  // 2. Item Min–Max Range + Individual Cadet Dots (Colored by Unit when Multi-Unit)
  const allPromoDurations = unitMetricsList.flatMap(u => u.allPromoDurations);
  const itemDurations = {
    "PT Test": [],
    "Leadership": [],
    "Aerospace": [],
    "Character Dev": [],
    "Drill Test": []
  };

  let totalApprovedRowsInFile = 0;

  byCadet.forEach(rows => {
    for (let i = 0; i < rows.length; i++) {
      const cur = rows[i];
      if (cur.aprDate) totalApprovedRowsInFile++;
      const prev = i > 0 ? rows[i - 1] : null;
      const cycleStart = getCycleStartDate(cur, prev);
      if (!cycleStart) continue;

      if (!cur.isApprovedOld || isAllTime) {
        const recordItem = (key, dt) => {
          if (!dt) return;
          const d = diffDays(dt, cycleStart);
          if (d >= 0 && d <= 730) {
            itemDurations[key].push({
              days: d,
              name: cur.fullName,
              unitLabel: cur.unitLabel,
              achv: cur.achvName,
              unitColor: cur.unitColor
            });
          }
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
  const avgDaysOf = arr => arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b.days, 0) / arr.length) : null;
  const avgFloat = arr => arr.length > 0 ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : null;

  if (isMultiUnit) {
    const unitAvgText = unitMetricsList
      .filter(u => u.mean !== null)
      .map(u => `${u.label.replace(/^[A-Z]{3}-[A-Z]{2}-/, "")}: ${Math.round(u.mean)}d`)
      .join(" | ");
    document.getElementById("statAvgPromoDays").textContent = unitAvgText || "—";
  } else {
    const overallAvgPromo = avgOf(allPromoDurations);
    document.getElementById("statAvgPromoDays").textContent = overallAvgPromo !== null ? `${overallAvgPromo} Day(s)` : "—";
  }

  const itemEntries = Object.keys(itemDurations)
    .map(k => {
      const list = itemDurations[k];
      const dayVals = list.map(x => x.days);
      return {
        label: k,
        list,
        avg: avgDaysOf(list),
        min: dayVals.length > 0 ? Math.min(...dayVals) : null,
        max: dayVals.length > 0 ? Math.max(...dayVals) : null,
        count: list.length
      };
    })
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));

  const maxItemDays = Math.max(65, ...itemEntries.map(e => e.max || e.avg || 0));
  const marker56ItemPct = Math.min(100, Math.round((56 / maxItemDays) * 100));
  const jitterRows = [30, 70, 50, 22, 78, 40, 60];

  document.getElementById("chartItemPaceContainer").innerHTML = itemEntries.map(e => {
    if (e.avg === null) {
      return `
        <div class="bar-row">
          <div class="bar-label">${e.label}</div>
          <div class="bar-track-wrap"><div class="benchmark-line-v" style="left:${marker56ItemPct}%"></div></div>
          <div class="bar-val">No data</div>
        </div>
      `;
    }

    const minPct = Math.round((e.min / maxItemDays) * 100);
    const maxPct = Math.max(minPct + 2, Math.round((e.max / maxItemDays) * 100));
    const rangeWidthPct = Math.max(2, maxPct - minPct);
    const avgPct = Math.min(98, Math.max(2, Math.round((e.avg / maxItemDays) * 100)));
    const isFast = !isMultiUnit && e.avg <= 56;
    const dotClass = isFast ? "range-avg-dot is-fast" : "range-avg-dot";
    const rangeClass = isFast ? "range-span-bar is-fast" : "range-span-bar";

    const sortedPts = [...e.list].sort((a, b) => a.days - b.days);
    const ptDotsHtml = sortedPts.map((pt, idx) => {
      const leftPct = Math.min(99, Math.max(1, ((pt.days / maxItemDays) * 100).toFixed(1)));
      const topPct = jitterRows[idx % jitterRows.length];
      const unitPrefixTip = isMultiUnit && pt.unitLabel ? `[${pt.unitLabel}] ` : "";
      const ptTip = `${escapeHtml(unitPrefixTip + pt.name)} (${escapeHtml(pt.achv)}): ${pt.days}d`;
      const dotColorStyle = isMultiUnit ? `--pt-color:${pt.unitColor};` : "";
      return `<span class="range-pt-dot${isMultiUnit ? " is-multi-pt" : ""}" style="left:${leftPct}%; top:${topPct}%; ${dotColorStyle}" data-tip="${ptTip}"></span>`;
    }).join("");

    return `
      <div class="bar-row">
        <div class="bar-label">${e.label}</div>
        <div class="bar-track-wrap">
          <div class="bar-track-inner range-track-inner">
            <div class="${rangeClass}" style="left:${minPct}%; width:${rangeWidthPct}%;"></div>
            ${ptDotsHtml}
            <div class="${dotClass}" style="left:${avgPct}%;"></div>
          </div>
          <div class="benchmark-line-v" style="left:${marker56ItemPct}%" title="56-day promotion cycle"></div>
        </div>
        <div class="bar-val">${e.avg}d (${e.min}–${e.max}d)</div>
      </div>
    `;
  }).join("");

  // 3. Vertical Range + Individual Cadet Dots + Average Dot by Award (Side-by-Side per Unit when Multi-Unit)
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

  const awardsPresent = ALL_CAP_PROMOTIONS.filter(p =>
    unitMetricsList.some(u => u.promoDurationsByAward.has(p.name))
  );

  if (awardsPresent.length === 0) {
    const reasonMsg = totalApprovedRowsInFile === 0
      ? "This report only contains unapproved current rows (no AprDate values). Export the full history report from eServices to view promotion pace."
      : "Approved promotions were found, but prior promotion dates or JoinDate are missing to calculate days elapsed.";
    promoPaceEl.innerHTML = `<div class="empty-row">${reasonMsg}</div>`;
  } else {
    const allAwardDurations = unitMetricsList.flatMap(u =>
      Array.from(u.promoDurationsByAward.values()).flat().map(x => x.days)
    );
    const maxAwardDays = Math.max(130, ...allAwardDurations);
    const line56BottomPct = Math.min(100, Math.round((56 / maxAwardDays) * 100));

    let slowLinesHtml = "";
    for (let dayMark = 120; dayMark <= maxAwardDays; dayMark += 60) {
      const hasNearbyData = allAwardDurations.some(d => Math.abs(d - dayMark) <= 35);
      if (!hasNearbyData) continue;

      const months = Math.round(dayMark / 30);
      const bottomPct = Math.min(100, Math.round((dayMark / maxAwardDays) * 100));
      const isPrimary120 = dayMark === 120;
      const lineClass = isPrimary120 ? "benchmark-line-h is-slow-line" : "benchmark-line-h is-step-line";
      const tagClass = isPrimary120 ? "benchmark-tag is-slow-tag" : "benchmark-tag is-step-tag";

      slowLinesHtml += `
        <div class="${lineClass}" style="bottom:${bottomPct}%">
          <span class="${tagClass}">${dayMark}d (${months}-mo)</span>
        </div>
      `;
    }

    const colJitterX = [32, 68, 50, 24, 76, 40, 60];
    const numUnits = unitMetricsList.length;

    const columnsHtml = awardsPresent.map(p => {
      if (!isMultiUnit) {
        const list = unitMetricsList[0].promoDurationsByAward.get(p.name) || [];
        const dayVals = list.map(x => x.days);
        const avg = avgDaysOf(list);
        const min = Math.min(...dayVals);
        const max = Math.max(...dayVals);
        const minPct = Math.round((min / maxAwardDays) * 100);
        const maxPct = Math.max(minPct + 2, Math.round((max / maxAwardDays) * 100));
        const rangeHeightPct = Math.max(2, maxPct - minPct);
        const avgPct = Math.min(97, Math.max(3, Math.round((avg / maxAwardDays) * 100)));

        let toneClass = "";
        if (avg <= 70) toneClass = " is-fast";
        else if (avg > 120) toneClass = " is-slow";

        const sortedPts = [...list].sort((a, b) => a.days - b.days);
        const ptDotsHtml = sortedPts.map((pt, idx) => {
          const bottomPct = Math.min(99, Math.max(1, ((pt.days / maxAwardDays) * 100).toFixed(1)));
          const leftPct = colJitterX[idx % colJitterX.length];
          const ptTip = `${escapeHtml(pt.name)}: ${pt.days}d`;
          return `<span class="col-pt-dot${toneClass}" style="bottom:${bottomPct}%; left:${leftPct}%;" data-tip="${ptTip}"></span>`;
        }).join("");

        return `
          <div class="col-item is-range-col">
            <span class="col-val" style="bottom:${Math.min(96, maxPct + 2)}%;">${avg}d</span>
            <div class="col-range-bar${toneClass}" style="bottom:${minPct}%; height:${rangeHeightPct}%;"></div>
            ${ptDotsHtml}
            <div class="col-avg-dot${toneClass}" style="bottom:${avgPct}%;"></div>
          </div>
        `;
      }

      let subLayersHtml = "";
      let highestTopPct = 0;

      unitMetricsList.forEach((u, uIdx) => {
        const list = u.promoDurationsByAward.get(p.name);
        if (!list || list.length === 0) return;

        const dayVals = list.map(x => x.days);
        const avg = avgDaysOf(list);
        const min = Math.min(...dayVals);
        const max = Math.max(...dayVals);
        const minPct = Math.round((min / maxAwardDays) * 100);
        const maxPct = Math.max(minPct + 2, Math.round((max / maxAwardDays) * 100));
        const rangeHeightPct = Math.max(2, maxPct - minPct);
        const avgPct = Math.min(97, Math.max(3, Math.round((avg / maxAwardDays) * 100)));
        if (maxPct > highestTopPct) highestTopPct = maxPct;

        const laneCenterPct = Math.round(((uIdx + 1) / (numUnits + 1)) * 100);

        const sortedPts = [...list].sort((a, b) => a.days - b.days);
        const ptDotsHtml = sortedPts.map((pt, idx) => {
          const bottomPct = Math.min(99, Math.max(1, ((pt.days / maxAwardDays) * 100).toFixed(1)));
          const jitterOffset = (idx % 3 - 1) * 5;
          const ptTip = `[${escapeHtml(u.label)}] ${escapeHtml(pt.name)}: ${pt.days}d`;
          return `<span class="col-pt-dot is-multi-pt" style="bottom:${bottomPct}%; left:calc(${laneCenterPct}% + ${jitterOffset}px); --pt-color:${u.color.hex};" data-tip="${ptTip}"></span>`;
        }).join("");

        subLayersHtml += `
          <div class="col-range-bar" style="left:${laneCenterPct}%; bottom:${minPct}%; height:${rangeHeightPct}%; width:10px; background-color:${u.color.tint};"></div>
          ${ptDotsHtml}
          <div class="col-avg-dot" style="left:${laneCenterPct}%; bottom:${avgPct}%; background-color:${u.color.hex};" title="${escapeHtml(u.label)} ${escapeHtml(p.name)} Avg: ${avg}d"></div>
        `;
      });

      const multiLabel = unitMetricsList
        .map(u => {
          const list = u.promoDurationsByAward.get(p.name);
          return list && list.length ? `${avgDaysOf(list)}d` : "—";
        })
        .join("/");

      return `
        <div class="col-item is-range-col" style="min-width:${Math.max(44, numUnits * 22)}px;">
          <span class="col-val" style="bottom:${Math.min(96, highestTopPct + 2)}%;">${multiLabel}</span>
          ${subLayersHtml}
        </div>
      `;
    }).join("");

    const labelsHtml = awardsPresent.map(p => {
      const meta = getPromotionMeta(p.name);
      const imgHtml = meta.icon
        ? `<img src="${escapeHtml(meta.icon)}" alt="${escapeHtml(meta.grade || p.name)}" class="col-rank-icon" onerror="this.style.display='none'" />`
        : "";
      return `
        <div class="col-lbl" style="min-width:${isMultiUnit ? Math.max(44, numUnits * 22) : 34}px;" title="${escapeHtml(p.name)} (${escapeHtml(meta.grade)})">
          ${imgHtml}
          <span>${escapeHtml(shortAwardLabel(p.name))}</span>
        </div>
      `;
    }).join("");

    const multiLegendHtml = isMultiUnit ? `
      <div class="chart-legend" style="margin-top:8px;">
        ${unitMetricsList.map(u => `<span class="legend-item"><span class="legend-swatch" style="background:${u.color.hex}"></span>${escapeHtml(u.label)}</span>`).join("")}
      </div>
    ` : "";

    promoPaceEl.innerHTML = `
      <div class="col-chart-wrap" style="overflow-x:auto;">
        <div class="col-chart-grid" style="height: 175px;">
          ${slowLinesHtml}
          <div class="benchmark-line-h" style="bottom:${line56BottomPct}%">
            <span class="benchmark-tag">56 Days (8-wk)</span>
          </div>
          ${columnsHtml}
        </div>
        <div class="col-labels-row">
          ${labelsHtml}
        </div>
        ${multiLegendHtml}
      </div>
    `;
  }

  // 4. Actionable Requirement Bottlenecks
  const unapprovedCadets = allEvaluated.filter(r => !r.isApprovedOld);
  const bottleneckEl = document.getElementById("chartBottlenecksContainer");
  const bottleneckSummaryEl = document.getElementById("bottleneckSummary");

  if (bottleneckEl) {
    const totalUnapr = unapprovedCadets.length;
    if (bottleneckSummaryEl) bottleneckSummaryEl.textContent = `${totalUnapr} active cadet${totalUnapr === 1 ? "" : "s"} in progress`;

    if (totalUnapr === 0) {
      bottleneckEl.innerHTML = `<div class="empty-row">No unapproved active promotion rows found.</div>`;
    } else {
      const bottleneckItems = [
        { label: "Drill Test", missing: unapprovedCadets.filter(r => r.needed.some(n => n.code === "DRILL")).length, applicable: unapprovedCadets.filter(r => r.requiresDrill).length },
        { label: "Aerospace", missing: unapprovedCadets.filter(r => r.needed.some(n => n.code === "AE")).length, applicable: unapprovedCadets.filter(r => r.requiresAE).length },
        { label: "Leadership", missing: unapprovedCadets.filter(r => r.needed.some(n => n.code === "LEAD")).length, applicable: unapprovedCadets.filter(r => r.requiresLeadership).length },
        { label: "Character Dev", missing: unapprovedCadets.filter(r => r.needed.some(n => n.code === "CD")).length, applicable: unapprovedCadets.filter(r => r.requiresCD).length },
        { label: "PT Test", missing: unapprovedCadets.filter(r => r.ptStatus !== "VALID").length, applicable: totalUnapr },
        { label: "Onboarding / SDA", missing: unapprovedCadets.filter(r => r.needed.some(n => ["WELCOME", "EXPECT", "UNIFORM", "STAFF", "ORAL", "WRITE", "ESSAY", "SPEECH"].includes(n.code))).length, applicable: totalUnapr }
      ].sort((a, b) => (b.applicable > 0 ? b.missing / b.applicable : 0) - (a.applicable > 0 ? a.missing / a.applicable : 0));

      bottleneckEl.innerHTML = bottleneckItems.map(b => {
        const pct = b.applicable > 0 ? Math.round((b.missing / b.applicable) * 100) : 0;
        const fillClass = pct >= 50 ? "bar-fill-int" : "bar-fill-pace";
        const tipText = `Missing: ${b.missing} of ${b.applicable} (${pct}%)`;
        return `
          <div class="bar-row">
            <div class="bar-label">${b.label}</div>
            <div class="bar-track-wrap">
              <div class="bar-track-inner">
                <div class="${fillClass}" style="width:${pct}%" data-tip="${tipText}"></div>
              </div>
            </div>
            <div class="bar-val">${b.missing} / ${b.applicable} (${pct}%)</div>
          </div>
        `;
      }).join("");
    }
  }

  // 5. Subject Score Comparison & Past-Due Cadets
  const subjectCompareEl = document.getElementById("chartSubjectCompareContainer");
  if (subjectCompareEl) {
    const leadScores = [];
    const aeScores = [];
    activeScopeRows.forEach(r => {
      if (r.leadPassedExam && r.leadScore > 0) leadScores.push(r.leadScore);
      if (r.aePassedExam && r.aeScore > 0) aeScores.push(r.aeScore);
    });

    const leadAvg = avgFloat(leadScores);
    const aeAvg = avgFloat(aeScores);
    const scopeLabel = isAllTime ? "All-Time" : "Current";

    subjectCompareEl.innerHTML = `
      <div class="bar-row">
        <div class="bar-label">Leadership (${scopeLabel})</div>
        <div class="bar-track-wrap">
          <div class="bar-track-inner">
            <div class="bar-fill-test" style="width:${leadAvg || 0}%" data-tip="Lead Avg: ${leadAvg ? leadAvg + '%' : 'N/A'} (${leadScores.length} exams)"></div>
          </div>
          <div class="benchmark-line-v" style="left:80%" title="80% Passing Score"></div>
        </div>
        <div class="bar-val">${leadAvg ? `${leadAvg}% (${leadScores.length})` : "No exams"}</div>
      </div>
      <div class="bar-row">
        <div class="bar-label">Aerospace (${scopeLabel})</div>
        <div class="bar-track-wrap">
          <div class="bar-track-inner">
            <div class="bar-fill-fast" style="width:${aeAvg || 0}%" data-tip="AE Avg: ${aeAvg ? aeAvg + '%' : 'N/A'} (${aeScores.length} exams)"></div>
          </div>
          <div class="benchmark-line-v" style="left:80%" title="80% Passing Score"></div>
        </div>
        <div class="bar-val">${aeAvg ? `${aeAvg}% (${aeScores.length})` : "No exams"}</div>
      </div>
    `;
  }

  const stalledBody = document.getElementById("stalledCadetsBody");
  const stalledSummaryEl = document.getElementById("stalledSummary");
  if (stalledBody) {
    const pastDueCadets = unapprovedCadets
      .filter(r => r.eligDate && diffDays(refDt, r.eligDate) > 0)
      .map(r => ({ ...r, daysPast: diffDays(refDt, r.eligDate) }))
      .sort((a, b) => b.daysPast - a.daysPast);

    if (stalledSummaryEl) stalledSummaryEl.textContent = `${pastDueCadets.length} past eligibility date`;

    if (pastDueCadets.length === 0) {
      stalledBody.innerHTML = `<tr><td colspan="4" class="empty-row">No cadets are currently past their promotion eligibility date.</td></tr>`;
    } else {
      stalledBody.innerHTML = pastDueCadets.slice(0, 10).map(c => {
        const missingLabels = c.substantiveNeeded.map(n => n.code);
        const blockerHtml = c.isBoardReady
          ? `<span class="cell-status st-elig">Ready for Approval</span>`
          : `<span class="signoff-needed">${escapeHtml(missingLabels.join(", "))}</span>`;
        const daysTone = c.daysPast > 30 ? "st-need" : "st-warn";
        return `
          <tr>
            <td>${renderUnitPillHtml(c)} <span class="cadet-name">${escapeHtml(c.fullName)}</span></td>
            <td><span class="achv-label">${escapeHtml(c.achvName)}</span></td>
            <td class="cell-center"><span class="cell-status ${daysTone}">+${c.daysPast}d</span></td>
            <td>${blockerHtml}</td>
          </tr>
        `;
      }).join("");
    }
  }

  // 6. All-Time Completed Promotions & Milestones by Award (with Year-by-Year Counts)
  const MILESTONE_NAMES = new Set(["Wright Brothers", "Billy Mitchell", "Amelia Earhart", "Ira C. Eaker", "General Carl A. Spaatz"]);
  const awardCountsMap = new Map();
  let totalAllTimeApproved = 0;

  allEvaluated.forEach(r => {
    if (!r.aprDate) return;
    const dt = r.aprDate instanceof Date ? r.aprDate : new Date(r.aprDate);
    const yr = !Number.isNaN(dt.getTime()) ? dt.getFullYear() : "Unknown";

    if (!awardCountsMap.has(r.achvName)) {
      awardCountsMap.set(r.achvName, { name: r.achvName, total: 0, standard: 0, honor: 0, byYear: new Map(), isMilestone: MILESTONE_NAMES.has(r.achvName) });
    }
    const bucket = awardCountsMap.get(r.achvName);
    bucket.total++;
    totalAllTimeApproved++;
    if (r.hasAchievementHonor) bucket.honor++;
    else bucket.standard++;
    bucket.byYear.set(yr, (bucket.byYear.get(yr) || 0) + 1);
  });

  const yearlyChartEl = document.getElementById("chartPromotionsByYearContainer");
  const yearlySummaryEl = document.getElementById("yearlyMilestonesSummary");
  const yearlyPanelHead = yearlyChartEl?.closest(".stat-panel")?.querySelector(".stat-panel-head h3");

  if (yearlyPanelHead) yearlyPanelHead.textContent = "All-Time Completed Promotions & Milestones by Award";
  if (yearlySummaryEl) yearlySummaryEl.textContent = `${totalAllTimeApproved} total completed all-time`;

  if (yearlyChartEl) {
    const awardBreakdownEntries = ALL_CAP_PROMOTIONS
      .filter(p => awardCountsMap.has(p.name))
      .map(p => ({ ...awardCountsMap.get(p.name), icon: p.icon, grade: p.grade }));

    if (awardBreakdownEntries.length === 0) {
      yearlyChartEl.innerHTML = `<div class="empty-row">No approved promotions (AprDate) found in report.</div>`;
    } else {
      const maxAwardCount = Math.max(1, ...awardBreakdownEntries.map(a => a.total));
      const awardBarsHtml = awardBreakdownEntries.map(a => {
        const stdPct = Math.round((a.standard / maxAwardCount) * 100);
        const honorPct = Math.round((a.honor / maxAwardCount) * 100);
        const primaryFillClass = a.isMilestone ? "bar-fill-int" : "bar-fill-test";
        const primaryTipLabel = a.isMilestone ? "Milestone" : "Standard";
        const iconHtml = a.icon ? `<img src="${escapeHtml(a.icon)}" alt="${escapeHtml(a.grade || a.name)}" class="rank-icon-sm" onerror="this.style.display='none'" />` : "";
        const yearBreakdownText = Array.from(a.byYear.entries())
          .sort((x, y) => String(x[0]).localeCompare(String(y[0])))
          .map(([yr, cnt]) => `${cnt} in ${yr}`)
          .join(", ");
        const honorTag = a.honor > 0 ? ` • ★ ${a.honor} Honor` : "";

        return `
          <div class="bar-row">
            <div class="bar-label">${iconHtml}${escapeHtml(a.name)}</div>
            <div class="bar-track-wrap">
              <div class="bar-track-inner">
                <div class="${primaryFillClass}" style="width:${stdPct}%" data-tip="${primaryTipLabel}: ${a.standard} (${yearBreakdownText})"></div>
                <div class="bar-fill-honor" style="width:${honorPct}%" data-tip="Honor Credit: ${a.honor}"></div>
              </div>
            </div>
            <div class="bar-val"><strong>${a.total}</strong> (${yearBreakdownText}${honorTag})</div>
          </div>
        `;
      }).join("");

      yearlyChartEl.innerHTML = `
        ${awardBarsHtml}
        <div class="chart-legend" style="margin-top: 10px;">
          <span class="legend-item"><span class="legend-swatch" style="background:#001871"></span>Achievement</span>
          <span class="legend-item"><span class="legend-swatch" style="background:#ba0c2f"></span>Milestone Award</span>
          <span class="legend-item"><span class="legend-swatch" style="background:#ffcd00"></span>Honor Credit (★)</span>
        </div>
      `;
    }
  }

  // 7. Interactive vs. Tests by Phase
  const phaseOrder = [
    { key: "Phase I", label: "Phase I (Learning)" },
    { key: "Phase II", label: "Phase II (Leadership)" },
    { key: "Phase III", label: "Phase III (Command)" },
    { key: "Phase IV", label: "Phase IV (Executive)" }
  ];

  const phaseIntEl = document.getElementById("chartInteractiveByPhaseContainer");
  if (phaseIntEl) {
    const phaseModStats = { "Phase I": { tests: 0, ints: 0 }, "Phase II": { tests: 0, ints: 0 }, "Phase III": { tests: 0, ints: 0 }, "Phase IV": { tests: 0, ints: 0 } };
    activeScopeRows.forEach(r => {
      if (!phaseModStats[r.phase]) return;
      if (r.leadPassedExam) phaseModStats[r.phase].tests++;
      if (r.leadIntDate) phaseModStats[r.phase].ints++;
      if (r.aePassedExam) phaseModStats[r.phase].tests++;
      if (r.aeIntDate) phaseModStats[r.phase].ints++;
    });

    const phaseIntBars = phaseOrder.map(p => {
      const st = phaseModStats[p.key];
      const total = st.tests + st.ints;
      const tPct = total > 0 ? Math.round((st.tests / total) * 100) : 0;
      const iPct = total > 0 ? 100 - tPct : 0;
      const valLabel = total > 0 ? `${st.ints} Int (${iPct}%) / ${st.tests} Test` : "No completions";
      return `
        <div class="bar-row">
          <div class="bar-label">${p.key}</div>
          <div class="bar-track-wrap">
            <div class="bar-track-inner">
              <div class="bar-fill-test" style="width:${tPct}%" data-tip="Tests: ${st.tests} (${tPct}%)"></div>
              <div class="bar-fill-int" style="width:${iPct}%" data-tip="Interactive: ${st.ints} (${iPct}%)"></div>
            </div>
          </div>
          <div class="bar-val">${valLabel}</div>
        </div>
      `;
    }).join("");

    phaseIntEl.innerHTML = `
      ${phaseIntBars}
      <div class="chart-legend" style="margin-top: 10px;">
        <span class="legend-item"><span class="legend-swatch" style="background:#001871"></span>Written / Online Test</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#ba0c2f"></span>Cadet Interactive</span>
      </div>
    `;
  }

  // 8. Milestone Progression Funnel
  const funnelEl = document.getElementById("chartMilestoneFunnelContainer");
  const funnelSummaryEl = document.getElementById("funnelSummary");
  if (funnelEl) {
    const totalUnitCadets = byCadet.size;
    if (funnelSummaryEl) funnelSummaryEl.textContent = `${totalUnitCadets} cadet${totalUnitCadets === 1 ? "" : "s"} in active layers`;

    const milestones = [
      { label: "Curry (Achv 1)", minSort: 1 },
      { label: "Wright Brothers", minSort: 3.5 },
      { label: "Billy Mitchell", minSort: 8.5 },
      { label: "Amelia Earhart", minSort: 11.5 },
      { label: "Ira C. Eaker", minSort: 16.5 },
      { label: "Carl A. Spaatz", minSort: 17 }
    ];

    const cadetMaxApproved = [];
    byCadet.forEach(rows => {
      let maxSort = 0;
      rows.forEach(r => { if (r.aprDate && r.achvSortOrder > maxSort) maxSort = r.achvSortOrder; });
      cadetMaxApproved.push(maxSort);
    });

    if (totalUnitCadets === 0 || cadetMaxApproved.every(s => s === 0)) {
      funnelEl.innerHTML = `<div class="empty-row">No approved milestone records (AprDate) available to build progression funnel.</div>`;
    } else {
      funnelEl.innerHTML = milestones.map(m => {
        const reachedCount = cadetMaxApproved.filter(s => s >= m.minSort).length;
        const pct = totalUnitCadets > 0 ? Math.round((reachedCount / totalUnitCadets) * 100) : 0;
        return `
          <div class="bar-row">
            <div class="bar-label">${m.label}</div>
            <div class="bar-track-wrap">
              <div class="bar-track-inner">
                <div class="bar-fill-fast" style="width:${pct}%" data-tip="${reachedCount} / ${totalUnitCadets} (${pct}%)"></div>
              </div>
            </div>
            <div class="bar-val">${reachedCount} / ${totalUnitCadets} (${pct}%)</div>
          </div>
        `;
      }).join("");
    }
  }

  // 9. New Cadet 60-Day Curry Rate KPI
  const curryValEl = document.getElementById("statCurry60Rate");
  const currySubEl = document.getElementById("statCurry60Sub");
  if (curryValEl && currySubEl) {
    let curryEligibleCount = 0;
    let curryWithin60Count = 0;
    byCadet.forEach(rows => {
      const curryRow = rows.find(r => r.achvSortOrder === 1 || r.achvName === "Achievement 1");
      if (curryRow && curryRow.joinDate && curryRow.aprDate) {
        const daysToCurry = diffDays(curryRow.aprDate, curryRow.joinDate);
        if (daysToCurry >= 0 && daysToCurry <= 730) {
          curryEligibleCount++;
          if (daysToCurry <= 60) curryWithin60Count++;
        }
      }
    });

    if (curryEligibleCount > 0) {
      const curryPct = Math.round((curryWithin60Count / curryEligibleCount) * 100);
      curryValEl.textContent = `${curryPct}%`;
      currySubEl.textContent = `60d Curry (${curryWithin60Count}/${curryEligibleCount})`;
    } else {
      curryValEl.textContent = "—";
      currySubEl.textContent = "60d Curry Rate";
    }
  }

  // 10. Monthly Promotion Activity
  const monthlyEl = document.getElementById("chartMonthlyPromosContainer");
  const monthlySummaryEl = document.getElementById("monthlyPromoSummary");
  const monthlyPanelHead = monthlyEl?.closest(".stat-panel")?.querySelector(".stat-panel-head h3");
  if (monthlyPanelHead) {
    monthlyPanelHead.textContent = isAllTime ? "All-Time Monthly Promotion Activity" : "Monthly Promotion Activity (Last 12 Months)";
  }

  if (monthlyEl) {
    const monthBuckets = [];
    const bucketMap = new Map();
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    let startYear = refDt.getFullYear();
    let startMonth = refDt.getMonth() - 11;

    if (isAllTime) {
      let minDate = null;
      promoScopeSet.forEach(r => {
        if (!r.aprDate) return;
        const dt = r.aprDate instanceof Date ? r.aprDate : new Date(r.aprDate);
        if (!Number.isNaN(dt.getTime()) && (!minDate || dt < minDate)) minDate = dt;
      });
      if (minDate) {
        startYear = minDate.getFullYear();
        startMonth = minDate.getMonth();
      }
    }

    const startCursor = new Date(startYear, startMonth, 1);
    const endCursor = new Date(refDt.getFullYear(), refDt.getMonth(), 1);

    for (let d = new Date(startCursor); d <= endCursor; d.setMonth(d.getMonth() + 1)) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = `${monthNames[d.getMonth()]} '${String(d.getFullYear()).slice(-2)}`;
      const entry = { key, label, count: 0 };
      monthBuckets.push(entry);
      bucketMap.set(key, entry);
    }

    let windowTotal = 0;
    promoScopeSet.forEach(r => {
      if (!r.aprDate) return;
      const dt = r.aprDate instanceof Date ? r.aprDate : new Date(r.aprDate);
      if (Number.isNaN(dt.getTime())) return;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      if (bucketMap.has(key)) {
        bucketMap.get(key).count++;
        windowTotal++;
      }
    });

    if (monthlySummaryEl) {
      monthlySummaryEl.textContent = isAllTime
        ? `${windowTotal} promotion${windowTotal === 1 ? "" : "s"} across ${monthBuckets.length} months`
        : `${windowTotal} promotion${windowTotal === 1 ? "" : "s"} in last 12 months`;
    }

    if (windowTotal === 0 && isAllTime) {
      monthlyEl.innerHTML = `<div class="empty-row">No approved promotion dates (AprDate) found in report.</div>`;
    } else {
      const maxMonthCount = Math.max(1, ...monthBuckets.map(b => b.count));
      const colsHtml = monthBuckets.map(b => {
        const hPct = b.count > 0 ? Math.max(8, Math.round((b.count / maxMonthCount) * 100)) : 2;
        const colClass = b.count > 0 ? "col-bar col-bar-pace" : "col-bar";
        const mutedStyle = b.count === 0 ? "height:2%; opacity:0.2;" : `height:${hPct}%;`;
        return `
          <div class="col-item" title="${b.label}: ${b.count} promotion${b.count === 1 ? "" : "s"}">
            <span class="col-val">${b.count}</span>
            <div class="${colClass}" style="${mutedStyle}"></div>
          </div>
        `;
      }).join("");

      const lblsHtml = monthBuckets.map(b => `<div class="col-lbl"><span>${b.label}</span></div>`).join("");
      monthlyEl.innerHTML = `
        <div class="col-chart-wrap" style="overflow-x: auto;">
          <div class="col-chart-grid">${colsHtml}</div>
          <div class="col-labels-row">${lblsHtml}</div>
        </div>
      `;
    }
  }

  // 11. Cadets per Phase
  const phaseSourceRows = isAllTime ? allEvaluated : allEvaluated.filter(r => !r.isApprovedOld);
  const phaseCounts = { "Phase I": 0, "Phase II": 0, "Phase III": 0, "Phase IV": 0 };
  phaseSourceRows.forEach(c => { if (phaseCounts[c.phase] !== undefined) phaseCounts[c.phase]++; });

  const totalPhaseRows = phaseSourceRows.length;
  const phaseChartEl = document.getElementById("chartCadetsPerPhaseContainer");
  if (phaseChartEl) {
    const phasePanelHead = phaseChartEl.closest(".stat-panel")?.querySelector(".stat-panel-head h3");
    if (phasePanelHead) phasePanelHead.textContent = isAllTime ? "All-Time Achievements by Phase" : "Current Cadets by Phase";
    const phaseSummaryEl = document.getElementById("phaseTotalSummary");
    if (phaseSummaryEl) phaseSummaryEl.textContent = isAllTime ? `${totalPhaseRows} total records` : `${totalPhaseRows} active cadets`;

    phaseChartEl.innerHTML = phaseOrder.map(p => {
      const cnt = phaseCounts[p.key] || 0;
      const pct = totalPhaseRows > 0 ? Math.round((cnt / totalPhaseRows) * 100) : 0;
      return `
        <div class="bar-row">
          <div class="bar-label">${p.label}</div>
          <div class="bar-track-wrap">
            <div class="bar-track-inner">
              <div class="bar-fill-pace" style="width:${pct}%" data-tip="${cnt} (${pct}%)"></div>
            </div>
          </div>
          <div class="bar-val">${cnt} (${pct}%)</div>
        </div>
      `;
    }).join("");
  }

  // 12. Top Scorers & Honor Credit Leaderboards
  const cadetStatsMap = new Map();
  const singleExamEntries = [];
  let totalHonorCredits = 0;

  activeScopeRows.forEach(r => {
    const key = `${r.unitLabel}::${r.CAPID}`;
    if (!cadetStatsMap.has(key)) {
      cadetStatsMap.set(key, { CAPID: r.CAPID, fullName: r.fullName, unitLabel: r.unitLabel, unitColor: r.unitColor, scores: [], interactiveCount: 0, honorCount: 0 });
    }
    const entry = cadetStatsMap.get(key);

    if (r.hasAchievementHonor) { entry.honorCount++; totalHonorCredits++; }
    if (r.leadIntDate) entry.interactiveCount++;
    if (r.aeIntDate) entry.interactiveCount++;

    if (r.leadPassedExam && r.leadScore > 0) {
      entry.scores.push(r.leadScore);
      singleExamEntries.push({ CAPID: r.CAPID, fullName: r.fullName, unitLabel: r.unitLabel, unitColor: r.unitColor, awardSubject: `${r.achvName} — Lead`, score: r.leadScore, date: r.leadExamDate, hasHonor: r.hasAchievementHonor });
    }
    if (r.aePassedExam && r.aeScore > 0) {
      entry.scores.push(r.aeScore);
      singleExamEntries.push({ CAPID: r.CAPID, fullName: r.fullName, unitLabel: r.unitLabel, unitColor: r.unitColor, awardSubject: `${r.achvName} — AE`, score: r.aeScore, date: r.aeExamDate, hasHonor: r.hasAchievementHonor });
    }
  });

  document.getElementById("statHonorCount").textContent = totalHonorCredits;
  document.getElementById("statTotalExams").textContent = singleExamEntries.length;

  const avgBody = document.getElementById("topAvgScorersBody");
  const avgPanelHead = avgBody.closest(".stat-panel")?.querySelector(".stat-panel-head h3");
  if (avgPanelHead) avgPanelHead.textContent = isAllTime ? "Top All-Time Average" : "Top Current / Latest Average";

  const avgRankings = Array.from(cadetStatsMap.values())
    .filter(c => c.scores.length > 0)
    .map(c => ({ ...c, avgScore: Number((c.scores.reduce((a, b) => a + b, 0) / c.scores.length).toFixed(1)) }))
    .sort((a, b) => b.avgScore - a.avgScore || b.honorCount - a.honorCount || b.scores.length - a.scores.length || a.fullName.localeCompare(b.fullName))
    .slice(0, 15);

  if (avgRankings.length === 0) {
    avgBody.innerHTML = `<tr><td colspan="6" class="empty-row">No scored exams found in selected scope.</td></tr>`;
  } else {
    avgBody.innerHTML = avgRankings.map((c, idx) => {
      const star = c.honorCount > 0 ? `${renderHonorStarHtml("Honor Credit Earned")} ` : "";
      const honorCell = c.honorCount > 0 ? `<span class="honor-badge">${renderHonorStarHtml("Honor Credit")} ${c.honorCount}</span>` : `<span class="st-na">&mdash;</span>`;
      return `
        <tr>
          <td class="col-num">${idx + 1}</td>
          <td>${renderUnitPillHtml(c)} ${star}<span class="cadet-name">${escapeHtml(c.fullName)}</span></td>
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
  if (singlePanelHead) singlePanelHead.textContent = isAllTime ? "Top All-Time Single Exams" : "Top Current / Latest Single Exams";

  const singleRankings = singleExamEntries
    .sort((a, b) => b.score - a.score || (b.hasHonor ? 1 : 0) - (a.hasHonor ? 1 : 0) || a.fullName.localeCompare(b.fullName))
    .slice(0, 15);

  if (singleRankings.length === 0) {
    singleBody.innerHTML = `<tr><td colspan="5" class="empty-row">No single exam scores found in selected scope.</td></tr>`;
  } else {
    singleBody.innerHTML = singleRankings.map((e, idx) => {
      const star = e.hasHonor ? `${renderHonorStarHtml("Honor Credit Earned")} ` : "";
      const honorCell = e.hasHonor ? `<span class="honor-badge">${renderHonorStarHtml("Honor Credit")} Honor</span>` : `<span class="st-na">&mdash;</span>`;
      return `
        <tr>
          <td class="col-num">${idx + 1}</td>
          <td>${renderUnitPillHtml(e)} ${star}<span class="cadet-name">${escapeHtml(e.fullName)}</span></td>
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
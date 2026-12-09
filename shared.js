"use strict";

const SESSION_STORAGE_KEY = "cap_promotion_tracker_session_v2";
const HONOR_STAR_ICON = "images/star.png";

const UNIT_LAYER_PALETTE = [
  { name: "CAP Blue",  hex: "#001871", tint: "rgba(0, 24, 113, 0.14)" },
  { name: "CAP Red",   hex: "#ba0c2f", tint: "rgba(186, 12, 47, 0.14)" },
  { name: "Emerald",   hex: "#15803d", tint: "rgba(21, 128, 61, 0.14)" },
  { name: "Amber",     hex: "#b45309", tint: "rgba(180, 83, 9, 0.14)" },
  { name: "Purple",    hex: "#6d28d9", tint: "rgba(109, 40, 217, 0.14)" },
  { name: "Teal",      hex: "#0f766e", tint: "rgba(15, 118, 110, 0.14)" },
  { name: "Slate",     hex: "#334155", tint: "rgba(51, 65, 85, 0.14)" }
];

const ALL_CAP_PROMOTIONS = [
  // Phase I — The Learning Phase (Airmen)
  { name: "Achievement 1", order: 1, phase: "Phase I", grade: "C/Amn", icon: "images/grade/CAmn.svg" },
  { name: "Achievement 2", order: 2, phase: "Phase I", grade: "C/A1C", icon: "images/grade/Ca1c.svg" },
  { name: "Achievement 3", order: 3, phase: "Phase I", grade: "C/SrA", icon: "images/grade/Csra.svg" },
  { name: "Wright Brothers", order: 3.5, phase: "Phase I", grade: "C/SSgt", icon: "images/grade/Cssgt.svg" },

  // Phase II — The Leadership Phase (NCOs)
  { name: "Achievement 4", order: 4, phase: "Phase II", grade: "C/TSgt", icon: "images/grade/Ctsgt.svg" },
  { name: "Achievement 5", order: 5, phase: "Phase II", grade: "C/MSgt", icon: "images/grade/Cmsgt.svg" },
  { name: "Achievement 6", order: 6, phase: "Phase II", grade: "C/SMSgt", icon: "images/grade/Csmsgt.svg" },
  { name: "Achievement 7", order: 7, phase: "Phase II", grade: "C/CMSgt", icon: "images/grade/Ccmsgt.svg" },
  { name: "Achievement 8", order: 8, phase: "Phase II", grade: "C/CMSgt", icon: "images/grade/Ccmsgt.svg" },
  { name: "Billy Mitchell", order: 8.5, phase: "Phase II", grade: "C/2d Lt", icon: "images/grade/C2dlt.svg" },

  // Phase III — The Command Phase (Company Grade Officers)
  { name: "Achievement 9", order: 9, phase: "Phase III", grade: "C/2d Lt", icon: "images/grade/C2dlt.svg" },
  { name: "Achievement 10", order: 10, phase: "Phase III", grade: "C/1st Lt", icon: "images/grade/C1stLt.svg" },
  { name: "Achievement 11", order: 11, phase: "Phase III", grade: "C/1st Lt", icon: "images/grade/C1stlt.svg" },
  { name: "Amelia Earhart", order: 11.5, phase: "Phase III", grade: "C/Capt", icon: "images/grade/Ccapt.svg" },

  // Phase IV — The Executive Phase (Field Grade Officers)
  { name: "Achievement 12", order: 12, phase: "Phase IV", grade: "C/Capt", icon: "images/grade/Ccapt.svg" },
  { name: "Achievement 13", order: 13, phase: "Phase IV", grade: "C/Capt", icon: "images/grade/Ccapt.svg" },
  { name: "Achievement 14", order: 14, phase: "Phase IV", grade: "C/Maj", icon: "images/grade/Cmaj.png" },
  { name: "Achievement 15", order: 15, phase: "Phase IV", grade: "C/Maj", icon: "images/grade/Cmaj.png" },
  { name: "Achievement 16", order: 16, phase: "Phase IV", grade: "C/Maj", icon: "images/grade/Cmaj.png" },
  { name: "Ira C. Eaker", order: 16.5, phase: "Phase IV", grade: "C/Lt Col", icon: "images/grade/Cltcol.png" },
  { name: "General Carl A. Spaatz", order: 17, phase: "Phase IV", grade: "C/Col", icon: "images/grade/Ccol.png" }
];

function getPromotionMeta(achvName) {
  return ALL_CAP_PROMOTIONS.find(p => p.name.toLowerCase() === achvName.toLowerCase()) || {
    name: achvName,
    order: 99,
    phase: "",
    grade: "",
    icon: ""
  };
}

function renderUnitPillHtml(c) {
  const activeCount = Array.isArray(state.datasets) ? state.datasets.filter(d => d.enabled).length : 0;
  if (activeCount <= 1 || !c || !c.unitLabel) return "";
  const shortLabel = c.unitLabel.replace(/^[A-Z]{3}-[A-Z]{2}-/, "");
  return `<span class="cadet-unit-tag" style="background-color:${escapeHtml(c.unitColor || "#001871")};" title="${escapeHtml(c.unitLabel)}">${escapeHtml(shortLabel)}</span>`;
}

function renderHonorStarHtml(titleText = "Honor Credit") {
  const safeTitle = escapeHtml(titleText);
  return `<img src="${escapeHtml(HONOR_STAR_ICON)}" alt="Honor Credit" title="${safeTitle}" class="honor-star-img" onerror="this.outerHTML='<span class=\\'honor-star\\' title=\\'${safeTitle}\\'>&#9733;</span>'" />`;
}

function renderPromotionBadgeHtml(achvName, approvedNoteHtml = "") {
  const meta = getPromotionMeta(achvName);
  const imgHtml = meta.icon
    ? `<img src="${escapeHtml(meta.icon)}" alt="${escapeHtml(meta.grade || achvName)}" class="rank-icon" onerror="this.style.display='none'" />`
    : "";

  return `
    <div class="promo-cell-wrap">
      ${imgHtml}
      <div class="promo-text-wrap">
        <span class="achv-label">${escapeHtml(achvName)}</span>${approvedNoteHtml}
      </div>
    </div>
  `;
}

function createInitialState() {
  return {
    fileName: "",
    unit: "",
    reportDate: formatISODate(new Date()),
    datasets: [],
    rawCadets: [],
    search: "",
    achvFilter: "ALL",
    statusFilter: "ALL",
    sortBy: "achv",
    hideOldPromotions: true,
    expandedCapids: new Set(),
    showPtExpNotes: false,
    statsScope: "current"
  };
}

let state = createInitialState();

function getActivePage() {
  return document.body?.getAttribute("data-page") || "roster";
}

function syncMergedRawCadets() {
  if (!Array.isArray(state.datasets)) state.datasets = [];
  const enabledSets = state.datasets.filter(d => d.enabled);

  state.rawCadets = enabledSets.flatMap(ds =>
    ds.rawCadets.map(c => ({
      ...c,
      _datasetId: ds.id,
      _unitLabel: ds.label,
      _unitColor: ds.color.hex
    }))
  );

  if (enabledSets.length === 1) {
    state.unit = enabledSets[0].label;
    state.fileName = enabledSets[0].fileName;
  } else if (enabledSets.length > 1) {
    state.unit = enabledSets.map(d => d.label).join(" vs ");
    state.fileName = `${enabledSets.length} unit sheets overlaid`;
  } else if (state.datasets.length > 0) {
    state.unit = "All Layers Hidden";
    state.fileName = `${state.datasets.length} unit sheet(s) loaded (hidden)`;
  } else {
    state.unit = "";
    state.fileName = "";
  }
}

function saveSessionState() {
  try {
    if (!state.datasets || state.datasets.length === 0) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    const payload = {
      fileName: state.fileName,
      unit: state.unit,
      reportDate: state.reportDate,
      datasets: state.datasets,
      search: state.search,
      achvFilter: state.achvFilter,
      statusFilter: state.statusFilter,
      sortBy: state.sortBy,
      hideOldPromotions: state.hideOldPromotions,
      expandedCapids: Array.from(state.expandedCapids),
      showPtExpNotes: state.showPtExpNotes,
      statsScope: state.statsScope
    };
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn("Unable to persist session state:", err);
  }
}

function restoreSessionState() {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.datasets) || saved.datasets.length === 0) {
      return false;
    }

    state = {
      fileName: String(saved.fileName || ""),
      unit: String(saved.unit || ""),
      reportDate: String(saved.reportDate || formatISODate(new Date())),
      datasets: saved.datasets,
      rawCadets: [],
      search: String(saved.search || ""),
      achvFilter: String(saved.achvFilter || "ALL"),
      statusFilter: String(saved.statusFilter || "ALL"),
      sortBy: String(saved.sortBy || "achv"),
      hideOldPromotions: saved.hideOldPromotions !== false,
      expandedCapids: new Set(Array.isArray(saved.expandedCapids) ? saved.expandedCapids : []),
      showPtExpNotes: Boolean(saved.showPtExpNotes),
      statsScope: saved.statsScope === "all" ? "all" : "current"
    };
    syncMergedRawCadets();
    return true;
  } catch (err) {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    return false;
  }
}

function purgeAllSessionData(showConfirmation = true) {
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (_) {}

  if (Array.isArray(state.datasets)) state.datasets.length = 0;
  if (Array.isArray(state.rawCadets)) state.rawCadets.length = 0;
  if (state.expandedCapids instanceof Set) state.expandedCapids.clear();
  state = createInitialState();

  const fileInput = document.getElementById("fileInput");
  if (fileInput) fileInput.value = "";

  syncSharedControls();
  renderGlobalUnitLayerBar();
  if (typeof window.renderPage === "function") window.renderPage();

  if (showConfirmation) {
    showToast("All unit sheets cleared.", "success");
  }
}

function toggleUnitLayer(id) {
  const ds = state.datasets.find(d => d.id === id);
  if (!ds) return;
  ds.enabled = !ds.enabled;
  syncMergedRawCadets();
  saveSessionState();
  renderGlobalUnitLayerBar();
  populateAchievementDropdown();
  if (typeof window.renderPage === "function") window.renderPage();
}

function removeUnitLayer(id) {
  state.datasets = state.datasets.filter(d => d.id !== id);
  state.datasets.forEach((d, idx) => {
    d.color = UNIT_LAYER_PALETTE[idx % UNIT_LAYER_PALETTE.length];
  });
  syncMergedRawCadets();
  saveSessionState();
  renderGlobalUnitLayerBar();
  populateAchievementDropdown();
  if (typeof window.renderPage === "function") window.renderPage();
}

function renderGlobalUnitLayerBar() {
  let barEl = document.getElementById("globalUnitLayerBar");
  if (!barEl) {
    const mainEl = document.querySelector("main.main-content");
    if (!mainEl) return;
    barEl = document.createElement("section");
    barEl.id = "globalUnitLayerBar";
    barEl.className = "unit-layer-bar no-print";
    mainEl.insertBefore(barEl, mainEl.firstChild);
  }

  if (!state.datasets || state.datasets.length === 0) {
    barEl.classList.add("hidden");
    return;
  }

  barEl.classList.remove("hidden");

  const pillsHtml = state.datasets.map(ds => {
    const cadetCount = new Set(ds.rawCadets.map(r => r.CAPID)).size;
    const activeStyle = ds.enabled
      ? `background-color:${ds.color.hex}; border-color:${ds.color.hex}; color:#ffffff;`
      : `background-color:#ffffff; border-color:${ds.color.hex}; color:${ds.color.hex}; opacity:0.55;`;

    return `
      <div class="unit-chip ${ds.enabled ? "is-on" : "is-off"}" style="${activeStyle}">
        <button type="button" class="unit-chip-toggle" data-unit-toggle="${ds.id}" title="Click to show/hide ${escapeHtml(ds.label)} across all pages">
          <span class="unit-chip-dot" style="background:${ds.enabled ? "#ffffff" : ds.color.hex};"></span>
          <span>${escapeHtml(ds.label)}</span>
          <span class="unit-chip-count">(${cadetCount})</span>
        </button>
        <button type="button" class="unit-chip-remove" data-unit-remove="${ds.id}" title="Remove ${escapeHtml(ds.label)}">&times;</button>
      </div>
    `;
  }).join("");

  barEl.innerHTML = `
    <div class="unit-layer-left">
      <span class="unit-layer-title">Unit Overlays:</span>
      <div class="unit-chip-list">${pillsHtml}</div>
    </div>
    <label for="addUnitOverlayInput" class="btn btn-secondary btn-sm-overlay">
      + Add Unit Sheet
      <input id="addUnitOverlayInput" type="file" accept=".xlsx,.xls,.csv" multiple class="hidden" />
    </label>
  `;

  barEl.querySelectorAll("[data-unit-toggle]").forEach(btn => {
    btn.addEventListener("click", () => toggleUnitLayer(btn.getAttribute("data-unit-toggle")));
  });

  barEl.querySelectorAll("[data-unit-remove]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      removeUnitLayer(btn.getAttribute("data-unit-remove"));
    });
  });

  const addInput = barEl.querySelector("#addUnitOverlayInput");
  if (addInput) {
    addInput.addEventListener("change", e => {
      const files = Array.from(e.target.files || []);
      files.forEach(f => handleFileUpload(f));
      e.target.value = "";
    });
  }
}

function parseDateSafe(val) {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val)) return val;
  const str = String(val).trim();
  if (!str || str === "N/A" || str === "null" || str === "undefined") return null;

  if (/^\d{5}$/.test(str)) {
    const utcDays = Math.floor(Number(str) - 25569);
    return new Date(utcDays * 86400 * 1000 + 43200000);
  }

  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0);
  }

  const parsed = new Date(str);
  if (!isNaN(parsed)) {
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0);
  }
  return null;
}

function formatShortDate(val) {
  const d = parseDateSafe(val);
  if (!d) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = String(d.getDate()).padStart(2, "0");
  return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function formatCompactDate(val) {
  const d = parseDateSafe(val);
  if (!d) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = String(d.getDate()).padStart(2, "0");
  const yr = String(d.getFullYear()).slice(-2);
  return `${day} ${months[d.getMonth()]} ${yr}`;
}

function formatISODate(d) {
  if (!d) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(dateObj, days) {
  const copy = new Date(dateObj.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function diffDays(dateA, dateB) {
  const msPerDay = 1000 * 60 * 60 * 24;
  const utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
  const utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
  return Math.floor((utcA - utcB) / msPerDay);
}

function isTruthyFlag(val) {
  if (!val) return false;
  const s = String(val).trim().toUpperCase();
  return s === "Y" || s === "YES" || s === "TRUE" || s === "1" || parseDateSafe(s) !== null;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizePromotionName(rawName) {
  const s = String(rawName || "").trim();
  if (!s) return "Unspecified";
  const lower = s.toLowerCase();
  if (lower.includes("wright")) return "Wright Brothers";
  if (lower.includes("mitchell")) return "Billy Mitchell";
  if (lower.includes("earhart")) return "Amelia Earhart";
  if (lower.includes("eaker")) return "Ira C. Eaker";
  if (lower.includes("spaatz")) return "General Carl A. Spaatz";
  const m = lower.match(/achievement\s+(\d+)/);
  if (m) return `Achievement ${parseInt(m[1], 10)}`;
  return s;
}

function evaluateCadet(raw, refDateStr) {
  const refDate = parseDateSafe(refDateStr) || new Date();
  const achv = normalizePromotionName(raw.AchvName);
  const achvLower = achv.toLowerCase();
  const promoMeta = getPromotionMeta(achv);
  const aprDate = parseDateSafe(raw.AprDate);
  const joinDate = parseDateSafe(raw.JoinDate || raw.Joined || raw.MembershipDate);
  const isApprovedOld = aprDate !== null;

  const numMatch = achvLower.match(/achievement\s+(\d+)/);
  const achvNum = numMatch ? parseInt(numMatch[1], 10) : null;

  const isWrightBros = achvLower.includes("wright");
  const isMitchell = achvLower.includes("mitchell");
  const isEarhart = achvLower.includes("earhart");
  const isEaker = achvLower.includes("eaker");
  const isSpaatz = achvLower.includes("spaatz");
  const isMilestone = isWrightBros || isMitchell || isEarhart || isEaker || isSpaatz;

  const needed = [];
  let completedTestCount = 0;
  let completedInteractiveCount = 0;

  // 1. Eligibility Date
  const eligDate = parseDateSafe(raw.NextApprovalDate);
  const isDateEligible = isApprovedOld || (!eligDate ? achvNum === 1 : eligDate.getTime() <= refDate.getTime());

  let eligStyle = "";
  let eligTitle = "";

  if (!isApprovedOld && isDateEligible) {
    const daysOverdue = eligDate ? Math.max(0, diffDays(refDate, eligDate)) : 0;
    if (daysOverdue > 0) {
      // Smoothly ramp from 0 days overdue (green) to 60+ days overdue (CAP Red)
      const ratio = Math.min(1, daysOverdue / 60);

      // Background RGB: #dcfce7 (220, 252, 231) -> #fff1f3 (255, 241, 243) via warm tint
      const bgR = Math.round(220 + (255 - 220) * Math.min(1, ratio * 1.4));
      const bgG = Math.round(252 + (226 - 252) * ratio);
      const bgB = Math.round(231 + (228 - 231) * ratio);

      // Text RGB: #166534 (22, 101, 52) -> #ba0c2f (186, 12, 47)
      const txtR = Math.round(22 + (186 - 22) * ratio);
      const txtG = Math.round(101 + (12 - 101) * ratio);
      const txtB = Math.round(52 + (47 - 52) * ratio);

      eligStyle = `background-color: rgb(${bgR}, ${bgG}, ${bgB}); color: rgb(${txtR}, ${txtG}, ${txtB});`;
      eligTitle = `${daysOverdue} day${daysOverdue === 1 ? "" : "s"} past eligibility date`;
    }
  }

  const eligCell = isApprovedOld
    ? { html: escapeHtml(`Apr ${formatCompactDate(aprDate)}`), tone: "done" }
    : {
        html: escapeHtml(eligDate ? formatCompactDate(eligDate) : (achvNum === 1 ? "Now" : "—")),
        tone: isDateEligible ? "elig" : "board",
        style: eligStyle,
        title: eligTitle
      };

  // 2. Physical Fitness (180-day window)
  const ptDate = parseDateSafe(raw.PhyFitTest);
  let ptStatus = "MISSING";
  let ptCell = { html: escapeHtml(isApprovedOld ? "—" : "CPFT"), tone: isApprovedOld ? "na" : "need" };

  if (ptDate) {
    const ptExpiresOn = addDays(ptDate, 180);
    if (isApprovedOld || diffDays(refDate, ptDate) <= 180) {
      ptStatus = "VALID";
      ptCell = {
        html: escapeHtml((!isApprovedOld && state.showPtExpNotes)
          ? `${formatCompactDate(ptDate)} (exp ${formatCompactDate(ptExpiresOn)})`
          : formatCompactDate(ptDate)),
        tone: "done"
      };
    } else {
      ptStatus = "EXPIRED";
      ptCell = { html: escapeHtml(`Exp ${formatCompactDate(ptExpiresOn)}`), tone: "need" };
      needed.push({
        code: "PT",
        label: `PT Test (Expired ${formatShortDate(ptExpiresOn)})`,
        category: "Physical Fitness (PT)"
      });
    }
  } else if (!isApprovedOld) {
    needed.push({
      code: "PT",
      label: isSpaatz ? "Spaatz PFT" : "PT Test (None on file)",
      category: "Physical Fitness (PT)"
    });
  }

  // 3. Leadership
  const leadExamDate = parseDateSafe(raw.LeadLabDateP);
  const leadScore = Number(raw.LeadLabScore || 0);
  const leadPassedExam = leadExamDate && (leadScore >= 80 || raw.LeadLabScore === "" || raw.LeadLabScore === null);
  const leadIntDate = parseDateSafe(raw.LeadershipInteractiveDate);

  const requiresProctoredLead = isWrightBros || isMitchell || isEarhart || isSpaatz;
  const requiresLeadership = achvNum !== null || requiresProctoredLead;
  let leadCell = { html: "—", tone: "na" };
  let leadHasBoth = false;

  if (requiresLeadership) {
    if (leadPassedExam) completedTestCount++;
    if (leadIntDate) completedInteractiveCount++;
    if (!isMilestone && achvNum !== null && achvNum <= 11 && leadPassedExam && leadIntDate) {
      leadHasBoth = true;
    }

    if (leadPassedExam) {
      const sc = leadScore ? ` (${leadScore}%)` : "";
      const star = leadHasBoth ? ` ${renderHonorStarHtml("Leadership Test + Interactive Complete")}` : "";
      leadCell = { html: `${escapeHtml(formatCompactDate(leadExamDate) + sc)}${star}`, tone: "done" };
    } else if (!requiresProctoredLead && leadIntDate) {
      leadCell = { html: escapeHtml(`${formatCompactDate(leadIntDate)} (Int)`), tone: "done" };
    } else if (!isApprovedOld) {
      leadCell = { html: escapeHtml(requiresProctoredLead ? "Leadership Exam" : "Needed"), tone: "warn" };
      needed.push({
        code: "LEAD",
        label: requiresProctoredLead ? `${achv} Leadership Exam` : "Leadership Test / Int.",
        category: "Leadership Exam / Interactive"
      });
    }
  }

  // 4. Aerospace Education
  const aeExamDate = parseDateSafe(raw.AEDateP);
  const aeScore = Number(raw.AEScore || 0);
  const aePassedExam = aeExamDate && (aeScore >= 80 || raw.AEScore === "" || raw.AEScore === null);
  const aeIntDate = parseDateSafe(raw.AEInteractiveDate);

  const requiresProctoredAE = isMitchell || isSpaatz;
  const requiresAE = (achvNum !== null && achvNum >= 2) || requiresProctoredAE;
  let aeCell = { html: "—", tone: "na" };
  let aeHasBoth = false;

  if (requiresAE) {
    if (aePassedExam) completedTestCount++;
    if (aeIntDate) completedInteractiveCount++;
    if (!isMilestone && achvNum !== null && achvNum >= 2 && achvNum <= 8 && aePassedExam && aeIntDate) {
      aeHasBoth = true;
    }

    if (aePassedExam) {
      const sc = aeScore ? ` (${aeScore}%)` : "";
      const star = aeHasBoth ? ` ${renderHonorStarHtml("Aerospace Test + Interactive Complete")}` : "";
      aeCell = { html: `${escapeHtml(formatCompactDate(aeExamDate) + sc)}${star}`, tone: "done" };
    } else if (!requiresProctoredAE && aeIntDate) {
      aeCell = { html: escapeHtml(`${formatCompactDate(aeIntDate)} (Int)`), tone: "done" };
    } else if (!isApprovedOld) {
      aeCell = { html: escapeHtml(requiresProctoredAE ? "Aerospace Exam" : "Needed"), tone: "warn" };
      needed.push({
        code: "AE",
        label: requiresProctoredAE ? `${achv} Aerospace Exam` : "Aerospace Test / Int.",
        category: "Aerospace Education Exam / Interactive"
      });
    }
  }

  // Official CAPR 60-1 / Stripes to Diamonds Honor Credit check
  let hasAchievementHonor = false;
  if (!isMilestone && achvNum !== null) {
    if (achvNum === 1) {
      hasAchievementHonor = leadHasBoth;
    } else if (achvNum >= 2 && achvNum <= 8) {
      hasAchievementHonor = leadHasBoth && aeHasBoth;
    } else if (achvNum >= 9 && achvNum <= 11) {
      hasAchievementHonor = leadHasBoth && aePassedExam;
    }
  }

  // 5. Character Development
  const cdDate = parseDateSafe(raw.CharacterDevelopment);
  const requiresCD = achvNum !== null;
  let cdCell = { html: "—", tone: "na" };
  if (requiresCD) {
    if (cdDate) {
      cdCell = { html: escapeHtml(formatCompactDate(cdDate)), tone: "done" };
    } else if (!isApprovedOld) {
      cdCell = { html: "Needed", tone: "warn" };
      needed.push({
        code: "CD",
        label: "Character Dev.",
        category: "Character Development Forum"
      });
    }
  }

  // 6. Drill & Ceremonies
  const drillDate = parseDateSafe(raw.DrillDate);
  const drillScore = raw.DrillScore && Number(raw.DrillScore) > 0 ? ` (${raw.DrillScore})` : "";
  const requiresDrill = (achvNum !== null && achvNum <= 8) || isWrightBros;
  let drillCell = { html: "—", tone: "na" };

  if (requiresDrill) {
    if (drillDate) {
      drillCell = { html: escapeHtml(`${formatCompactDate(drillDate)}${drillScore}`), tone: "done" };
    } else if (!isApprovedOld) {
      drillCell = { html: "Needed", tone: "warn" };
      needed.push({
        code: "DRILL",
        label: "Drill Test",
        category: "Drill & Ceremonies Test"
      });
    }
  }

  // 7. Extra Requirements
  let extraCell = { html: "—", tone: "na" };

  if (achvNum === 1) {
    const wcDone = parseDateSafe(raw.WelcomeCourseDate) !== null;
    const leDone = parseDateSafe(raw.LeadershipExpectationsDate) !== null;
    const uniDone = parseDateSafe(raw.UniformDate) !== null;
    const missingA1 = [];

    if (!wcDone && !isApprovedOld) {
      missingA1.push("Welc");
      needed.push({ code: "WELCOME", label: "Cadet Welcome Course", category: "Achievement 1 Onboarding (Welcome / Expectations / Uniform)" });
    }
    if (!leDone && !isApprovedOld) {
      missingA1.push("LE Exp");
      needed.push({ code: "EXPECT", label: "Leadership Expectations", category: "Achievement 1 Onboarding (Welcome / Expectations / Uniform)" });
    }
    if (!uniDone && !isApprovedOld) {
      missingA1.push("Unif");
      needed.push({ code: "UNIFORM", label: "Uniform", category: "Achievement 1 Onboarding (Welcome / Expectations / Uniform)" });
    }

    if (missingA1.length === 0) {
      extraCell = { html: "Onboarding Done", tone: "done" };
    } else {
      extraCell = { html: escapeHtml(`Need: ${missingA1.join(", ")}`), tone: "warn" };
    }
  } else if ((achvNum !== null && achvNum >= 9) || isEaker) {
    const staffDone = parseDateSafe(raw.StaffServiceDate) !== null;
    const oralDone = parseDateSafe(raw.OralPresentationDate) !== null;
    const twDate = parseDateSafe(raw.TechnicalWritingAssignmentDate) || parseDateSafe(raw.TechnicalWritingAssignment);
    const twVal = (raw.TechnicalWritingAssignment || "").trim();
    const twDone = twDate !== null || (twVal && twVal !== "N");

    const missingSda = [];
    if (!staffDone && !isApprovedOld) {
      missingSda.push("Staff");
      needed.push({ code: "STAFF", label: "Staff Service", category: "Phase III/IV SDA (Staff Service / Oral / Tech Writing)" });
    }
    if (!oralDone && !isApprovedOld) {
      missingSda.push("Oral");
      needed.push({ code: "ORAL", label: "Oral Presentation", category: "Phase III/IV SDA (Staff Service / Oral / Tech Writing)" });
    }
    if (!twDone && !isApprovedOld) {
      missingSda.push("Writing");
      needed.push({ code: "WRITE", label: "Technical Writing", category: "Phase III/IV SDA (Staff Service / Oral / Tech Writing)" });
    }

    if (isEaker) {
      const essayDone = parseDateSafe(raw.EssayDate) !== null;
      const speechDone = parseDateSafe(raw.SpeechDate) !== null;
      if (!essayDone && !isApprovedOld) {
        missingSda.push("Essay");
        needed.push({ code: "ESSAY", label: "Eaker Essay", category: "Phase III/IV SDA (Staff Service / Oral / Tech Writing)" });
      }
      if (!speechDone && !isApprovedOld) {
        missingSda.push("Speech");
        needed.push({ code: "SPEECH", label: "Eaker Speech", category: "Phase III/IV SDA (Staff Service / Oral / Tech Writing)" });
      }
    }

    const totalSda = isEaker ? 5 : 3;
    if (missingSda.length === 0) {
      extraCell = { html: escapeHtml(`SDA Done (${totalSda}/${totalSda})`), tone: "done" };
    } else {
      extraCell = { html: escapeHtml(`Need: ${missingSda.join(", ")}`), tone: "warn" };
    }
  } else if (isSpaatz) {
    const essayDone = parseDateSafe(raw.EssayDate) !== null;
    if (essayDone || isApprovedOld) {
      extraCell = { html: "Essay Done", tone: "done" };
    } else {
      extraCell = { html: "Need: Essay", tone: "warn" };
      needed.push({ code: "ESSAY", label: "Spaatz Essay", category: "Phase III/IV SDA (Staff Service / Oral / Tech Writing)" });
    }
  }

  // 8. Active Participation & Cadet Oath
  const hasActive = isTruthyFlag(raw.ActivePart) || parseDateSafe(raw.ActiveParticipationDate) !== null;
  const hasOath = isTruthyFlag(raw.CadetOath) || parseDateSafe(raw.CadetOathDate) !== null;
  let boardCell = {
    html: isApprovedOld ? "Approved" : "Feedback Meeting",
    tone: isApprovedOld ? "done" : "board"
  };

  if (hasActive && hasOath) {
    const d = parseDateSafe(raw.CadetOathDate) || parseDateSafe(raw.ActiveParticipationDate) || aprDate;
    boardCell = { html: escapeHtml(d ? formatCompactDate(d) : "Signed Off"), tone: "done" };
  } else if (!isApprovedOld) {
    if (!hasActive && !hasOath) {
      needed.push({ code: "OATH_ACTIVE", label: "Active Part. & Oath", category: "Active Participation & Cadet Oath" });
    } else if (!hasActive) {
      boardCell = { html: "Need Active", tone: "board" };
      needed.push({ code: "OATH_ACTIVE", label: "Active Participation", category: "Active Participation & Cadet Oath" });
    } else {
      boardCell = { html: "Need Oath", tone: "board" };
      needed.push({ code: "OATH_ACTIVE", label: "Cadet Oath", category: "Active Participation & Cadet Oath" });
    }
  }

  const substantiveNeeded = needed.filter(n => n.code !== "OATH_ACTIVE");
  const isBoardReady = !isApprovedOld && isDateEligible && substantiveNeeded.length === 0;

  const multiUnitActive = Array.isArray(state.datasets) && state.datasets.filter(d => d.enabled).length > 1;
  const unitSuffix = multiUnitActive && raw._unitLabel ? ` [${raw._unitLabel}]` : "";

  return {
    CAPID: String(raw.CAPID || "").trim(),
    NameLast: String(raw.NameLast || "").trim(),
    NameFirst: String(raw.NameFirst || "").trim(),
    fullName: `${String(raw.NameLast || "").trim()}, ${String(raw.NameFirst || "").trim()}${unitSuffix}`,
    unitLabel: raw._unitLabel || "",
    unitColor: raw._unitColor || "#001871",
    achvName: achv,
    achvSortOrder: promoMeta.order,
    phase: promoMeta.phase,
    grade: promoMeta.grade,
    rankIcon: promoMeta.icon,
    aprDate,
    joinDate,
    isApprovedOld,
    eligDate,
    eligDateFormatted: eligDate ? formatShortDate(eligDate) : (achvNum === 1 ? "Immediate" : "—"),
    isDateEligible,
    ptStatus,
    requiresLeadership,
    requiresAE,
    requiresCD,
    requiresDrill,
    ptDate,
    leadExamDate,
    leadScore,
    leadPassedExam,
    leadIntDate,
    aeExamDate,
    aeScore,
    aePassedExam,
    aeIntDate,
    cdDate,
    drillDate,
    hasAchievementHonor,
    completedTestCount,
    completedInteractiveCount,
    needed,
    substantiveNeeded,
    isBoardReady,
    cells: {
      elig: eligCell,
      pt: ptCell,
      lead: leadCell,
      ae: aeCell,
      cd: cdCell,
      drill: drillCell,
      extra: extraCell,
      board: boardCell
    }
  };
}

function handleFileUpload(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array", cellDates: true });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];

      const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });
      if (!rows || rows.length === 0) {
        showToast("The selected spreadsheet is empty.", "error");
        return;
      }

      let detectedReportDate = formatISODate(new Date());
      const fileDateMatch = file.name.match(/(\d{1,2})[_-](\d{1,2})[_-](\d{4})/);
      if (fileDateMatch) {
        const parsedFileDate = new Date(
          Number(fileDateMatch[3]),
          Number(fileDateMatch[1]) - 1,
          Number(fileDateMatch[2]),
          12, 0, 0
        );
        if (!isNaN(parsedFileDate)) {
          detectedReportDate = formatISODate(parsedFileDate);
        }
      }

      let headerUnit = "";
      for (let r = 0; r < Math.min(8, rows.length); r++) {
        const rowText = rows[r].join(" ");
        const unitMatch = rowText.match(/\b([A-Z]{3}-[A-Z]{2}-\d{3})\b/);
        if (unitMatch) headerUnit = unitMatch[1];

        const dateMatch = rowText.match(/(\d{1,2}\s+[A-Za-z]{3}\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})/);
        if (dateMatch && rowText.toLowerCase().includes("report")) {
          const parsed = parseDateSafe(dateMatch[1]);
          if (parsed) detectedReportDate = formatISODate(parsed);
        }
      }

      let headerIdx = -1;
      for (let r = 0; r < Math.min(15, rows.length); r++) {
        const normalizedCells = rows[r].map(c => String(c).trim().toLowerCase());
        if (normalizedCells.includes("capid") && (normalizedCells.includes("namelast") || normalizedCells.includes("achvname"))) {
          headerIdx = r;
          break;
        }
      }

      if (headerIdx === -1) {
        showToast("Missing required CAP Full Track Report headers (CAPID, NameLast, AchvName).", "error");
        return;
      }

      const headers = rows[headerIdx].map(h => String(h).trim());
      const parsedCadets = [];

      const allowedFields = new Set([
        "CAPID", "NameLast", "NameFirst", "AchvName", "AprDate", "JoinDate", "Joined", "MembershipDate",
        "Region", "Wing", "Unit", "ORGID",
        "PhyFitTest", "LeadLabDateP", "LeadLabScore", "AEDateP", "AEScore",
        "CharacterDevelopment", "ActivePart", "ActiveParticipationDate",
        "CadetOath", "CadetOathDate", "LeadershipExpectationsDate", "UniformDate",
        "NextApprovalDate", "StaffServiceDate", "OralPresentationDate",
        "TechnicalWritingAssignmentDate", "TechnicalWritingAssignment",
        "DrillDate", "DrillScore", "WelcomeCourseDate", "EssayDate", "SpeechDate",
        "AEInteractiveDate", "LeadershipInteractiveDate"
      ]);

      for (let r = headerIdx + 1; r < rows.length; r++) {
        const rowArr = rows[r];
        const obj = {};
        headers.forEach((h, idx) => {
          if (h && allowedFields.has(h)) {
            let val = rowArr[idx] !== undefined ? rowArr[idx] : "";
            if (val instanceof Date && !isNaN(val)) {
              val = formatISODate(val);
            }
            obj[h] = val;
          }
        });

        const capidStr = String(obj.CAPID || "").trim();
        if (!capidStr || !/^\d{5,7}$/.test(capidStr)) continue;

        let rowUnitLabel = headerUnit;
        if (obj.ORGID && String(obj.ORGID).trim()) {
          rowUnitLabel = String(obj.ORGID).trim();
        } else if (obj.Region && obj.Wing && obj.Unit) {
          const unitPad = String(obj.Unit).trim().padStart(3, "0");
          rowUnitLabel = `${String(obj.Region).trim()}-${String(obj.Wing).trim()}-${unitPad}`;
        } else if (obj.Unit && String(obj.Unit).trim()) {
          rowUnitLabel = `Unit ${String(obj.Unit).trim().padStart(3, "0")}`;
        } else if (!rowUnitLabel) {
          rowUnitLabel = file.name.replace(/\.[^.]+$/, "");
        }

        obj._detectedUnit = rowUnitLabel;
        parsedCadets.push(obj);
      }

      if (parsedCadets.length === 0) {
        showToast("No valid cadet records found in file.", "error");
        return;
      }

      if (!Array.isArray(state.datasets)) state.datasets = [];
      if (state.expandedCapids instanceof Set) state.expandedCapids.clear();

      // Group rows by detected unit so multi-unit spreadsheets split automatically
      const byUnit = new Map();
      parsedCadets.forEach(c => {
        const key = c._detectedUnit;
        if (!byUnit.has(key)) byUnit.set(key, []);
        byUnit.get(key).push(c);
      });

      const addedLabels = [];
      byUnit.forEach((unitRows, unitLabel) => {
        const existingIdx = state.datasets.findIndex(d => d.label === unitLabel);
        if (existingIdx >= 0) {
          state.datasets[existingIdx].rawCadets = unitRows;
          state.datasets[existingIdx].fileName = file.name;
          state.datasets[existingIdx].enabled = true;
        } else {
          const color = UNIT_LAYER_PALETTE[state.datasets.length % UNIT_LAYER_PALETTE.length];
          state.datasets.push({
            id: "ds_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            unitCode: unitLabel,
            label: unitLabel,
            fileName: file.name,
            color,
            enabled: true,
            rawCadets: unitRows
          });
        }
        addedLabels.push(unitLabel);
      });

      // Only update reportDate automatically when loading the very first unit
      if (state.datasets.length === byUnit.size) {
        state.reportDate = detectedReportDate;
      }

      syncMergedRawCadets();
      syncSharedControls();
      populateAchievementDropdown();
      saveSessionState();
      renderGlobalUnitLayerBar();
      if (typeof window.renderPage === "function") window.renderPage();

      const uniqueCadets = new Set(parsedCadets.map(c => String(c.CAPID).trim())).size;
      showToast(`Added ${addedLabels.join(", ")} (${uniqueCadets} cadets) from ${file.name}.`, "success");
    } catch (err) {
      console.error(err);
      showToast("Unable to parse file. Ensure it is a valid .xlsx or .csv report.", "error");
    }
  };
  reader.readAsArrayBuffer(file);
}

function syncSharedControls() {
  const refDateInput = document.getElementById("refDateInput");
  if (refDateInput) refDateInput.value = state.reportDate;

  const searchInput = document.getElementById("searchInput");
  if (searchInput) searchInput.value = state.search;

  const statusFilter = document.getElementById("statusFilter");
  if (statusFilter) statusFilter.value = state.statusFilter;

  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) sortSelect.value = state.sortBy;

  const toggleNotes = document.getElementById("toggleNotes");
  if (toggleNotes) toggleNotes.checked = state.showPtExpNotes;

  const scopeCurrentBtn = document.getElementById("scopeCurrentBtn");
  const scopeAllBtn = document.getElementById("scopeAllBtn");
  if (scopeCurrentBtn && scopeAllBtn) {
    scopeCurrentBtn.classList.toggle("active", state.statsScope === "current");
    scopeAllBtn.classList.toggle("active", state.statsScope === "all");
  }

  syncOldPromosButtonUI();
}

function showToast(msg, type = "success") {
  const el = document.getElementById("statusToast");
  if (!el) return;
  el.classList.remove("hidden", "toast-success", "toast-error");
  el.classList.add(type === "error" ? "toast-error" : "toast-success");
  el.innerHTML = `
    <span>${escapeHtml(msg)}</span>
    <button type="button" class="toast-close" onclick="document.getElementById('statusToast').classList.add('hidden')">&times;</button>
  `;
}

function syncOldPromosButtonUI() {
  const btn = document.getElementById("btnToggleOldPromos");
  if (!btn) return;
  btn.classList.toggle("active", state.hideOldPromotions);
  btn.setAttribute("aria-pressed", String(state.hideOldPromotions));
  btn.textContent = state.hideOldPromotions ? "Hide Old Promotions: ON" : "Hide Old Promotions: OFF";
}

function populateAchievementDropdown() {
  const select = document.getElementById("achvFilter");
  if (!select) return;

  const allEvaluated = state.rawCadets.map(c => evaluateCadet(c, state.reportDate));
  const visiblePool = state.hideOldPromotions
    ? allEvaluated.filter(c => !c.isApprovedOld)
    : allEvaluated;

  const counts = {};
  visiblePool.forEach(c => {
    counts[c.achvName] = (counts[c.achvName] || 0) + 1;
  });

  select.innerHTML = "";

  const allOpt = document.createElement("option");
  allOpt.value = "ALL";
  allOpt.textContent = `All Promotions (${visiblePool.length})`;
  select.appendChild(allOpt);

  const phases = ["Phase I", "Phase II", "Phase III", "Phase IV"];
  phases.forEach(phaseName => {
    const group = document.createElement("optgroup");
    group.label = phaseName;
    ALL_CAP_PROMOTIONS.filter(p => p.phase === phaseName).forEach(promo => {
      const cnt = counts[promo.name] || 0;
      const opt = document.createElement("option");
      opt.value = promo.name;
      opt.textContent = `${promo.name} (${promo.grade}) — ${cnt}`;
      group.appendChild(opt);
    });
    select.appendChild(group);
  });

  Object.keys(counts).forEach(name => {
    const exists = ALL_CAP_PROMOTIONS.some(p => p.name.toLowerCase() === name.toLowerCase());
    if (!exists) {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = `${name} (${counts[name]})`;
      select.appendChild(opt);
    }
  });

  select.value = state.achvFilter;
}

function renderStatusCell(cell) {
  const content = cell.html !== undefined ? cell.html : escapeHtml(cell.text);
  const styleAttr = cell.style ? ` style="${escapeHtml(cell.style)}"` : "";
  const titleAttr = cell.title ? ` title="${escapeHtml(cell.title)}"` : "";
  return `<td class="cell-center"><span class="cell-status st-${cell.tone}"${styleAttr}${titleAttr}>${content}</span></td>`;
}

function buildHistoryMap(allEvaluated) {
  const map = new Map();
  allEvaluated.forEach(row => {
    if (!row.isApprovedOld) return;
    if (!map.has(row.CAPID)) map.set(row.CAPID, []);
    map.get(row.CAPID).push(row);
  });
  map.forEach(list => {
    list.sort((a, b) => b.achvSortOrder - a.achvSortOrder);
  });
  return map;
}

function updateCommonChrome() {
  const hasDatasets = Array.isArray(state.datasets) && state.datasets.length > 0;
  const hasData = state.rawCadets.length > 0;

  const btnClear = document.getElementById("btnClearData");
  const btnPrint = document.getElementById("btnPrint");
  if (btnClear) btnClear.disabled = !hasDatasets;
  if (btnPrint) btnPrint.disabled = !hasData;

  const filterPanel = document.getElementById("filterControlsPanel");
  const emptyOverview = document.getElementById("emptyStateOverview");
  const sheetWrapper = document.getElementById("mainSheetWrapper");
  const activeFileEl = document.getElementById("activeFileName");
  const unitBadgeTop = document.getElementById("unitBadgeTop");

  if (!hasData) {
    if (filterPanel) filterPanel.classList.add("hidden");
    if (emptyOverview) emptyOverview.classList.remove("hidden");
    if (sheetWrapper) sheetWrapper.classList.add("hidden");
    if (activeFileEl) {
      activeFileEl.textContent = hasDatasets ? state.fileName : "None loaded — drop .xlsx or .csv here";
      activeFileEl.className = "file-none";
    }
    if (unitBadgeTop) {
      unitBadgeTop.classList.add("hidden");
      unitBadgeTop.textContent = "";
    }
    return false;
  }

  if (filterPanel) filterPanel.classList.remove("hidden");
  if (emptyOverview) emptyOverview.classList.add("hidden");
  if (sheetWrapper) sheetWrapper.classList.remove("hidden");

  if (activeFileEl) {
    activeFileEl.textContent = state.fileName;
    activeFileEl.className = "file-loaded";
  }

  const sheetSquadronEl = document.getElementById("sheetSquadron");
  if (state.unit) {
    if (unitBadgeTop) {
      unitBadgeTop.textContent = state.unit;
      unitBadgeTop.classList.remove("hidden");
    }
    if (sheetSquadronEl) sheetSquadronEl.textContent = state.unit;
  } else {
    if (unitBadgeTop) unitBadgeTop.classList.add("hidden");
    if (sheetSquadronEl) sheetSquadronEl.textContent = "";
  }

  const sheetReportDateEl = document.getElementById("sheetReportDate");
  if (sheetReportDateEl) {
    sheetReportDateEl.textContent = formatShortDate(state.reportDate) || state.reportDate;
  }

  const footerTsEl = document.getElementById("footerTimestamp");
  if (footerTsEl) {
    footerTsEl.textContent = new Date().toLocaleDateString("en-US", {
      year: "numeric", month: "short", day: "numeric"
    });
  }

  return true;
}

function getFilteredCadets(allEvaluated) {
  const baseRows = state.hideOldPromotions
    ? allEvaluated.filter(c => !c.isApprovedOld)
    : allEvaluated;

  const query = state.search.trim().toLowerCase();
  const filtered = baseRows.filter(c => {
    if (query) {
      const matchName = c.fullName.toLowerCase().includes(query) || `${c.NameFirst} ${c.NameLast}`.toLowerCase().includes(query);
      const matchCapid = c.CAPID.includes(query);
      if (!matchName && !matchCapid) return false;
    }
    if (state.achvFilter !== "ALL" && c.achvName.toLowerCase() !== state.achvFilter.toLowerCase()) {
      return false;
    }

    switch (state.statusFilter) {
      case "READY_ALL":
        return c.isBoardReady;
      case "ELIGIBLE_DATE":
        return c.isDateEligible;
      case "PT_ISSUE":
        return !c.isApprovedOld && c.ptStatus !== "VALID";
      case "NEED_LEAD":
        return c.needed.some(n => n.code === "LEAD");
      case "NEED_AE":
        return c.needed.some(n => n.code === "AE");
      case "NEED_CD":
        return c.needed.some(n => n.code === "CD");
      case "NEED_DRILL":
        return c.needed.some(n => n.code === "DRILL");
      default:
        return true;
    }
  });

  filtered.sort((a, b) => {
    if (state.sortBy === "eligibility") {
      const da = a.eligDate ? a.eligDate.getTime() : 0;
      const db = b.eligDate ? b.eligDate.getTime() : 0;
      return da - db || a.NameLast.localeCompare(b.NameLast) || a.achvSortOrder - b.achvSortOrder;
    }
    if (state.sortBy === "missingCount") {
      return a.substantiveNeeded.length - b.substantiveNeeded.length || a.NameLast.localeCompare(b.NameLast);
    }
    if (state.sortBy === "achv") {
      return a.achvSortOrder - b.achvSortOrder || a.NameLast.localeCompare(b.NameLast);
    }
    return a.NameLast.localeCompare(b.NameLast) || a.NameFirst.localeCompare(b.NameFirst) || a.achvSortOrder - b.achvSortOrder;
  });

  return { baseRows, filtered };
}

function updateRosterKpiHeader(baseRows, filtered, pageSuffix = "") {
  const sheetTotalEl = document.getElementById("sheetTotalCount");
  if (sheetTotalEl) sheetTotalEl.textContent = baseRows.length;

  const currentRows = filtered.filter(c => !c.isApprovedOld);
  const ptNeeded = currentRows.filter(c => c.ptStatus !== "VALID").length;
  const ptApplicable = currentRows.length;

  const drillNeeded = currentRows.filter(c => c.needed.some(n => n.code === "DRILL")).length;
  const drillApplicable = currentRows.filter(c => c.requiresDrill).length;

  const leadNeeded = currentRows.filter(c => c.needed.some(n => n.code === "LEAD")).length;
  const leadApplicable = currentRows.filter(c => c.requiresLeadership).length;

  const aeNeeded = currentRows.filter(c => c.needed.some(n => n.code === "AE")).length;
  const aeApplicable = currentRows.filter(c => c.requiresAE).length;

  const cdNeeded = currentRows.filter(c => c.needed.some(n => n.code === "CD")).length;
  const cdApplicable = currentRows.filter(c => c.requiresCD).length;

  document.getElementById("sheetShowingCount").textContent = filtered.length;
  document.getElementById("statReady").textContent = currentRows.filter(c => c.isBoardReady).length;
  document.getElementById("statEligDate").textContent = currentRows.filter(c => c.isDateEligible).length;
  document.getElementById("statPtRatio").textContent = `${ptNeeded} / ${ptApplicable}`;
  document.getElementById("statDrillRatio").textContent = `${drillNeeded} / ${drillApplicable}`;
  document.getElementById("statLeadRatio").textContent = `${leadNeeded} / ${leadApplicable}`;
  document.getElementById("statAeRatio").textContent = `${aeNeeded} / ${aeApplicable}`;
  document.getElementById("statCdRatio").textContent = `${cdNeeded} / ${cdApplicable}`;

  const statusSelectEl = document.getElementById("statusFilter");
  const statusText = statusSelectEl ? statusSelectEl.options[statusSelectEl.selectedIndex].text : "All Cadets";
  const achvText = state.achvFilter === "ALL" ? "All Promotions" : state.achvFilter;
  const oldTag = state.hideOldPromotions ? "Current Only" : "Including Old Promotions";

  const filterLabelEl = document.getElementById("sheetFilterLabel");
  if (filterLabelEl) filterLabelEl.textContent = `${achvText} • ${statusText} • ${oldTag}`;

  const unitPrefix = state.unit ? `${state.unit} — ` : "";
  document.getElementById("sheetTitle").textContent = `${unitPrefix}${achvText}${pageSuffix}`;
}

function initSharedEvents(pdfSectionName = "All_Promotions") {
  const restored = restoreSessionState();
  syncSharedControls();
  renderGlobalUnitLayerBar();
  if (restored) {
    populateAchievementDropdown();
  }
  if (typeof window.renderPage === "function") {
    window.renderPage();
  }

  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      saveSessionState();
      if (typeof window.renderPage === "function") window.renderPage();
    });
  }

  const achvFilter = document.getElementById("achvFilter");
  if (achvFilter) {
    achvFilter.addEventListener("change", (e) => {
      state.achvFilter = e.target.value;
      saveSessionState();
      if (typeof window.renderPage === "function") window.renderPage();
    });
  }

  const statusFilter = document.getElementById("statusFilter");
  if (statusFilter) {
    statusFilter.addEventListener("change", (e) => {
      state.statusFilter = e.target.value;
      saveSessionState();
      if (typeof window.renderPage === "function") window.renderPage();
    });
  }

  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      saveSessionState();
      if (typeof window.renderPage === "function") window.renderPage();
    });
  }

  const refDateInput = document.getElementById("refDateInput");
  if (refDateInput) {
    refDateInput.addEventListener("change", (e) => {
      if (e.target.value) {
        state.reportDate = e.target.value;
        saveSessionState();
        if (state.rawCadets.length > 0) {
          populateAchievementDropdown();
          if (typeof window.renderPage === "function") window.renderPage();
        }
      }
    });
  }

  const btnToggleOldPromos = document.getElementById("btnToggleOldPromos");
  if (btnToggleOldPromos) {
    btnToggleOldPromos.addEventListener("click", () => {
      state.hideOldPromotions = !state.hideOldPromotions;
      state.expandedCapids.clear();
      syncOldPromosButtonUI();
      saveSessionState();
      if (state.rawCadets.length > 0) {
        populateAchievementDropdown();
        if (typeof window.renderPage === "function") window.renderPage();
      }
    });
  }

  const toggleNotes = document.getElementById("toggleNotes");
  if (toggleNotes) {
    toggleNotes.addEventListener("change", (e) => {
      state.showPtExpNotes = e.target.checked;
      saveSessionState();
      if (typeof window.renderPage === "function") window.renderPage();
    });
  }

  const fileInput = document.getElementById("fileInput");
  if (fileInput) {
    fileInput.setAttribute("multiple", "multiple");
    fileInput.addEventListener("change", (e) => {
      if (e.target.files && e.target.files.length > 0) {
        Array.from(e.target.files).forEach(f => handleFileUpload(f));
        e.target.value = "";
      }
    });
  }

  const dropZone = document.getElementById("dropZone");
  if (dropZone) {
    ["dragenter", "dragover"].forEach(evtName => {
      dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add("drag-active");
      });
    });

    ["dragleave", "drop"].forEach(evtName => {
      dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove("drag-active");
      });
    });

    dropZone.addEventListener("drop", (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        Array.from(e.dataTransfer.files).forEach(f => handleFileUpload(f));
      }
    });
  }

  const btnClearData = document.getElementById("btnClearData");
  if (btnClearData) {
    btnClearData.addEventListener("click", () => {
      purgeAllSessionData(true);
    });
  }

  const btnPrint = document.getElementById("btnPrint");
  if (btnPrint) {
    btnPrint.addEventListener("click", () => {
      if (state.rawCadets.length === 0) return;
      window.print();
    });
  }
}
"use strict";

const SESSION_STORAGE_KEY = "cap_promotion_tracker_session_v1";
const HONOR_STAR_ICON = "images/star.png";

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

function renderHonorStarHtml(titleText = "Honor Credit") {
  const safeTitle = escapeHtml(titleText);
  return `<img src="${escapeHtml(HONOR_STAR_ICON)}" alt="Honor Credit" title="${safeTitle}" class="honor-star-img" onerror="this.outerHTML='<span class=\\'honor-star\\' title=\\'${safeTitle}\\'>&#9733;</span>'" />`;
}

function renderPromotionBadgeHtml(achvName, approvedNoteHtml = "") {
  const meta = getPromotionMeta(achvName);
  const imgHtml = meta.icon
    ? `<img src="${escapeHtml(meta.icon)}" alt="${escapeHtml(meta.grade || achvName)}" class="rank-icon" onerror="this.style.display='none'" />`
    : "";
  const phaseTag = meta.phase
    ? `<span class="phase-tag">${escapeHtml(meta.phase)}</span>`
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

function saveSessionState() {
  try {
    if (!state.rawCadets || state.rawCadets.length === 0) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    const payload = {
      fileName: state.fileName,
      unit: state.unit,
      reportDate: state.reportDate,
      rawCadets: state.rawCadets,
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
    if (!saved || !Array.isArray(saved.rawCadets) || saved.rawCadets.length === 0) {
      return false;
    }

    state = {
      fileName: String(saved.fileName || ""),
      unit: String(saved.unit || ""),
      reportDate: String(saved.reportDate || formatISODate(new Date())),
      rawCadets: saved.rawCadets,
      search: String(saved.search || ""),
      achvFilter: String(saved.achvFilter || "ALL"),
      statusFilter: String(saved.statusFilter || "ALL"),
      sortBy: String(saved.sortBy || "achv"),
      hideOldPromotions: saved.hideOldPromotions !== false,
      expandedCapids: new Set(Array.isArray(saved.expandedCapids) ? saved.expandedCapids : []),
      showPtExpNotes: Boolean(saved.showPtExpNotes),
      statsScope: saved.statsScope === "all" ? "all" : "current"
    };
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

  if (Array.isArray(state.rawCadets)) state.rawCadets.length = 0;
  if (state.expandedCapids instanceof Set) state.expandedCapids.clear();
  state = createInitialState();

  const fileInput = document.getElementById("fileInput");
  if (fileInput) fileInput.value = "";

  syncControlsToState();
  renderApp();

  if (showConfirmation) {
    showToast("Session data cleared.", "success");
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
  const joinDate = parseDateSafe(raw.JoinDate);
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
  const eligCell = isApprovedOld
    ? { html: escapeHtml(`Apr ${formatCompactDate(aprDate)}`), tone: "done" }
    : {
        html: escapeHtml(eligDate ? formatCompactDate(eligDate) : (achvNum === 1 ? "Now" : "—")),
        tone: isDateEligible ? "elig" : "board"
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

  // Official CAPR 60-1 / Stripes to Diamonds Honor Credit check:
  // - Achievement 1 (Phase I): Lead Test + Lead Interactive
  // - Achievements 2–8 (Phases I & II): Lead Test + Lead Interactive AND AE Test + AE Interactive
  // - Achievements 9–11 (Phase III): Lead Test + Lead Interactive AND Journey of Flight Test
  // - Phase IV (Achv 12–16) & Milestones: Not eligible for Honor Credit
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

  // 7. Extra Requirements (Achievement 1 Onboarding OR Phase III/IV SDA / Spaatz Essay)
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
      needed.push({ code: "TECHWRITE", label: "Technical Writing", category: "Phase III/IV SDA (Staff Service / Oral / Tech Writing)" });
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

  return {
    CAPID: String(raw.CAPID || "").trim(),
    NameLast: String(raw.NameLast || "").trim(),
    NameFirst: String(raw.NameFirst || "").trim(),
    fullName: `${String(raw.NameLast || "").trim()}, ${String(raw.NameFirst || "").trim()}`,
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

      let detectedUnit = "";
      for (let r = 0; r < Math.min(8, rows.length); r++) {
        const rowText = rows[r].join(" ");
        const unitMatch = rowText.match(/\b([A-Z]{3}-[A-Z]{2}-\d{3})\b/);
        if (unitMatch) detectedUnit = unitMatch[1];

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
        "CAPID", "NameLast", "NameFirst", "AchvName", "AprDate", "JoinDate", "Region", "Wing", "Unit", "ORGID",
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

        if (!detectedUnit) {
          if (obj.ORGID && String(obj.ORGID).trim()) {
            detectedUnit = String(obj.ORGID).trim();
          } else if (obj.Region && obj.Wing && obj.Unit) {
            const unitPad = String(obj.Unit).trim().padStart(3, "0");
            detectedUnit = `${String(obj.Region).trim()}-${String(obj.Wing).trim()}-${unitPad}`;
          }
        }

        parsedCadets.push(obj);
      }

      if (parsedCadets.length === 0) {
        showToast("No valid cadet records found in file.", "error");
        return;
      }

      if (Array.isArray(state.rawCadets)) state.rawCadets.length = 0;
      if (state.expandedCapids instanceof Set) state.expandedCapids.clear();

      state.fileName = file.name;
      state.unit = detectedUnit;
      state.reportDate = detectedReportDate;
      state.rawCadets = parsedCadets;
      state.achvFilter = "ALL";
      state.statusFilter = "ALL";
      state.sortBy = "achv";
      state.search = "";
      state.hideOldPromotions = true;

      syncControlsToState();
      populateAchievementDropdown();
      saveSessionState();
      renderApp();

      const uniqueCadets = new Set(parsedCadets.map(c => String(c.CAPID).trim())).size;
      showToast(`Loaded ${uniqueCadets} cadets (${parsedCadets.length} promotion rows) from ${file.name}.`, "success");
    } catch (err) {
      console.error(err);
      showToast("Unable to parse file. Ensure it is a valid .xlsx or .csv report.", "error");
    }
  };
  reader.readAsArrayBuffer(file);
}

function syncControlsToState() {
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
  return `<td class="cell-center"><span class="cell-status st-${cell.tone}">${content}</span></td>`;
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

function renderApp() {
  const page = getActivePage();
  const hasData = state.rawCadets.length > 0;

  const btnClear = document.getElementById("btnClearData");
  const btnPdf = document.getElementById("btnDownloadPdf");
  const btnPrint = document.getElementById("btnPrint");
  if (btnClear) btnClear.disabled = !hasData;
  if (btnPdf) btnPdf.disabled = !hasData;
  if (btnPrint) btnPrint.disabled = !hasData;

  const filterPanel = document.getElementById("filterControlsPanel");
  const sheetWrapper = document.getElementById("mainSheetWrapper");
  const activeFileEl = document.getElementById("activeFileName");
  const unitBadgeTop = document.getElementById("unitBadgeTop");

  if (!hasData) {
    if (filterPanel) filterPanel.classList.add("hidden");
    if (sheetWrapper) sheetWrapper.classList.add("hidden");
    if (activeFileEl) {
      activeFileEl.textContent = "None loaded — drop .xlsx or .csv here";
      activeFileEl.className = "file-none";
    }
    if (unitBadgeTop) {
      unitBadgeTop.classList.add("hidden");
      unitBadgeTop.textContent = "";
    }
    return;
  }

  if (filterPanel) filterPanel.classList.remove("hidden");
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

  const allEvaluated = state.rawCadets.map(c => evaluateCadet(c, state.reportDate));

  if (page === "stats") {
    renderStatsPage(allEvaluated);
    return;
  }

  const historyByCapid = buildHistoryMap(allEvaluated);
  const baseRows = state.hideOldPromotions
    ? allEvaluated.filter(c => !c.isApprovedOld)
    : allEvaluated;

  const sheetTotalEl = document.getElementById("sheetTotalCount");
  if (sheetTotalEl) sheetTotalEl.textContent = baseRows.length;

  const query = state.search.trim().toLowerCase();
  let filtered = baseRows.filter(c => {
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

  // Individual Need / Applicable Ratio Boxes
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
  const pageSuffix = page === "requirements" ? " (By Requirement)" : "";
  document.getElementById("sheetTitle").textContent = `${unitPrefix}${achvText}${pageSuffix}`;

  if (page === "requirements") {
    renderGroupedView(filtered);
  } else {
    renderRosterTable(filtered, historyByCapid);
  }
}

function renderRosterTable(cadets, historyByCapid) {
  const tbody = document.getElementById("rosterTableBody");
  if (!tbody) return;

  if (cadets.length === 0) {
    tbody.innerHTML = `<tr><td colspan="11" class="empty-row">No cadets in ${escapeHtml(state.achvFilter === "ALL" ? "this report" : state.achvFilter)} match the active filter.</td></tr>`;
    return;
  }

  const rowsHtml = [];

  cadets.forEach((c, idx) => {
    const pastPromos = historyByCapid.get(c.CAPID) || [];
    const hasPast = pastPromos.length > 0 && state.hideOldPromotions;
    const isExpanded = hasPast && state.expandedCapids.has(c.CAPID);
    const rowClass = c.isBoardReady ? "row-ready" : "";

    const dotsButtonHtml = hasPast
      ? `<button type="button" class="btn-dots no-print ${isExpanded ? "active" : ""}" data-capid="${escapeHtml(c.CAPID)}" title="Show ${pastPromos.length} past promotion(s)">&#8942;</button>`
      : "";

    const approvedNote = c.isApprovedOld
      ? `<span class="achv-approved-tag">(Approved)</span>`
      : "";

    rowsHtml.push(`
      <tr class="${rowClass}">
        <td class="col-num">${idx + 1}</td>
        <td>
          <div class="cadet-line">
            <span class="cadet-name-wrap">
              <span class="cadet-name">${escapeHtml(c.fullName)}</span>
              ${dotsButtonHtml}
            </span>
            <span class="cadet-id">${escapeHtml(c.CAPID)}</span>
          </div>
        </td>
        <td>${renderPromotionBadgeHtml(c.achvName, approvedNote)}</td>
        ${renderStatusCell(c.cells.elig)}
        ${renderStatusCell(c.cells.pt)}
        ${renderStatusCell(c.cells.lead)}
        ${renderStatusCell(c.cells.ae)}
        ${renderStatusCell(c.cells.cd)}
        ${renderStatusCell(c.cells.drill)}
        ${renderStatusCell(c.cells.extra)}
        ${renderStatusCell(c.cells.board)}
      </tr>
    `);

    if (isExpanded) {
      pastPromos.forEach(oldRow => {
        rowsHtml.push(`
          <tr class="row-history-child">
            <td class="col-num"></td>
            <td><div class="history-indent">Past Promotion</div></td>
            <td>${renderPromotionBadgeHtml(oldRow.achvName)}</td>
            ${renderStatusCell(oldRow.cells.elig)}
            ${renderStatusCell(oldRow.cells.pt)}
            ${renderStatusCell(oldRow.cells.lead)}
            ${renderStatusCell(oldRow.cells.ae)}
            ${renderStatusCell(oldRow.cells.cd)}
            ${renderStatusCell(oldRow.cells.drill)}
            ${renderStatusCell(oldRow.cells.extra)}
            ${renderStatusCell(oldRow.cells.board)}
          </tr>
        `);
      });
    }
  });

  tbody.innerHTML = rowsHtml.join("");
}

function renderGroupedView(cadets) {
  const container = document.getElementById("groupedViewContainer");
  if (!container) return;

  const categories = [
    { key: "Physical Fitness (PT)", subtitle: "Valid PT test required within 180 days" },
    { key: "Character Development Forum", subtitle: "Monthly moral leadership forum" },
    { key: "Leadership Exam / Interactive", subtitle: "Exam (≥80%), Interactive module, or Milestone exam" },
    { key: "Aerospace Education Exam / Interactive", subtitle: "Exam (≥80%), Interactive module, or Mitchell AE exam" },
    { key: "Drill & Ceremonies Test", subtitle: "Practical drill test (Achievements 1–8 & Wright Bros)" },
    { key: "Achievement 1 Onboarding (Welcome / Expectations / Uniform)", subtitle: "Curry Achievement 1 items" },
    { key: "Phase III/IV SDA (Staff Service / Oral / Tech Writing)", subtitle: "Staff Service, Oral Presentation, Tech Writing, Essay/Speech" },
    { key: "Active Participation & Cadet Oath", subtitle: "Final Feedback meeting sign-offs" }
  ];

  const renderRankIcon = (c) => c.rankIcon
    ? `<img src="${escapeHtml(c.rankIcon)}" alt="${escapeHtml(c.grade || c.achvName)}" class="rank-icon-sm" onerror="this.style.display='none'" />`
    : "";

  const readyCadets = cadets.filter(c => c.isBoardReady);

  let html = `
    <div class="req-group-card ready-card">
      <div class="req-group-head">
        <div>
          <h3>Ready for Promotion</h3>
          <p>Eligibility date reached and all tests, PT, and Character Development complete</p>
        </div>
        <span class="count-pill">${readyCadets.length}</span>
      </div>
      <div class="req-group-grid">
        ${readyCadets.length === 0
      ? `<div class="st-na cell-status">No cadets ready in current selection.</div>`
      : readyCadets.map(c => `
              <div class="signoff-item">
                <div>
                  <div class="cadet-name">${escapeHtml(c.fullName)} <span class="cadet-id">(${escapeHtml(c.CAPID)})</span></div>
                  <div class="signoff-item-sub">${renderRankIcon(c)}${escapeHtml(c.achvName)} &bull; Elig: ${escapeHtml(c.eligDateFormatted)}</div>
                </div>
                <div class="signoff-box"></div>
              </div>
            `).join("")
    }
      </div>
    </div>
  `;

  categories.forEach(cat => {
    const matchingCadets = cadets.filter(c => c.needed.some(n => n.category === cat.key));
    if (matchingCadets.length === 0) return;

    html += `
      <div class="req-group-card">
        <div class="req-group-head">
          <div>
            <h3>${escapeHtml(cat.key)}</h3>
            <p>${escapeHtml(cat.subtitle)}</p>
          </div>
          <span class="count-pill">${matchingCadets.length}</span>
        </div>
        <div class="req-group-grid">
          ${matchingCadets.map(c => {
      const specificItems = c.needed.filter(n => n.category === cat.key).map(n => n.label).join(", ");
      return `
              <div class="signoff-item">
                <div>
                  <div class="cadet-name">${escapeHtml(c.fullName)} <span class="cadet-id">(${escapeHtml(c.CAPID)})</span></div>
                  <div class="signoff-item-sub">${renderRankIcon(c)}${escapeHtml(c.achvName)} &bull; <span class="signoff-needed">${escapeHtml(specificItems)}</span></div>
                </div>
                <div class="signoff-box"></div>
              </div>
            `;
    }).join("")}
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

function renderStatsPage(allEvaluated) {
  const unitPrefix = state.unit ? `${state.unit} — ` : "";
  document.getElementById("sheetTitle").textContent = `${unitPrefix}Unit Promotion Statistics`;
  document.getElementById("statsScopeLabel").textContent =
    state.statsScope === "all" ? "All-Time History (All Rows)" : "Current Promotions Only";

  const scopeRows = state.statsScope === "all"
    ? allEvaluated
    : allEvaluated.filter(r => !r.isApprovedOld);

  // 1. Calculate Interactive vs. Written Test Counts
  let leadTests = 0;
  let leadInts = 0;
  let aeTests = 0;
  let aeInts = 0;

  scopeRows.forEach(r => {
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

  // Render Graph 1: Donut + Horizontal Split Graph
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
        <div class="bar-val">${s.tests}T / ${s.ints}I (${tPct}%)</div>
      </div>
    `;
  }).join("");

  testChartEl.innerHTML = `
    <div class="donut-layout">
      <div class="donut-wrap">
        <svg class="donut-svg" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#e2e8f0" stroke-width="12"></circle>
          ${totalLeAe > 0 ? `
            <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#0284c7" stroke-width="12"
              stroke-dasharray="${circumference} ${circumference}" stroke-dashoffset="0"></circle>
            <circle cx="50" cy="50" r="${radius}" fill="none" stroke="#0f2942" stroke-width="12"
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
          <span class="legend-item"><span class="legend-swatch" style="background:#0f2942"></span>Test (${totalTests})</span>
          <span class="legend-item"><span class="legend-swatch" style="background:#0284c7"></span>Interactive (${totalInts})</span>
        </div>
      </div>
    </div>
  `;

  // 2. Calculate Average Promotion Time & Time-to-Complete Each Item
  const byCadet = new Map();
  allEvaluated.forEach(r => {
    if (!byCadet.has(r.CAPID)) byCadet.set(r.CAPID, []);
    byCadet.get(r.CAPID).push(r);
  });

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
    rows.sort((a, b) => a.achvSortOrder - b.achvSortOrder);
    for (let i = 0; i < rows.length; i++) {
      const cur = rows[i];
      const prev = i > 0 ? rows[i - 1] : null;
      const cycleStart = (prev && prev.aprDate) ? prev.aprDate : cur.joinDate;
      if (!cycleStart) continue;

      if (cur.aprDate) {
        const dPromo = diffDays(cur.aprDate, cycleStart);
        if (dPromo >= 1 && dPromo <= 1095) {
          allPromoDurations.push(dPromo);
          if (!promoDurationsByAward.has(cur.achvName)) promoDurationsByAward.set(cur.achvName, []);
          promoDurationsByAward.get(cur.achvName).push(dPromo);
        }
      }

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
  });

  const avgOf = arr => arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
  const overallAvgPromo = avgOf(allPromoDurations);
  document.getElementById("statAvgPromoDays").textContent = overallAvgPromo !== null ? `${overallAvgPromo}` : "—";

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
    const valText = e.avg !== null ? `${e.avg} (${e.count})` : "No data";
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
  if (awardEntries.length === 0) {
    promoPaceEl.innerHTML = `<div class="empty-row">Upload a full-history report with approved promotion dates (AprDate) to see promotion pace.</div>`;
  } else {
    const maxAwardDays = Math.max(70, ...awardEntries.map(e => e.avg || 0));
    const line56BottomPct = Math.min(100, Math.round((56 / maxAwardDays) * 100));

    const columnsHtml = awardEntries.map(e => {
      const hPct = Math.max(6, Math.round((e.avg / maxAwardDays) * 100));
      const colClass = e.avg <= 70 ? "col-bar col-bar-fast" : "col-bar col-bar-pace";
      return `
        <div class="col-item" title="${escapeHtml(e.name)}: ${e.avg} days avg (${e.count} promotions)">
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
        <div class="col-lbl" title="${escapeHtml(e.name)} (${escapeHtml(meta.grade)})">
          ${imgHtml}
          <span>${escapeHtml(shortAwardLabel(e.name))}</span>
        </div>
      `;
    }).join("");

    promoPaceEl.innerHTML = `
      <div class="col-chart-wrap">
        <div class="col-chart-grid">
          <div class="benchmark-line-h" style="bottom:${line56BottomPct}%">
            <span class="benchmark-tag">56 Day Min</span>
          </div>
          ${columnsHtml}
        </div>
        <div class="col-labels-row">
          ${labelsHtml}
        </div>
      </div>
    `;
  }

// Cadets per Phase (based on each cadet's current unapproved target promotion)
  const currentActiveCadets = allEvaluated.filter(r => !r.isApprovedOld);
  const phaseOrder = [
    { key: "Phase I", label: "Phase I (Learning)" },
    { key: "Phase II", label: "Phase II (Leadership)" },
    { key: "Phase III", label: "Phase III (Command)" },
    { key: "Phase IV", label: "Phase IV (Executive)" }
  ];

  const phaseCounts = { "Phase I": 0, "Phase II": 0, "Phase III": 0, "Phase IV": 0 };
  currentActiveCadets.forEach(c => {
    if (phaseCounts[c.phase] !== undefined) {
      phaseCounts[c.phase]++;
    }
  });

  const totalPhaseCadets = currentActiveCadets.length;
  const phaseSummaryEl = document.getElementById("phaseTotalSummary");
  if (phaseSummaryEl) {
    phaseSummaryEl.textContent = `${totalPhaseCadets} cadets`;
  }

  const phaseChartEl = document.getElementById("chartCadetsPerPhaseContainer");
  if (phaseChartEl) {
    phaseChartEl.innerHTML = phaseOrder.map(p => {
      const cnt = phaseCounts[p.key] || 0;
      const pct = totalPhaseCadets > 0 ? Math.round((cnt / totalPhaseCadets) * 100) : 0;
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

  // 3. All-Time Top Scorers & Honor Credit Leaderboard
  const cadetStatsMap = new Map();
  const singleExamEntries = [];
  let totalHonorCredits = 0;

  allEvaluated.forEach(r => {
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

  const avgRankings = Array.from(cadetStatsMap.values())
    .filter(c => c.scores.length > 0)
    .map(c => ({
      ...c,
      avgScore: Number((c.scores.reduce((a, b) => a + b, 0) / c.scores.length).toFixed(1))
    }))
    .sort((a, b) => b.avgScore - a.avgScore || b.honorCount - a.honorCount || b.scores.length - a.scores.length || a.fullName.localeCompare(b.fullName))
    .slice(0, 15);

  const avgBody = document.getElementById("topAvgScorersBody");
  if (avgRankings.length === 0) {
    avgBody.innerHTML = `<tr><td colspan="6" class="empty-row">No scored exams found in report.</td></tr>`;
  } else {
    avgBody.innerHTML = avgRankings.map((c, idx) => {
      const star = c.honorCount > 0 ? `${renderHonorStarHtml("Honor Credit Earned")} ` : "";
      const honorCell = c.honorCount > 0
        ? `<span class="honor-badge">${renderHonorStarHtml("Honor Credit")} ${c.honorCount}</span>`
        : `<span class="st-na">&mdash;</span>`;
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

  const singleRankings = singleExamEntries
    .sort((a, b) => b.score - a.score || (b.hasHonor ? 1 : 0) - (a.hasHonor ? 1 : 0) || a.fullName.localeCompare(b.fullName))
    .slice(0, 15);

  const singleBody = document.getElementById("topSingleScorersBody");
  if (singleRankings.length === 0) {
    singleBody.innerHTML = `<tr><td colspan="5" class="empty-row">No single exam scores found in report.</td></tr>`;
  } else {
    singleBody.innerHTML = singleRankings.map((e, idx) => {
      const star = e.hasHonor ? `${renderHonorStarHtml("Honor Credit Earned")} ` : "";
      const honorCell = e.hasHonor
        ? `<span class="honor-badge">${renderHonorStarHtml("Honor Credit")}</span>`
        : `<span class="st-na">&mdash;</span>`;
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

document.addEventListener("DOMContentLoaded", () => {
  const restored = restoreSessionState();
  syncControlsToState();
  if (restored) {
    populateAchievementDropdown();
  }
  renderApp();

  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      saveSessionState();
      renderApp();
    });
  }

  const achvFilter = document.getElementById("achvFilter");
  if (achvFilter) {
    achvFilter.addEventListener("change", (e) => {
      state.achvFilter = e.target.value;
      saveSessionState();
      renderApp();
    });
  }

  const statusFilter = document.getElementById("statusFilter");
  if (statusFilter) {
    statusFilter.addEventListener("change", (e) => {
      state.statusFilter = e.target.value;
      saveSessionState();
      renderApp();
    });
  }

  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      saveSessionState();
      renderApp();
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
          renderApp();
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
        renderApp();
      }
    });
  }

  const toggleNotes = document.getElementById("toggleNotes");
  if (toggleNotes) {
    toggleNotes.addEventListener("change", (e) => {
      state.showPtExpNotes = e.target.checked;
      saveSessionState();
      renderApp();
    });
  }

  const rosterBody = document.getElementById("rosterTableBody");
  if (rosterBody) {
    rosterBody.addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-dots");
      if (!btn) return;
      const capid = btn.getAttribute("data-capid");
      if (!capid) return;

      if (state.expandedCapids.has(capid)) {
        state.expandedCapids.delete(capid);
      } else {
        state.expandedCapids.add(capid);
      }
      saveSessionState();
      renderApp();
    });
  }

  const scopeCurrentBtn = document.getElementById("scopeCurrentBtn");
  const scopeAllBtn = document.getElementById("scopeAllBtn");
  if (scopeCurrentBtn && scopeAllBtn) {
    scopeCurrentBtn.addEventListener("click", () => {
      state.statsScope = "current";
      syncControlsToState();
      saveSessionState();
      renderApp();
    });
    scopeAllBtn.addEventListener("click", () => {
      state.statsScope = "all";
      syncControlsToState();
      saveSessionState();
      renderApp();
    });
  }

  const fileInput = document.getElementById("fileInput");
  if (fileInput) {
    fileInput.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) {
        handleFileUpload(e.target.files[0]);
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
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileUpload(e.dataTransfer.files[0]);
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

  const btnDownloadPdf = document.getElementById("btnDownloadPdf");
  if (btnDownloadPdf) {
    btnDownloadPdf.addEventListener("click", () => {
      if (state.rawCadets.length === 0) return;
      const element = document.getElementById("printableSheet");
      const unitPart = state.unit ? `${state.unit.replace(/[^a-zA-Z0-9_-]/g, "_")}_` : "";
      const pagePart = getActivePage() === "stats"
        ? "Unit_Stats"
        : (state.achvFilter === "ALL" ? "All_Promotions" : state.achvFilter.replace(/[^a-zA-Z0-9_-]/g, "_"));
      const filename = `CAP_${pagePart}_${unitPart}${state.reportDate}.pdf`;

      if (typeof html2pdf !== "undefined") {
        showToast("Generating PDF...", "success");
        element.classList.add("pdf-export-mode");

        const opt = {
          margin: [0.35, 0.4, 0.35, 0.4],
          filename: filename,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0 },
          jsPDF: { unit: "in", format: "letter", orientation: "landscape" },
          pagebreak: { mode: ["avoid-all", "css", "legacy"] }
        };

        html2pdf()
          .set(opt)
          .from(element)
          .save()
          .then(() => {
            element.classList.remove("pdf-export-mode");
          })
          .catch(() => {
            element.classList.remove("pdf-export-mode");
          });
      } else {
        window.print();
      }
    });
  }
});
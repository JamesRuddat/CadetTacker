"use strict";

const ALL_CAP_PROMOTIONS = [
  { name: "Achievement 1", order: 1 },
  { name: "Achievement 2", order: 2 },
  { name: "Achievement 3", order: 3 },
  { name: "Wright Brothers", order: 3.5 },
  { name: "Achievement 4", order: 4 },
  { name: "Achievement 5", order: 5 },
  { name: "Achievement 6", order: 6 },
  { name: "Achievement 7", order: 7 },
  { name: "Achievement 8", order: 8 },
  { name: "Billy Mitchell", order: 8.5 },
  { name: "Achievement 9", order: 9 },
  { name: "Achievement 10", order: 10 },
  { name: "Achievement 11", order: 11 },
  { name: "Amelia Earhart", order: 11.5 },
  { name: "Achievement 12", order: 12 },
  { name: "Achievement 13", order: 13 },
  { name: "Achievement 14", order: 14 },
  { name: "Achievement 15", order: 15 },
  { name: "Achievement 16", order: 16 },
  { name: "Ira C. Eaker", order: 16.5 },
  { name: "General Carl A. Spaatz", order: 17 }
];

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
    viewMode: "roster",
    hideOldPromotions: true,
    expandedCapids: new Set(),
    showPtExpNotes: false
  };
}

let state = createInitialState();

function purgeAllSessionData(showConfirmation = true) {
  if (Array.isArray(state.rawCadets)) {
    state.rawCadets.length = 0;
  }
  if (state.expandedCapids instanceof Set) {
    state.expandedCapids.clear();
  }
  state = createInitialState();

  const fileInput = document.getElementById("fileInput");
  if (fileInput) fileInput.value = "";

  const searchInput = document.getElementById("searchInput");
  if (searchInput) searchInput.value = "";

  const statusFilter = document.getElementById("statusFilter");
  if (statusFilter) statusFilter.value = "ALL";

  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) sortSelect.value = "achv";

  const achvFilter = document.getElementById("achvFilter");
  if (achvFilter) achvFilter.innerHTML = "";

  const refDateInput = document.getElementById("refDateInput");
  if (refDateInput) refDateInput.value = state.reportDate;

  const rosterBody = document.getElementById("rosterTableBody");
  if (rosterBody) rosterBody.innerHTML = "";

  const groupedContainer = document.getElementById("groupedViewContainer");
  if (groupedContainer) groupedContainer.innerHTML = "";

  renderApp();

  if (showConfirmation) {
    showToast("Session data cleared.", "success");
  }
}

window.addEventListener("pagehide", () => purgeAllSessionData(false));
window.addEventListener("beforeunload", () => purgeAllSessionData(false));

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
  return `${day} ${months[d.getMonth()]} '${yr}`;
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

function getPromotionSortOrder(achvName) {
  const found = ALL_CAP_PROMOTIONS.find(p => p.name.toLowerCase() === achvName.toLowerCase());
  return found ? found.order : 99;
}

function evaluateCadet(raw, refDateStr) {
  const refDate = parseDateSafe(refDateStr) || new Date();
  const achv = normalizePromotionName(raw.AchvName);
  const achvLower = achv.toLowerCase();
  const aprDate = parseDateSafe(raw.AprDate);
  const isApprovedOld = aprDate !== null;

  const numMatch = achvLower.match(/achievement\s+(\d+)/);
  const achvNum = numMatch ? parseInt(numMatch[1], 10) : null;

  const isWrightBros = achvLower.includes("wright");
  const isMitchell = achvLower.includes("mitchell");
  const isEarhart = achvLower.includes("earhart");
  const isEaker = achvLower.includes("eaker");
  const isSpaatz = achvLower.includes("spaatz");

  const needed = [];

  // 1. Eligibility Date — green when eligible date reached
  const eligDate = parseDateSafe(raw.NextApprovalDate);
  const isDateEligible = isApprovedOld || (!eligDate ? achvNum === 1 : eligDate.getTime() <= refDate.getTime());
  const eligCell = isApprovedOld
    ? { text: `Apr ${formatCompactDate(aprDate)}`, tone: "done" }
    : {
        text: eligDate ? formatCompactDate(eligDate) : (achvNum === 1 ? "Now" : "—"),
        tone: isDateEligible ? "elig" : "board"
      };

  // 2. Physical Fitness (180-day window) — grey when valid, red when missing/expired
  const ptDate = parseDateSafe(raw.PhyFitTest);
  let ptStatus = "MISSING";
  let ptCell = { text: isApprovedOld ? "—" : "Needed", tone: isApprovedOld ? "na" : "need" };

  if (ptDate) {
    const ptExpiresOn = addDays(ptDate, 180);
    if (isApprovedOld || diffDays(refDate, ptDate) <= 180) {
      ptStatus = "VALID";
      ptCell = {
        text: (!isApprovedOld && state.showPtExpNotes)
          ? `${formatCompactDate(ptDate)} (exp ${formatCompactDate(ptExpiresOn)})`
          : formatCompactDate(ptDate),
        tone: "done"
      };
    } else {
      ptStatus = "EXPIRED";
      ptCell = { text: `Exp ${formatCompactDate(ptExpiresOn)}`, tone: "need" };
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
  let leadCell = { text: "—", tone: "na" };

  if (requiresLeadership) {
    if (leadPassedExam) {
      const sc = leadScore ? ` (${leadScore}%)` : "";
      leadCell = { text: `${formatCompactDate(leadExamDate)}${sc}`, tone: "done" };
    } else if (!requiresProctoredLead && leadIntDate) {
      leadCell = { text: `${formatCompactDate(leadIntDate)} (Int)`, tone: "done" };
    } else if (!isApprovedOld) {
      leadCell = { text: requiresProctoredLead ? "Exam Req." : "Needed", tone: "warn" };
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
  let aeCell = { text: "—", tone: "na" };

  if (requiresAE) {
    if (aePassedExam) {
      const sc = aeScore ? ` (${aeScore}%)` : "";
      aeCell = { text: `${formatCompactDate(aeExamDate)}${sc}`, tone: "done" };
    } else if (!requiresProctoredAE && aeIntDate) {
      aeCell = { text: `${formatCompactDate(aeIntDate)} (Int)`, tone: "done" };
    } else if (!isApprovedOld) {
      aeCell = { text: requiresProctoredAE ? "Exam Req." : "Needed", tone: "warn" };
      needed.push({
        code: "AE",
        label: requiresProctoredAE ? `${achv} Aerospace Exam` : "Aerospace Test / Int.",
        category: "Aerospace Education Exam / Interactive"
      });
    }
  }

  // 5. Character Development
  const cdDate = parseDateSafe(raw.CharacterDevelopment);
  let cdCell = { text: "—", tone: "na" };
  if (achvNum !== null) {
    if (cdDate) {
      cdCell = { text: formatCompactDate(cdDate), tone: "done" };
    } else if (!isApprovedOld) {
      cdCell = { text: "Needed", tone: "warn" };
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
  let drillCell = { text: "—", tone: "na" };

  if (requiresDrill) {
    if (drillDate) {
      drillCell = { text: `${formatCompactDate(drillDate)}${drillScore}`, tone: "done" };
    } else if (!isApprovedOld) {
      drillCell = { text: "Needed", tone: "warn" };
      needed.push({
        code: "DRILL",
        label: "Drill Test",
        category: "Drill & Ceremonies Test"
      });
    }
  }

  // 7. Extra Requirements (Achievement 1 Onboarding OR Phase III/IV SDA / Spaatz Essay)
  let extraCell = { text: "—", tone: "na" };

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
      extraCell = { text: "Onboarding Done (3/3)", tone: "done" };
    } else {
      extraCell = { text: `Need: ${missingA1.join(", ")}`, tone: "warn" };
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
      extraCell = { text: `SDA Done (${totalSda}/${totalSda})`, tone: "done" };
    } else {
      extraCell = { text: `Need: ${missingSda.join(", ")}`, tone: "warn" };
    }
  } else if (isSpaatz) {
    const essayDone = parseDateSafe(raw.EssayDate) !== null;
    if (essayDone || isApprovedOld) {
      extraCell = { text: "Essay Done", tone: "done" };
    } else {
      extraCell = { text: "Need: Essay", tone: "warn" };
      needed.push({ code: "ESSAY", label: "Spaatz Essay", category: "Phase III/IV SDA (Staff Service / Oral / Tech Writing)" });
    }
  }

  // 8. Active Participation & Cadet Oath
  const hasActive = isTruthyFlag(raw.ActivePart) || parseDateSafe(raw.ActiveParticipationDate) !== null;
  const hasOath = isTruthyFlag(raw.CadetOath) || parseDateSafe(raw.CadetOathDate) !== null;
  let boardCell = { text: isApprovedOld ? "Approved" : "Feedback Meeting", tone: isApprovedOld ? "done" : "board" };

  if (hasActive && hasOath) {
    const d = parseDateSafe(raw.CadetOathDate) || parseDateSafe(raw.ActiveParticipationDate) || aprDate;
    boardCell = { text: d ? formatCompactDate(d) : "Signed Off", tone: "done" };
  } else if (!isApprovedOld) {
    if (!hasActive && !hasOath) {
      needed.push({ code: "OATH_ACTIVE", label: "Active Part. & Oath", category: "Active Participation & Cadet Oath (Feedback meeting)" });
    } else if (!hasActive) {
      boardCell = { text: "Need Active", tone: "board" };
      needed.push({ code: "OATH_ACTIVE", label: "Active Participation", category: "Active Participation & Cadet Oath (Feedback meeting)" });
    } else {
      boardCell = { text: "Need Oath", tone: "board" };
      needed.push({ code: "OATH_ACTIVE", label: "Cadet Oath", category: "Active Participation & Cadet Oath (Feedback meeting)" });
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
    achvSortOrder: getPromotionSortOrder(achv),
    aprDate,
    aprDateFormatted: aprDate ? formatCompactDate(aprDate) : "",
    isApprovedOld,
    eligDate,
    eligDateFormatted: eligDate ? formatShortDate(eligDate) : (achvNum === 1 ? "Immediate" : "—"),
    isDateEligible,
    ptStatus,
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
        "CAPID", "NameLast", "NameFirst", "AchvName", "AprDate", "Region", "Wing", "Unit", "ORGID",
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

      document.getElementById("refDateInput").value = detectedReportDate;
      document.getElementById("searchInput").value = "";
      document.getElementById("statusFilter").value = "ALL";
      document.getElementById("sortSelect").value = "achv";
      syncOldPromosButtonUI();

      populateAchievementDropdown();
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

function showToast(msg, type = "success") {
  const el = document.getElementById("statusToast");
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

  ALL_CAP_PROMOTIONS.forEach(promo => {
    const cnt = counts[promo.name] || 0;
    const opt = document.createElement("option");
    opt.value = promo.name;
    opt.textContent = `${promo.name} (${cnt})`;
    select.appendChild(opt);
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
  return `<td class="cell-center"><span class="cell-status st-${cell.tone}">${escapeHtml(cell.text)}</span></td>`;
}

function buildHistoryMap(allEvaluated) {
  const map = new Map();
  allEvaluated.forEach(row => {
    if (!row.isApprovedOld) return;
    if (!map.has(row.CAPID)) map.set(row.CAPID, []);
    map.get(row.CAPID).push(row);
  });
  map.forEach(list => {
    list.sort((a, b) => a.achvSortOrder - b.achvSortOrder);
  });
  return map;
}

function renderApp() {
  const hasData = state.rawCadets.length > 0;

  document.getElementById("btnClearData").disabled = !hasData;
  document.getElementById("btnDownloadPdf").disabled = !hasData;
  document.getElementById("btnPrint").disabled = !hasData;

  const filterPanel = document.getElementById("filterControlsPanel");
  const sheetWrapper = document.getElementById("mainSheetWrapper");
  const activeFileEl = document.getElementById("activeFileName");
  const unitBadgeTop = document.getElementById("unitBadgeTop");

  if (!hasData) {
    filterPanel.classList.add("hidden");
    sheetWrapper.classList.add("hidden");
    activeFileEl.textContent = "None loaded — drop .xlsx or .csv here";
    activeFileEl.className = "file-none";
    unitBadgeTop.classList.add("hidden");
    unitBadgeTop.textContent = "";
    return;
  }

  filterPanel.classList.remove("hidden");
  sheetWrapper.classList.remove("hidden");

  activeFileEl.textContent = state.fileName;
  activeFileEl.className = "file-loaded";

  if (state.unit) {
    unitBadgeTop.textContent = state.unit;
    unitBadgeTop.classList.remove("hidden");
    document.getElementById("sheetSquadron").textContent = state.unit;
  } else {
    unitBadgeTop.classList.add("hidden");
    document.getElementById("sheetSquadron").textContent = "";
  }

  const allEvaluated = state.rawCadets.map(c => evaluateCadet(c, state.reportDate));
  const historyByCapid = buildHistoryMap(allEvaluated);
  const baseRows = state.hideOldPromotions
    ? allEvaluated.filter(c => !c.isApprovedOld)
    : allEvaluated;

  document.getElementById("sheetReportDate").textContent = formatShortDate(state.reportDate) || state.reportDate;
  document.getElementById("sheetTotalCount").textContent = baseRows.length;
  document.getElementById("footerTimestamp").textContent = new Date().toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "numeric"
  });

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
      case "ONE_TWO_LEFT":
        return c.substantiveNeeded.length >= 1 && c.substantiveNeeded.length <= 2;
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

  document.getElementById("sheetShowingCount").textContent = filtered.length;
  document.getElementById("statReady").textContent = filtered.filter(c => c.isBoardReady).length;
  document.getElementById("statEligDate").textContent = filtered.filter(c => !c.isApprovedOld && c.isDateEligible).length;
  document.getElementById("statPtIssue").textContent = filtered.filter(c => !c.isApprovedOld && c.ptStatus !== "VALID").length;
  document.getElementById("statTestsNeeded").textContent = filtered.filter(c => c.needed.some(n => ["LEAD", "AE", "CD"].includes(n.code))).length;

  const statusSelectEl = document.getElementById("statusFilter");
  const statusText = statusSelectEl.options[statusSelectEl.selectedIndex].text;
  const achvText = state.achvFilter === "ALL" ? "All Promotions" : state.achvFilter;
  const oldTag = state.hideOldPromotions ? "Current Only" : "Including Old Promotions";
  document.getElementById("sheetFilterLabel").textContent = `${achvText} • ${statusText} • ${oldTag}`;

  const unitPrefix = state.unit ? `${state.unit} — ` : "";
  document.getElementById("sheetTitle").textContent = `${unitPrefix}${achvText}`;

  if (state.viewMode === "roster") {
    document.getElementById("rosterViewContainer").classList.remove("hidden");
    document.getElementById("groupedViewContainer").classList.add("hidden");
    renderRosterTable(filtered, historyByCapid);
  } else {
    document.getElementById("rosterViewContainer").classList.add("hidden");
    document.getElementById("groupedViewContainer").classList.remove("hidden");
    renderGroupedView(filtered);
  }
}

function renderRosterTable(cadets, historyByCapid) {
  const tbody = document.getElementById("rosterTableBody");

  if (cadets.length === 0) {
    tbody.innerHTML = `<tr><td colspan="11" class="empty-row">No cadets in ${escapeHtml(state.achvFilter === "ALL" ? "this report" : state.achvFilter)} match the active filter.</td></tr>`;
    return;
  }

  const rowsHtml = [];

  cadets.forEach((c, idx) => {
    const pastPromos = historyByCapid.get(c.CAPID) || [];
    const hasPast = pastPromos.length > 0 && state.hideOldPromotions;
    const isExpanded = hasPast && state.expandedCapids.has(c.CAPID);
    const rowClass = c.isBoardReady ? "row-ready" : (c.isApprovedOld ? "row-old-promo" : "");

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
        <td><span class="achv-label">${escapeHtml(c.achvName)}</span>${approvedNote}</td>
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
            <td><span class="achv-label">${escapeHtml(oldRow.achvName)}</span></td>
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
                  <div class="signoff-item-sub">${escapeHtml(c.achvName)} &bull; Elig: ${escapeHtml(c.eligDateFormatted)}</div>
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
                  <div class="signoff-item-sub">${escapeHtml(c.achvName)} &bull; <span class="signoff-needed">${escapeHtml(specificItems)}</span></div>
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

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("refDateInput").value = state.reportDate;
  document.getElementById("sortSelect").value = state.sortBy;
  syncOldPromosButtonUI();
  renderApp();

  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderApp();
  });

  document.getElementById("achvFilter").addEventListener("change", (e) => {
    state.achvFilter = e.target.value;
    renderApp();
  });

  document.getElementById("statusFilter").addEventListener("change", (e) => {
    state.statusFilter = e.target.value;
    renderApp();
  });

  document.getElementById("sortSelect").addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    renderApp();
  });

  document.getElementById("refDateInput").addEventListener("change", (e) => {
    if (e.target.value) {
      state.reportDate = e.target.value;
      if (state.rawCadets.length > 0) {
        populateAchievementDropdown();
        renderApp();
      }
    }
  });

  document.getElementById("btnToggleOldPromos").addEventListener("click", () => {
    state.hideOldPromotions = !state.hideOldPromotions;
    state.expandedCapids.clear();
    syncOldPromosButtonUI();
    if (state.rawCadets.length > 0) {
      populateAchievementDropdown();
      renderApp();
    }
  });

  document.getElementById("toggleNotes").addEventListener("change", (e) => {
    state.showPtExpNotes = e.target.checked;
    renderApp();
  });

  document.getElementById("rosterTableBody").addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-dots");
    if (!btn) return;
    const capid = btn.getAttribute("data-capid");
    if (!capid) return;

    if (state.expandedCapids.has(capid)) {
      state.expandedCapids.delete(capid);
    } else {
      state.expandedCapids.add(capid);
    }
    renderApp();
  });

  const viewRosterBtn = document.getElementById("viewRosterBtn");
  const viewGroupedBtn = document.getElementById("viewGroupedBtn");

  viewRosterBtn.addEventListener("click", () => {
    state.viewMode = "roster";
    viewRosterBtn.classList.add("active");
    viewGroupedBtn.classList.remove("active");
    renderApp();
  });

  viewGroupedBtn.addEventListener("click", () => {
    state.viewMode = "grouped";
    viewGroupedBtn.classList.add("active");
    viewRosterBtn.classList.remove("active");
    renderApp();
  });

  const fileInput = document.getElementById("fileInput");
  fileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
      e.target.value = "";
    }
  });

  const dropZone = document.getElementById("dropZone");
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

  document.getElementById("btnClearData").addEventListener("click", () => {
    purgeAllSessionData(true);
  });

  document.getElementById("btnPrint").addEventListener("click", () => {
    if (state.rawCadets.length === 0) return;
    window.print();
  });

  document.getElementById("btnDownloadPdf").addEventListener("click", () => {
    if (state.rawCadets.length === 0) return;
    const element = document.getElementById("printableSheet");
    const unitPart = state.unit ? `${state.unit.replace(/[^a-zA-Z0-9_-]/g, "_")}_` : "";
    const promoPart = state.achvFilter === "ALL" ? "All_Promotions" : state.achvFilter.replace(/[^a-zA-Z0-9_-]/g, "_");
    const filename = `CAP_Promotion_Sheet_${unitPart}${promoPart}_${state.reportDate}.pdf`;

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
});
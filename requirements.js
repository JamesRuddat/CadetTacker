"use strict";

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
                  <div class="cadet-name">${renderUnitPillHtml(c)} ${escapeHtml(c.fullName)} <span class="cadet-id">(${escapeHtml(c.CAPID)})</span></div>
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
                  <div class="cadet-name">${renderUnitPillHtml(c)} ${escapeHtml(c.fullName)} <span class="cadet-id">(${escapeHtml(c.CAPID)})</span></div>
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

window.renderPage = function () {
  if (!updateCommonChrome()) return;

  const allEvaluated = state.rawCadets.map(c => evaluateCadet(c, state.reportDate));
  const { baseRows, filtered } = getFilteredCadets(allEvaluated);

  updateRosterKpiHeader(baseRows, filtered, " (By Requirement)");
  renderGroupedView(filtered);
};

document.addEventListener("DOMContentLoaded", () => {
  initSharedEvents("By_Requirement");
});
"use strict";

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

window.renderPage = function () {
  if (!updateCommonChrome()) return;

  const allEvaluated = state.rawCadets.map(c => evaluateCadet(c, state.reportDate));
  const historyByCapid = buildHistoryMap(allEvaluated);
  const { baseRows, filtered } = getFilteredCadets(allEvaluated);

  updateRosterKpiHeader(baseRows, filtered, "");
  renderRosterTable(filtered, historyByCapid);
};

document.addEventListener("DOMContentLoaded", () => {
  initSharedEvents("All_Promotions");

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
      window.renderPage();
    });
  }
});
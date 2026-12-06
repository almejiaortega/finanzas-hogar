(function (root) {
  'use strict';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Dona SVG nítida y adaptable para gastos por categoría.
   */
  function renderCategoryDonut(container, items, total) {
    if (!container) return;
    if (!items.length || total <= 0) {
      container.innerHTML = '<div class="empty-chart">Aún no hay gastos registrados en este mes.</div>';
      return;
    }

    const size = 190;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 68;
    const strokeWidth = 26;
    const circumference = 2 * Math.PI * radius;

    let offset = 0;
    const slices = items.map((item) => {
      const pct = item.value / total;
      const dash = pct * circumference;
      const slice = `
        <circle
          cx="${cx}" cy="${cy}" r="${radius}"
          fill="transparent"
          stroke="${esc(item.color)}"
          stroke-width="${strokeWidth}"
          stroke-dasharray="${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          transform="rotate(-90 ${cx} ${cy})"
        >
          <title>${esc(item.label)}: ${esc(root.HogarCatalog.formatMoney(item.value))} (${Math.round(pct * 100)}%)</title>
        </circle>`;
      offset += dash;
      return slice;
    });

    const legendHtml = items.slice(0, 7).map((item) => {
      const pct = Math.round((item.value / total) * 100);
      return `
        <div class="legend-row">
          <span class="legend-dot" style="background:${esc(item.color)}"></span>
          <span class="legend-name">${esc(item.icon)} ${esc(item.label)}</span>
          <span class="legend-pct">${pct}%</span>
          <span class="legend-val">${esc(root.HogarCatalog.formatMoney(item.value))}</span>
        </div>`;
    }).join('');

    container.innerHTML = `
      <div class="donut-layout">
        <div class="donut-svg-wrap">
          <svg viewBox="0 0 ${size} ${size}" class="donut-svg" role="img" aria-label="Distribución de gastos por categoría">
            <circle cx="${cx}" cy="${cy}" r="${radius}" fill="transparent" stroke="#F1EFE9" stroke-width="${strokeWidth}"></circle>
            ${slices.join('')}
            <text x="${cx}" y="${cy - 6}" text-anchor="middle" class="donut-center-label">Total gastos</text>
            <text x="${cx}" y="${cy + 16}" text-anchor="middle" class="donut-center-value">${esc(root.HogarCatalog.formatMoney(total))}</text>
          </svg>
        </div>
        <div class="donut-legend">${legendHtml}</div>
      </div>`;
  }

  /**
   * Barras horizontales comparando gasto por integrante de la familia.
   */
  function renderMemberBars(container, memberTotals) {
    if (!container) return;
    const total = memberTotals.reduce((acc, m) => acc + m.value, 0);
    if (!memberTotals.length || total <= 0) {
      container.innerHTML = '<div class="empty-chart">Sin gastos por integrante en este mes.</div>';
      return;
    }

    const palette = ['#0F766E', '#2563EB', '#D97706', '#7C3AED', '#DB2777'];
    const max = Math.max(...memberTotals.map((m) => m.value), 1);

    container.innerHTML = `<div class="member-bars">${memberTotals.map((m, i) => {
      const pctOfTotal = Math.round((m.value / total) * 100);
      const widthPct = Math.max(4, Math.round((m.value / max) * 100));
      const color = palette[i % palette.length];
      return `
        <div class="member-bar-row">
          <div class="member-bar-head">
            <span class="member-name">${esc(m.name)}</span>
            <span class="member-val">${esc(root.HogarCatalog.formatMoney(m.value))} <small>(${pctOfTotal}%)</small></span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${widthPct}%; background:${color};"></div>
          </div>
          <div class="member-meta">${m.count} ${m.count === 1 ? 'movimiento' : 'movimientos'}</div>
        </div>`;
    }).join('')}</div>`;
  }

  /**
   * Gráfico de barras agrupadas (Ingresos vs. Gastos de los últimos 6 meses).
   */
  function renderMonthlyTrend(container, series) {
    if (!container) return;
    const maxVal = Math.max(
      ...series.flatMap((s) => [s.income, s.expense]),
      100
    );

    const html = series.map((s) => {
      const incH = Math.round((s.income / maxVal) * 100);
      const expH = Math.round((s.expense / maxVal) * 100);
      return `
        <div class="trend-col ${s.isCurrent ? 'is-current' : ''}">
          <div class="trend-bars" title="${esc(s.fullLabel)} — Ingresos: ${esc(root.HogarCatalog.formatMoney(s.income))} | Gastos: ${esc(root.HogarCatalog.formatMoney(s.expense))}">
            <div class="trend-bar income" style="height:${Math.max(incH, s.income > 0 ? 4 : 0)}%"></div>
            <div class="trend-bar expense" style="height:${Math.max(expH, s.expense > 0 ? 4 : 0)}%"></div>
          </div>
          <div class="trend-label">${esc(s.shortLabel)}</div>
        </div>`;
    }).join('');

    container.innerHTML = `
      <div class="trend-legend">
        <span><i class="dot-income"></i> Ingresos</span>
        <span><i class="dot-expense"></i> Gastos</span>
      </div>
      <div class="trend-chart">${html}</div>`;
  }

  root.HogarCharts = {
    renderCategoryDonut,
    renderMemberBars,
    renderMonthlyTrend
  };
})(window);

(function (root) {
  'use strict';

  const C = root.HogarCatalog;
  const Parser = root.HogarEmailParser;
  const Charts = root.HogarCharts;
  const store = new root.HogarStore();

  const state = {
    view: 'dashboard',
    month: C.currentMonthKey(),
    filters: {
      search: '',
      type: 'all',
      member: 'all',
      category: 'all',
      payment: 'all'
    },
    lastParsedEmail: null,
    pendingConfirmEmail: ''
  };

  const VIEW_TITLES = {
    dashboard: 'Resumen del mes',
    movements: 'Movimientos del hogar',
    budgets: 'Presupuestos mensuales',
    recurring: 'Gastos fijos recurrentes',
    cards: 'Tarjetas y lector Gmail',
    settings: 'Familia y Nube'
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let toastTimer;
  function showToast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function getMonthTransactions(ym = state.month) {
    return store.state.transactions.filter((t) => String(t.occurred_on || '').startsWith(ym));
  }

  function getMemberLabels() {
    const labels = store.state.household.member_labels;
    return Array.isArray(labels) && labels.length ? labels : ['Mamá', 'Papá', 'Hijo'];
  }

  // ==========================================================================
  // Navegación
  // ==========================================================================
  function setView(viewName) {
    state.view = viewName;
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${viewName}`));
    $$('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));
    $$('.mobile-tab').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));
    $('#pageTitle').textContent = VIEW_TITLES[viewName] || 'Finanzas del Hogar';
    render();
  }

  // ==========================================================================
  // Render general
  // ==========================================================================
  function render() {
    renderChrome();
    if (state.view === 'dashboard') renderDashboard();
    if (state.view === 'movements') renderMovements();
    if (state.view === 'budgets') renderBudgets();
    if (state.view === 'recurring') renderRecurring();
    if (state.view === 'cards') renderCardsView();
    if (state.view === 'settings') renderSettings();
  }

  function renderChrome() {
    $('#sidebarHouseholdName').textContent = store.state.household.name || 'Finanzas del Hogar';
    $('#currentMonthLabel').textContent = C.formatMonthLabel(state.month);

    const cloudActive = store.isCloudActive();
    $('#sidebarModeBadge').textContent = cloudActive ? 'Conectado a Supabase' : 'Modo prueba local';
    $('#btnSyncCloud').hidden = !cloudActive;

    const syncEl = $('#sidebarSyncStatus');
    syncEl.innerHTML = cloudActive
      ? '<span class="status-dot cloud"></span><span>Sincronizado con la familia en la nube</span>'
      : '<span class="status-dot local"></span><span>Modo local (en este dispositivo)</span>';

    // Badges laterales
    const pendingCards = store.state.transactions.filter((t) => t.needs_review).length;
    const pillCards = $('#pillPendingCards');
    pillCards.hidden = pendingCards === 0;
    pillCards.textContent = String(pendingCards);

    const pendingBills = store.state.recurring_bills.filter(
      (b) => b.active !== false && b.last_paid_month !== state.month
    ).length;
    const pillRec = $('#pillPendingRecurring');
    pillRec.hidden = pendingBills === 0;
    pillRec.textContent = String(pendingBills);
  }

  // ==========================================================================
  // Vista 1: Resumen (Dashboard)
  // ==========================================================================
  function renderDashboard() {
    const txs = getMonthTransactions(state.month);
    const incomes = txs.filter((t) => t.type === 'income');
    const expenses = txs.filter((t) => t.type === 'expense');
    const cardExpenses = expenses.filter((t) => t.payment_method === 'tarjeta_credito');

    const totalIncome = incomes.reduce((s, t) => s + Number(t.amount || 0), 0);
    const totalExpense = expenses.reduce((s, t) => s + Number(t.amount || 0), 0);
    const balance = totalIncome - totalExpense;
    const totalCards = cardExpenses.reduce((s, t) => s + Number(t.amount || 0), 0);
    const pendingCardCount = store.state.transactions.filter((t) => t.needs_review).length;

    $('#kpiIncome').textContent = C.formatMoney(totalIncome);
    $('#kpiIncomeMeta').textContent = `${incomes.length} ${incomes.length === 1 ? 'ingreso' : 'ingresos'}`;
    $('#kpiExpense').textContent = C.formatMoney(totalExpense);
    $('#kpiExpenseMeta').textContent = `${expenses.length} ${expenses.length === 1 ? 'gasto' : 'gastos'}`;

    const balEl = $('#kpiBalance');
    balEl.textContent = C.formatMoney(balance);
    balEl.className = `kpi-value ${balance >= 0 ? 'positive' : 'negative'}`;
    $('#kpiBalanceMeta').textContent = balance >= 0 ? 'Saldo a favor del mes' : 'Gastos superan ingresos';

    $('#kpiCards').textContent = C.formatMoney(totalCards);
    $('#kpiCardsMeta').textContent = pendingCardCount > 0
      ? `${cardExpenses.length} consumos · ${pendingCardCount} por revisar`
      : `${cardExpenses.length} ${cardExpenses.length === 1 ? 'consumo' : 'consumos'} este mes`;

    // Alertas inteligentes
    const alerts = [];
    if (pendingCardCount > 0) {
      alerts.push(`
        <div class="alert-banner info">
          <span>💳 Tienes <strong>${pendingCardCount}</strong> ${pendingCardCount === 1 ? 'consumo detectado por correo' : 'consumos detectados por correo'} pendiente(s) de confirmar categoría.</span>
          <button type="button" class="btn btn-sm btn-secondary" data-jump="cards">Revisar ahora</button>
        </div>`);
    }

    // Revisar presupuestos en alerta
    const spentByCat = {};
    expenses.forEach((t) => {
      spentByCat[t.category] = (spentByCat[t.category] || 0) + Number(t.amount || 0);
    });

    const overBudgets = [];
    const nearBudgets = [];
    store.state.budgets.forEach((b) => {
      const limit = Number(b.monthly_limit || 0);
      if (limit <= 0) return;
      const spent = spentByCat[b.category] || 0;
      const pct = (spent / limit) * 100;
      const cat = C.getCategory(b.category);
      if (pct >= 100) overBudgets.push(`${cat.label} (${Math.round(pct)}%)`);
      else if (pct >= (b.alert_threshold || 80)) nearBudgets.push(`${cat.label} (${Math.round(pct)}%)`);
    });

    if (overBudgets.length) {
      alerts.push(`
        <div class="alert-banner danger">
          <span>⚠️ Presupuesto excedido en: <strong>${esc(overBudgets.join(', '))}</strong>.</span>
          <button type="button" class="btn btn-sm btn-secondary" data-jump="budgets">Ver presupuestos</button>
        </div>`);
    } else if (nearBudgets.length) {
      alerts.push(`
        <div class="alert-banner warn">
          <span>🔔 Cerca del límite mensual en: <strong>${esc(nearBudgets.join(', '))}</strong>.</span>
          <button type="button" class="btn btn-sm btn-secondary" data-jump="budgets">Ver presupuestos</button>
        </div>`);
    }

    const unpaidBills = store.state.recurring_bills.filter(
      (b) => b.active !== false && b.last_paid_month !== state.month
    );
    if (unpaidBills.length) {
      alerts.push(`
        <div class="alert-banner warn">
          <span>🔁 Faltan <strong>${unpaidBills.length}</strong> ${unpaidBills.length === 1 ? 'gasto fijo' : 'gastos fijos'} por marcar como pagados este mes (${esc(unpaidBills.slice(0, 3).map((b) => b.name).join(', '))}${unpaidBills.length > 3 ? '...' : ''}).</span>
          <button type="button" class="btn btn-sm btn-secondary" data-jump="recurring">Ir a gastos fijos</button>
        </div>`);
    }
    $('#dashboardAlerts').innerHTML = alerts.join('');

    // Gráfico categorías
    const catItems = Object.entries(spentByCat)
      .map(([catId, value]) => {
        const cat = C.getCategory(catId);
        return { id: catId, label: cat.label, icon: cat.icon, color: cat.color, value };
      })
      .sort((a, b) => b.value - a.value);
    Charts.renderCategoryDonut($('#chartCategories'), catItems, totalExpense);

    // Gráfico por integrante
    const memberMap = {};
    getMemberLabels().forEach((name) => { memberMap[name] = { name, value: 0, count: 0 }; });
    expenses.forEach((t) => {
      const m = t.member_name || 'Otros';
      if (!memberMap[m]) memberMap[m] = { name: m, value: 0, count: 0 };
      memberMap[m].value += Number(t.amount || 0);
      memberMap[m].count += 1;
    });
    const memberTotals = Object.values(memberMap).sort((a, b) => b.value - a.value);
    $('#membersHint').textContent = getMemberLabels().join(' · ');
    Charts.renderMemberBars($('#chartMembers'), memberTotals);

    // Evolución últimos 6 meses
    const series = [];
    for (let i = -5; i <= 0; i++) {
      const ym = C.shiftMonth(state.month, i);
      const list = getMonthTransactions(ym);
      const inc = list.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
      const exp = list.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
      const fullLabel = C.formatMonthLabel(ym);
      series.push({
        ym,
        fullLabel,
        shortLabel: fullLabel.slice(0, 3),
        income: inc,
        expense: exp,
        isCurrent: ym === state.month
      });
    }
    Charts.renderMonthlyTrend($('#chartTrend'), series);

    // Últimos movimientos
    const recent = txs.slice(0, 6);
    const recentEl = $('#dashboardRecentList');
    if (!recent.length) {
      recentEl.innerHTML = '<div class="empty-chart">No hay movimientos en este mes. Usa "+ Nuevo movimiento" para empezar.</div>';
    } else {
      recentEl.innerHTML = recent.map((t) => {
        const cat = C.getCategory(t.category);
        const pm = C.getPaymentMethod(t.payment_method);
        const sign = t.type === 'income' ? '+' : '-';
        return `
          <div class="tx-compact-row" data-edit-tx="${esc(t.id)}">
            <div class="tx-compact-left">
              <div class="tx-cat-icon">${cat.icon}</div>
              <div style="min-width:0">
                <div class="tx-title">${esc(t.description)} ${t.source === 'gmail_auto' ? '<span class="badge gmail">Gmail</span>' : ''}</div>
                <div class="tx-sub">${esc(C.formatShortDate(t.occurred_on))} · ${esc(t.member_name)} · ${pm.icon} ${esc(t.card_label || pm.label)}</div>
              </div>
            </div>
            <div class="tx-amount ${t.type}">${sign}${esc(C.formatMoney(t.amount))}</div>
          </div>`;
      }).join('');
    }
  }

  // ==========================================================================
  // Vista 2: Movimientos
  // ==========================================================================
  function populateFilterSelects() {
    const memberSel = $('#filterMember');
    const prevM = state.filters.member;
    memberSel.innerHTML = '<option value="all">Todos los integrantes</option>' +
      getMemberLabels().map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    memberSel.value = prevM;

    const catSel = $('#filterCategory');
    const prevC = state.filters.category;
    catSel.innerHTML = '<option value="all">Todas las categorías</option>' +
      C.ALL_CATEGORIES.map((c) => `<option value="${esc(c.id)}">${c.icon} ${esc(c.label)}</option>`).join('');
    catSel.value = prevC;
  }

  function getFilteredMovements() {
    const q = state.filters.search.trim().toLowerCase();
    return getMonthTransactions(state.month).filter((t) => {
      if (state.filters.type !== 'all' && t.type !== state.filters.type) return false;
      if (state.filters.member !== 'all' && t.member_name !== state.filters.member) return false;
      if (state.filters.category !== 'all' && t.category !== state.filters.category) return false;
      if (state.filters.payment !== 'all' && t.payment_method !== state.filters.payment) return false;
      if (q) {
        const hay = `${t.description} ${t.merchant || ''} ${t.notes || ''} ${t.card_label || ''} ${t.member_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderMovements() {
    populateFilterSelects();
    const list = getFilteredMovements();
    const totalExp = list.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
    const totalInc = list.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);

    $('#movementsSummary').innerHTML = `
      <span>Mostrando <strong>${list.length}</strong> ${list.length === 1 ? 'movimiento' : 'movimientos'}</span>
      <span>Ingresos: <strong style="color:var(--positive)">${esc(C.formatMoney(totalInc))}</strong></span>
      <span>Gastos: <strong style="color:var(--negative)">${esc(C.formatMoney(totalExp))}</strong></span>
    `;

    const tbody = $('#movementsTableBody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="empty-chart">No hay movimientos que coincidan con los filtros en este mes.</div></td></tr>';
      return;
    }

    tbody.innerHTML = list.map((t) => {
      const cat = C.getCategory(t.category);
      const pm = C.getPaymentMethod(t.payment_method);
      const sign = t.type === 'income' ? '+' : '-';
      const badges = [];
      if (t.source === 'gmail_auto') badges.push('<span class="badge gmail">Correo Gmail</span>');
      if (t.source === 'recurrente') badges.push('<span class="badge">Fijo</span>');
      if (t.needs_review) badges.push('<span class="badge review">Por revisar</span>');

      return `
        <tr>
          <td>${esc(C.formatShortDate(t.occurred_on))}</td>
          <td>
            <div style="font-weight:700">${esc(t.description)}</div>
            <div class="tx-sub">${badges.join(' ')} ${t.notes ? esc(t.notes) : ''}</div>
          </td>
          <td>${cat.icon} ${esc(cat.label)}</td>
          <td><strong>${esc(t.member_name)}</strong></td>
          <td>
            <div>${pm.icon} ${esc(pm.label)}</div>
            ${t.card_label ? `<div class="tx-sub">${esc(t.card_label)}${t.installments > 1 ? ` · ${t.installments} cuotas` : ''}</div>` : ''}
          </td>
          <td class="num"><span class="tx-amount ${t.type}">${sign}${esc(C.formatMoney(t.amount))}</span></td>
          <td class="actions-col">
            <button type="button" class="btn btn-sm btn-secondary" data-edit-tx="${esc(t.id)}">Editar</button>
            <button type="button" class="btn btn-sm btn-danger-outline" data-delete-tx="${esc(t.id)}">Eliminar</button>
          </td>
        </tr>`;
    }).join('');
  }

  function exportFilteredCsv() {
    const list = getFilteredMovements();
    if (!list.length) {
      showToast('No hay movimientos para exportar en este mes.');
      return;
    }
    const headers = ['Fecha', 'Tipo', 'Descripción', 'Categoría', 'Integrante', 'Método de pago', 'Tarjeta', 'Cuotas', 'Monto USD', 'Origen', 'Notas'];
    const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = list.map((t) => [
      t.occurred_on,
      t.type === 'income' ? 'Ingreso' : 'Gasto',
      t.description,
      C.getCategory(t.category).label,
      t.member_name,
      C.getPaymentMethod(t.payment_method).label,
      t.card_label || '',
      t.installments || 1,
      Number(t.amount || 0).toFixed(2),
      t.source,
      t.notes || ''
    ].map(csvCell).join(','));

    const bom = '\uFEFF';
    const blob = new Blob([bom + [headers.map(csvCell).join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gastos-hogar-${state.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Archivo CSV descargado para Excel.');
  }

  // ==========================================================================
  // Vista 3: Presupuestos
  // ==========================================================================
  function renderBudgets() {
    const expenses = getMonthTransactions(state.month).filter((t) => t.type === 'expense');
    const spentByCat = {};
    expenses.forEach((t) => {
      spentByCat[t.category] = (spentByCat[t.category] || 0) + Number(t.amount || 0);
    });

    const budgetMap = {};
    store.state.budgets.forEach((b) => { budgetMap[b.category] = b; });

    let totalLimit = 0;
    let totalSpentBudgeted = 0;

    const cards = C.EXPENSE_CATEGORIES.map((cat) => {
      const b = budgetMap[cat.id];
      const limit = b ? Number(b.monthly_limit || 0) : 0;
      const spent = spentByCat[cat.id] || 0;
      if (limit > 0) {
        totalLimit += limit;
        totalSpentBudgeted += spent;
      }
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const barPct = Math.min(100, pct);
      const statusClass = limit <= 0 ? '' : pct >= 100 ? 'danger' : pct >= 80 ? 'warn' : '';
      const remaining = limit - spent;

      return `
        <article class="budget-card">
          <div class="budget-card-head">
            <span class="budget-cat">${cat.icon} ${esc(cat.label)}</span>
            ${limit > 0 ? `<span class="badge ${statusClass === 'danger' ? 'review' : statusClass === 'warn' ? 'review' : 'ok'}">${pct}%</span>` : '<span class="badge">Sin límite</span>'}
          </div>
          <div style="display:flex; justify-content:space-between; font-size:0.86rem;">
            <span>Gastado: <strong>${esc(C.formatMoney(spent))}</strong></span>
            ${limit > 0 ? `<span class="muted-small">${remaining >= 0 ? `Quedan ${esc(C.formatMoney(remaining))}` : `Excedido en ${esc(C.formatMoney(Math.abs(remaining)))}`}</span>` : ''}
          </div>
          <div class="progress-track">
            <div class="progress-fill ${statusClass}" style="width:${barPct}%"></div>
          </div>
          <div class="budget-input-row">
            <input type="number" class="input" min="0" step="10" value="${limit || ''}" placeholder="Límite mensual ($)" data-budget-input="${esc(cat.id)}" />
            <button type="button" class="btn btn-sm btn-secondary" data-save-budget="${esc(cat.id)}">Guardar</button>
          </div>
        </article>`;
    });

    $('#budgetsGrid').innerHTML = cards.join('');
    $('#budgetTotalSpent').textContent = C.formatMoney(totalSpentBudgeted);
    $('#budgetTotalLimit').textContent = C.formatMoney(totalLimit);
    const totalPct = totalLimit > 0 ? Math.min(100, Math.round((totalSpentBudgeted / totalLimit) * 100)) : 0;
    const bar = $('#budgetTotalBar');
    bar.style.width = `${totalPct}%`;
    bar.className = `progress-fill ${totalPct >= 100 ? 'danger' : totalPct >= 80 ? 'warn' : ''}`;
  }

  // ==========================================================================
  // Vista 4: Gastos fijos recurrentes
  // ==========================================================================
  function renderRecurring() {
    const bills = [...store.state.recurring_bills].sort((a, b) => (a.due_day || 1) - (b.due_day || 1));
    const paidCount = bills.filter((b) => b.last_paid_month === state.month).length;
    const totalExpected = bills.reduce((s, b) => s + Number(b.expected_amount || 0), 0);

    $('#recurringSummaryBadge').textContent = `${paidCount} / ${bills.length} pagados · Total est. ${C.formatMoney(totalExpected)}`;

    const catSel = $('#recurringCategorySelect');
    catSel.innerHTML = C.EXPENSE_CATEGORIES.map((c) => `<option value="${esc(c.id)}">${c.icon} ${esc(c.label)}</option>`).join('');
    catSel.value = 'servicios';

    const memSel = $('#recurringMemberSelect');
    memSel.innerHTML = getMemberLabels().map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');

    const listEl = $('#recurringList');
    if (!bills.length) {
      listEl.innerHTML = '<div class="empty-chart">Agrega tus cuentas fijas (luz, agua, internet, alquiler) para llevar el control cada mes.</div>';
      return;
    }

    listEl.innerHTML = bills.map((b) => {
      const cat = C.getCategory(b.category);
      const pm = C.getPaymentMethod(b.payment_method);
      const isPaid = b.last_paid_month === state.month;
      return `
        <div class="recurring-row ${isPaid ? 'is-paid' : ''}">
          <div>
            <div style="font-weight:700">${cat.icon} ${esc(b.name)} ${isPaid ? '<span class="badge ok">✓ Pagado</span>' : '<span class="badge review">Pendiente</span>'}</div>
            <div class="tx-sub">Vence día ${b.due_day} · Responsable: ${esc(b.member_name)} · ${pm.icon} ${esc(pm.label)}</div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <strong>${esc(C.formatMoney(b.expected_amount))}</strong>
            ${isPaid
              ? '<span class="muted-small">Registrado</span>'
              : `<button type="button" class="btn btn-sm btn-primary" data-pay-bill="${esc(b.id)}">Pagar</button>`}
            <button type="button" class="btn btn-sm btn-danger-outline" data-delete-bill="${esc(b.id)}" aria-label="Eliminar">✕</button>
          </div>
        </div>`;
    }).join('');
  }

  // ==========================================================================
  // Vista 5: Tarjetas y Lector Gmail
  // ==========================================================================
  function renderCardsView() {
    // 1. Consumos automáticos detectados por correo (pendientes primero)
    const emailTxs = store.state.transactions
      .filter((t) => t.source === 'gmail_auto' || t.needs_review)
      .sort((a, b) => Number(Boolean(b.needs_review)) - Number(Boolean(a.needs_review)));

    const reviewEl = $('#cardReviewList');
    if (!emailTxs.length) {
      reviewEl.innerHTML = '<div class="empty-chart">No hay consumos automáticos todavía. Prueba el lector abajo para simular cómo llegan desde Gmail.</div>';
    } else {
      reviewEl.innerHTML = emailTxs.slice(0, 12).map((t) => {
        const catOptions = C.EXPENSE_CATEGORIES.map(
          (c) => `<option value="${esc(c.id)}" ${c.id === t.category ? 'selected' : ''}>${c.icon} ${esc(c.label)}</option>`
        ).join('');
        return `
          <div class="review-item ${t.needs_review ? '' : 'approved'}">
            <div class="review-top">
              <div>
                <div style="font-weight:700">${esc(t.description)} ${t.needs_review ? '<span class="badge review">Pendiente revisar</span>' : '<span class="badge ok">✓ Confirmado</span>'}</div>
                <div class="tx-sub">${esc(C.formatShortDate(t.occurred_on))} · 💳 ${esc(t.card_label || 'Tarjeta')} · ${esc(t.member_name)}</div>
              </div>
              <div class="tx-amount expense">${esc(C.formatMoney(t.amount))}</div>
            </div>
            <div class="review-controls">
              <select class="select" data-review-cat="${esc(t.id)}" aria-label="Categoría">${catOptions}</select>
              ${t.needs_review
                ? `<button type="button" class="btn btn-sm btn-primary" data-approve-card="${esc(t.id)}">✓ Confirmar gasto</button>`
                : `<button type="button" class="btn btn-sm btn-secondary" data-edit-tx="${esc(t.id)}">Editar</button>`}
              <button type="button" class="btn btn-sm btn-danger-outline" data-delete-tx="${esc(t.id)}">Descartar</button>
            </div>
          </div>`;
      }).join('');
    }

    // 2. Resumen por tarjeta del mes seleccionado
    const cardTxs = getMonthTransactions(state.month).filter(
      (t) => t.type === 'expense' && t.payment_method === 'tarjeta_credito'
    );
    const byCard = {};
    cardTxs.forEach((t) => {
      const key = t.card_label || 'Tarjeta de crédito (sin nombre)';
      if (!byCard[key]) byCard[key] = { label: key, total: 0, count: 0 };
      byCard[key].total += Number(t.amount || 0);
      byCard[key].count += 1;
    });
    const cardSummary = Object.values(byCard).sort((a, b) => b.total - a.total);
    const breakEl = $('#cardsBreakdownList');
    if (!cardSummary.length) {
      breakEl.innerHTML = '<div class="empty-chart">Sin consumos con tarjeta de crédito en este mes.</div>';
    } else {
      breakEl.innerHTML = cardSummary.map((c) => `
        <div class="recurring-row">
          <div>
            <div style="font-weight:700">💳 ${esc(c.label)}</div>
            <div class="tx-sub">${c.count} ${c.count === 1 ? 'consumo' : 'consumos'} en ${esc(C.formatMonthLabel(state.month))}</div>
          </div>
          <strong>${esc(C.formatMoney(c.total))}</strong>
        </div>`).join('');
    }

    // 3. Botones de correos de ejemplo
    const sampleWrap = $('#sampleEmailButtons');
    if (!sampleWrap.dataset.ready) {
      sampleWrap.dataset.ready = '1';
      sampleWrap.innerHTML = Parser.SAMPLE_BANK_EMAILS.map((s, idx) =>
        `<button type="button" class="btn btn-sm btn-secondary" data-sample-email="${idx}">${esc(s.label)}</button>`
      ).join('');
    }

    // 4. Token del hogar y generador de código listo para el Gmail del esposo
    const cloudActive = store.isCloudActive();
    $('#householdIngestToken').textContent = store.state.household.ingest_token || 'Conecta tu hogar en Familia y Nube';
    $('#btnRotateToken').disabled = !cloudActive;
    $('#gmailScriptCloudNotice').hidden = cloudActive;
    $('#btnCopyReadyScript').disabled = !cloudActive;
    $('#btnDownloadReadyScript').disabled = !cloudActive;

    const gmailMemSel = $('#gmailDefaultMember');
    const labels = getMemberLabels();
    const prevSelected = gmailMemSel.value;
    gmailMemSel.innerHTML = labels.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    if (prevSelected && labels.includes(prevSelected)) {
      gmailMemSel.value = prevSelected;
    } else {
      const husbandMatch = labels.find((m) => /pap[aá]|esposo/i.test(m));
      gmailMemSel.value = husbandMatch || labels[0];
    }
  }

  function runEmailParserTest() {
    const raw = $('#emailTesterInput').value;
    const parsed = Parser.parseBankEmail(raw);
    const box = $('#emailParseResult');
    if (!parsed) {
      state.lastParsedEmail = null;
      box.innerHTML = `
        <div class="alert-banner warn">
          <span>No encontré un monto en USD en ese texto. Asegúrate de pegar el correo completo del banco (o prueba uno de los ejemplos de arriba).</span>
        </div>`;
      return;
    }

    state.lastParsedEmail = parsed;
    const cat = C.getCategory(parsed.category);
    box.innerHTML = `
      <div style="font-weight:800; color:var(--positive); margin-bottom:10px;">✓ ¡Consumo detectado automáticamente!</div>
      <dl class="parse-kv">
        <dt>Comercio:</dt><dd>${esc(parsed.merchant)}</dd>
        <dt>Monto:</dt><dd>${esc(C.formatMoney(parsed.amount))}</dd>
        <dt>Tarjeta:</dt><dd>${esc(parsed.cardLabel)}</dd>
        <dt>Fecha:</dt><dd>${esc(parsed.occurredOn)}</dd>
        <dt>Categoría:</dt><dd>${cat.icon} ${esc(cat.label)} (sugerida)</dd>
      </dl>
      <button type="button" class="btn btn-primary btn-block" id="btnSaveParsedEmail">+ Registrar este consumo ahora</button>
    `;
  }

  // ==========================================================================
  // Vista 6: Familia y Nube (Supabase)
  // ==========================================================================
  function renderSettings() {
    $('#inputHouseholdName').value = store.state.household.name || '';
    $('#inputMemberLabels').value = getMemberLabels().join(', ');

    const badge = $('#cloudConfigBadge');
    const panel = $('#cloudPanelContent');

    if (!store.isCloudConfigured()) {
      badge.textContent = 'Modo local';
      badge.className = 'badge review';
      panel.innerHTML = `
        <div class="cloud-box">
          <strong>Aún no has conectado Supabase (es 100% gratis).</strong>
          <p class="muted-small" style="margin-top:6px;">
            Ahora mismo estás usando el <strong>Modo Local</strong> para probar toda la página sin configuraciones.
            Para que tú, tu esposo y tu hijo compartan los mismos datos en tiempo real desde sus celulares:
          </p>
          <ol class="setup-steps" style="margin-top:10px;">
            <li>Crea un proyecto gratis en <strong>supabase.com</strong>.</li>
            <li>Ejecuta el archivo <code>supabase/schema.sql</code> en el SQL Editor de Supabase.</li>
            <li>Pega tu URL y clave publicable en <code>supabase-config.js</code> (igual que en el proyecto de tu hijo).</li>
          </ol>
        </div>
        <p class="muted-small">Revisa <code>GUIA-CONFIGURACION.md</code> para el paso a paso completo.</p>`;
      return;
    }

    if (store.isCloudActive()) {
      badge.textContent = 'Conectado';
      badge.className = 'badge ok';
      const membersList = store.members.length
        ? store.members.map((m) => `<li><strong>${esc(m.display_name)}</strong> (${m.role === 'owner' ? 'Administrador' : 'Integrante'})</li>`).join('')
        : '<li>Conectado al hogar</li>';

      panel.innerHTML = `
        <div class="cloud-box">
          <div>Sesión iniciada como: <strong>${esc(store.session?.user?.email || '')}</strong></div>
          <div style="margin-top:8px;">Código de invitación para tu esposo e hijo:</div>
          <div style="display:flex; align-items:center; gap:8px; margin-top:6px;">
            <code style="font-size:1.15rem; font-weight:800; padding:6px 12px;">${esc(store.state.household.invite_code)}</code>
            <button type="button" class="btn btn-sm btn-secondary" id="btnCopyInvite">📋 Copiar código</button>
          </div>
        </div>
        <h3>Cuentas conectadas a este hogar</h3>
        <ul style="margin:8px 0 16px; padding-left:18px; font-size:0.9rem;">${membersList}</ul>
        <div class="btn-row">
          <button type="button" class="btn btn-secondary" id="btnRefreshCloudPanel">↻ Sincronizar ahora</button>
          <button type="button" class="btn btn-danger-outline" id="btnCloudSignOut">Cerrar sesión</button>
        </div>`;
      return;
    }

    if (store.session && store.session.user) {
      badge.textContent = 'Elige tu hogar';
      badge.className = 'badge gmail';
      panel.innerHTML = `
        <div class="cloud-box">
          Sesión iniciada como <strong>${esc(store.session.user.email)}</strong>.
          Crea el hogar familiar o únete con el código que te compartió otro familiar.
        </div>
        <form id="formCreateCloudHousehold" class="stack-form" style="margin-bottom:18px;">
          <h3>Opción 1: Crear un hogar nuevo</h3>
          <input type="text" name="household_name" class="input" placeholder="Ej. Familia Villena" required />
          <input type="text" name="display_name" class="input" placeholder="Tu nombre (Ej. Mamá)" required />
          <button type="submit" class="btn btn-primary">Crear hogar compartido</button>
        </form>
        <hr class="divider" />
        <form id="formJoinCloudHousehold" class="stack-form">
          <h3>Opción 2: Unirme con código de invitación</h3>
          <input type="text" name="invite_code" class="input" placeholder="Código de 8 caracteres" required />
          <input type="text" name="display_name" class="input" placeholder="Tu nombre (Ej. Papá o Moisés)" required />
          <button type="submit" class="btn btn-secondary">Unirme al hogar</button>
        </form>
        <div style="margin-top:14px;">
          <button type="button" class="link-btn" id="btnCloudSignOut">Cerrar sesión</button>
        </div>`;
      return;
    }

    badge.textContent = 'Listo para conectar';
    badge.className = 'badge gmail';
    const confirmNotice = state.pendingConfirmEmail
      ? `<div class="alert-banner info" style="margin-bottom:14px;"><span>✉️ Te enviamos un correo de confirmación a <strong>${esc(state.pendingConfirmEmail)}</strong>. Abre ese correo, haz clic en el enlace para confirmar y luego vuelve aquí e inicia sesión.</span></div>`
      : '';
    panel.innerHTML = `
      ${confirmNotice}
      <form id="formCloudAuth" class="stack-form">
        <p class="muted-small">Inicia sesión o crea tu cuenta familiar en Supabase para sincronizar los gastos entre los 3 dispositivos.</p>
        <label class="field">
          <span>Correo electrónico</span>
          <input type="email" name="email" class="input" value="${esc(state.pendingConfirmEmail)}" placeholder="correo@ejemplo.com" required />
        </label>
        <label class="field">
          <span>Contraseña (mín. 6 caracteres)</span>
          <input type="password" name="password" class="input" minlength="6" required />
        </label>
        <div class="btn-row">
          <button type="submit" class="btn btn-primary" data-auth-action="signin">Iniciar sesión</button>
          <button type="submit" class="btn btn-secondary" data-auth-action="signup">Crear cuenta nueva</button>
        </div>
      </form>`;
  }

  // ==========================================================================
  // Modales (Nuevo/Editar movimiento y Pagar gasto fijo)
  // ==========================================================================
  function populateTxFormSelects(type) {
    const cats = type === 'income' ? C.INCOME_CATEGORIES : C.EXPENSE_CATEGORIES;
    const catSel = $('#txCategorySelect');
    const prev = catSel.value;
    catSel.innerHTML = cats.map((c) => `<option value="${esc(c.id)}">${c.icon} ${esc(c.label)}</option>`).join('');
    if (cats.some((c) => c.id === prev)) catSel.value = prev;

    const memSel = $('#txMemberSelect');
    const prevM = memSel.value;
    memSel.innerHTML = getMemberLabels().map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    if (getMemberLabels().includes(prevM)) memSel.value = prevM;
  }

  function updateCardFieldsVisibility() {
    const isCredit = $('#txPaymentSelect').value === 'tarjeta_credito';
    $('#cardLabelField').hidden = !isCredit;
    $('#installmentsRow').hidden = !isCredit;
  }

  function openTxModal(existingTx = null) {
    const form = $('#formTransaction');
    form.reset();
    const type = existingTx ? existingTx.type : 'expense';
    form.elements.id.value = existingTx ? existingTx.id : '';
    form.elements.type.value = type;
    $$('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.txType === type));
    populateTxFormSelects(type);

    form.elements.amount.value = existingTx ? existingTx.amount : '';
    form.elements.occurred_on.value = existingTx ? existingTx.occurred_on : C.todayIso();
    form.elements.description.value = existingTx ? existingTx.description : '';
    form.elements.category.value = existingTx ? existingTx.category : (type === 'income' ? 'sueldo' : 'alimentacion');
    form.elements.member_name.value = existingTx ? existingTx.member_name : getMemberLabels()[0];
    form.elements.payment_method.value = existingTx ? existingTx.payment_method : 'efectivo';
    form.elements.card_label.value = existingTx ? (existingTx.card_label || '') : '';
    form.elements.installments.value = existingTx ? (existingTx.installments || 1) : 1;
    form.elements.notes.value = existingTx ? (existingTx.notes || '') : '';

    $('#modalTxTitle').textContent = existingTx ? 'Editar movimiento' : 'Registrar movimiento';
    updateCardFieldsVisibility();
    $('#modalTxBackdrop').hidden = false;
    form.elements.amount.focus();
  }

  function closeTxModal() {
    $('#modalTxBackdrop').hidden = true;
  }

  function openPayBillModal(billId) {
    const bill = store.state.recurring_bills.find((b) => b.id === billId);
    if (!bill) return;
    const form = $('#formPayBill');
    form.elements.bill_id.value = bill.id;
    form.elements.actual_amount.value = bill.expected_amount;
    $('#payBillDesc').textContent = `${bill.name} (${C.formatMonthLabel(state.month)}). Si este mes llegó un monto distinto, ajústalo abajo:`;
    $('#modalPayBillBackdrop').hidden = false;
    form.elements.actual_amount.focus();
  }

  function closePayBillModal() {
    $('#modalPayBillBackdrop').hidden = true;
  }

  // ==========================================================================
  // Eventos
  // ==========================================================================
  function bindEvents() {
    // Navegación
    $$('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    // Selector de mes
    $('#btnPrevMonth').addEventListener('click', () => {
      state.month = C.shiftMonth(state.month, -1);
      render();
    });
    $('#btnNextMonth').addEventListener('click', () => {
      state.month = C.shiftMonth(state.month, 1);
      render();
    });

    // Nuevo movimiento
    $('#btnNewTxSidebar').addEventListener('click', () => openTxModal());
    $('#btnNewTxTop').addEventListener('click', () => openTxModal());
    $('#btnCloseTxModal').addEventListener('click', closeTxModal);
    $('#btnCancelTxModal').addEventListener('click', closeTxModal);
    $('#modalTxBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalTxBackdrop') closeTxModal();
    });

    $$('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.txType;
        $('#formTransaction').elements.type.value = type;
        $$('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        populateTxFormSelects(type);
      });
    });

    $('#txPaymentSelect').addEventListener('change', updateCardFieldsVisibility);

    // Auto-sugerencia de categoría al escribir comercio
    $('#txDescriptionInput').addEventListener('blur', () => {
      const form = $('#formTransaction');
      if (form.elements.id.value) return;
      const suggested = C.suggestCategory(form.elements.description.value, form.elements.type.value);
      if (suggested && suggested !== 'otros') {
        form.elements.category.value = suggested;
      }
    });

    // Guardar movimiento
    $('#formTransaction').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const id = fd.get('id');
      const payload = {
        type: fd.get('type'),
        amount: Number(fd.get('amount')),
        occurred_on: fd.get('occurred_on'),
        description: fd.get('description'),
        category: fd.get('category'),
        member_name: fd.get('member_name'),
        payment_method: fd.get('payment_method'),
        card_label: fd.get('card_label'),
        installments: Number(fd.get('installments') || 1),
        notes: fd.get('notes'),
        needs_review: false
      };
      try {
        if (id) {
          await store.updateTransaction(id, payload);
          showToast('Movimiento actualizado.');
        } else {
          await store.addTransaction(payload);
          showToast('Movimiento registrado.');
        }
        state.month = String(payload.occurred_on).slice(0, 7) || state.month;
        closeTxModal();
        render();
      } catch (err) {
        showToast(`Error: ${err.message}`);
      }
    });

    // Filtros de movimientos
    $('#filterSearch').addEventListener('input', (e) => { state.filters.search = e.target.value; renderMovements(); });
    $('#filterType').addEventListener('change', (e) => { state.filters.type = e.target.value; renderMovements(); });
    $('#filterMember').addEventListener('change', (e) => { state.filters.member = e.target.value; renderMovements(); });
    $('#filterCategory').addEventListener('change', (e) => { state.filters.category = e.target.value; renderMovements(); });
    $('#filterPayment').addEventListener('change', (e) => { state.filters.payment = e.target.value; renderMovements(); });
    $('#btnExportCsv').addEventListener('click', exportFilteredCsv);

    // Agregar gasto fijo
    $('#formAddRecurring').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await store.addRecurringBill({
          name: fd.get('name'),
          expected_amount: Number(fd.get('expected_amount')),
          due_day: Number(fd.get('due_day')),
          category: fd.get('category'),
          member_name: fd.get('member_name'),
          payment_method: fd.get('payment_method')
        });
        e.target.reset();
        showToast('Gasto fijo agregado.');
        render();
      } catch (err) {
        showToast(`Error: ${err.message}`);
      }
    });

    // Modal pagar gasto fijo
    $('#btnClosePayBill').addEventListener('click', closePayBillModal);
    $('#btnCancelPayBill').addEventListener('click', closePayBillModal);
    $('#modalPayBillBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalPayBillBackdrop') closePayBillModal();
    });
    $('#formPayBill').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const bill = store.state.recurring_bills.find((b) => b.id === fd.get('bill_id'));
      if (!bill) return;
      try {
        await store.markRecurringPaid(bill, Number(fd.get('actual_amount')), state.month);
        closePayBillModal();
        showToast(`"${bill.name}" marcado como pagado y registrado en el mes.`);
        render();
      } catch (err) {
        showToast(`Error: ${err.message}`);
      }
    });

    // Probador de correo bancario
    $('#btnTestEmailParse').addEventListener('click', runEmailParserTest);
    $('#btnClearEmailTest').addEventListener('click', () => {
      $('#emailTesterInput').value = '';
      state.lastParsedEmail = null;
      $('#emailParseResult').innerHTML = '<div class="empty-chart">Pega un correo bancario o elige un ejemplo arriba para probar.</div>';
    });

    $('#btnCopyToken').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(store.state.household.ingest_token || '');
        showToast('Token copiado al portapapeles.');
      } catch {
        showToast('Selecciona y copia el token manualmente.');
      }
    });

    $('#btnRotateToken').addEventListener('click', async () => {
      if (!confirm('¿Regenerar el token secreto? Tendrás que volver a copiar y pegar el código en el Gmail de tu esposo.')) return;
      try {
        await store.rotateIngestToken();
        showToast('Nuevo token secreto generado.');
        renderCardsView();
      } catch (err) {
        showToast(`Error: ${err.message}`);
      }
    });

    function buildReadyHusbandGmailScript() {
      if (!store.isCloudActive() || !store.config) {
        showToast('Primero inicia sesión y crea tu hogar en "Familia y Nube".');
        return null;
      }
      const memberName = ($('#gmailDefaultMember') && $('#gmailDefaultMember').value) || 'Papá';
      return root.HogarGmailScript.build({
        supabaseUrl: store.config.url,
        publishableKey: store.config.key,
        householdToken: store.state.household.ingest_token,
        memberName
      });
    }

    $('#btnCopyReadyScript').addEventListener('click', async () => {
      const code = buildReadyHusbandGmailScript();
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        showToast('¡Código listo copiado! Pégalo en script.google.com en el Gmail de tu esposo.');
      } catch {
        showToast('No se pudo copiar automáticamente; usa el botón "Descargar código (.txt)".');
      }
    });

    $('#btnDownloadReadyScript').addEventListener('click', () => {
      const code = buildReadyHusbandGmailScript();
      if (!code) return;
      const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lector-gmail-esposo.txt';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Archivo descargado. Envíalo a tu esposo para copiar y pegar en script.google.com.');
    });

    // Ajustes del hogar y respaldo local
    $('#formHouseholdSettings').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('#inputHouseholdName').value;
      const labels = $('#inputMemberLabels').value.split(',').map((s) => s.trim()).filter(Boolean);
      try {
        await store.updateHouseholdSettings({ name, member_labels: labels });
        showToast('Datos del hogar actualizados.');
        render();
      } catch (err) {
        showToast(`Error: ${err.message}`);
      }
    });

    $('#btnBackupJson').addEventListener('click', () => {
      const blob = new Blob([store.exportLocalBackup()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `respaldo-gastos-hogar-${C.todayIso()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Respaldo JSON descargado.');
    });

    $('#inputImportJson').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          store.importLocalBackup(reader.result);
          showToast('Respaldo restaurado correctamente.');
          render();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    $('#btnResetDemo').addEventListener('click', () => {
      if (!confirm('¿Cargar nuevamente los datos de ejemplo locales?')) return;
      store.resetLocalDemo();
      showToast('Datos de ejemplo restaurados.');
      render();
    });

    $('#btnClearLocal').addEventListener('click', () => {
      if (!confirm('¿Eliminar todos los movimientos locales para empezar en cero?')) return;
      store.clearLocalTransactions();
      showToast('Movimientos locales vaciados.');
      render();
    });

    // Sincronizar nube
    $('#btnSyncCloud').addEventListener('click', async () => {
      try {
        await store.loadCloudHousehold();
        showToast('Datos actualizados desde Supabase.');
        render();
      } catch (err) {
        showToast(`Error al sincronizar: ${err.message}`);
      }
    });

    // Delegación de eventos dinámicos
    document.addEventListener('click', async (e) => {
      const jump = e.target.closest('[data-jump]');
      if (jump) {
        setView(jump.dataset.jump);
        return;
      }

      const editBtn = e.target.closest('[data-edit-tx]');
      if (editBtn) {
        const tx = store.state.transactions.find((t) => t.id === editBtn.dataset.editTx);
        if (tx) openTxModal(tx);
        return;
      }

      const delBtn = e.target.closest('[data-delete-tx]');
      if (delBtn) {
        if (!confirm('¿Eliminar este movimiento?')) return;
        try {
          await store.deleteTransaction(delBtn.dataset.deleteTx);
          showToast('Movimiento eliminado.');
          render();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
        return;
      }

      const saveBudgetBtn = e.target.closest('[data-save-budget]');
      if (saveBudgetBtn) {
        const catId = saveBudgetBtn.dataset.saveBudget;
        const input = document.querySelector(`[data-budget-input="${catId}"]`);
        try {
          await store.saveBudget(catId, Number(input.value || 0));
          showToast('Presupuesto actualizado.');
          renderBudgets();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
        return;
      }

      const payBillBtn = e.target.closest('[data-pay-bill]');
      if (payBillBtn) {
        openPayBillModal(payBillBtn.dataset.payBill);
        return;
      }

      const delBillBtn = e.target.closest('[data-delete-bill]');
      if (delBillBtn) {
        if (!confirm('¿Eliminar este gasto fijo?')) return;
        try {
          await store.deleteRecurringBill(delBillBtn.dataset.deleteBill);
          showToast('Gasto fijo eliminado.');
          render();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
        return;
      }

      const approveBtn = e.target.closest('[data-approve-card]');
      if (approveBtn) {
        const id = approveBtn.dataset.approveCard;
        const sel = document.querySelector(`[data-review-cat="${id}"]`);
        try {
          await store.updateTransaction(id, {
            category: sel ? sel.value : 'otros',
            needs_review: false
          });
          showToast('Consumo de tarjeta confirmado.');
          render();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
        return;
      }

      const sampleBtn = e.target.closest('[data-sample-email]');
      if (sampleBtn) {
        const sample = Parser.SAMPLE_BANK_EMAILS[Number(sampleBtn.dataset.sampleEmail)];
        if (sample) {
          $('#emailTesterInput').value = sample.text;
          runEmailParserTest();
        }
        return;
      }

      if (e.target.id === 'btnSaveParsedEmail' && state.lastParsedEmail) {
        const p = state.lastParsedEmail;
        const memberDefault = getMemberLabels().find((m) => /pap[aá]|esposo/i.test(m)) || getMemberLabels()[0];
        try {
          await store.addTransaction({
            type: 'expense',
            amount: p.amount,
            description: p.description,
            merchant: p.merchant,
            category: p.category,
            member_name: memberDefault,
            payment_method: 'tarjeta_credito',
            card_label: p.cardLabel,
            occurred_on: p.occurredOn,
            notes: 'Registrado desde el lector de correos bancarios',
            source: 'gmail_auto',
            needs_review: true
          });
          state.month = String(p.occurredOn).slice(0, 7) || state.month;
          showToast('¡Consumo agregado a la bandeja de tarjetas!');
          render();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
        return;
      }

      if (e.target.id === 'btnCopyInvite') {
        try {
          await navigator.clipboard.writeText(store.state.household.invite_code || '');
          showToast('Código de invitación copiado.');
        } catch {
          showToast('Copia el código manualmente.');
        }
        return;
      }

      if (e.target.id === 'btnRefreshCloudPanel') {
        try {
          await store.loadCloudHousehold();
          showToast('Datos actualizados.');
          render();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
        return;
      }

      if (e.target.id === 'btnCloudSignOut') {
        await store.signOut();
        showToast('Sesión cerrada. Volviste al modo local.');
        render();
      }
    });

    // Formularios dinámicos de la nube
    document.addEventListener('submit', async (e) => {
      if (e.target.id === 'formCloudAuth') {
        e.preventDefault();
        const fd = new FormData(e.target);
        const email = fd.get('email');
        const password = fd.get('password');
        const action = e.submitter ? e.submitter.dataset.authAction : 'signin';
        try {
          if (action === 'signup') {
            const res = await store.signUp(email, password);
            if (!res.access_token) {
              state.pendingConfirmEmail = email;
              showToast('Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión.');
            } else {
              state.pendingConfirmEmail = '';
              showToast('¡Cuenta creada! Ahora crea o únete a tu hogar.');
            }
          } else {
            state.pendingConfirmEmail = '';
            await store.signIn(email, password);
            showToast('Sesión iniciada.');
          }
          render();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
      } else if (e.target.id === 'formCreateCloudHousehold') {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await store.createCloudHousehold(fd.get('household_name'), fd.get('display_name'), getMemberLabels());
          showToast('¡Hogar creado en la nube! Comparte el código con tu familia.');
          render();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
      } else if (e.target.id === 'formJoinCloudHousehold') {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await store.joinCloudHousehold(fd.get('invite_code'), fd.get('display_name'));
          showToast('¡Te uniste al hogar compartido!');
          render();
        } catch (err) {
          showToast(`Error: ${err.message}`);
        }
      }
    });
  }

  // ==========================================================================
  // Arranque
  // ==========================================================================
  async function boot() {
    bindEvents();
    await store.init();
    render();
  }

  boot();
})(window);

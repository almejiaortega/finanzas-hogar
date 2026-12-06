(function (root) {
  'use strict';

  const EXPENSE_CATEGORIES = [
    { id: 'alimentacion', label: 'Supermercado', icon: '🛒', color: '#0F766E' },
    { id: 'vivienda', label: 'Vivienda / Alquiler', icon: '🏠', color: '#2563EB' },
    { id: 'servicios', label: 'Servicios básicos', icon: '💡', color: '#D97706' },
    { id: 'transporte', label: 'Transporte / Gasolina', icon: '🚗', color: '#7C3AED' },
    { id: 'restaurantes', label: 'Restaurantes / Delivery', icon: '🍽️', color: '#EA580C' },
    { id: 'salud', label: 'Salud / Farmacia', icon: '🩺', color: '#DC2626' },
    { id: 'educacion', label: 'Educación', icon: '📚', color: '#0284C7' },
    { id: 'hogar', label: 'Hogar / Mantenimiento', icon: '🛋️', color: '#4F46E5' },
    { id: 'entretenimiento', label: 'Entretenimiento', icon: '🎬', color: '#DB2777' },
    { id: 'ropa', label: 'Ropa y personal', icon: '👕', color: '#9333EA' },
    { id: 'otros', label: 'Otros gastos', icon: '📦', color: '#64748B' }
  ];

  const INCOME_CATEGORIES = [
    { id: 'sueldo', label: 'Sueldo / Nómina', icon: '💼', color: '#059669' },
    { id: 'negocio', label: 'Negocio / Independiente', icon: '🏪', color: '#0D9488' },
    { id: 'extra', label: 'Ingreso extra / Bono', icon: '✨', color: '#16A34A' },
    { id: 'reembolso', label: 'Reembolso / Otros', icon: '💵', color: '#10B981' }
  ];

  const PAYMENT_METHODS = [
    { id: 'efectivo', label: 'Efectivo', icon: '💵' },
    { id: 'tarjeta_credito', label: 'Tarjeta de crédito', icon: '💳' },
    { id: 'tarjeta_debito', label: 'Tarjeta de débito', icon: '🏧' },
    { id: 'transferencia', label: 'Transferencia', icon: '🏦' }
  ];

  const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

  function getCategory(id) {
    return ALL_CATEGORIES.find((c) => c.id === id) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
  }

  function getPaymentMethod(id) {
    return PAYMENT_METHODS.find((m) => m.id === id) || PAYMENT_METHODS[0];
  }

  function suggestCategory(text, type = 'expense') {
    const t = String(text || '').toLowerCase();
    if (type === 'income') {
      if (/sueldo|n[oó]mina|quincena|salario/.test(t)) return 'sueldo';
      if (/venta|cliente|negocio|honorario|freelance/.test(t)) return 'negocio';
      if (/bono|d[eé]cimo|utilidad|extra/.test(t)) return 'extra';
      return 'reembolso';
    }
    if (/supermaxi|megamaxi|mi comisariato|t[ií]a|santa mar[ií]a|coral|ak[ií]|mercado|panader|carnicer|fruter|supermercado|v[ií]veres/.test(t)) return 'alimentacion';
    if (/alquiler|arriendo|hipoteca|condominio|al[ií]cuota/.test(t)) return 'vivienda';
    if (/luz|agua|internet|cnt|claro|movistar|tuenti|netlife|puntonet|el[eé]ctric|cnel|eeq|interagua|gas\b|planilla/.test(t)) return 'servicios';
    if (/uber\b|didi|cabify|gasolin|primax|petroecuador|terpel|peaje|parqueadero|estacionamiento|taller|llanta|bus|taxi/.test(t)) return 'transporte';
    if (/uber eats|rappi|pedidosya|kfc|mcdonald|burger|pizza|restauran|caf[eé]|juan valdez|sweet|parrillada|almuerzo|cena|desayuno/.test(t)) return 'restaurantes';
    if (/fybeca|sana sana|cruz azul|farmacia|cl[ií]nica|hospital|m[eé]dic|laboratorio|dental|salud|medicina/.test(t)) return 'salud';
    if (/colegio|universidad|matr[ií]cula|pensi[oó]n|librer|papeler|udemy|coursera|curso|libro/.test(t)) return 'educacion';
    if (/ferreter|kywi|sukasa|pycca|mueble|limpieza|detergente|hogar|reparaci[oó]n/.test(t)) return 'hogar';
    if (/netflix|spotify|disney|prime video|youtube|hbo|apple|cine|supercines|multicines|juego/.test(t)) return 'entretenimiento';
    if (/de prati|zara|eta fashion|marathon|ropa|zapato|peluquer/.test(t)) return 'ropa';
    return 'otros';
  }

  function formatMoney(amount) {
    const num = Number(amount) || 0;
    return new Intl.NumberFormat('es-EC', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num);
  }

  function formatMonthLabel(ym) {
    const [y, m] = String(ym).split('-').map(Number);
    const d = new Date(y, (m || 1) - 1, 1);
    const label = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(d);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  function formatShortDate(iso) {
    if (!iso) return '';
    const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short' }).format(dt);
  }

  function currentMonthKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  function todayIso() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function shiftMonth(ym, delta) {
    const [y, m] = String(ym).split('-').map(Number);
    const d = new Date(y, (m || 1) - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  root.HogarCatalog = {
    EXPENSE_CATEGORIES,
    INCOME_CATEGORIES,
    PAYMENT_METHODS,
    ALL_CATEGORIES,
    getCategory,
    getPaymentMethod,
    suggestCategory,
    formatMoney,
    formatMonthLabel,
    formatShortDate,
    currentMonthKey,
    todayIso,
    shiftMonth
  };
})(window);

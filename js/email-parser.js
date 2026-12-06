(function (root) {
  'use strict';

  const SAMPLE_BANK_EMAILS = [
    {
      label: 'Ejemplo Banco Pichincha (Supermaxi)',
      text:
        'Asunto: Notificación de consumo con tu tarjeta de crédito\n' +
        'Estimado cliente,\n' +
        'Te informamos que se ha realizado un consumo con tu tarjeta Visa Banco Pichincha terminada en 4821.\n' +
        'Comercio: SUPERMAXI EL JARDIN\n' +
        'Valor: USD 84.65\n' +
        'Fecha: 2026-12-04 18:22'
    },
    {
      label: 'Ejemplo Produbanco (Gasolina)',
      text:
        'Asunto: Alerta de compra aprobada - Produbanco\n' +
        'Se registró una compra aprobada en ESTACION PRIMAX NORTE por $38.50 con tu tarjeta Mastercard **** 9012.\n' +
        'Fecha: 03/12/2026'
    },
    {
      label: 'Ejemplo Diners Club (Farmacia)',
      text:
        'Asunto: Aviso de consumo Diners Club\n' +
        'Establecimiento: FARMACIAS FYBECA\n' +
        'Monto: US$ 27,40\n' +
        'Tarjeta Diners •••• 3319\n' +
        'Fecha: 05/12/2026'
    }
  ];

  function normalizeAmount(raw) {
    let s = String(raw || '').trim();
    if (!s) return null;
    if (s.includes(',') && s.includes('.')) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (s.includes(',')) {
      s = s.replace(',', '.');
    }
    const n = Number.parseFloat(s);
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
  }

  function detectBank(text) {
    const banks = [
      ['Pichincha', /pichincha/i],
      ['Produbanco', /produbanco/i],
      ['Guayaquil', /guayaquil/i],
      ['Pacífico', /pac[ií]fico/i],
      ['Bolivariano', /bolivariano/i],
      ['Internacional', /banco internacional/i],
      ['Diners Club', /diners/i],
      ['Austro', /banco del austro/i],
      ['JEP', /\bjep\b/i]
    ];
    for (const [name, rx] of banks) {
      if (rx.test(text)) return name;
    }
    return '';
  }

  function extractDate(text) {
    const iso = text.match(/\b(20\d{2})[-\/](\d{2})[-\/](\d{2})\b/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

    const dmy = text.match(/\b(\d{2})[-\/](\d{2})[-\/](20\d{2})\b/);
    if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;

    return root.HogarCatalog ? root.HogarCatalog.todayIso() : new Date().toISOString().slice(0, 10);
  }

  function parseBankEmail(rawText) {
    const clean = String(rawText || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim();
    if (!clean) return null;

    const amountPatterns = [
      /(?:valor|monto|importe|total|consumo|compra)[^0-9$]{0,28}(?:USD|US\$|\$)?\s*([0-9]{1,3}(?:[.,][0-9]{3})*[.,][0-9]{2}|[0-9]+[.,][0-9]{2})/i,
      /(?:USD|US\$|\$)\s*([0-9]{1,3}(?:[.,][0-9]{3})*[.,][0-9]{2}|[0-9]+[.,][0-9]{2})/i
    ];

    let amount = null;
    for (const rx of amountPatterns) {
      const m = clean.match(rx);
      if (m && m[1]) {
        amount = normalizeAmount(m[1]);
        if (amount) break;
      }
    }
    if (!amount) return null;

    const merchantPatterns = [
      /(?:comercio|establecimiento|local|lugar|detalle|descripci[oó]n)\s*[:\-]\s*([^\n]{2,70})/i,
      /(?:compra|consumo)\s+(?:aprobada\s+)?(?:en|a)\s+([A-Z0-9ÁÉÍÓÚÑ&.,'\/\- ]{3,60})(?:\s+por\b|\s+el\b|\s+con\b|\n|\.)/i
    ];

    let merchant = '';
    for (const rx of merchantPatterns) {
      const m = clean.match(rx);
      if (m && m[1]) {
        merchant = m[1].trim().replace(/[.,;:]+$/, '');
        if (merchant.length >= 2) break;
      }
    }

    let brand = '';
    if (/diners/i.test(clean)) brand = 'Diners';
    else if (/mastercard/i.test(clean)) brand = 'Mastercard';
    else if (/american express|amex/i.test(clean)) brand = 'Amex';
    else if (/visa/i.test(clean)) brand = 'Visa';

    const digitsMatch = clean.match(/(?:terminada en|finalizada en|tarjeta[^0-9]{0,20}(?:\*+|x+|•+)?|\*{2,}|•{2,})\s*([0-9]{4})\b/i);
    const last4 = digitsMatch ? digitsMatch[1] : '';
    const bankName = detectBank(clean);
    const labelBrand = brand && bankName && bankName.toLowerCase().includes(brand.toLowerCase()) ? '' : (brand || 'Tarjeta');
    const cardLabel = [labelBrand, bankName, last4 ? `••${last4}` : ''].filter(Boolean).join(' ');
    const description = merchant || `Consumo ${bankName || 'Tarjeta'}`;
    const category = root.HogarCatalog
      ? root.HogarCatalog.suggestCategory(`${merchant} ${clean}`, 'expense')
      : 'otros';

    return {
      amount,
      merchant: description,
      description,
      cardLabel,
      bankName,
      occurredOn: extractDate(clean),
      category
    };
  }

  root.HogarEmailParser = {
    SAMPLE_BANK_EMAILS,
    parseBankEmail
  };
})(window);

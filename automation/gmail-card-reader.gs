/**
 * ============================================================================
 * LECTOR AUTOMÁTICO DE CORREOS DE TARJETA DE CRÉDITO (100% GRATIS EN GMAIL)
 * ============================================================================
 * Este script se ejecuta dentro de la cuenta de Gmail de tu esposo usando
 * Google Apps Script (https://script.google.com).
 *
 * Ventajas:
 * - 100% gratis, corre en los servidores de Google las 24 horas.
 * - NO requiere compartir contraseñas con terceros ni dejar la PC encendida.
 * - Solo lee correos nuevos de alertas de consumo de tarjeta.
 * - Marca cada correo procesado con una etiqueta ("GastosHogar/Procesado")
 *   para no volver a leerlo ni duplicar gastos nunca.
 * - Opcional: si agregas una clave gratuita de Gemini API, también entiende
 *   correos con formatos raros o bancos nuevos automáticamente.
 *
 * INSTALACIÓN RÁPIDA (5 minutos):
 * 1. En el navegador de tu esposo, abre https://script.google.com
 * 2. Clic en "Nuevo proyecto" y pega TODO este código.
 * 3. Completa las 3 constantes en CONFIG (URL de Supabase, clave publicable y
 *    el Token Secreto del Hogar que aparece en la pestaña "Tarjetas y Gmail"
 *    de la aplicación web).
 * 4. Ejecuta una vez la función `probarLecturaSinEnviar` para verificar que
 *    detecta correctamente los correos del banco.
 * 5. Ejecuta la función `instalarDisparadorAutomatico` (una sola vez) para que
 *    se revise automáticamente cada 10 minutos.
 * ============================================================================
 */

const CONFIG = {
  // 1. URL de tu proyecto Supabase (ya conectada a tu proyecto finanzas-hogar)
  SUPABASE_URL: 'https://nkxjyestvvumoadltnyo.supabase.co',

  // 2. Clave publicable de Supabase (la misma que está en supabase-config.js)
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_vm1ZAPnNRKqC39BHkpmJ2g_NHQ1DJlL',

  // 3. Token secreto del hogar (copiar desde la app web -> pestaña Tarjetas y Gmail)
  // Consejo: usa el botón "Copiar código listo para Gmail" dentro de la app web
  // para obtener este archivo ya completado con tu token automáticamente.
  HOUSEHOLD_INGEST_TOKEN: 'REEMPLAZAR_CON_TOKEN_DEL_HOGAR',

  // Nombre del integrante dueño de la tarjeta (debe coincidir con la app)
  DEFAULT_MEMBER_NAME: 'Papá',

  // Etiqueta de Gmail para marcar correos ya registrados
  PROCESSED_LABEL: 'GastosHogar/Procesado',

  // Búsqueda de Gmail: ajusta los términos o remitentes de tus bancos.
  // Por defecto busca correos recientes (últimos 7 días) con palabras clave de consumo.
  GMAIL_QUERY:
    'newer_than:7d -label:GastosHogar-Procesado (' +
    '"consumo" OR "compra aprobada" OR "transacción aprobada" OR ' +
    '"notificación de consumo" OR "alerta de consumo" OR "cargo a su tarjeta" OR ' +
    '"tarjeta de crédito" OR "visa" OR "mastercard" OR "diners"' +
    ')',

  // OPCIONAL (100% gratis en Google AI Studio):
  // Si el formato de tu banco es complejo, pega una API key de Gemini aquí
  // para que la IA extraiga comercio, monto y categoría automáticamente.
  GEMINI_API_KEY: ''
};

/**
 * Función principal: se ejecuta cada 10 minutos automáticamente.
 */
function revisarCorreosDeTarjeta() {
  validarConfiguracion_();

  const label = obtenerOCrearEtiqueta_(CONFIG.PROCESSED_LABEL);
  const threads = GmailApp.search(CONFIG.GMAIL_QUERY, 0, 25);
  let insertados = 0;
  let omitidos = 0;

  for (const thread of threads) {
    const messages = thread.getMessages();
    let threadProcesado = false;

    for (const msg of messages) {
      const subject = msg.getSubject() || '';
      const from = msg.getFrom() || '';
      const body = msg.getPlainBody() || stripHtml_(msg.getBody() || '');
      const fullText = subject + '\n' + body;

      // Ignorar correos promocionales o estados de cuenta mensuales
      if (esCorreoIgnorable_(subject, body)) {
        omitidos++;
        continue;
      }

      let parsed = extraerDatosConsumo_(fullText, from, msg.getDate());

      // Si el parser normal no encontró el monto y hay Gemini API key, intentar con IA
      if ((!parsed || !parsed.amount) && CONFIG.GEMINI_API_KEY) {
        parsed = extraerConGemini_(subject, from, body, msg.getDate());
      }

      if (!parsed || !parsed.amount || parsed.amount <= 0) {
        omitidos++;
        continue;
      }

      const payload = {
        p_ingest_token: CONFIG.HOUSEHOLD_INGEST_TOKEN,
        p_amount: parsed.amount,
        p_description: parsed.merchant || 'Consumo con tarjeta',
        p_merchant: parsed.merchant || null,
        p_category: parsed.category || sugerirCategoria_(parsed.merchant || fullText),
        p_member_name: CONFIG.DEFAULT_MEMBER_NAME,
        p_card_label: parsed.cardLabel || 'Tarjeta de crédito',
        p_occurred_on: parsed.occurredOn,
        p_notes: 'Detectado automáticamente desde Gmail (' + limpiarRemitente_(from) + ') — Asunto: ' + subject.slice(0, 120),
        p_external_id: 'gmail_' + msg.getId()
      };

      const res = enviarASupabase_(payload);
      if (res && (res.status === 'inserted' || res.status === 'duplicate')) {
        insertados++;
        threadProcesado = true;
      }
    }

    if (threadProcesado) {
      thread.addLabel(label);
    }
  }

  Logger.log('Revisión terminada. Procesados: ' + insertados + ', omitidos: ' + omitidos);
}

/**
 * Ejecuta esta función manualmente para ver en el registro qué correos detecta
 * SIN enviarlos todavía a Supabase.
 */
function probarLecturaSinEnviar() {
  const threads = GmailApp.search(CONFIG.GMAIL_QUERY, 0, 10);
  Logger.log('Hilos encontrados: ' + threads.length);

  for (const thread of threads) {
    for (const msg of thread.getMessages()) {
      const subject = msg.getSubject() || '';
      const from = msg.getFrom() || '';
      const body = msg.getPlainBody() || stripHtml_(msg.getBody() || '');
      if (esCorreoIgnorable_(subject, body)) continue;

      const parsed = extraerDatosConsumo_(subject + '\n' + body, from, msg.getDate());
      Logger.log(JSON.stringify({
        from: from,
        subject: subject,
        parsed: parsed
      }, null, 2));
    }
  }
}

/**
 * Ejecuta esta función UNA SOLA VEZ para programar la revisión cada 10 minutos.
 */
function instalarDisparadorAutomatico() {
  const triggers = ScriptApp.getProjectTriggers();
  for (const t of triggers) {
    if (t.getHandlerFunction() === 'revisarCorreosDeTarjeta') {
      ScriptApp.deleteTrigger(t);
    }
  }
  ScriptApp.newTrigger('revisarCorreosDeTarjeta')
    .timeBased()
    .everyMinutes(10)
    .create();

  Logger.log('¡Listo! El lector automático se ejecutará cada 10 minutos.');
}

// ============================================================================
// Parser inteligente de alertas bancarias en USD (Ecuador / Latinoamérica)
// ============================================================================

function esCorreoIgnorable_(subject, body) {
  const txt = (subject + ' ' + body.slice(0, 400)).toLowerCase();
  const ignorar = [
    'estado de cuenta',
    'código de seguridad',
    'clave temporal',
    'otp',
    'token digital',
    'promoción',
    'descuento exclusivo',
    'gana puntos',
    'newsletter',
    'encuesta de satisfacción',
    'pago recibido',
    'gracias por su pago'
  ];
  return ignorar.some(function (word) { return txt.indexOf(word) !== -1; });
}

function extraerDatosConsumo_(text, from, fallbackDate) {
  const clean = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ');

  // 1. Extraer monto en USD (soporta USD 45.80, $45.80, US$ 1,234.50, Valor: 45,80)
  const amountPatterns = [
    /(?:valor|monto|importe|total|consumo|compra)[^0-9$]{0,25}(?:USD|US\$|\$)?\s*([0-9]{1,3}(?:[.,][0-9]{3})*[.,][0-9]{2}|[0-9]+[.,][0-9]{2})/i,
    /(?:USD|US\$|\$)\s*([0-9]{1,3}(?:[.,][0-9]{3})*[.,][0-9]{2}|[0-9]+[.,][0-9]{2})/i
  ];

  let amount = null;
  for (const rx of amountPatterns) {
    const m = clean.match(rx);
    if (m && m[1]) {
      amount = normalizarMonto_(m[1]);
      if (amount && amount > 0) break;
    }
  }
  if (!amount) return null;

  // 2. Extraer comercio / establecimiento
  const merchantPatterns = [
    /(?:comercio|establecimiento|local|lugar|detalle|descripción)\s*[:\-]\s*([^\n]{2,70})/i,
    /(?:compra|consumo)\s+(?:en|a)\s+([A-Z0-9ÁÉÍÓÚÑ&.,'\/\- ]{3,60})(?:\s+por\b|\s+el\b|\s+con\b|\n|\.)/i
  ];

  let merchant = '';
  for (const rx of merchantPatterns) {
    const m = clean.match(rx);
    if (m && m[1]) {
      merchant = m[1].trim().replace(/[.,;:]+$/, '');
      if (merchant.length >= 2) break;
    }
  }

  // 3. Extraer tarjeta y últimos 4 dígitos
  let brand = '';
  if (/diners/i.test(clean)) brand = 'Diners';
  else if (/mastercard/i.test(clean)) brand = 'Mastercard';
  else if (/american express|amex/i.test(clean)) brand = 'Amex';
  else if (/visa/i.test(clean)) brand = 'Visa';

  const digitsMatch = clean.match(/(?:terminada en|finalizada en|tarjeta[^0-9]{0,20}(?:\*+|x+|•+)?|\*{2,}|•{2,})\s*([0-9]{4})\b/i);
  const last4 = digitsMatch ? digitsMatch[1] : '';
  const bankName = detectarBanco_(from + ' ' + clean);
  const labelBrand = brand && bankName && bankName.toLowerCase().indexOf(brand.toLowerCase()) !== -1 ? '' : (brand || 'Tarjeta');

  const cardParts = [labelBrand, bankName, last4 ? '••' + last4 : ''].filter(Boolean);
  const cardLabel = cardParts.join(' ');

  // 4. Fecha (YYYY-MM-DD)
  const occurredOn = Utilities.formatDate(
    fallbackDate || new Date(),
    Session.getScriptTimeZone() || 'America/Guayaquil',
    'yyyy-MM-dd'
  );

  return {
    amount: amount,
    merchant: merchant || ('Consumo ' + (bankName || 'Tarjeta')),
    cardLabel: cardLabel,
    occurredOn: occurredOn,
    category: sugerirCategoria_(merchant || clean)
  };
}

function normalizarMonto_(raw) {
  let s = String(raw).trim();
  // Si tiene punto y coma, el último separador es el decimal
  if (s.indexOf(',') !== -1 && s.indexOf('.') !== -1) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.indexOf(',') !== -1) {
    // 45,80 -> 45.80
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function detectarBanco_(text) {
  const bancos = [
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
  for (const b of bancos) {
    if (b[1].test(text)) return b[0];
  }
  return '';
}

function sugerirCategoria_(text) {
  const t = String(text || '').toLowerCase();
  if (/supermaxi|megamaxi|mi comisariato|t[ií]a|santa mar[ií]a|coral|aki|gran ak[ií]|mercado|panader|carnicer|fruter|supermercado/.test(t)) return 'alimentacion';
  if (/uber eats|rappi|pedidosya|kfc|mcdonald|burger|pizza|restauran|caf[eé]|juan valdez|sweet|parrillada|pollo/.test(t)) return 'restaurantes';
  if (/uber|didi|cabify|gasolin|primax|petroecuador|terpel|peaje|estacionamiento|parqueadero|taller|llanta/.test(t)) return 'transporte';
  if (/fybeca|sana sana|cruz azul|farmacia|cl[ií]nica|hospital|m[eé]dic|laboratorio|dental|salud/.test(t)) return 'salud';
  if (/netflix|spotify|disney|prime video|youtube|hbo|apple\.com|google play|cine|supercines|multicines/.test(t)) return 'entretenimiento';
  if (/cnt|claro|movistar|tuenti|netlife|puntonet|el[eé]ctric|agua potable|interagua|emmap|etapa|cnel|eeq/.test(t)) return 'servicios';
  if (/ferreter|kywi|sukasa|de prati|pycca|hogar|mueble/.test(t)) return 'hogar';
  if (/colegio|universidad|librer|papeler|udemy|coursera|curso/.test(t)) return 'educacion';
  return 'otros';
}

function extraerConGemini_(subject, from, body, fallbackDate) {
  try {
    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(CONFIG.GEMINI_API_KEY);
    const prompt =
      'Analiza este correo bancario y responde SOLO un JSON válido (sin markdown). ' +
      'Si NO es un consumo o compra real con tarjeta, devuelve {"is_purchase":false}. ' +
      'Si SÍ es una compra/consumo, devuelve: ' +
      '{"is_purchase":true,"amount":numero,"merchant":"nombre del comercio","cardLabel":"marca y últimos 4 dígitos","category":"alimentacion|restaurantes|transporte|servicios|vivienda|salud|educacion|hogar|entretenimiento|otros"}.\n\n' +
      'Remitente: ' + from + '\nAsunto: ' + subject + '\nTexto:\n' + body.slice(0, 1800);

    const res = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' }
      }),
      muteHttpExceptions: true
    });

    if (res.getResponseCode() !== 200) return null;
    const data = JSON.parse(res.getContentText());
    const rawText = data.candidates[0].content.parts[0].text;
    const obj = JSON.parse(rawText);
    if (!obj || !obj.is_purchase || !obj.amount) return null;

    return {
      amount: Math.round(Number(obj.amount) * 100) / 100,
      merchant: obj.merchant || 'Consumo con tarjeta',
      cardLabel: obj.cardLabel || 'Tarjeta de crédito',
      category: obj.category || 'otros',
      occurredOn: Utilities.formatDate(
        fallbackDate || new Date(),
        Session.getScriptTimeZone() || 'America/Guayaquil',
        'yyyy-MM-dd'
      )
    };
  } catch (err) {
    Logger.log('Error Gemini fallback: ' + err);
    return null;
  }
}

function enviarASupabase_(payload) {
  const url = CONFIG.SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/rpc/ingest_card_transaction';
  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      apikey: CONFIG.SUPABASE_PUBLISHABLE_KEY
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  const code = response.getResponseCode();
  const text = response.getContentText();
  if (code >= 200 && code < 300) {
    return JSON.parse(text || '{}');
  }
  Logger.log('Error al enviar a Supabase (' + code + '): ' + text);
  return null;
}

function obtenerOCrearEtiqueta_(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}

function stripHtml_(html) {
  return String(html).replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&');
}

function limpiarRemitente_(from) {
  return String(from || '').replace(/<[^>]+>/g, '').trim().slice(0, 60);
}

function validarConfiguracion_() {
  if (/REEMPLAZAR/.test(CONFIG.SUPABASE_URL + CONFIG.SUPABASE_PUBLISHABLE_KEY + CONFIG.HOUSEHOLD_INGEST_TOKEN)) {
    throw new Error('Completa SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY y HOUSEHOLD_INGEST_TOKEN en CONFIG antes de ejecutar.');
  }
}

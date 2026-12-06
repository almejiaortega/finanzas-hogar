(function (root) {
  'use strict';

  const LOCAL_STATE_KEY = 'hogar_finanzas_state_v1';
  const CLOUD_SESSION_KEY = 'hogar_supabase_session_v1';

  function uid() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2, 10);
  }

  function buildDemoState() {
    const ym = root.HogarCatalog.currentMonthKey();
    const prev1 = root.HogarCatalog.shiftMonth(ym, -1);
    const prev2 = root.HogarCatalog.shiftMonth(ym, -2);
    const day = (monthKey, d) => `${monthKey}-${String(d).padStart(2, '0')}`;

    return {
      household: {
        id: 'local-demo',
        name: 'Familia Villena',
        invite_code: 'DEMO-LOCAL',
        ingest_token: 'Configura Supabase para obtener tu token secreto de Gmail',
        member_labels: ['Mamá', 'Papá', 'Moisés']
      },
      transactions: [
        {
          id: uid(),
          type: 'income',
          amount: 1650,
          description: 'Sueldo mensual',
          merchant: 'Empresa',
          category: 'sueldo',
          member_name: 'Papá',
          payment_method: 'transferencia',
          card_label: '',
          installments: 1,
          occurred_on: day(ym, 1),
          notes: 'Aporte mensual del hogar',
          source: 'manual',
          needs_review: false
        },
        {
          id: uid(),
          type: 'income',
          amount: 780,
          description: 'Ingresos propios / Ventas',
          merchant: 'Hogar',
          category: 'negocio',
          member_name: 'Mamá',
          payment_method: 'transferencia',
          card_label: '',
          installments: 1,
          occurred_on: day(ym, 2),
          notes: '',
          source: 'manual',
          needs_review: false
        },
        {
          id: uid(),
          type: 'expense',
          amount: 450,
          description: 'Alquiler / Vivienda del mes',
          merchant: 'Vivienda',
          category: 'vivienda',
          member_name: 'Papá',
          payment_method: 'transferencia',
          card_label: '',
          installments: 1,
          occurred_on: day(ym, 1),
          notes: 'Pago fijo mensual',
          source: 'recurrente',
          needs_review: false
        },
        {
          id: uid(),
          type: 'expense',
          amount: 132.45,
          description: 'SUPERMAXI EL JARDIN',
          merchant: 'SUPERMAXI EL JARDIN',
          category: 'alimentacion',
          member_name: 'Papá',
          payment_method: 'tarjeta_credito',
          card_label: 'Visa Pichincha ••4821',
          installments: 1,
          occurred_on: day(ym, 3),
          notes: 'Detectado automáticamente desde Gmail',
          source: 'gmail_auto',
          needs_review: true
        },
        {
          id: uid(),
          type: 'expense',
          amount: 42.80,
          description: 'ESTACION PRIMAX NORTE',
          merchant: 'ESTACION PRIMAX NORTE',
          category: 'transporte',
          member_name: 'Papá',
          payment_method: 'tarjeta_credito',
          card_label: 'Mastercard Produbanco ••9012',
          installments: 1,
          occurred_on: day(ym, 4),
          notes: 'Detectado automáticamente desde Gmail',
          source: 'gmail_auto',
          needs_review: true
        },
        {
          id: uid(),
          type: 'expense',
          amount: 58.90,
          description: 'Compras mercado semanal (frutas y verduras)',
          merchant: 'Mercado',
          category: 'alimentacion',
          member_name: 'Mamá',
          payment_method: 'efectivo',
          card_label: '',
          installments: 1,
          occurred_on: day(ym, 4),
          notes: 'Frutas, verduras y lácteos',
          source: 'manual',
          needs_review: false
        },
        {
          id: uid(),
          type: 'expense',
          amount: 39.50,
          description: 'Internet fibra óptica (Netlife)',
          merchant: 'Netlife',
          category: 'servicios',
          member_name: 'Moisés',
          payment_method: 'tarjeta_debito',
          card_label: '',
          installments: 1,
          occurred_on: day(ym, 2),
          notes: 'Plan mensual hogar',
          source: 'recurrente',
          needs_review: false
        },
        {
          id: uid(),
          type: 'expense',
          amount: 27.40,
          description: 'FARMACIAS FYBECA',
          merchant: 'FARMACIAS FYBECA',
          category: 'salud',
          member_name: 'Mamá',
          payment_method: 'tarjeta_debito',
          card_label: '',
          installments: 1,
          occurred_on: day(ym, 5),
          notes: 'Vitaminas y botiquín',
          source: 'manual',
          needs_review: false
        },
        {
          id: uid(),
          type: 'expense',
          amount: 34.00,
          description: 'Almuerzo familiar domingo',
          merchant: 'Restaurante',
          category: 'restaurantes',
          member_name: 'Moisés',
          payment_method: 'efectivo',
          card_label: '',
          installments: 1,
          occurred_on: day(ym, 5),
          notes: '',
          source: 'manual',
          needs_review: false
        },
        // Meses previos para ver la gráfica de evolución de inmediato
        {
          id: uid(),
          type: 'income',
          amount: 2350,
          description: 'Ingresos familiares',
          merchant: 'Hogar',
          category: 'sueldo',
          member_name: 'Papá',
          payment_method: 'transferencia',
          card_label: '',
          installments: 1,
          occurred_on: day(prev1, 2),
          notes: '',
          source: 'manual',
          needs_review: false
        },
        {
          id: uid(),
          type: 'expense',
          amount: 1480,
          description: 'Gastos totales del mes anterior',
          merchant: 'Varios',
          category: 'alimentacion',
          member_name: 'Mamá',
          payment_method: 'tarjeta_credito',
          card_label: 'Visa Pichincha ••4821',
          installments: 1,
          occurred_on: day(prev1, 15),
          notes: '',
          source: 'manual',
          needs_review: false
        },
        {
          id: uid(),
          type: 'income',
          amount: 2200,
          description: 'Ingresos familiares',
          merchant: 'Hogar',
          category: 'sueldo',
          member_name: 'Papá',
          payment_method: 'transferencia',
          card_label: '',
          installments: 1,
          occurred_on: day(prev2, 2),
          notes: '',
          source: 'manual',
          needs_review: false
        },
        {
          id: uid(),
          type: 'expense',
          amount: 1620,
          description: 'Gastos del hogar',
          merchant: 'Varios',
          category: 'vivienda',
          member_name: 'Papá',
          payment_method: 'transferencia',
          card_label: '',
          installments: 1,
          occurred_on: day(prev2, 12),
          notes: '',
          source: 'manual',
          needs_review: false
        }
      ],
      budgets: [
        { id: uid(), category: 'alimentacion', monthly_limit: 420, alert_threshold: 80 },
        { id: uid(), category: 'vivienda', monthly_limit: 460, alert_threshold: 90 },
        { id: uid(), category: 'servicios', monthly_limit: 140, alert_threshold: 80 },
        { id: uid(), category: 'transporte', monthly_limit: 160, alert_threshold: 80 },
        { id: uid(), category: 'restaurantes', monthly_limit: 120, alert_threshold: 80 },
        { id: uid(), category: 'salud', monthly_limit: 100, alert_threshold: 80 },
        { id: uid(), category: 'entretenimiento', monthly_limit: 60, alert_threshold: 80 }
      ],
      recurring_bills: [
        {
          id: uid(),
          name: 'Alquiler / Vivienda',
          category: 'vivienda',
          expected_amount: 450,
          due_day: 5,
          payment_method: 'transferencia',
          member_name: 'Papá',
          active: true,
          last_paid_month: ym
        },
        {
          id: uid(),
          name: 'Planilla de Luz Eléctrica',
          category: 'servicios',
          expected_amount: 48,
          due_day: 12,
          payment_method: 'transferencia',
          member_name: 'Mamá',
          active: true,
          last_paid_month: prev1
        },
        {
          id: uid(),
          name: 'Planilla de Agua Potable',
          category: 'servicios',
          expected_amount: 22,
          due_day: 15,
          payment_method: 'transferencia',
          member_name: 'Mamá',
          active: true,
          last_paid_month: prev1
        },
        {
          id: uid(),
          name: 'Internet Fibra Óptica',
          category: 'servicios',
          expected_amount: 39.5,
          due_day: 10,
          payment_method: 'tarjeta_debito',
          member_name: 'Moisés',
          active: true,
          last_paid_month: ym
        },
        {
          id: uid(),
          name: 'Planes de Celular Familia',
          category: 'servicios',
          expected_amount: 45,
          due_day: 20,
          payment_method: 'tarjeta_credito',
          member_name: 'Papá',
          active: true,
          last_paid_month: prev1
        }
      ]
    };
  }

  function getSupabaseConfig() {
    const cfg = root.HOGAR_SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.publishableKey) return null;
    if (/REEMPLAZAR/i.test(cfg.url + cfg.publishableKey)) return null;
    try {
      const parsed = new URL(cfg.url);
      if (parsed.protocol !== 'https:') return null;
      if (/^sb_secret_/i.test(cfg.publishableKey)) return null;
      return { url: parsed.origin, key: cfg.publishableKey.trim() };
    } catch {
      return null;
    }
  }

  class HogarStore {
    constructor() {
      this.config = getSupabaseConfig();
      this.session = this._loadCloudSession();
      this.mode = 'local'; // 'local' | 'cloud'
      this.state = this._loadLocalState();
      this.members = [];
    }

    isCloudConfigured() {
      return Boolean(this.config);
    }

    isCloudActive() {
      return this.mode === 'cloud' && Boolean(this.session && this.state.household && this.state.household.id !== 'local-demo');
    }

    _loadLocalState() {
      try {
        const raw = root.localStorage.getItem(LOCAL_STATE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.household && Array.isArray(parsed.transactions)) {
            return parsed;
          }
        }
      } catch { /* ignore */ }
      const demo = buildDemoState();
      this._saveLocalState(demo);
      return demo;
    }

    _saveLocalState(state = this.state) {
      try {
        root.localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
      } catch { /* ignore */ }
    }

    _loadCloudSession() {
      try {
        const raw = root.localStorage.getItem(CLOUD_SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    }

    _saveCloudSession(session) {
      this.session = session;
      try {
        if (session) root.localStorage.setItem(CLOUD_SESSION_KEY, JSON.stringify(session));
        else root.localStorage.removeItem(CLOUD_SESSION_KEY);
      } catch { /* ignore */ }
    }

    async init() {
      if (this.config && this.session && this.session.access_token) {
        try {
          await this.ensureValidSession();
          const loaded = await this.loadCloudHousehold();
          if (loaded) {
            this.mode = 'cloud';
            return;
          }
        } catch (err) {
          console.warn('No se pudo restaurar sesión Cloud, usando modo local:', err);
        }
      }
      this.mode = 'local';
    }

    // ---- Supabase REST & Auth helpers (sin dependencias externas) ----
    async _sbFetch(path, options = {}) {
      if (!this.config) throw new Error('Supabase no está configurado en supabase-config.js.');
      const headers = Object.assign({
        apikey: this.config.key,
        'Content-Type': 'application/json'
      }, options.headers || {});

      if (this.session && this.session.access_token && !options.noAuth) {
        headers.Authorization = `Bearer ${this.session.access_token}`;
      }

      const res = await root.fetch(`${this.config.url}${path}`, {
        method: options.method || 'GET',
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined
      });

      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = text; }

      if (!res.ok) {
        const msg = (data && (data.msg || data.message || data.error_description || data.error)) || `Error ${res.status}`;
        throw new Error(msg);
      }
      return data;
    }

    async ensureValidSession() {
      if (!this.session || !this.session.refresh_token) return;
      const nowSec = Math.floor(Date.now() / 1000);
      if (this.session.expires_at && this.session.expires_at - nowSec > 90) return;

      const refreshed = await this._sbFetch('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        noAuth: true,
        body: { refresh_token: this.session.refresh_token }
      });
      this._saveCloudSession({
        access_token: refreshed.access_token,
        refresh_token: refreshed.refresh_token,
        expires_at: refreshed.expires_at || (nowSec + (refreshed.expires_in || 3600)),
        user: refreshed.user
      });
    }

    async signUp(email, password) {
      const data = await this._sbFetch('/auth/v1/signup', {
        method: 'POST',
        noAuth: true,
        body: { email, password }
      });
      if (data.access_token) {
        this._saveCloudSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (data.expires_in || 3600)),
          user: data.user
        });
      }
      return data;
    }

    async signIn(email, password) {
      const data = await this._sbFetch('/auth/v1/token?grant_type=password', {
        method: 'POST',
        noAuth: true,
        body: { email, password }
      });
      this._saveCloudSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (data.expires_in || 3600)),
        user: data.user
      });
      const loaded = await this.loadCloudHousehold();
      if (loaded) this.mode = 'cloud';
      return { user: data.user, hasHousehold: loaded };
    }

    async signOut() {
      try {
        if (this.config && this.session) {
          await this._sbFetch('/auth/v1/logout', { method: 'POST' });
        }
      } catch { /* ignore */ }
      this._saveCloudSession(null);
      this.mode = 'local';
      this.state = this._loadLocalState();
      this.members = [];
    }

    async loadCloudHousehold() {
      await this.ensureValidSession();
      const households = await this._sbFetch('/rest/v1/households?select=*&limit=1');
      if (!Array.isArray(households) || households.length === 0) {
        return false;
      }
      const household = households[0];
      const [transactions, budgets, recurring, members] = await Promise.all([
        this._sbFetch(`/rest/v1/transactions?household_id=eq.${household.id}&order=occurred_on.desc,created_at.desc&limit=1000`),
        this._sbFetch(`/rest/v1/budgets?household_id=eq.${household.id}`),
        this._sbFetch(`/rest/v1/recurring_bills?household_id=eq.${household.id}&order=due_day.asc`),
        this._sbFetch(`/rest/v1/household_members?household_id=eq.${household.id}`)
      ]);

      this.state = {
        household,
        transactions: transactions || [],
        budgets: budgets || [],
        recurring_bills: recurring || []
      };
      this.members = members || [];
      this.mode = 'cloud';
      return true;
    }

    async createCloudHousehold(name, displayName, memberLabels) {
      await this.ensureValidSession();
      await this._sbFetch('/rest/v1/rpc/create_household', {
        method: 'POST',
        body: {
          p_name: name || 'Nuestro Hogar',
          p_display_name: displayName || 'Mamá',
          p_member_labels: memberLabels && memberLabels.length ? memberLabels : ['Mamá', 'Papá', 'Hijo']
        }
      });
      await this.loadCloudHousehold();
      return this.state.household;
    }

    async joinCloudHousehold(inviteCode, displayName) {
      await this.ensureValidSession();
      await this._sbFetch('/rest/v1/rpc/join_household_by_code', {
        method: 'POST',
        body: {
          p_invite_code: inviteCode,
          p_display_name: displayName || 'Familiar'
        }
      });
      await this.loadCloudHousehold();
      return this.state.household;
    }

    async rotateIngestToken() {
      if (!this.isCloudActive()) throw new Error('Conecta tu hogar en Supabase primero.');
      await this.ensureValidSession();
      const newToken = await this._sbFetch('/rest/v1/rpc/rotate_ingest_token', {
        method: 'POST',
        body: { p_household_id: this.state.household.id }
      });
      this.state.household.ingest_token = newToken;
      return newToken;
    }

    // ---- Operaciones CRUD unificadas (Local o Nube Supabase) ----

    async updateHouseholdSettings({ name, member_labels }) {
      const cleanedLabels = (member_labels || [])
        .map((s) => String(s).trim())
        .filter(Boolean);
      const nextName = String(name || 'Nuestro Hogar').trim() || 'Nuestro Hogar';
      const nextLabels = cleanedLabels.length ? cleanedLabels : ['Mamá', 'Papá', 'Hijo'];

      if (this.isCloudActive()) {
        await this.ensureValidSession();
        await this._sbFetch(`/rest/v1/households?id=eq.${this.state.household.id}`, {
          method: 'PATCH',
          body: { name: nextName, member_labels: nextLabels }
        });
      }
      this.state.household.name = nextName;
      this.state.household.member_labels = nextLabels;
      if (!this.isCloudActive()) this._saveLocalState();
    }

    async addTransaction(tx) {
      const record = {
        type: tx.type === 'income' ? 'income' : 'expense',
        amount: Math.round(Number(tx.amount) * 100) / 100,
        description: String(tx.description || '').trim(),
        merchant: tx.merchant ? String(tx.merchant).trim() : null,
        category: tx.category || 'otros',
        member_name: tx.member_name || (this.state.household.member_labels[0] || 'Mamá'),
        payment_method: tx.payment_method || 'efectivo',
        card_label: tx.payment_method === 'tarjeta_credito' ? (tx.card_label || 'Tarjeta de crédito') : '',
        installments: Math.max(1, Number.parseInt(tx.installments, 10) || 1),
        occurred_on: tx.occurred_on || root.HogarCatalog.todayIso(),
        notes: tx.notes ? String(tx.notes).trim() : '',
        source: tx.source || 'manual',
        needs_review: Boolean(tx.needs_review)
      };

      if (this.isCloudActive()) {
        await this.ensureValidSession();
        const rows = await this._sbFetch('/rest/v1/transactions', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: Object.assign({ household_id: this.state.household.id }, record)
        });
        const inserted = Array.isArray(rows) ? rows[0] : rows;
        this.state.transactions.unshift(inserted);
        return inserted;
      }

      const localRow = Object.assign({ id: uid(), created_at: new Date().toISOString() }, record);
      this.state.transactions.unshift(localRow);
      this._saveLocalState();
      return localRow;
    }

    async updateTransaction(id, patch) {
      const idx = this.state.transactions.findIndex((t) => t.id === id);
      if (idx === -1) return null;

      if (this.isCloudActive()) {
        await this.ensureValidSession();
        const rows = await this._sbFetch(`/rest/v1/transactions?id=eq.${id}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: patch
        });
        const updated = Array.isArray(rows) ? rows[0] : Object.assign({}, this.state.transactions[idx], patch);
        this.state.transactions[idx] = updated;
        return updated;
      }

      this.state.transactions[idx] = Object.assign({}, this.state.transactions[idx], patch);
      this._saveLocalState();
      return this.state.transactions[idx];
    }

    async deleteTransaction(id) {
      if (this.isCloudActive()) {
        await this.ensureValidSession();
        await this._sbFetch(`/rest/v1/transactions?id=eq.${id}`, { method: 'DELETE' });
      }
      this.state.transactions = this.state.transactions.filter((t) => t.id !== id);
      if (!this.isCloudActive()) this._saveLocalState();
    }

    async saveBudget(category, monthlyLimit, alertThreshold = 80) {
      const limitNum = Math.max(0, Math.round(Number(monthlyLimit) * 100) / 100);
      const existing = this.state.budgets.find((b) => b.category === category);

      if (this.isCloudActive()) {
        await this.ensureValidSession();
        const rows = await this._sbFetch('/rest/v1/budgets?on_conflict=household_id,category', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
          body: {
            household_id: this.state.household.id,
            category,
            monthly_limit: limitNum,
            alert_threshold: alertThreshold
          }
        });
        const saved = Array.isArray(rows) ? rows[0] : rows;
        if (existing) Object.assign(existing, saved);
        else this.state.budgets.push(saved);
        return saved;
      }

      if (existing) {
        existing.monthly_limit = limitNum;
        existing.alert_threshold = alertThreshold;
      } else {
        this.state.budgets.push({ id: uid(), category, monthly_limit: limitNum, alert_threshold: alertThreshold });
      }
      this._saveLocalState();
    }

    async addRecurringBill(bill) {
      const record = {
        name: String(bill.name || '').trim(),
        category: bill.category || 'servicios',
        expected_amount: Math.max(0, Math.round(Number(bill.expected_amount) * 100) / 100),
        due_day: Math.min(31, Math.max(1, Number.parseInt(bill.due_day, 10) || 1)),
        payment_method: bill.payment_method || 'transferencia',
        member_name: bill.member_name || (this.state.household.member_labels[0] || 'Papá'),
        active: true,
        last_paid_month: null
      };

      if (this.isCloudActive()) {
        await this.ensureValidSession();
        const rows = await this._sbFetch('/rest/v1/recurring_bills', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: Object.assign({ household_id: this.state.household.id }, record)
        });
        const inserted = Array.isArray(rows) ? rows[0] : rows;
        this.state.recurring_bills.push(inserted);
        return inserted;
      }

      const localRow = Object.assign({ id: uid() }, record);
      this.state.recurring_bills.push(localRow);
      this._saveLocalState();
      return localRow;
    }

    async deleteRecurringBill(id) {
      if (this.isCloudActive()) {
        await this.ensureValidSession();
        await this._sbFetch(`/rest/v1/recurring_bills?id=eq.${id}`, { method: 'DELETE' });
      }
      this.state.recurring_bills = this.state.recurring_bills.filter((r) => r.id !== id);
      if (!this.isCloudActive()) this._saveLocalState();
    }

    async markRecurringPaid(bill, actualAmount, monthKey) {
      const amount = Math.round(Number(actualAmount || bill.expected_amount) * 100) / 100;
      const dayStr = String(Math.min(28, bill.due_day || 1)).padStart(2, '0');
      const occurredOn = monthKey === root.HogarCatalog.currentMonthKey()
        ? root.HogarCatalog.todayIso()
        : `${monthKey}-${dayStr}`;

      await this.addTransaction({
        type: 'expense',
        amount,
        description: bill.name,
        merchant: bill.name,
        category: bill.category,
        member_name: bill.member_name,
        payment_method: bill.payment_method,
        occurred_on: occurredOn,
        notes: `Gasto fijo mensual (${root.HogarCatalog.formatMonthLabel(monthKey)})`,
        source: 'recurrente',
        needs_review: false
      });

      if (this.isCloudActive()) {
        await this.ensureValidSession();
        await this._sbFetch(`/rest/v1/recurring_bills?id=eq.${bill.id}`, {
          method: 'PATCH',
          body: { last_paid_month: monthKey }
        });
      }
      bill.last_paid_month = monthKey;
      if (!this.isCloudActive()) this._saveLocalState();
    }

    resetLocalDemo() {
      this.state = buildDemoState();
      this._saveLocalState();
    }

    clearLocalTransactions() {
      this.state.transactions = [];
      this._saveLocalState();
    }

    exportLocalBackup() {
      return JSON.stringify(this.state, null, 2);
    }

    importLocalBackup(jsonText) {
      const parsed = JSON.parse(jsonText);
      if (!parsed || !Array.isArray(parsed.transactions)) {
        throw new Error('El archivo no tiene un respaldo válido.');
      }
      this.state = parsed;
      this._saveLocalState();
    }
  }

  root.HogarStore = HogarStore;
})(window);

-- ============================================================================
-- Finanzas del Hogar — Esquema completo para Supabase (Plan Gratuito)
-- ============================================================================
-- Cómo instalarlo:
-- 1. Crea un proyecto gratuito en https://supabase.com
-- 2. Ve a "SQL Editor" -> "New query"
-- 3. Pega todo este archivo y presiona "Run"
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- 1. Hogares compartidos (un hogar une a Mamá, Papá e Hijo)
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nuestro Hogar',
  currency text not null default 'USD',
  invite_code text unique not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  ingest_token text unique not null default encode(extensions.gen_random_bytes(24), 'hex'),
  member_labels text[] not null default array['Mamá', 'Papá', 'Hijo'],
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2. Miembros de cada hogar (vinculados a cuentas de Supabase Auth)
create table if not exists public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index if not exists idx_household_members_user on public.household_members(user_id);

-- 3. Movimientos (gastos e ingresos)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  type text not null default 'expense' check (type in ('expense', 'income')),
  amount numeric(12, 2) not null check (amount > 0),
  description text not null,
  merchant text,
  category text not null default 'otros',
  member_name text not null default 'Mamá',
  payment_method text not null default 'efectivo'
    check (payment_method in ('efectivo', 'tarjeta_credito', 'tarjeta_debito', 'transferencia')),
  card_label text,
  installments smallint not null default 1 check (installments >= 1 and installments <= 60),
  occurred_on date not null default current_date,
  notes text,
  source text not null default 'manual'
    check (source in ('manual', 'gmail_auto', 'recurrente')),
  needs_review boolean not null default false,
  external_id text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_transactions_household_date
  on public.transactions(household_id, occurred_on desc);
create unique index if not exists idx_transactions_external_dedup
  on public.transactions(household_id, external_id)
  where external_id is not null;

-- 4. Presupuestos mensuales por categoría
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  category text not null,
  monthly_limit numeric(12, 2) not null check (monthly_limit >= 0),
  alert_threshold smallint not null default 80 check (alert_threshold between 10 and 100),
  updated_at timestamptz not null default now(),
  unique (household_id, category)
);

-- 5. Gastos fijos recurrentes (luz, agua, internet, alquiler, etc.)
create table if not exists public.recurring_bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  category text not null default 'servicios',
  expected_amount numeric(12, 2) not null check (expected_amount >= 0),
  due_day smallint not null default 1 check (due_day between 1 and 31),
  payment_method text not null default 'transferencia'
    check (payment_method in ('efectivo', 'tarjeta_credito', 'tarjeta_debito', 'transferencia')),
  member_name text not null default 'Papá',
  active boolean not null default true,
  last_paid_month text, -- formato YYYY-MM
  created_at timestamptz not null default now()
);

create index if not exists idx_households_created_by on public.households(created_by);
create index if not exists idx_transactions_created_by on public.transactions(created_by);
create index if not exists idx_recurring_bills_household
  on public.recurring_bills(household_id, due_day);

-- ============================================================================
-- Funciones auxiliares y Seguridad por Filas (Row Level Security - RLS)
-- ============================================================================

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = hid
      and hm.user_id = (select auth.uid())
  );
$$;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_bills enable row level security;

-- Políticas de households
drop policy if exists "households_select_member" on public.households;
create policy "households_select_member"
  on public.households for select
  to authenticated
  using (private.is_household_member(id));

drop policy if exists "households_update_member" on public.households;
create policy "households_update_member"
  on public.households for update
  to authenticated
  using (private.is_household_member(id))
  with check (private.is_household_member(id));

-- Políticas de household_members
drop policy if exists "members_select_same_household" on public.household_members;
create policy "members_select_same_household"
  on public.household_members for select
  to authenticated
  using (private.is_household_member(household_id));

-- Políticas de transactions
drop policy if exists "transactions_all_member" on public.transactions;
create policy "transactions_all_member"
  on public.transactions for all
  to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

-- Políticas de budgets
drop policy if exists "budgets_all_member" on public.budgets;
create policy "budgets_all_member"
  on public.budgets for all
  to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

-- Políticas de recurring_bills
drop policy if exists "recurring_all_member" on public.recurring_bills;
create policy "recurring_all_member"
  on public.recurring_bills for all
  to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

-- ============================================================================
-- RPC 1: Crear un hogar nuevo y unir al usuario actual como propietario
-- ============================================================================
create or replace function public.create_household(
  p_name text default 'Nuestro Hogar',
  p_display_name text default 'Mamá',
  p_member_labels text[] default array['Mamá', 'Papá', 'Hijo']
)
returns public.households
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_household public.households;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para crear un hogar.';
  end if;

  insert into public.households (name, member_labels, created_by)
  values (
    coalesce(nullif(trim(p_name), ''), 'Nuestro Hogar'),
    coalesce(nullif(p_member_labels, '{}'::text[]), array['Mamá', 'Papá', 'Hijo']),
    v_uid
  )
  returning * into v_household;

  insert into public.household_members (household_id, user_id, display_name, role)
  values (v_household.id, v_uid, coalesce(nullif(trim(p_display_name), ''), 'Mamá'), 'owner');

  return v_household;
end;
$$;

-- ============================================================================
-- RPC 2: Unirse a un hogar existente usando el código de invitación
-- ============================================================================
create or replace function public.join_household_by_code(
  p_invite_code text,
  p_display_name text default 'Familiar'
)
returns public.households
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_household public.households;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para unirte a un hogar.';
  end if;

  select * into v_household
  from public.households
  where upper(invite_code) = upper(trim(p_invite_code));

  if v_household.id is null then
    raise exception 'Código de invitación no encontrado.';
  end if;

  insert into public.household_members (household_id, user_id, display_name, role)
  values (v_household.id, v_uid, coalesce(nullif(trim(p_display_name), ''), 'Familiar'), 'member')
  on conflict (household_id, user_id) do update
    set display_name = excluded.display_name;

  return v_household;
end;
$$;

-- ============================================================================
-- RPC 3: Regenerar token secreto del lector automático de Gmail
-- ============================================================================
create or replace function public.rotate_ingest_token(p_household_id uuid)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_token text;
begin
  if not private.is_household_member(p_household_id) then
    raise exception 'No tienes permiso para modificar este hogar.';
  end if;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');

  update public.households
  set ingest_token = v_token
  where id = p_household_id;

  return v_token;
end;
$$;

-- ============================================================================
-- RPC 4: Endpoint seguro para Google Apps Script (lector automático de Gmail)
-- ============================================================================
-- Permite que el script de Gmail de tu esposo envíe consumos de tarjeta sin
-- exponer claves maestras de Supabase y evitando duplicados por external_id.
create or replace function public.ingest_card_transaction(
  p_ingest_token text,
  p_amount numeric,
  p_description text,
  p_merchant text default null,
  p_category text default 'otros',
  p_member_name text default 'Papá',
  p_card_label text default 'Tarjeta de crédito',
  p_occurred_on date default current_date,
  p_notes text default null,
  p_external_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household_id uuid;
  v_existing_id uuid;
  v_new_id uuid;
begin
  if p_ingest_token is null or length(trim(p_ingest_token)) < 16 then
    raise exception 'Token inválido.';
  end if;

  select id into v_household_id
  from public.households
  where ingest_token = trim(p_ingest_token);

  if v_household_id is null then
    raise exception 'Token de hogar no autorizado.';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'El monto debe ser mayor que cero.';
  end if;

  if p_external_id is not null then
    select id into v_existing_id
    from public.transactions
    where household_id = v_household_id
      and external_id = p_external_id;

    if v_existing_id is not null then
      return jsonb_build_object('status', 'duplicate', 'id', v_existing_id);
    end if;
  end if;

  insert into public.transactions (
    household_id,
    type,
    amount,
    description,
    merchant,
    category,
    member_name,
    payment_method,
    card_label,
    occurred_on,
    notes,
    source,
    needs_review,
    external_id
  )
  values (
    v_household_id,
    'expense',
    round(p_amount::numeric, 2),
    coalesce(nullif(trim(p_description), ''), 'Consumo con tarjeta'),
    nullif(trim(p_merchant), ''),
    coalesce(nullif(trim(p_category), ''), 'otros'),
    coalesce(nullif(trim(p_member_name), ''), 'Papá'),
    'tarjeta_credito',
    coalesce(nullif(trim(p_card_label), ''), 'Tarjeta de crédito'),
    coalesce(p_occurred_on, current_date),
    p_notes,
    'gmail_auto',
    true,
    p_external_id
  )
  returning id into v_new_id;

  return jsonb_build_object('status', 'inserted', 'id', v_new_id);
end;
$$;

-- Permisos explícitos de tablas (Data API) y funciones RPC
revoke all on public.households from anon;
revoke all on public.household_members from anon;
revoke all on public.transactions from anon;
revoke all on public.budgets from anon;
revoke all on public.recurring_bills from anon;

grant select, update on public.households to authenticated;
grant select on public.household_members to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.budgets to authenticated;
grant select, insert, update, delete on public.recurring_bills to authenticated;

revoke all on function private.is_household_member(uuid) from public, anon;
grant execute on function private.is_household_member(uuid) to authenticated;

revoke all on function public.create_household(text, text, text[]) from public, anon;
grant execute on function public.create_household(text, text, text[]) to authenticated;

revoke all on function public.join_household_by_code(text, text) from public, anon;
grant execute on function public.join_household_by_code(text, text) to authenticated;

revoke all on function public.rotate_ingest_token(uuid) from public, anon;
grant execute on function public.rotate_ingest_token(uuid) to authenticated;

revoke all on function public.ingest_card_transaction(
  text, numeric, text, text, text, text, text, date, text, text
) from public;
grant execute on function public.ingest_card_transaction(
  text, numeric, text, text, text, text, text, date, text, text
) to anon, authenticated;

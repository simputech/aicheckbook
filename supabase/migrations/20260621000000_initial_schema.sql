-- AI Checkbook — initial schema
-- Balances are NEVER stored; always computed from transactions in lib/ledger.

-- ─── Extensions ──────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ─── Users (extends auth.users) ──────────────────────────────────────────────
create table public.users (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text,
  plan         text not null default 'free',    -- 'free' | 'pro'
  plan_expires_at timestamptz,
  stripe_customer_id text,
  created_at   timestamptz not null default now()
);

alter table public.users enable row level security;
create policy "users: own row" on public.users
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- Auto-create user row on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ─── Accounts ────────────────────────────────────────────────────────────────
create table public.accounts (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references public.users(id) on delete cascade,
  name         text not null,
  type         text not null default 'checking',  -- 'checking' | 'savings' | 'credit'
  opening_balance numeric(14,2) not null default 0,
  currency     text not null default 'USD',
  is_archived  boolean not null default false,
  created_at   timestamptz not null default now()
);

alter table public.accounts enable row level security;
create policy "accounts: own rows" on public.accounts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ─── Categories ──────────────────────────────────────────────────────────────
create table public.categories (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references public.users(id) on delete cascade,
  name         text not null,
  parent_id    uuid references public.categories(id),
  color        text,
  icon         text,
  created_at   timestamptz not null default now()
);

alter table public.categories enable row level security;
create policy "categories: own rows" on public.categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ─── Transactions ─────────────────────────────────────────────────────────────
create table public.transactions (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users(id) on delete cascade,
  account_id      uuid not null references public.accounts(id) on delete cascade,
  import_batch_id uuid,                          -- set for imported rows
  date            date not null,
  payee           text not null,
  amount          numeric(14,2) not null,        -- positive = credit/income, negative = debit/expense
  direction       text not null default 'out',   -- 'in' | 'out'
  status          text not null default 'pending', -- 'cleared' | 'pending'
  category_id     uuid references public.categories(id),
  memo            text,
  check_number    text,
  fitid           text,                          -- for OFX dedup
  receipt_url     text,
  recurring_id    uuid,                          -- references public.recurring
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.transactions enable row level security;
create policy "transactions: own rows" on public.transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index transactions_account_id_date on public.transactions(account_id, date desc);
create index transactions_fitid on public.transactions(fitid) where fitid is not null;

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger transactions_updated_at
  before update on public.transactions
  for each row execute procedure public.set_updated_at();

-- ─── Recurring ───────────────────────────────────────────────────────────────
create table public.recurring (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references public.users(id) on delete cascade,
  account_id   uuid not null references public.accounts(id) on delete cascade,
  payee        text not null,
  amount       numeric(14,2) not null,
  direction    text not null default 'out',
  category_id  uuid references public.categories(id),
  frequency    text not null,                    -- 'weekly' | 'biweekly' | 'monthly' | 'annual'
  next_date    date not null,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

alter table public.recurring enable row level security;
create policy "recurring: own rows" on public.recurring
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Back-reference from transactions
alter table public.transactions
  add constraint transactions_recurring_fk
  foreign key (recurring_id) references public.recurring(id) on delete set null;

-- ─── Goals ───────────────────────────────────────────────────────────────────
create table public.goals (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references public.users(id) on delete cascade,
  name         text not null,
  target_amount numeric(14,2) not null,
  target_date  date,
  current_amount numeric(14,2) not null default 0,
  is_complete  boolean not null default false,
  created_at   timestamptz not null default now()
);

alter table public.goals enable row level security;
create policy "goals: own rows" on public.goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ─── Import Batches ───────────────────────────────────────────────────────────
create table public.import_batches (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references public.users(id) on delete cascade,
  account_id   uuid not null references public.accounts(id) on delete cascade,
  filename     text,
  format       text,                             -- 'ofx' | 'qfx' | 'csv' | 'pdf'
  row_count    int not null default 0,
  dupe_count   int not null default 0,
  status       text not null default 'pending',  -- 'pending' | 'committed' | 'rolled_back'
  created_at   timestamptz not null default now()
);

alter table public.import_batches enable row level security;
create policy "import_batches: own rows" on public.import_batches
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.transactions
  add constraint transactions_import_batch_fk
  foreign key (import_batch_id) references public.import_batches(id) on delete set null;

-- ─── Receipts ────────────────────────────────────────────────────────────────
create table public.receipts (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users(id) on delete cascade,
  transaction_id  uuid references public.transactions(id) on delete set null,
  storage_path    text not null,
  extracted_data  jsonb,
  created_at      timestamptz not null default now()
);

alter table public.receipts enable row level security;
create policy "receipts: own rows" on public.receipts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ─── Chat Messages ────────────────────────────────────────────────────────────
create table public.chat_messages (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references public.users(id) on delete cascade,
  account_id   uuid references public.accounts(id) on delete cascade,
  role         text not null,                    -- 'user' | 'assistant'
  content      text not null,
  tool_calls   jsonb,
  transaction_id uuid references public.transactions(id) on delete set null,
  created_at   timestamptz not null default now()
);

alter table public.chat_messages enable row level security;
create policy "chat_messages: own rows" on public.chat_messages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index chat_messages_user_created on public.chat_messages(user_id, created_at desc);

-- ─── Insights ────────────────────────────────────────────────────────────────
create table public.insights (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references public.users(id) on delete cascade,
  type         text not null,                    -- 'weekly_review' | 'anomaly' | 'coaching'
  content      text not null,
  period_start date,
  period_end   date,
  is_read      boolean not null default false,
  created_at   timestamptz not null default now()
);

alter table public.insights enable row level security;
create policy "insights: own rows" on public.insights
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ─── Usage (AI cost tracking) ─────────────────────────────────────────────────
create table public.usage (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references public.users(id) on delete cascade,
  month        text not null,                    -- 'YYYY-MM'
  input_tokens  bigint not null default 0,
  output_tokens bigint not null default 0,
  estimated_cost_usd numeric(10,6) not null default 0,
  coaching_paused boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique(user_id, month)
);

alter table public.usage enable row level security;
create policy "usage: own rows" on public.usage
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger usage_updated_at
  before update on public.usage
  for each row execute procedure public.set_updated_at();

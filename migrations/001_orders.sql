-- Orders table + RLS for zpay payment and Qwen scoring consumption
-- Apply this in Supabase SQL Editor (or via migrations tooling if you use supabase CLI).

create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  out_trade_no text not null unique,
  amount_yuan numeric(10, 2) not null default 0.50,
  status text not null default 'created' check (status in ('created', 'paid', 'consumed')),
  pay_type text null check (pay_type in ('alipay', 'wxpay')),
  trade_no text null,
  param text null,
  image_path text null,
  score_json jsonb null,
  created_at timestamptz not null default now(),
  paid_at timestamptz null
);

create index if not exists orders_user_id_idx on public.orders (user_id);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

alter table public.orders enable row level security;

-- Users can view their own orders
drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own"
on public.orders
for select
to authenticated
using (user_id = auth.uid());

-- Users can create their own orders (status must remain 'created')
drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own"
on public.orders
for insert
to authenticated
with check (user_id = auth.uid() and status = 'created');

-- Users cannot update orders directly (webhook/servers should use service role)
drop policy if exists "orders_update_none" on public.orders;
create policy "orders_update_none"
on public.orders
for update
to authenticated
using (false)
with check (false);


-- zpay_transactions 表：记录 zpay 支付交易
-- Apply this in Supabase SQL Editor (or via migrations tooling if you use supabase CLI).

create extension if not exists pgcrypto;

create table if not exists public.zpay_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  out_trade_no text not null unique,          -- 商户订单号（我方生成）
  trade_no text null,                          -- 易支付平台订单号（回调时写入）
  product_name text not null default '图片评分服务',  -- 商品名称
  amount_yuan numeric(10, 2) not null default 0.50,   -- 订单金额（元）
  pay_type text null check (pay_type in ('alipay', 'wxpay')),  -- 支付方式
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed')),  -- 交易状态
  param text null,                             -- 附加参数（原样返回）
  notify_raw jsonb null,                       -- 完整的回调原始数据（便于排查）
  created_at timestamptz not null default now(),
  paid_at timestamptz null
);

-- 索引
create index if not exists zpay_txn_user_id_idx on public.zpay_transactions (user_id);
create index if not exists zpay_txn_status_idx on public.zpay_transactions (status);
create index if not exists zpay_txn_out_trade_no_idx on public.zpay_transactions (out_trade_no);
create index if not exists zpay_txn_created_at_idx on public.zpay_transactions (created_at desc);

-- 启用行级安全
alter table public.zpay_transactions enable row level security;

-- 已认证用户只能查看自己的交易
drop policy if exists "zpay_txn_select_own" on public.zpay_transactions;
create policy "zpay_txn_select_own"
on public.zpay_transactions
for select
to authenticated
using (user_id = auth.uid());

-- 已认证用户只能新增自己的交易（状态必须为 pending）
drop policy if exists "zpay_txn_insert_own" on public.zpay_transactions;
create policy "zpay_txn_insert_own"
on public.zpay_transactions
for insert
to authenticated
with check (user_id = auth.uid() and status = 'pending');

-- 普通用户不允许直接更新交易（webhook 使用 service_role 操作）
drop policy if exists "zpay_txn_update_none" on public.zpay_transactions;
create policy "zpay_txn_update_none"
on public.zpay_transactions
for update
to authenticated
using (false)
with check (false);

-- 普通用户不允许删除交易
drop policy if exists "zpay_txn_delete_none" on public.zpay_transactions;
create policy "zpay_txn_delete_none"
on public.zpay_transactions
for delete
to authenticated
using (false);

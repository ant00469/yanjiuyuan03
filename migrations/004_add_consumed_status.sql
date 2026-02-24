-- 添加 consumed 状态到 zpay_transactions
-- 在 Supabase SQL Editor 中执行

ALTER TABLE public.zpay_transactions
  DROP CONSTRAINT IF EXISTS zpay_transactions_status_check;

ALTER TABLE public.zpay_transactions
  ADD CONSTRAINT zpay_transactions_status_check
  CHECK (status IN ('pending', 'paid', 'consumed', 'failed'));

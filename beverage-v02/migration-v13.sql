ALTER TABLE public.sales ADD COLUMN IF NOT EXISTS gross_revenue numeric, ADD COLUMN IF NOT EXISTS discount_amount numeric, ADD COLUMN IF NOT EXISTS refund_amount numeric;
NOTIFY pgrst, 'reload schema';

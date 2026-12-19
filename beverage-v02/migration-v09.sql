ALTER TABLE public.cost_mappings ADD COLUMN IF NOT EXISTS standard_cost numeric CHECK (standard_cost >= 0);
NOTIFY pgrst, 'reload schema';

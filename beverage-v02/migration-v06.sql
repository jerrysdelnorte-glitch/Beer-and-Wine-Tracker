create table if not exists public.cost_mappings (name text primary key, purchase_key text not null, factor numeric not null check(factor>0));
alter table public.cost_mappings enable row level security;
grant select,insert,update,delete on public.cost_mappings to service_role;

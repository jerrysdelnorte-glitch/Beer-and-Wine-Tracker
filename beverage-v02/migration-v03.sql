-- Run once; safe to repeat. Existing sales and inventory are retained.
create table if not exists purchase_history (id text primary key, source text not null, invoice text not null, date date, sku text not null, name text not null, units numeric, total numeric, unit_cost numeric, review text not null default '');
alter table purchase_history enable row level security;
grant select,insert,update,delete on public.purchase_history to service_role;

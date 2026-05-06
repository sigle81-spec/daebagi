create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price integer not null default 0,
  origin_price_usd decimal(10, 2),
  sale_price_krw decimal(12, 0),
  status text not null default 'active',
  memo text,
  created_at timestamptz not null default now()
);

alter table public.products
  add column if not exists origin_price_usd decimal(10, 2);

alter table public.products
  add column if not exists sale_price_krw decimal(12, 0);

alter table public.products
  add column if not exists status text not null default 'active';

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  address text,
  customs_number text,
  memo text,
  order_count integer not null default 0,
  tags text[],
  created_at timestamptz not null default now()
);

alter table public.customers
  alter column phone set not null;

alter table public.customers
  add column if not exists address text;

alter table public.customers
  add column if not exists customs_number text;

alter table public.customers
  add column if not exists order_count integer not null default 0;

alter table public.customers
  add column if not exists tags text[];

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  product_name text,
  status text not null default 'pending',
  sale_price_krw decimal(12, 0),
  origin_price_usd decimal(10, 2),
  tracking_number text,
  memo text,
  created_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists sale_price_krw decimal(12, 0);

alter table public.orders
  add column if not exists origin_price_usd decimal(10, 2);

update public.orders
set status = case status
  when 'new' then 'pending'
  when 'preparing' then 'paid'
  when 'shipping' then 'shipped_intl'
  when 'done' then 'completed'
  when 'canceled' then 'completed'
  else status
end;

alter table public.orders
  alter column status set default 'pending';

alter table public.orders
  drop constraint if exists orders_status_check;

alter table public.orders
  add constraint orders_status_check
  check (
    status in (
      'pending',
      'paid',
      'shipped_intl',
      'arrived_kr',
      'delivered',
      'completed'
    )
  );

create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  exchange_rate decimal not null default 1350,
  fee_rate decimal not null default 0.05,
  ship_domestic integer not null default 3500,
  ship_intl integer not null default 15000,
  customs_number text,
  updated_at timestamptz not null default now()
);

insert into public.settings (id)
values ('00000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;

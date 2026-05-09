create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price integer not null default 0,
  origin_price_usd decimal(10, 2),
  sale_price_krw decimal(12, 0),
  status text not null default 'active',
  source_market text,
  external_id text,
  brand text,
  category text,
  group_name text,
  source_url text,
  image_url text,
  attachment_name text,
  attachment_url text,
  attachment_storage_path text,
  upload_status text not null default 'collected',
  upload_error text,
  uploaded_at timestamptz,
  memo text,
  created_at timestamptz not null default now()
);

alter table public.products
  add column if not exists origin_price_usd decimal(10, 2);

alter table public.products
  add column if not exists sale_price_krw decimal(12, 0);

alter table public.products
  add column if not exists status text not null default 'active';

alter table public.products
  add column if not exists source_market text;

alter table public.products
  add column if not exists external_id text;

alter table public.products
  add column if not exists brand text;

alter table public.products
  add column if not exists category text;

alter table public.products
  add column if not exists group_name text;

alter table public.products
  add column if not exists source_url text;

alter table public.products
  add column if not exists image_url text;

alter table public.products
  add column if not exists attachment_name text;

alter table public.products
  add column if not exists attachment_url text;

alter table public.products
  add column if not exists attachment_storage_path text;

alter table public.products
  add column if not exists upload_status text not null default 'collected';

alter table public.products
  add column if not exists upload_error text;

alter table public.products
  add column if not exists uploaded_at timestamptz;

create unique index if not exists products_source_market_external_id_idx
  on public.products (source_market, external_id);

create index if not exists products_group_name_idx
  on public.products (group_name);

create table if not exists public.product_upload_jobs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  target_market text not null,
  status text not null default 'queued',
  request_payload jsonb,
  response_payload jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.product_upload_jobs
  add column if not exists product_id uuid references public.products(id) on delete cascade;

alter table public.product_upload_jobs
  add column if not exists target_market text;

alter table public.product_upload_jobs
  add column if not exists status text not null default 'queued';

alter table public.product_upload_jobs
  add column if not exists request_payload jsonb;

alter table public.product_upload_jobs
  add column if not exists response_payload jsonb;

alter table public.product_upload_jobs
  add column if not exists error_message text;

alter table public.product_upload_jobs
  add column if not exists updated_at timestamptz not null default now();

alter table public.product_upload_jobs
  drop constraint if exists product_upload_jobs_status_check;

alter table public.product_upload_jobs
  add constraint product_upload_jobs_status_check
  check (status in ('queued', 'uploading', 'uploaded', 'failed', 'skipped'));

create index if not exists product_upload_jobs_product_id_idx
  on public.product_upload_jobs (product_id);

create index if not exists product_upload_jobs_target_market_status_idx
  on public.product_upload_jobs (target_market, status);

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
  customer_phone text,
  product_name text,
  status text not null default 'pending',
  sale_price_krw decimal(12, 0),
  origin_price_usd decimal(10, 2),
  source_market text,
  external_id text,
  tracking_number text,
  memo text,
  created_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists customer_phone text;

alter table public.orders
  add column if not exists sale_price_krw decimal(12, 0);

alter table public.orders
  add column if not exists origin_price_usd decimal(10, 2);

alter table public.orders
  add column if not exists source_market text;

alter table public.orders
  add column if not exists external_id text;

create unique index if not exists orders_source_market_external_id_idx
  on public.orders (source_market, external_id);

create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  product_name text not null,
  source_market text,
  source_url text,
  order_number text,
  warehouse text not null default '중국 배대지',
  tracking_number text,
  status text not null default 'requested',
  quantity integer not null default 1,
  estimated_cost_krw integer not null default 0,
  memo text,
  created_at timestamptz not null default now()
);

alter table public.shipments
  add column if not exists order_id uuid references public.orders(id) on delete set null;

alter table public.shipments
  add column if not exists source_market text;

alter table public.shipments
  add column if not exists source_url text;

alter table public.shipments
  add column if not exists order_number text;

alter table public.shipments
  add column if not exists warehouse text not null default '중국 배대지';

alter table public.shipments
  add column if not exists tracking_number text;

alter table public.shipments
  add column if not exists status text not null default 'requested';

alter table public.shipments
  add column if not exists quantity integer not null default 1;

alter table public.shipments
  add column if not exists estimated_cost_krw integer not null default 0;

alter table public.shipments
  add column if not exists memo text;

alter table public.shipments
  drop constraint if exists shipments_status_check;

alter table public.shipments
  add constraint shipments_status_check
  check (
    status in (
      'requested',
      'warehouse_arrived',
      'payment_needed',
      'shipping',
      'completed',
      'error',
      'returned'
    )
  );

create table if not exists public.seller_calendar_items (
  id uuid primary key default gen_random_uuid(),
  month integer not null,
  item_type text not null default 'keyword',
  title text not null,
  description text,
  keywords text[],
  created_at timestamptz not null default now()
);

alter table public.seller_calendar_items
  add column if not exists month integer not null default 1;

alter table public.seller_calendar_items
  add column if not exists item_type text not null default 'keyword';

alter table public.seller_calendar_items
  add column if not exists title text;

alter table public.seller_calendar_items
  add column if not exists description text;

alter table public.seller_calendar_items
  add column if not exists keywords text[];

alter table public.seller_calendar_items
  drop constraint if exists seller_calendar_month_check;

alter table public.seller_calendar_items
  add constraint seller_calendar_month_check
  check (month between 1 and 12);

alter table public.seller_calendar_items
  drop constraint if exists seller_calendar_item_type_check;

alter table public.seller_calendar_items
  add constraint seller_calendar_item_type_check
  check (item_type in ('issue', 'season', 'anniversary', 'keyword'));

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
      'completed',
      'cancel_requested',
      'cancel_completed',
      'exchange_requested',
      'exchange_completed',
      'return_requested',
      'return_completed'
    )
  );

create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  exchange_rate decimal not null default 1350,
  fee_rate decimal not null default 0.05,
  ship_domestic integer not null default 3500,
  ship_intl integer not null default 15000,
  customs_number text,
  warning_keywords text,
  deposit_balance integer not null default 0,
  coupang_api_key text,
  coupang_access_key text,
  coupang_secret_key text,
  coupang_vendor_id text,
  coupang_display_category_code integer,
  coupang_delivery_company_code text default 'KGB',
  coupang_return_center_code text,
  coupang_return_charge_name text,
  coupang_company_contact_number text,
  coupang_return_zip_code text,
  coupang_return_address text,
  coupang_return_address_detail text,
  coupang_return_charge integer default 3000,
  coupang_outbound_shipping_time_day integer default 2,
  coupang_extra_payload_json text,
  smartstore_client_id text,
  smartstore_client_secret text,
  smartstore_store_id text,
  smartstore_account_id text,
  smartstore_access_token text,
  smartstore_token_type text,
  smartstore_token_expires_at timestamptz,
  smartstore_auth_type text,
  smartstore_leaf_category_id text,
  smartstore_delivery_company_code text default 'CJGLS',
  smartstore_delivery_fee integer default 0,
  smartstore_return_delivery_fee integer default 3000,
  smartstore_exchange_delivery_fee integer default 6000,
  smartstore_origin_area_code text default '03',
  smartstore_as_phone text,
  smartstore_as_guide text,
  smartstore_extra_payload_json text,
  lotteon_api_key text,
  lotteon_vendor_id text,
  lotteon_sub_vendor_id text,
  lotteon_product_endpoint text,
  lotteon_category_code text,
  lotteon_delivery_template_no text,
  lotteon_return_template_no text,
  lotteon_origin_code text default 'KR',
  lotteon_as_phone text,
  lotteon_as_guide text,
  lotteon_extra_payload_json text,
  gmarket_api_key text,
  gmarket_seller_id text,
  gmarket_product_endpoint text,
  gmarket_category_code text,
  gmarket_delivery_template_no text,
  gmarket_return_template_no text,
  gmarket_origin_code text default 'KR',
  gmarket_as_phone text,
  gmarket_as_guide text,
  gmarket_extra_payload_json text,
  auction_api_key text,
  auction_seller_id text,
  auction_product_endpoint text,
  auction_category_code text,
  auction_delivery_template_no text,
  auction_return_template_no text,
  auction_origin_code text default 'KR',
  auction_as_phone text,
  auction_as_guide text,
  auction_extra_payload_json text,
  elevenst_api_key text,
  elevenst_seller_id text,
  elevenst_category_code text,
  elevenst_shipping_template_no text,
  elevenst_return_template_no text,
  elevenst_origin_code text default '02',
  elevenst_as_phone text,
  elevenst_as_guide text,
  elevenst_extra_payload_json text,
  updated_at timestamptz not null default now()
);

alter table public.settings
  add column if not exists coupang_api_key text;

alter table public.settings
  add column if not exists deposit_balance integer not null default 0;

alter table public.settings
  add column if not exists warning_keywords text;

alter table public.settings
  add column if not exists coupang_access_key text;

alter table public.settings
  add column if not exists coupang_secret_key text;

alter table public.settings
  add column if not exists coupang_vendor_id text;

alter table public.settings
  add column if not exists coupang_display_category_code integer;

alter table public.settings
  add column if not exists coupang_delivery_company_code text default 'KGB';

alter table public.settings
  add column if not exists coupang_return_center_code text;

alter table public.settings
  add column if not exists coupang_return_charge_name text;

alter table public.settings
  add column if not exists coupang_company_contact_number text;

alter table public.settings
  add column if not exists coupang_return_zip_code text;

alter table public.settings
  add column if not exists coupang_return_address text;

alter table public.settings
  add column if not exists coupang_return_address_detail text;

alter table public.settings
  add column if not exists coupang_return_charge integer default 3000;

alter table public.settings
  add column if not exists coupang_outbound_shipping_time_day integer default 2;

alter table public.settings
  add column if not exists coupang_extra_payload_json text;

alter table public.settings
  add column if not exists smartstore_client_id text;

alter table public.settings
  add column if not exists smartstore_client_secret text;

alter table public.settings
  add column if not exists smartstore_store_id text;

alter table public.settings
  add column if not exists smartstore_account_id text;

alter table public.settings
  add column if not exists smartstore_access_token text;

alter table public.settings
  add column if not exists smartstore_token_type text;

alter table public.settings
  add column if not exists smartstore_token_expires_at timestamptz;

alter table public.settings
  add column if not exists smartstore_auth_type text;

alter table public.settings
  add column if not exists smartstore_leaf_category_id text;

alter table public.settings
  add column if not exists smartstore_delivery_company_code text default 'CJGLS';

alter table public.settings
  add column if not exists smartstore_delivery_fee integer default 0;

alter table public.settings
  add column if not exists smartstore_return_delivery_fee integer default 3000;

alter table public.settings
  add column if not exists smartstore_exchange_delivery_fee integer default 6000;

alter table public.settings
  add column if not exists smartstore_origin_area_code text default '03';

alter table public.settings
  add column if not exists smartstore_as_phone text;

alter table public.settings
  add column if not exists smartstore_as_guide text;

alter table public.settings
  add column if not exists smartstore_extra_payload_json text;

alter table public.settings
  add column if not exists lotteon_api_key text;

alter table public.settings
  add column if not exists lotteon_vendor_id text;

alter table public.settings
  add column if not exists lotteon_sub_vendor_id text;

alter table public.settings
  add column if not exists lotteon_product_endpoint text;

alter table public.settings
  add column if not exists lotteon_category_code text;

alter table public.settings
  add column if not exists lotteon_delivery_template_no text;

alter table public.settings
  add column if not exists lotteon_return_template_no text;

alter table public.settings
  add column if not exists lotteon_origin_code text default 'KR';

alter table public.settings
  add column if not exists lotteon_as_phone text;

alter table public.settings
  add column if not exists lotteon_as_guide text;

alter table public.settings
  add column if not exists lotteon_extra_payload_json text;

alter table public.settings
  add column if not exists gmarket_api_key text;

alter table public.settings
  add column if not exists gmarket_seller_id text;

alter table public.settings
  add column if not exists gmarket_product_endpoint text;

alter table public.settings
  add column if not exists gmarket_category_code text;

alter table public.settings
  add column if not exists gmarket_delivery_template_no text;

alter table public.settings
  add column if not exists gmarket_return_template_no text;

alter table public.settings
  add column if not exists gmarket_origin_code text default 'KR';

alter table public.settings
  add column if not exists gmarket_as_phone text;

alter table public.settings
  add column if not exists gmarket_as_guide text;

alter table public.settings
  add column if not exists gmarket_extra_payload_json text;

alter table public.settings
  add column if not exists auction_api_key text;

alter table public.settings
  add column if not exists auction_seller_id text;

alter table public.settings
  add column if not exists auction_product_endpoint text;

alter table public.settings
  add column if not exists auction_category_code text;

alter table public.settings
  add column if not exists auction_delivery_template_no text;

alter table public.settings
  add column if not exists auction_return_template_no text;

alter table public.settings
  add column if not exists auction_origin_code text default 'KR';

alter table public.settings
  add column if not exists auction_as_phone text;

alter table public.settings
  add column if not exists auction_as_guide text;

alter table public.settings
  add column if not exists auction_extra_payload_json text;

alter table public.settings
  add column if not exists elevenst_api_key text;

alter table public.settings
  add column if not exists elevenst_seller_id text;

alter table public.settings
  add column if not exists elevenst_category_code text;

alter table public.settings
  add column if not exists elevenst_shipping_template_no text;

alter table public.settings
  add column if not exists elevenst_return_template_no text;

alter table public.settings
  add column if not exists elevenst_origin_code text default '02';

alter table public.settings
  add column if not exists elevenst_as_phone text;

alter table public.settings
  add column if not exists elevenst_as_guide text;

alter table public.settings
  add column if not exists elevenst_extra_payload_json text;

insert into public.settings (id)
values ('00000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;

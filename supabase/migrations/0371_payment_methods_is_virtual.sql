-- A prepaid card can be a virtual or internet card (owner round, WS3 3d). Metadata-only add: no table rewrite.
alter table public.payment_methods add column if not exists is_virtual boolean not null default false;

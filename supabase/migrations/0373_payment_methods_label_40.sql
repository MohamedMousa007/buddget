-- A method's Name (`label`) may hold up to 40 characters, as the Name inputs already allow (InputRow maxLength 40).
-- 0182 capped it at 24, so a longer typed Name, or a new prepaid card's default "Banque Misr Prepaid ••1234" (26),
-- failed with 23514 and never reached the server. Widening only: no row changes. Small table, validated in one pass.
set local statement_timeout = '15s';
alter table public.payment_methods drop constraint if exists payment_methods_label_len;
alter table public.payment_methods add constraint payment_methods_label_len check (label is null or char_length(label) between 1 and 40);

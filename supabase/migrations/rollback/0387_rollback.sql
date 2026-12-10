-- Rollback of 0387_admin_trusted_devices.sql. Data loss: every remembered admin device (staff are asked for the emailed
-- code again on their next sign-in). Check first:  select count(*) from public.admin_trusted_devices;
drop table if exists public.admin_trusted_devices;

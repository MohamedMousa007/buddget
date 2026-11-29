-- Self-service admin password reset. A reset is open only for 15 minutes after the staff member asks for it, and the
-- confirm step clears this stamp in the same UPDATE that writes the new password, so each request is single-use.
-- No new function: the API (service_role) reads and writes the column; admin_credentials stays closed to anon/authenticated.
ALTER TABLE public.admin_credentials ADD COLUMN IF NOT EXISTS reset_requested_at timestamptz;

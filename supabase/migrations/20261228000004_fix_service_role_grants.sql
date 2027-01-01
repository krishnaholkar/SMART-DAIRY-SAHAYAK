-- =============================================================================
-- Smart Dairy Manager — Migration 004: Explicit service_role Grants
-- =============================================================================
-- Fixes 42501 ("permission denied for table otp_challenges") on Supabase
-- projects using sb_secret_ keys after REVOKE ALL ... FROM public.
-- Keeps anon / public completely blocked.
-- =============================================================================

grant select, insert, update, delete on public.otp_challenges to service_role;
grant select, insert, update, delete on public.verified_sessions to service_role;
grant select, insert, update, delete on public.rate_limit_events to service_role;
grant select, insert on public.audit_logs to service_role;
grant select, insert, update on public.platform_settings to service_role;

grant select, insert, update on public.admin_roles to service_role;
grant select, insert, update on public.profiles to service_role;
grant select, insert, update on public.farms to service_role;
grant select, insert, update, delete on public.farm_members to service_role;
grant select, insert, update on public.animals to service_role;

-- Ensure sequence usage if any serial/identity columns exist
grant usage, select on all sequences in schema public to service_role;

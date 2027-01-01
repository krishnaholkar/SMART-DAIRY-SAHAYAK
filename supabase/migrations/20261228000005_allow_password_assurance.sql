-- =============================================================================
-- Smart Dairy Manager — Migration 005: Allow password-only farmer session
-- =============================================================================
-- Run once in Supabase SQL Editor to allow simplified Email + Password farmer
-- login without requiring custom email OTP via Resend.
-- =============================================================================

alter table public.verified_sessions
  drop constraint if exists verified_sessions_assurance_level_check;

alter table public.verified_sessions
  add constraint verified_sessions_assurance_level_check
  check (assurance_level in ('password', 'email_otp', 'aal2'));

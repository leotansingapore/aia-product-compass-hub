-- Target: Supabase project hgdbflprrficdoyxmdxe (project_id in supabase/config.toml), FINternship Academy.
-- What: adds profiles.email_opt_out. The fortnightly changelog digest (send-changelog-digest) and admin bulk
--   emails (send-bulk-emails) skip users who have it set. The email-unsubscribe function sets it from the
--   unsubscribe link and List-Unsubscribe header in those emails. Sign-in, password and one-to-one admin
--   emails ignore it. Existing rows get false, so nobody stops receiving anything when this runs.
-- Undo: alter table public.profiles drop column if exists email_opt_out;
--   (deploy the previous send-changelog-digest and send-bulk-emails first, or they fail on the missing column)

alter table public.profiles
  add column if not exists email_opt_out boolean not null default false;

comment on column public.profiles.email_opt_out is
  'true = the user unsubscribed from the changelog digest and admin bulk emails (set by email-unsubscribe).';

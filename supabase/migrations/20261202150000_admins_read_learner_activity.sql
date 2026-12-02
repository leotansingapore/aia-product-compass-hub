-- Admin reports (Video Progress, Quiz Scores, Roleplay) list every learner's rows, but these
-- tables only let each user read their own, so admins saw 0. Same rule as first_60_days_progress.
-- (select ...) runs the role check once per query, not once per row.
-- Read only: inserts, updates and deletes keep their own-row policies.

drop policy if exists "Admins can view all video progress" on public.video_progress;
create policy "Admins can view all video progress" on public.video_progress
  for select to authenticated
  using ((select public.has_role(auth.uid(), 'admin'::text)) or (select public.has_role(auth.uid(), 'master_admin'::text)));

drop policy if exists "Admins can view all quiz attempts" on public.quiz_attempts;
create policy "Admins can view all quiz attempts" on public.quiz_attempts
  for select to authenticated
  using ((select public.has_role(auth.uid(), 'admin'::text)) or (select public.has_role(auth.uid(), 'master_admin'::text)));

drop policy if exists "Admins can view all roleplay sessions" on public.roleplay_sessions;
create policy "Admins can view all roleplay sessions" on public.roleplay_sessions
  for select to authenticated
  using ((select public.has_role(auth.uid(), 'admin'::text)) or (select public.has_role(auth.uid(), 'master_admin'::text)));

drop policy if exists "Admins can view all roleplay feedback" on public.roleplay_feedback;
create policy "Admins can view all roleplay feedback" on public.roleplay_feedback
  for select to authenticated
  using ((select public.has_role(auth.uid(), 'admin'::text)) or (select public.has_role(auth.uid(), 'master_admin'::text)));

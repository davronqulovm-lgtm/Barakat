-- Barakat: wake the guard function every morning at 09:00 Tashkent (04:00 UTC),
-- so the bot sends today's and tomorrow's reminders.
--
-- BEFORE RUNNING: replace PASTE_YOUR_CRON_SECRET below with the same text you saved
-- in Supabase → Edge Functions → Secrets as CRON_SECRET.
-- Do NOT save the real secret back into GitHub.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'barakat-daily-reminders',
  '0 4 * * *',
  $$
  select net.http_post(
    url := 'https://refatvqgzcenlmqiwkwt.supabase.co/functions/v1/dynamic-endpoint',
    body := '{"action":"cron","secret":"PASTE_YOUR_CRON_SECRET"}'::jsonb,
    headers := '{"Content-Type":"application/json"}'::jsonb
  );
  $$
);

-- To see the job:    select * from cron.job;
-- To remove the job: select cron.unschedule('barakat-daily-reminders');

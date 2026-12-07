# Barakat 🌱

*Pulingizga barakat.* A family budget app that lives inside Telegram (a Telegram Mini App).

Bot: [@Barakali_oila_bot](https://t.me/Barakali_oila_bot)

## What is in this folder

| File | What it does |
| --- | --- |
| `index.html` | The screen people see (Asosiy / Home) |
| `css/theme.css` | **The style file.** All colours, fonts and corners. Change the look here. |
| `css/app.css` | Layout: where things sit on the screen |
| `js/app.js` | The logic: adding entries, totals, the pie chart, talking to the cloud |
| `js/i18n.js` | Languages: Oʻzbekcha, Ўзбекча (made automatically from Latin), Русский, English — add new texts to its dictionary |
| `js/quick.js` | ✨ Quick add: reads "taksi 25 ming, non 8 ming" on the phone (no AI service, nothing sent away) — add new words to its lists |
| `supabase/01_create_entries.sql` | Creates the locked `entries` table (run once in SQL Editor) |
| `supabase/02_create_debts.sql` | Creates the locked `debts` table for Qarzlar (run once in SQL Editor) |
| `supabase/05_debts_old.sql` | Adds the "old debt" mark to `debts` (run once) |
| `supabase/06_family.sql` | Creates the locked `families` and `family_members` tables (run once) |
| `supabase/07_user_settings.sql` | Remembers each person's language for bot messages (run once) |
| `supabase/03_create_reminders.sql` | Creates the locked `reminders` table for Eslatma (run once) |
| `supabase/04_daily_schedule.sql` | Daily 09:00 job that makes the bot send reminders (put your CRON_SECRET in before running; never commit it) |
| `supabase/functions/api/index.ts` | The "guard" (deployed in Supabase as `dynamic-endpoint`): checks Telegram, then reads/writes only that user's entries |

## Status

- ✅ Phase 2: design chosen (Warm Uzbek)
- 🚧 Phase 3: building
  - ✅ Home screen inside Telegram, entries saved on the phone
  - ✅ Save data in Supabase (safe, works on every device)
  - ⬜ AI quick add, Hisobot, Qarzlar, Eslatma, Sozlamalar
  - ⬜ Four languages

## Security rules

- No secrets (bot token, database password, API keys) are ever saved in this repository.
- Secrets live only in the hosting's secret settings.

## Updating the app

When `css/` or `js/` files change, raise the `?v=` number on their links in `index.html`
(for example `?v=5` → `?v=6`). This makes Telegram load the new files instead of old saved copies.

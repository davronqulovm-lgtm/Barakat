// Barakat "guard" (Supabase Edge Function named: api)
//
// Every request from the Mini App carries Telegram's signed "initData".
// We check that signature with the bot token (kept in Supabase Secrets),
// so we know exactly which Telegram user is asking. Then we read or write
// ONLY that user's entries and debts.
//
// Secrets (Edge Functions → Secrets):
//   TELEGRAM_BOT_TOKEN  – the bot's token
//   ALLOWED_USERS       – Telegram IDs that may use the app (comma-separated)
//   CRON_SECRET         – long random text; the daily 09:00 job must send it

import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGIN = "https://davronqulovm-lgtm.github.io";
const MAX_AGE_SECONDS = 24 * 60 * 60; // initData older than 1 day is refused

const cors = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

const enc = new TextEncoder();
async function hmac(key: ArrayBuffer | Uint8Array, msg: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(msg));
}
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

// Returns the Telegram user id if initData is genuine, else null.
async function telegramUser(initData: string): Promise<number | null> {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = await hmac(enc.encode("WebAppData"), token);
  if (hex(await hmac(secret, check)) !== hash) return null;
  const age = Date.now() / 1000 - Number(params.get("auth_date") || 0);
  if (!(age >= 0 && age < MAX_AGE_SECONDS)) return null;
  try {
    const id = Number(JSON.parse(params.get("user") || "{}").id);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const KINDS = ["income", "expense", "savings"];
const isDate = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const cleanText = (s: unknown, max: number) => String(s ?? "").trim().slice(0, max);


// ---------- Telegram messages ----------
const APP_URL = "https://davronqulovm-lgtm.github.io/Barakat/";
const MONTHS = ["Yan", "Fev", "Mar", "Apr", "May", "Iyun", "Iyul", "Avg", "Sen", "Okt", "Noy", "Dek"];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmt = (n: number) => Number(n).toLocaleString("en-US");
const dayMon = (iso: string) => Number(iso.slice(8, 10)) + " " + MONTHS[Number(iso.slice(5, 7)) - 1];
// today's date in Tashkent (UTC+5)
const tashkentDay = (plusDays = 0) => new Date(Date.now() + 5 * 3600e3 + plusDays * 864e5).toISOString().slice(0, 10);

function nextMonth(iso: string): string {
  const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)), d = Number(iso.slice(8, 10));
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

async function sendTelegram(chatId: number, text: string): Promise<boolean> {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) return false;
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId, text, parse_mode: "HTML",
      reply_markup: { inline_keyboard: [[{ text: "Barakat'ni ochish", web_app: { url: APP_URL } }]] },
    }),
  });
  return r.ok;
}

async function dailyMessages() {
  const today = tashkentDay(0), tomorrow = tashkentDay(1);
  const days = [today, tomorrow];
  const rem = await db.from("reminders").select("tg_user_id,title,amt,due").eq("done", false).in("due", days);
  const debt = await db.from("debts").select("tg_user_id,dir,person,amt,due").eq("paid", false).in("due", days);
  if (rem.error || debt.error) return { error: "db" };

  const lines = new Map<number, string[]>();
  const add = (uid: number, due: string, text: string) => {
    if (!lines.has(uid)) lines.set(uid, []);
    lines.get(uid)!.push((due === today ? "🔴 <b>Bugun</b>: " : "🟡 <b>Ertaga</b>: ") + text);
  };
  for (const r of rem.data || []) add(r.tg_user_id, r.due, esc(r.title) + (r.amt ? ` — ${fmt(r.amt)} so'm` : ""));
  for (const d of debt.data || []) {
    add(d.tg_user_id, d.due, d.dir === "lent"
      ? `${esc(d.person)} sizga ${fmt(d.amt)} so'm qaytarishi kerak`
      : `${esc(d.person)}ga ${fmt(d.amt)} so'm qaytarishingiz kerak`);
  }

  let sent = 0;
  for (const [uid, list] of lines) {
    list.sort(); // "Bugun" before "Ertaga"
    if (await sendTelegram(uid, "⏰ <b>Barakat eslatmasi</b>\n\n" + list.join("\n"))) sent++;
  }
  return { ok: true, users: lines.size, sent };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }

  // Self-check: tells the app what is set up, without revealing any secret.
  if (body.action === "health") {
    const t = await db.from("entries").select("id", { head: true, count: "exact" }).limit(1);
    const d = await db.from("debts").select("id", { head: true, count: "exact" }).limit(1);
    const r = await db.from("reminders").select("id", { head: true, count: "exact" }).limit(1);
    return json({ ok: true, token: !!Deno.env.get("TELEGRAM_BOT_TOKEN"), table: !t.error, debts: !d.error, reminders: !r.error });
  }

  // Daily job (09:00 Tashkent): the bot messages each user about tomorrow's and today's reminders and debts.
  if (body.action === "cron") {
    const want = Deno.env.get("CRON_SECRET") || "";
    if (want.length < 16 || String(body.secret || "") !== want) return json({ error: "forbidden" }, 403);
    return json(await dailyMessages());
  }

  const uid = await telegramUser(String(body.initData || ""));
  if (!uid) return json({ error: "not_telegram" }, 401);

  // Private mode: only Telegram IDs listed in the ALLOWED_USERS secret may use the app
  // (comma-separated, e.g. "12345" or "12345,67890" for family). If the secret is empty, anyone may.
  const allowed = (Deno.env.get("ALLOWED_USERS") || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.length && !allowed.includes(String(uid))) return json({ error: "private", id: uid }, 403);

  const action = body.action;

  if (action === "list") {
    const { data, error } = await db.from("entries")
      .select("id,kind,cat,amt,note,date,created_at")
      .eq("tg_user_id", uid).order("date", { ascending: false }).order("created_at", { ascending: false }).limit(2000);
    if (error) return json({ error: "db" }, 500);
    return json({ entries: data });
  }

  if (action === "add") {
    // one entry, or a list of entries (used once to move entries from the phone)
    const raw = Array.isArray(body.entries) ? body.entries.slice(0, 500) : [body.entry];
    const rows = [];
    for (const e of raw as Record<string, unknown>[]) {
      if (!e || !KINDS.includes(String(e.kind))) continue;
      const amt = Math.round(Number(e.amt));
      if (!(amt > 0 && amt < 1e12)) continue;
      const cat = cleanText(e.cat, 60);
      if (!cat) continue;
      rows.push({ tg_user_id: uid, kind: e.kind, cat, amt, note: cleanText(e.note, 60), date: isDate(e.date) ? e.date : undefined });
    }
    if (!rows.length) return json({ error: "nothing_valid" }, 400);
    const { data, error } = await db.from("entries").insert(rows).select("id,kind,cat,amt,note,date,created_at");
    if (error) return json({ error: "db" }, 500);
    return json({ entries: data });
  }

  if (action === "delete") {
    const { error } = await db.from("entries").delete().eq("tg_user_id", uid).eq("id", String(body.id || ""));
    if (error) return json({ error: "db" }, 500);
    return json({ ok: true });
  }

  if (action === "update_amount") {
    const amt = Math.round(Number(body.amt));
    if (!(amt > 0 && amt < 1e12)) return json({ error: "amount" }, 400);
    const { error } = await db.from("entries").update({ amt }).eq("tg_user_id", uid).eq("id", String(body.id || ""));
    if (error) return json({ error: "db" }, 500);
    return json({ ok: true });
  }

  // ---------- Qarzlar (debts) ----------
  const DEBT_COLS = "id,dir,person,amt,note,due,paid,paid_at,created_at,old";

  if (action === "debts_list") {
    const { data, error } = await db.from("debts").select(DEBT_COLS)
      .eq("tg_user_id", uid).order("created_at", { ascending: false }).limit(1000);
    if (error) return json({ error: "db_debts" }, 500);
    return json({ debts: data });
  }

  if (action === "debts_add") {
    const d = (body.debt || {}) as Record<string, unknown>;
    const dir = String(d.dir);
    if (dir !== "lent" && dir !== "borrowed") return json({ error: "dir" }, 400);
    const amt = Math.round(Number(d.amt));
    if (!(amt > 0 && amt < 1e12)) return json({ error: "amount" }, 400);
    const person = cleanText(d.person, 40);
    if (!person) return json({ error: "person" }, 400);
    const row = { tg_user_id: uid, dir, person, amt, note: cleanText(d.note, 60), due: isDate(d.due) ? d.due : null, old: d.old === true };
    const { data, error } = await db.from("debts").insert(row).select(DEBT_COLS);
    if (error) return json({ error: "db_debts" }, 500);
    return json({ debts: data });
  }

  if (action === "debts_paid") {
    const paid = body.paid === true;
    const { data, error } = await db.from("debts").update({ paid, paid_at: paid ? new Date().toISOString() : null })
      .eq("tg_user_id", uid).eq("id", String(body.id || "")).select(DEBT_COLS);
    if (error) return json({ error: "db_debts" }, 500);
    return json({ debts: data });
  }

  if (action === "debts_delete") {
    const { error } = await db.from("debts").delete().eq("tg_user_id", uid).eq("id", String(body.id || ""));
    if (error) return json({ error: "db_debts" }, 500);
    return json({ ok: true });
  }

  // ---------- Eslatma (reminders) ----------
  const REM_COLS = "id,title,amt,due,repeat,done,created_at";

  if (action === "rem_list") {
    const { data, error } = await db.from("reminders").select(REM_COLS)
      .eq("tg_user_id", uid).order("due", { ascending: true }).limit(1000);
    if (error) return json({ error: "db_rem" }, 500);
    return json({ reminders: data });
  }

  if (action === "rem_add") {
    const r = (body.reminder || {}) as Record<string, unknown>;
    const title = cleanText(r.title, 60);
    if (!title) return json({ error: "title" }, 400);
    if (!isDate(r.due)) return json({ error: "due" }, 400);
    const amt = r.amt ? Math.round(Number(r.amt)) : null;
    if (amt !== null && !(amt > 0 && amt < 1e12)) return json({ error: "amount" }, 400);
    const repeat = r.repeat === "monthly" ? "monthly" : "once";
    const { data, error } = await db.from("reminders")
      .insert({ tg_user_id: uid, title, amt, due: r.due, repeat }).select(REM_COLS);
    if (error) return json({ error: "db_rem" }, 500);
    return json({ reminders: data });
  }

  if (action === "rem_done") {
    // one-time: mark done. monthly: move to the same day next month.
    const id = String(body.id || "");
    const cur = await db.from("reminders").select("repeat,due").eq("tg_user_id", uid).eq("id", id).maybeSingle();
    if (cur.error || !cur.data) return json({ error: "db_rem" }, 500);
    const change = cur.data.repeat === "monthly" ? { due: nextMonth(cur.data.due) } : { done: true };
    const { data, error } = await db.from("reminders").update(change).eq("tg_user_id", uid).eq("id", id).select(REM_COLS);
    if (error) return json({ error: "db_rem" }, 500);
    return json({ reminders: data });
  }

  if (action === "rem_delete") {
    const { error } = await db.from("reminders").delete().eq("tg_user_id", uid).eq("id", String(body.id || ""));
    if (error) return json({ error: "db_rem" }, 500);
    return json({ ok: true });
  }

  if (action === "rem_test") {
    const ok = await sendTelegram(uid, "✅ <b>Barakat</b>: eslatmalar ishlayapti! Har kuni soat 09:00 da shu yerga xabar keladi.");
    return ok ? json({ ok: true }) : json({ error: "tg_send" }, 502);
  }

  return json({ error: "unknown_action" }, 400);
});

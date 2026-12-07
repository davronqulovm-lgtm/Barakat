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

// Bot texts in each language (the person picks it in Sozlamalar)
type Lang = "uz" | "cyr" | "ru" | "en";
const LANGS: Lang[] = ["uz", "cyr", "ru", "en"];
const BOT: Record<Lang, Record<string, string>> = {
  uz: {
    open: "Barakat'ni ochish", head: "⏰ <b>Barakat eslatmasi</b>", today: "🔴 <b>Bugun</b>: ", tomorrow: "🟡 <b>Ertaga</b>: ",
    sum: " — {a} so'm", lent: "{p} sizga {a} so'm qaytarishi kerak", borrowed: "{p}ga {a} so'm qaytarishingiz kerak",
    test: "✅ <b>Barakat</b>: eslatmalar ishlayapti! Har kuni soat 09:00 da shu yerga xabar keladi.",
  },
  cyr: {
    open: "Баракатни очиш", head: "⏰ <b>Баракат эслатмаси</b>", today: "🔴 <b>Бугун</b>: ", tomorrow: "🟡 <b>Эртага</b>: ",
    sum: " — {a} сўм", lent: "{p} сизга {a} сўм қайтариши керак", borrowed: "{p}га {a} сўм қайтаришингиз керак",
    test: "✅ <b>Баракат</b>: эслатмалар ишлаяпти! Ҳар куни соат 09:00 да шу ерга хабар келади.",
  },
  ru: {
    open: "Открыть Barakat", head: "⏰ <b>Напоминание Barakat</b>", today: "🔴 <b>Сегодня</b>: ", tomorrow: "🟡 <b>Завтра</b>: ",
    sum: " — {a} сум", lent: "{p} должен вернуть вам {a} сум", borrowed: "Вы должны вернуть {p}: {a} сум",
    test: "✅ <b>Barakat</b>: напоминания работают! Каждый день в 09:00 сюда будут приходить сообщения.",
  },
  en: {
    open: "Open Barakat", head: "⏰ <b>Barakat reminder</b>", today: "🔴 <b>Today</b>: ", tomorrow: "🟡 <b>Tomorrow</b>: ",
    sum: " — {a} UZS", lent: "{p} owes you {a} UZS", borrowed: "You owe {p} {a} UZS",
    test: "✅ <b>Barakat</b>: reminders are working! Every day at 09:00 you'll get messages here.",
  },
};
const bt = (lang: Lang, key: string, v: Record<string, string> = {}) =>
  (BOT[lang] || BOT.uz)[key].replace(/\{([a-z])\}/g, (_, k) => v[k] ?? "");
const asLang = (x: unknown): Lang => (LANGS.includes(x as Lang) ? x as Lang : "uz");

// each person's saved language (Oʻzbekcha if none saved, or if the table isn't there yet)
async function langsOf(ids: number[]): Promise<Map<number, Lang>> {
  const m = new Map<number, Lang>();
  if (!ids.length) return m;
  const r = await db.from("user_settings").select("tg_user_id,lang").in("tg_user_id", ids);
  for (const row of r.data || []) m.set(Number(row.tg_user_id), asLang(row.lang));
  return m;
}

async function sendTelegram(chatId: number, text: string, lang: Lang = "uz"): Promise<boolean> {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) return false;
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId, text, parse_mode: "HTML",
      reply_markup: { inline_keyboard: [[{ text: bt(lang, "open"), web_app: { url: APP_URL } }]] },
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

  const ids = [...new Set([...(rem.data || []), ...(debt.data || [])].map((x) => Number(x.tg_user_id)))];
  const langs = await langsOf(ids);
  const L = (uid: number) => langs.get(uid) || "uz";

  const lines = new Map<number, string[]>();
  const add = (uid: number, due: string, text: string) => {
    if (!lines.has(uid)) lines.set(uid, []);
    lines.get(uid)!.push(bt(L(uid), due === today ? "today" : "tomorrow") + text);
  };
  for (const r of rem.data || []) {
    const uid = Number(r.tg_user_id);
    add(uid, r.due, esc(r.title) + (r.amt ? bt(L(uid), "sum", { a: fmt(r.amt) }) : ""));
  }
  for (const d of debt.data || []) {
    const uid = Number(d.tg_user_id);
    add(uid, d.due, bt(L(uid), d.dir === "lent" ? "lent" : "borrowed", { p: esc(d.person), a: fmt(d.amt) }));
  }

  let sent = 0;
  for (const [uid, list] of lines) {
    list.sort(); // 🔴 today before 🟡 tomorrow
    if (await sendTelegram(uid, bt(L(uid), "head") + "\n\n" + list.join("\n"), L(uid))) sent++;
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
    const f = await db.from("families").select("id", { head: true, count: "exact" }).limit(1);
    return json({ ok: true, token: !!Deno.env.get("TELEGRAM_BOT_TOKEN"), table: !t.error, debts: !d.error, reminders: !r.error, family: !f.error });
  }

  // Daily job (09:00 Tashkent): the bot messages each user about tomorrow's and today's reminders and debts.
  if (body.action === "cron") {
    const want = Deno.env.get("CRON_SECRET") || "";
    if (want.length < 16 || String(body.secret || "") !== want) return json({ error: "forbidden" }, 403);
    return json(await dailyMessages());
  }

  const uid = await telegramUser(String(body.initData || ""));
  if (!uid) return json({ error: "not_telegram" }, 401);

  const action = body.action;

  // The person's Telegram name (initData is already verified above)
  let tgName = "";
  try {
    const u = JSON.parse(new URLSearchParams(String(body.initData)).get("user") || "{}");
    tgName = [u.first_name, u.last_name].filter(Boolean).join(" ").trim().slice(0, 60);
  } catch { /* no name */ }

  // Private mode: only Telegram IDs listed in the ALLOWED_USERS secret may use the app
  // (comma-separated). Members of a family may use it too, and anyone may try to join with a code.
  // If the secret is empty, anyone may.
  const allowed = (Deno.env.get("ALLOWED_USERS") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const isOwner = !allowed.length || allowed.includes(String(uid));
  if (!isOwner && action !== "fam_join") {
    const m = await db.from("family_members").select("tg_user_id").eq("tg_user_id", uid).maybeSingle();
    if (!m.data) return json({ error: "private", id: uid }, 403);
  }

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

  // ---------- language for bot messages ----------
  if (action === "set_lang") {
    const r = await db.from("user_settings").upsert({ tg_user_id: uid, lang: asLang(body.lang), updated_at: new Date().toISOString() });
    if (r.error) return json({ error: "db_settings" }, 500);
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
    const lang = body.lang ? asLang(body.lang) : ((await langsOf([uid])).get(uid) || "uz");
    const ok = await sendTelegram(uid, bt(lang, "test"), lang);
    return ok ? json({ ok: true }) : json({ error: "tg_send" }, 502);
  }

  // ---------- Oila (family) ----------
  // Who am I in a family? head → my family; member → the family I joined.
  async function myFamily() {
    const head = await db.from("families").select("id,head_id,name,code").eq("head_id", uid).maybeSingle();
    if (head.data) return { role: "head", fam: head.data };
    const mem = await db.from("family_members").select("family_id").eq("tg_user_id", uid).maybeSingle();
    if (mem.data) {
      const f = await db.from("families").select("id,head_id,name,code").eq("id", mem.data.family_id).maybeSingle();
      if (f.data) return { role: "member", fam: f.data };
    }
    return { role: null, fam: null };
  }
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I
  const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");

  if (action === "fam_get") {
    const { role, fam } = await myFamily();
    if (!role) return json({ role: null, canCreate: isOwner });
    if (role === "member") {
      const head = await db.from("family_members").select("name").eq("tg_user_id", fam.head_id).maybeSingle();
      return json({ role, family: { name: fam.name }, headName: head.data?.name || "" });
    }
    const mem = await db.from("family_members").select("tg_user_id,name,joined_at").eq("family_id", fam.id).order("joined_at");
    if (mem.error) return json({ error: "db_fam" }, 500);
    return json({ role, family: { name: fam.name, code: fam.code }, members: mem.data });
  }

  if (action === "fam_create") {
    if (!isOwner) return json({ error: "fam_not_allowed" }, 403);
    const { role } = await myFamily();
    if (role) return json({ error: "fam_already" }, 400);
    const name = cleanText(body.name, 60) || (tgName ? tgName + " oilasi" : "Oila");
    for (let i = 0; i < 5; i++) {
      const ins = await db.from("families").insert({ head_id: uid, name, code: newCode() }).select("id").single();
      if (!ins.error) {
        // the head is listed as a member of their own family, so everyone has a name in one place
        await db.from("family_members").upsert({ tg_user_id: uid, family_id: ins.data.id, name: tgName });
        return json({ ok: true });
      }
    }
    return json({ error: "db_fam" }, 500);
  }

  if (action === "fam_join") {
    const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length < 6) return json({ error: "fam_code" }, 400);
    const { role } = await myFamily();
    if (role) return json({ error: "fam_already" }, 400);
    const f = await db.from("families").select("id").eq("code", code).maybeSingle();
    if (!f.data) return json({ error: "fam_code" }, 404);
    const ins = await db.from("family_members").insert({ tg_user_id: uid, family_id: f.data.id, name: tgName });
    if (ins.error) return json({ error: "db_fam" }, 500);
    return json({ ok: true });
  }

  if (action === "fam_leave") {
    // member: leave the family. head: delete the whole family (members are removed too).
    const { role, fam } = await myFamily();
    if (!role) return json({ ok: true });
    const r = role === "head"
      ? await db.from("families").delete().eq("id", fam.id).eq("head_id", uid)
      : await db.from("family_members").delete().eq("tg_user_id", uid);
    if (r.error) return json({ error: "db_fam" }, 500);
    return json({ ok: true });
  }

  if (action === "fam_remove" || action === "fam_newcode" || action === "fam_summary" || action === "fam_entries") {
    const { role, fam } = await myFamily();
    if (role !== "head") return json({ error: "fam_not_head" }, 403);

    if (action === "fam_newcode") {
      const code = newCode();
      const r = await db.from("families").update({ code }).eq("id", fam.id);
      if (r.error) return json({ error: "db_fam" }, 500);
      return json({ code });
    }

    const mem = await db.from("family_members").select("tg_user_id,name").eq("family_id", fam.id);
    if (mem.error) return json({ error: "db_fam" }, 500);
    const ids = (mem.data || []).map((m) => Number(m.tg_user_id));
    if (!ids.includes(uid)) ids.push(uid);

    if (action === "fam_remove") {
      const who = Number(body.member);
      if (!ids.includes(who) || who === uid) return json({ error: "fam_member" }, 400);
      const r = await db.from("family_members").delete().eq("tg_user_id", who).eq("family_id", fam.id);
      if (r.error) return json({ error: "db_fam" }, 500);
      return json({ ok: true });
    }

    const from = isDate(body.from) ? body.from : "1970-01-01";
    const to = isDate(body.to) ? body.to : "2999-01-01";

    if (action === "fam_entries") {
      const who = Number(body.member);
      if (!ids.includes(who)) return json({ error: "fam_member" }, 400);
      const { data, error } = await db.from("entries").select("id,kind,cat,amt,note,date,created_at")
        .eq("tg_user_id", who).gte("date", from).lt("date", to)
        .order("date", { ascending: false }).order("created_at", { ascending: false }).limit(300);
      if (error) return json({ error: "db" }, 500);
      return json({ entries: data });
    }

    // fam_summary: totals per person and spending by category, for the period
    const { data, error } = await db.from("entries").select("tg_user_id,kind,cat,amt")
      .in("tg_user_id", ids).gte("date", from).lt("date", to).limit(20000);
    if (error) return json({ error: "db" }, 500);
    const people = new Map<number, { id: number; inc: number; out: number; sav: number }>();
    ids.forEach((id) => people.set(id, { id, inc: 0, out: 0, sav: 0 }));
    const cats: Record<string, number> = {};
    for (const e of data || []) {
      const p = people.get(Number(e.tg_user_id));
      if (!p) continue;
      const a = Number(e.amt);
      if (e.kind === "income") p.inc += a;
      else if (e.kind === "expense") { p.out += a; cats[e.cat] = (cats[e.cat] || 0) + a; }
      else p.sav += a;
    }
    const names = new Map((mem.data || []).map((m) => [Number(m.tg_user_id), m.name]));
    const list = [...people.values()].map((p) => ({ ...p, name: names.get(p.id) || "", me: p.id === uid }));
    return json({ people: list, cats });
  }

  return json({ error: "unknown_action" }, 400);
});

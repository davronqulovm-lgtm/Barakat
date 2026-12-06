// Barakat "guard" (Supabase Edge Function named: api)
//
// Every request from the Mini App carries Telegram's signed "initData".
// We check that signature with the bot token (kept in Supabase Secrets),
// so we know exactly which Telegram user is asking. Then we read or write
// ONLY that user's entries and debts.
//
// Secret needed (Edge Functions → Secrets): TELEGRAM_BOT_TOKEN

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }

  // Self-check: tells the app what is set up, without revealing any secret.
  if (body.action === "health") {
    const t = await db.from("entries").select("id", { head: true, count: "exact" }).limit(1);
    const d = await db.from("debts").select("id", { head: true, count: "exact" }).limit(1);
    return json({ ok: true, token: !!Deno.env.get("TELEGRAM_BOT_TOKEN"), table: !t.error, debts: !d.error });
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
  const DEBT_COLS = "id,dir,person,amt,note,due,paid,paid_at,created_at";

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
    const row = { tg_user_id: uid, dir, person, amt, note: cleanText(d.note, 60), due: isDate(d.due) ? d.due : null };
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

  return json({ error: "unknown_action" }, 400);
});

// POST /api/demo-callback { bot, name, phone, email?, company?, topic?, slot?, consent, hp?, startedAt, transcript? } -> { ok }
// Callback requests from the client demo chatbots under /demo/*. No database: the request is mailed to the
// bot's recipient (cfg.callback.to, during development irena@aiden.ae) via Resend.
import { DEMO_BOTS } from "../lib/demo-bots.js";
import { rateLimited } from "../lib/guard.js";
import { EMAIL } from "../lib/lead.js";
import { cors } from "./demo-chat.js";

export const MIN_FILL_MS = 1500;
export const PHONE = /^\+?[0-9][0-9 ()/.-]{5,24}$/;
const SLOTS = { egal: "egal", vormittags: "vormittags", nachmittags: "nachmittags" };
const clip = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n) : "");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function validateCallback(b, now = Date.now()) {
  if (!b || typeof b !== "object") return { ok: false, reason: "body" };
  if (b.hp) return { ok: false, reason: "bot" };
  if (!Number.isFinite(b.startedAt) || now - b.startedAt < MIN_FILL_MS) return { ok: false, reason: "bot" };
  const cfg = DEMO_BOTS[b.bot];
  if (!cfg || !cfg.callback) return { ok: false, reason: "bot-unknown" };
  const c = {
    name: clip(b.name, 80), phone: clip(b.phone, 30), email: clip(b.email, 120), company: clip(b.company, 120),
    topic: clip(b.topic, 600), slot: SLOTS[b.slot] || "egal",
  };
  if (c.name.length < 2) return { ok: false, reason: "name" };
  if (!PHONE.test(c.phone) || (c.phone.match(/\d/g) || []).length < 6) return { ok: false, reason: "phone" };
  if (c.email && !EMAIL.test(c.email)) return { ok: false, reason: "email" };
  if (b.consent !== true) return { ok: false, reason: "consent" };
  const transcript = (Array.isArray(b.transcript) ? b.transcript : [])
    .filter((m) => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
    .slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
  return { ok: true, cfg, callback: c, transcript };
}

export function renderCallbackMail(cfg, c, transcript, now = new Date()) {
  const when = now.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" });
  const row = (k, v) => (v ? `<tr><td style="padding:3px 14px 3px 0;color:#666;vertical-align:top">${k}</td><td style="padding:3px 0">${v}</td></tr>` : "");
  const tel = c.phone.replace(/[^\d+]/g, "");
  const chat = transcript.map((m) => `<p style="margin:0 0 8px"><b style="color:${m.role === "user" ? "#000050" : "#888"}">${m.role === "user" ? "Besucher" : "Bot"}:</b> ${esc(m.content).replace(/\n/g, "<br>")}</p>`).join("");
  const subject = `${cfg.callback.subject || "Rückrufwunsch"}: ${c.name}${c.company ? ` (${c.company})` : ""}`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#222;max-width:640px">`
    + `<h2 style="margin:0 0 6px;font-size:19px">${esc(cfg.callback.subject || "Rückrufwunsch")}</h2>`
    + `<p style="margin:0 0 16px;color:#666;font-size:13px">Eingegangen am ${esc(when)} über ${esc(cfg.callback.source || "den Chat")}</p>`
    + `<table style="font-size:15px;margin:0 0 18px"><tbody>`
    + row("Name", `<strong>${esc(c.name)}</strong>`) + row("Firma", esc(c.company))
    + row("Telefon", `<a href="tel:${esc(tel)}">${esc(c.phone)}</a>`)
    + row("E-Mail", c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : "")
    + row("Erreichbar", esc(c.slot)) + row("Anliegen", esc(c.topic).replace(/\n/g, "<br>"))
    + `</tbody></table>`
    + (chat ? `<h3 style="font-size:15px;margin:0 0 8px">Chatverlauf (Auszug)</h3><div style="font-size:14px;background:#f5f6fa;padding:12px 14px;border-radius:6px">${chat}</div>` : "")
    + `<p style="margin:16px 0 0;color:#888;font-size:12px">Der Besucher hat der Verarbeitung seiner Angaben für den Rückruf zugestimmt.</p></div>`;
  return { subject, html };
}

export async function sendCallback(cfg, c, transcript, fetchImpl = fetch) {
  const { subject, html } = renderCallbackMail(cfg, c, transcript);
  if (!process.env.RESEND_API_KEY) { console.log("CALLBACK (no RESEND_API_KEY)", subject); return false; }
  const r = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: cfg.callback.from || process.env.LEAD_FROM || "AIDEN Demo <info@aiden.ae>",
      to: cfg.callback.to, ...(c.email ? { reply_to: c.email } : {}), subject, html }),
  });
  if (!r.ok) console.error("RESEND callback mail failed", r.status);
  return r.ok;
}

export default async function handler(req, res) {
  cors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  res.setHeader("cache-control", "no-store");
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0] || "anon";
  if (rateLimited("callback:" + ip, Date.now(), 5)) return res.status(429).json({ ok: false, reason: "rate" });
  let body = req.body || {};
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const v = validateCallback(body);
  if (!v.ok) {
    console.warn("CALLBACK rejected", v.reason);
    // bots get a quiet "ok" so they learn nothing; people get the field that needs fixing
    return v.reason === "bot" ? res.status(200).json({ ok: true }) : res.status(400).json({ ok: false, reason: v.reason });
  }
  let sent = false;
  try { sent = await sendCallback(v.cfg, v.callback, v.transcript); } catch (e) { console.error("callback send failed", e?.message); }
  res.status(sent ? 200 : 502).json({ ok: sent });
}

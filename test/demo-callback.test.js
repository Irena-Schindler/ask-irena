import { test } from "node:test";
import assert from "node:assert/strict";
import handler, { validateCallback, renderCallbackMail, sendCallback } from "../api/demo-callback.js";

const good = (over = {}) => ({ bot: "rickert", name: "Max Maler", company: "Maler GmbH", phone: "+49 2871 12345", email: "max@example.com",
  topic: "Angebot <b>PU-Lack</b> 5030", slot: "vormittags", consent: true, startedAt: Date.now() - 5000,
  transcript: [{ role: "user", content: "Ich brauche ein Angebot" }, { role: "assistant", content: "Gern! [[callback]]" }, { role: "system", content: "x" }], ...over });

test("valid request passes, transcript is cleaned", () => {
  const v = validateCallback(good());
  assert.equal(v.ok, true);
  assert.equal(v.callback.slot, "vormittags");
  assert.equal(v.transcript.length, 2);
});

test("rejects missing fields, bad phone, no consent, unknown bot and bots", () => {
  assert.equal(validateCallback(good({ name: "" })).reason, "name");
  assert.equal(validateCallback(good({ phone: "abc" })).reason, "phone");
  assert.equal(validateCallback(good({ phone: "12" })).reason, "phone");
  assert.equal(validateCallback(good({ email: "nope" })).reason, "email");
  assert.equal(validateCallback(good({ consent: false })).reason, "consent");
  assert.equal(validateCallback(good({ bot: "tyme" })).reason, "bot-unknown");
  assert.equal(validateCallback(good({ hp: "x" })).reason, "bot");
  assert.equal(validateCallback(good({ startedAt: Date.now() })).reason, "bot");
  assert.equal(validateCallback(good({ slot: "nachts" })).callback.slot, "egal");
});

test("mail escapes visitor input and goes to the configured recipient", async () => {
  const v = validateCallback(good());
  const { subject, html } = renderCallbackMail(v.cfg, v.callback, v.transcript);
  assert.match(subject, /Max Maler \(Maler GmbH\)/);
  assert.ok(!html.includes("<b>PU-Lack</b>"));
  assert.match(html, /tel:\+49287112345/);
  process.env.RESEND_API_KEY = "test";
  let sent;
  const ok = await sendCallback(v.cfg, v.callback, v.transcript, async (url, init) => { sent = JSON.parse(init.body); return { ok: true }; });
  assert.equal(ok, true);
  assert.deepEqual(sent.to, ["irena@aiden.ae"]);
  assert.equal(sent.reply_to, "max@example.com");
  delete process.env.RESEND_API_KEY;
});

test("handler answers CORS preflight for aiden.ae and refuses GET", async () => {
  const res = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.c = c; return this; }, end() { return this; }, json(b) { this.b = b; return this; } };
  await handler({ method: "OPTIONS", headers: { origin: "https://www.aiden.ae" } }, res);
  assert.equal(res.c, 204);
  assert.equal(res.h["access-control-allow-origin"], "https://www.aiden.ae");
  await handler({ method: "GET", headers: {} }, res);
  assert.equal(res.c, 405);
});

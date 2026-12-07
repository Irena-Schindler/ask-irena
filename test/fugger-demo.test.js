import { test } from "node:test";
import assert from "node:assert/strict";
import { demoAnswer, knowledgeFor } from "../api/demo-chat.js";
import { DEMO_BOTS } from "../lib/demo-bots.js";
import { CHUNKS } from "../lib/wissen-fugger.js";

const fakeApi = (text, seen = {}) => async (url, init) => {
  Object.assign(seen, JSON.parse(init.body));
  return { ok: true, json: async () => ({ content: [{ type: "text", text }], stop_reason: "end_turn" }) };
};

test("fugger bot knows house rules, fees and cancellation terms", () => {
  const s = DEMO_BOTS.fugger.system;
  assert.match(s, /Endreinigung 120 €/);
  assert.match(s, /Kaution 500 €/);
  assert.match(s, /Mindestalter des Hauptbuchers 30 Jahre/);
  assert.match(s, /42 bis 28 Tage vor Anreise 40 %/);
  assert.match(s, /\+49 8266 8600 0/);
});

test("fugger bot explains it is a demo and describes the booking process instead of promising dates", () => {
  const s = DEMO_BOTS.fugger.system;
  assert.match(s, /DEMO-Assistent/);
  assert.match(s, /noch nicht mit dem Buchungskalender verbunden/);
  assert.match(s, /mit einem Klick frei/);
  assert.match(s, /Sage nie zu, dass ein Termin frei oder gebucht ist/);
  assert.match(s, /FÄHIGKEITEN/);
});

test("fugger callback goes to Irena during the demo and the prompt uses the form", () => {
  assert.deepEqual(DEMO_BOTS.fugger.callback.to, ["irena@aiden.ae"]);
  assert.match(DEMO_BOTS.fugger.system, /\[\[callback\]\]/);
  assert.match(DEMO_BOTS.fugger.system, /NICHT selbst im Chat/);
});

test("fugger knowledge comes from landhausurlaub-in-bayern.de and is found per question", () => {
  assert.ok(CHUNKS.length >= 5);
  assert.ok(CHUNKS.every((c) => c.url.startsWith("https://landhausurlaub-in-bayern.de/")));
  assert.ok(!CHUNKS.some((c) => /impressum|calendar/.test(c.url)));
  assert.match(knowledgeFor(DEMO_BOTS.fugger, "Stornierung Rückerstattung"), /hausregeln/);
  assert.match(knowledgeFor(DEMO_BOTS.fugger, "Wie weit ist der Flughafen Memmingen?"), /Memmingen/);
});

test("fugger answers via the model with the website excerpts as extra block", async () => {
  process.env.ANTHROPIC_API_KEY = "test";
  const seen = {};
  const r = await demoAnswer("fugger", "Wann ist Check-in?", [], fakeApi("Anreise ist von 15 bis 22 Uhr.", seen));
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal(r.mode, "llm");
  assert.equal(seen.system[0].text, DEMO_BOTS.fugger.system);
  assert.match(seen.system[1].text, /AUSZÜGE/);
});

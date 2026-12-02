// Fragenkatalog für Farben RICKERT (AIDEN, 9.11.2026): jede Frage muss ihre Kernfakten im Prompt
// oder in den zur Frage mitgeschickten Auszügen (Website/PDF-Suche) finden. Prüft die Wissensgrundlage, nicht das Modell.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEMO_BOTS } from "../lib/demo-bots.js";
import { knowledgeFor } from "../api/demo-chat.js";

export const KATALOG = [
  ["Wann haben Sie geöffnet?", ["7:00", "16:30", "15:15"]],
  ["Wo finde ich Sie?", ["Robert-Bosch-Str", "46397 Bocholt"]],
  ["Wie erreiche ich Sie telefonisch, per Fax oder E-Mail?", ["2508-0", "2508-22", "info@rickert-bocholt.de"]],
  ["Was macht Farben Rickert genau?", ["Entwicklung, Fertigung und Qualitätskontrolle", "1923"]],
  ["Welche Bereiche gibt es bei Ihnen?", ["CD-Color", "SIKKENS", "Malerzubehör"]],
  ["Sind Sie zertifiziert?", ["9001", "2027"]],
  ["Liefern Sie auch ins Ausland?", ["international", "Shanghai"]],
  ["Wer ist für meine Bestellung oder Anfrage zuständig?", ["Vertriebsinnendienst", "Wellkamp", "Perkovic"]],
  ["Ich hätte gern einen Termin mit dem Außendienst.", ["Schalthoff", "van Beek"]],
  ["Ich möchte die Geschäftsleitung sprechen.", ["Schneiders", "Bömken"]],
  ["Haben Sie offene Stellen? Bilden Sie aus?", ["Initiativ", "schneiders@rickert-bocholt.de"]],
  ["Ich möchte Vertriebspartner für Dachbeschichtungen werden.", ["Vertriebspartner", "Osteuropa"]],
  ["Was bieten Sie im Bereich Industrielacke an?", ["Primer", "Zwischenbeschichtung", "Klarlack", "Verdünnung"]],
  ["Haben Sie eine Zinkstaubgrundierung?", ["2098", "2058"]],
  ["Welche Zinkphosphatgrundierungen gibt es?", ["3012", "3022", "3032", "3052", "3152", "3252", "1042"]],
  ["Ich brauche einen Lack ohne extra Grundierung.", ["6044", "5054"]],
  ["Haben Sie etwas für hohe Temperaturen?", ["9084"]],
  ["Gibt es einen Lack mit Struktur oder Eisenglimmer?", ["5045", "6045", "5023", "4053", "5053", "5043", "5243"]],
  ["Haben Sie einen chemikalienbeständigen Lack?", ["5040", "5240", "6240"]],
  ["Haben Sie Klarlack in seidenmatt?", ["7041", "7032", "7042"]],
  ["Welche Verdünnung brauche ich?", ["0040", "0041", "0050", "0020", "0090", "0096"]],
  ["Haben Sie eine Schimmelschutzfarbe?", ["3025"]],
  ["Ich suche eine Fassadenfarbe, die lange sauber bleibt.", ["4075", "4025", "4040", "4071", "4082"]],
  ["Haben Sie eine Farbe für Beton?", ["4095"]],
  ["Gibt es eine abwaschbare Innenfarbe?", ["3029", "3026"]],
  ["Haben Sie emissionsarme Farben?", ["3028", "ELF"]],
  ["Welche Latexfarben gibt es?", ["3010", "3013", "3034", "3035", "3033", "3043"]],
  ["Führen Sie auch Putze und Spachtel?", ["7012", "7017", "7025", "7055", "6030"]],
  ["Welche Grundierung nehme ich für saugende Untergründe?", ["5020", "5030", "5019"]],
  ["Haben Sie Tapetenkleber oder Bodensiegel?", ["6091", "6092", "8066"]],
  ["Wie ist Ihr Dachbeschichtungs-Programm aufgebaut?", ["Grünbelag", "Imprägnierung"]],
  ["Wie bekomme ich Moos und Grünbelag vom Dach?", ["9051"]],
  ["Welche Dachfarben haben Sie?", ["8050", "8049", "8051", "8053", "8055", "8040"]],
  ["Welche Farbtöne gibt es für Dachfarben?", ["Farbtonkarte", "Farbtonfächer"]],
  ["In welchem Gebinde gibt es die Dachfarben?", ["25"]],
  ["Ich muss ein Metalldach sanieren.", ["5510", "3152", "5030"]],
  ["Haben Sie etwas für die Dachrinne?", ["9034"]],
  ["Kann ich auch bei Kälte streichen?", ["5013"]],
  ["Kann ich die Dachfarbe unter eigenem Namen verkaufen?", ["Eigenmarke", "Verkaufsflyer", "Roll-Up"]],
  ["Mischen Sie Farbtöne nach Wunsch?", ["2,5 kg", "Mischmaschinen"]],
  ["Liefern Sie auch?", ["Fahrzeugflotte", "Wunschtermin"]],
  ["Nehmen Sie leere Gebinde zurück?", ["Zentek", "kostenfrei"]],
  ["Wo finde ich Unterlagen zu Ihren Produkten?", ["Download-Center"]],
  ["Führen Sie auch Sikkens oder Malerwerkzeug?", ["SIKKENS", "CD-Color", "Werkzeug"]],
];

const norm = (s) => s.toLowerCase().replace(/\s+/g, " ");

export function missingFacts(question, facts) {
  const cfg = DEMO_BOTS.rickert;
  const hay = norm(cfg.system + "\n" + knowledgeFor(cfg, question));
  return facts.filter((f) => !hay.includes(norm(f)));
}

test("Fragenkatalog: alle 44 Fragen finden ihre Kernfakten", () => {
  assert.equal(KATALOG.length, 44);
  const gaps = KATALOG.map(([q, f]) => [q, missingFacts(q, f)]).filter(([, m]) => m.length);
  assert.deepEqual(gaps, []);
});

test("Fragenkatalog Teil 7: offene Themen sind im Prompt geregelt, statt erfunden zu werden", () => {
  const s = DEMO_BOTS.rickert.system;
  for (const t of ["PREISE UND KONDITIONEN", "GEBINDEGRÖSSEN", "LIEFERZEITEN UND LIEFERGEBIET", "ABHOLUNG IN BOCHOLT",
    "TECHNISCHE MERKBLÄTTER UND SICHERHEITSDATENBLÄTTER", "MINDESTMENGEN UND SONDERFARBTÖNE", "DACH-SYSTEMAUFBAU"]) assert.ok(s.includes(t), t);
  assert.match(s, /rate keine Zuständigkeit/);          // Zuständigkeiten im Innendienst
  assert.match(s, /BESTELLUNGEN UND ANFRAGEN IM CHAT/); // Bestellaufnahme aus dem Fragebogen
});

test("Gebindegrößen kommen für Einzelprodukte aus den Produktseiten", () => {
  assert.deepEqual(missingFacts("Welche Gebindegrößen gibt es für die AK-Metallbeschichtung 5000?", ["12-kg", "32-kg"]), []);
});

test("Fachbegriffe: 'Verbrauch' findet die Ergiebigkeit im Technischen Merkblatt", () => {
  assert.deepEqual(missingFacts("Wie hoch ist der Verbrauch von Ribo-Clean 3029?", ["150 ml/m"]), []);
  assert.match(DEMO_BOTS.rickert.system, /Erwähne die Auszüge gegenüber dem Besucher nie/);
});

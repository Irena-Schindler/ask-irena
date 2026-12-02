// Keyword search (BM25) over a demo bot's knowledge chunks: website pages and PDFs (technical data sheets,
// safety data sheets, download center). The hits go into the prompt as extra context for one answer, so the
// long cached system prompt stays the same and only the relevant excerpts are sent per question.

const STOP = new Set(("der die das und oder ein eine einer eines einem einen ist sind wird werden mit für fuer von vom zu zum zur auf "
  + "in im an am bei aus als auch nicht nur noch wie was welche welcher welches wann wo kann können koennen ich sie es wir ihr "
  + "mein meine ihre ihr dem den des so um über ueber bis nach vor durch gibt habe haben hat soll sollte muss bitte danke the and "
  + "of for to is a an with on").split(" "));

export function tokens(text) {
  return String(text).toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/).filter((t) => t && (t.length > 2 || /\d/.test(t)) && !STOP.has(t))
    .map((t) => (/\d/.test(t) ? t : t.replace(/(en|er|es|e|n|s)$/, "")));
}

export function buildIndex(chunks) {
  const docs = chunks.map((c) => { const tf = new Map(); for (const t of tokens(`${c.title} ${c.title} ${c.text}`)) tf.set(t, (tf.get(t) || 0) + 1); return tf; });
  const df = new Map();
  for (const tf of docs) for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const len = docs.map((tf) => [...tf.values()].reduce((a, b) => a + b, 0));
  const avg = len.reduce((a, b) => a + b, 0) / Math.max(1, len.length);
  return { chunks, docs, df, len, avg, n: docs.length };
}

// Visitors and data sheets use different words for the same value ("Verbrauch" vs. "Ergiebigkeit").
const SYNONYMS = [
  ["verbrauch", "ergiebigkeit", "ergiebig", "reichweit"],
  ["trockenzeit", "trocknung", "trock", "ueberstreichbar", "ueberarbeitbar", "durchgehaerte"],
  ["mischungsverhaeltni", "mischung", "haerter", "komponent"],
  ["verdue", "verduennung", "verdu"],
  ["gebind", "gebindegroess", "hobbock", "eimer", "can"],
  ["temperatur", "verarbeitungstemperatur", "kaelt"],
  ["lagerung", "lagerfaehigkeit", "haltbarkeit"],
];
export function expand(qt) {
  const out = new Set(qt);
  for (const t of qt) for (const g of SYNONYMS) if (g.some((w) => t.startsWith(w) || w.startsWith(t))) g.forEach((w) => out.add(w));
  return [...out];
}

export function search(index, query, { k = 6, maxChars = 9000 } = {}) {
  const q = expand([...new Set(tokens(query))]).filter((t) => index.df.has(t));
  if (!q.length || !index.n) return [];
  const k1 = 1.4, b = 0.75;
  const scored = index.docs.map((tf, i) => {
    let s = 0;
    for (const t of q) {
      const f = tf.get(t); if (!f) continue;
      const idf = Math.log(1 + (index.n - index.df.get(t) + 0.5) / (index.df.get(t) + 0.5));
      // product numbers (e.g. 3052) identify a data sheet: weigh them up
      s += idf * (/\d{3,}/.test(t) ? 2.5 : 1) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * index.len[i] / index.avg));
    }
    // data sheets hold the technical values: prefer them over marketing pages with the same words
    const kind = index.chunks[i].kind;
    return [s * (kind === "tm" || kind === "sdb" ? 1.3 : 1), i];
  }).filter(([s]) => s > 0).sort((a, b2) => b2[0] - a[0]);
  const out = []; let used = 0;
  for (const [, i] of scored) {
    const c = index.chunks[i];
    if (used + c.text.length > maxChars) continue;
    out.push(c); used += c.text.length;
    if (out.length >= k) break;
  }
  return out;
}

export function contextBlock(hits) {
  if (!hits.length) return "";
  return "=== AUSZÜGE AUS WEBSITE UND DOWNLOADS (nur für diese Frage; nutze sie, wenn sie passen, und nenne bei Werten die Quelle, z. B. 'laut Technischem Merkblatt') ===\n"
    + hits.map((h) => `--- ${h.title} (${h.url}) ---\n${h.text}`).join("\n\n");
}

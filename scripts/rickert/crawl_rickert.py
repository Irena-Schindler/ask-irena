"""Crawl rickert-bocholt.de and rickert.vyn-dev.de: page text + all linked PDFs (text extracted).
Usage: python -I crawl_rickert.py <outdir>"""
import json, re, sys, time, hashlib, pathlib
from urllib.parse import urljoin, urlparse, urldefrag
import requests
from bs4 import BeautifulSoup
import fitz

OUT = pathlib.Path(sys.argv[1]); (OUT / "pdf").mkdir(parents=True, exist_ok=True)
SEEDS = ["https://rickert-bocholt.de/", "https://rickert.vyn-dev.de/"]
HOSTS = {"rickert-bocholt.de", "www.rickert-bocholt.de", "rickert.vyn-dev.de"}
SKIP = re.compile(r"/(wp-json|wp-admin|feed|comments|xmlrpc|wp-login|tag/|author/|page/\d)|\?(s|replytocom|share)=|\.(png|jpe?g|gif|svg|webp|css|js|woff2?|zip|mp4|ico)$", re.I)
S = requests.Session(); S.headers["User-Agent"] = "Mozilla/5.0 (compatible; AIDEN-Wissensaufbau)"

def norm(u):
    u = urldefrag(u)[0]
    p = urlparse(u)
    host = p.netloc.lower().replace("www.rickert-bocholt.de", "rickert-bocholt.de")
    return f"https://{host}{p.path or '/'}" + (f"?{p.query}" if p.query else "")

queue, seen, pages, pdfs = [norm(s) for s in SEEDS], set(), [], {}
while queue and len(seen) < 900:
    u = queue.pop(0)
    if u in seen: continue
    seen.add(u)
    try: r = S.get(u, timeout=25)
    except Exception as e: print("ERR", u, e); continue
    ct = r.headers.get("content-type", "")
    if r.status_code != 200 or "html" not in ct: continue
    soup = BeautifulSoup(r.text, "html.parser")
    for a in soup.find_all("a", href=True):
        h = urljoin(u, a["href"].strip())
        p = urlparse(h)
        if p.netloc.lower() not in HOSTS: continue
        if p.path.lower().endswith(".pdf"):
            pdfs.setdefault(norm(h), {"label": a.get_text(" ", strip=True), "found_on": u})
        elif not SKIP.search(h):
            n = norm(h)
            if n not in seen: queue.append(n)
    for t in soup(["script", "style", "noscript", "svg", "header", "footer", "nav", "form"]): t.decompose()
    title = (soup.title.get_text(strip=True) if soup.title else "")
    main = soup.find("main") or soup.find(id="content") or soup.body or soup
    text = re.sub(r"\n\s*\n+", "\n", main.get_text("\n", strip=True))
    pages.append({"url": u, "title": title, "text": text})
    print(f"{len(seen):4d} page {u} ({len(text)} chars)", flush=True)
    time.sleep(0.25)

for i, (u, meta) in enumerate(sorted(pdfs.items())):
    f = OUT / "pdf" / (hashlib.md5(u.encode()).hexdigest()[:10] + ".pdf")
    try:
        if not f.exists():
            r = S.get(u, timeout=60)
            if r.status_code != 200: meta["error"] = r.status_code; continue
            f.write_bytes(r.content); time.sleep(0.25)
        doc = fitz.open(f)
        meta.update(file=f.name, pages=doc.page_count, text="\n".join(p.get_text() for p in doc))
        print(f"pdf {i+1}/{len(pdfs)} {u} {doc.page_count}p {len(meta['text'])} chars", flush=True)
    except Exception as e:
        meta["error"] = str(e); print("PDFERR", u, e)

(OUT / "pages.json").write_text(json.dumps(pages, ensure_ascii=False, indent=1), encoding="utf-8")
(OUT / "pdfs.json").write_text(json.dumps(pdfs, ensure_ascii=False, indent=1), encoding="utf-8")
print("DONE pages", len(pages), "pdfs", len(pdfs))

"""Crawl landhausurlaub-in-bayern.de (holiday rental of the Fugger family, Kirchheim in Schwaben): page text of all
pages on the host. Only the holiday rental, no castle/event pages. Usage: python -I crawl_fugger.py <outdir>"""
import json, re, sys, time, pathlib
from urllib.parse import urljoin, urlparse, urldefrag
import requests
from bs4 import BeautifulSoup

OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
SEEDS = ["https://landhausurlaub-in-bayern.de/"]
HOSTS = {"landhausurlaub-in-bayern.de", "www.landhausurlaub-in-bayern.de"}
SKIP = re.compile(r"/(wp-json|wp-admin|feed|comments|xmlrpc|wp-login|tag/|author/|page/\d|cart|checkout|my-account)|\?(s|replytocom|share|add-to-cart)=|\.(png|jpe?g|gif|svg|webp|css|js|woff2?|zip|mp4|ico|pdf)$", re.I)
S = requests.Session(); S.headers["User-Agent"] = "Mozilla/5.0 (compatible; AIDEN-Wissensaufbau)"

def norm(u):
    u = urldefrag(u)[0]
    p = urlparse(u)
    host = p.netloc.lower().replace("www.", "")
    path = p.path or "/"
    if not path.endswith("/") and "." not in path.rsplit("/", 1)[-1]: path += "/"
    return f"https://{host}{path}" + (f"?{p.query}" if p.query else "")

queue, seen, pages = [norm(s) for s in SEEDS], set(), []
while queue and len(seen) < 200:
    u = queue.pop(0)
    if u in seen: continue
    seen.add(u)
    try: r = S.get(u, timeout=25)
    except Exception as e: print("ERR", u, e); continue
    if r.status_code != 200 or "html" not in r.headers.get("content-type", ""): continue
    soup = BeautifulSoup(r.text, "html.parser")
    for a in soup.find_all("a", href=True):
        h = urljoin(u, a["href"].strip())
        if urlparse(h).netloc.lower() not in HOSTS or SKIP.search(h): continue
        n = norm(h)
        if n not in seen: queue.append(n)
    for t in soup(["script", "style", "noscript", "svg", "header", "footer", "nav", "form"]): t.decompose()
    title = soup.title.get_text(strip=True) if soup.title else ""
    main = soup.find("main") or soup.find(id="content") or soup.body or soup
    text = re.sub(r"\n\s*\n+", "\n", main.get_text("\n", strip=True))
    pages.append({"url": u, "title": title, "text": text})
    print(f"{len(seen):4d} page {u} ({len(text)} chars)", flush=True)
    time.sleep(0.3)

(OUT / "pages.json").write_text(json.dumps(pages, ensure_ascii=False, indent=1), encoding="utf-8")
print("DONE pages", len(pages))

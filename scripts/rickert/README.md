# Wissen für den RICKERT Produktberater neu einlesen

Liest rickert-bocholt.de (DE + EN), rickert.vyn-dev.de, alle dort verlinkten PDFs und optional einen Ordner
mit PDFs von Rickert (z. B. Technische Merkblätter) ein und erzeugt daraus `lib/wissen-rickert.js`
(Abschnitte für die Suche in `lib/demo-search.js`).

    pip install requests beautifulsoup4 pymupdf
    python -P scripts/rickert/crawl_rickert.py %TEMP%/rkdata      # ca. 20 Min., rund 400 Seiten
    python -P scripts/rickert/build_wissen.py %TEMP%/rkdata lib/wissen-rickert.js "<OneDrive>/Desktop/AIDEN AIO/Kunden/Rickert/WB"
    npm test

Der WB-Ordner wird mit Unterordnern gelesen. Dateinamen mit „Merkblatt“, „TM“ oder „technisch“ gelten als Technisches
Merkblatt, mit „Sicherheit“, „SDB“ oder „MSDS“ als Sicherheitsdatenblatt. PDFs, die schon von der Website kommen, werden nicht doppelt aufgenommen.

# Wissen für die Fugger-Demo (Landhaus Schloss Kirchheim) neu einlesen

Liest die Ferienvermietung landhausurlaub-in-bayern.de ein (nur das Landhaus, keine Schloss- oder Veranstaltungsseiten)
und erzeugt daraus `lib/wissen-fugger.js` (Abschnitte für die Suche in `lib/demo-search.js`).
Impressum, Datenschutz und der Belegungskalender werden übersprungen.

    pip install requests beautifulsoup4
    python -P scripts/fugger/crawl_fugger.py %TEMP%/fgdata      # wenige Sekunden, rund 7 Seiten
    python -P scripts/fugger/build_wissen.py %TEMP%/fgdata lib/wissen-fugger.js
    npm test

Die geprüften Kernangaben (Ausstattung, Hausregeln, Nebenkosten, Storno, Anreise) stehen zusätzlich im Prompt `fugger`
in `lib/demo-bots.js`. Ändert sich die Website, beides abgleichen. Zeigt die Website „Wartungsmodus“ (HTTP 503), später erneut starten.

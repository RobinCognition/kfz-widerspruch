# Werkstatt-Check kostenlos online ausprobieren

**Ziel:** Eine eigene Internetadresse, die du öffnen und teilen kannst. Du musst nichts programmieren. Rechne mit ungefähr 15 Minuten. Wenn du minderjährig bist, mach das mit einem Elternteil oder einer anderen erziehungsberechtigten Person: Sie richtet die Konten ein und stimmt den Bedingungen zu.

**Vorbereitung:** Du brauchst die Datei `kfz-widerspruch.zip` und einen Computer mit Internet. Im kostenlosen Render-Tarif entstehen für diese Demo keine laufenden App- oder API-Kosten, solange du nur **Free** nutzt. Der Tarif hat Limits und ist für Demos und Tests gedacht, nicht für garantierte Verfügbarkeit im Kundenbetrieb.

## 1. ZIP öffnen

1. Speichere `kfz-widerspruch.zip` im Ordner **Downloads**.
2. Windows: Rechtsklick auf die ZIP-Datei → **Alle extrahieren** → **Extrahieren**. Mac: Doppelklick auf die ZIP-Datei.
3. Öffne den entpackten Ordner. Siehst du `package.json`, `server.js`, `render.yaml` und die Ordner `lib`, `public` und `test`? Dann bist du richtig.

## 2. Dateien auf GitHub hochladen

1. Öffne [github.com](https://github.com/) und melde dich an.
2. Öffne [github.com/new](https://github.com/new).
3. Gib bei **Repository name** `kfz-widerspruch` ein.
4. Wähle **Private**. Aktiviere **Add a README file** nicht.
5. Klicke auf **Create repository**.
6. Klicke in deinem leeren Repository auf **uploading an existing file**. Falls das Repository schon Dateien enthält: **Code** → **Add file** → **Upload files**.
7. Markiere den **Inhalt** des entpackten Ordners im Dateimanager und ziehe ihn auf GitHub in die Upload-Fläche. Ziehe nicht die ZIP-Datei und nicht den äußeren Ordner hinein. Unterordner wie `lib`, `public` und `test` bleiben zusammen.
8. Klicke unten auf **Commit changes**. Bestätige das Fenster, falls GitHub noch einmal fragt.
9. Prüfe in der GitHub-Dateiliste: `render.yaml`, `package.json`, `package-lock.json` und `server.js` müssen sofort sichtbar sein. Lade niemals echte Prüfberichte hier hoch.

## 3. Bei Render starten

1. Öffne das [Render-Dashboard](https://dashboard.render.com/).
2. Melde dich mit GitHub an.
3. Klicke rechts oben auf **+ New** → **Blueprint**.
4. Suche dein Repository `kfz-widerspruch` und klicke auf **Connect**. Wenn es fehlt: Verbinde GitHub in Render, erlaube der Render-GitHub-App den Zugriff auf **dieses** Repository, und suche erneut.
5. Gib als **Blueprint Name** `kfz-widerspruch` ein. Lass den vorgeschlagenen Hauptbranch (`main`) und den Pfad `render.yaml` stehen, falls Render danach fragt.
6. Prüfe, dass nur ein **Free Web Service** eingerichtet wird. Wenn ein Preis, ein kostenpflichtiger Tarif oder eine Zahlungsbestätigung erscheint: **Nicht bestätigen**.
7. Klicke auf **Deploy Blueprint** (je nach Oberfläche **Apply**).
8. Öffne den Dienst **kfz-widerspruch** und warte auf **Live**. Klicke auf die Adresse, die auf `.onrender.com` endet.

## 4. Prüfen und teilen

1. Klicke **Haftpflicht · ControlExpert**. Im Ergebnis müssen **1.276,00 € netto** stehen.
2. Klicke **Kasko · DEKRA**. Im Ergebnis müssen **876,50 € netto** stehen.
3. Scrolle zum Schreiben. Du kannst es ändern, kopieren oder im Druckdialog als PDF speichern.
4. Speichere die Adresse als Lesezeichen. Zum Vorführen öffnest du sie eine Minute vorher: Render Free kann nach 15 Minuten ohne Besuch einschlafen. Der Start dauert dann etwa eine Minute.

## Wenn etwas nicht klappt

- **„No render.yaml found“:** Auf GitHub muss `render.yaml` sofort in der obersten Dateiliste sichtbar sein, nicht in einem Unterordner oder in der ZIP.
- **„Build failed“:** Öffne in Render **Events** oder **Logs** und prüfe, ob `package-lock.json` und `package.json` ganz oben im Repository liegen. Keine echte Schadendatei oder Zugangsdaten in Screenshots mitgeben.
- **„PDF konnte nicht gelesen werden“:** Öffne die PDF-Datei an deinem Computer. Kopiere den Text in das große Textfeld. Bei einem eingescannten Bild kannst du die gekürzten Positionen und Nettoabzüge Zeile für Zeile abtippen.
- **Hier herunterladen oder lokal prüfen:** Im Projektordner mit Node.js 24: `npm ci`, `npm test`, `npm start`. Dann [localhost:3000](http://localhost:3000) öffnen.

**Vor echten Kundendaten:** Die Internetadresse ist für alle erreichbar, die sie kennen; ein privates GitHub-Repository macht die App nicht privat. Klärt als Betreiber zuerst Datenschutz, Datenübermittlung, ggf. Auftragsverarbeitung, Zugriffsanforderungen und das vollständige Impressum. Für Vorführungen ausschließlich fiktive Fälle verwenden.

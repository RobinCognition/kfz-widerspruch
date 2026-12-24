const path = require("node:path");
const express = require("express");
const multer = require("multer");
const { PDFParse } = require("pdf-parse");
const { analyze } = require("./lib/ruleEngine");
const { demos } = require("./lib/demos");

const app = express();
const maxText = 60_000;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0, parts: 2 } });
const fields = ["werkstatt", "schaden", "kennzeichen", "versicherung", "rechnung", "pruefstelle"];
let parsing = false;

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "Content-Security-Policy": "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  if (req.path.startsWith("/api/")) res.set("Cache-Control", "no-store");
  next();
});
app.use(express.json({ limit: "512kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/api/demos", (_req, res) => res.json(demos));
app.post("/api/analyze", (req, res) => {
  const { text, metadata = {} } = req.body || {};
  if (typeof text !== "string" || !text.trim() || text.length > maxText) {
    return res.status(400).json({ error: "Bitte Berichtstext mit 1 bis 60.000 Zeichen eingeben." });
  }
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata) ||
      fields.some((key) => Object.hasOwn(metadata, key) && typeof metadata[key] !== "string")) {
    return res.status(400).json({ error: "Bitte die Falldaten als Text angeben." });
  }
  const safeMetadata = Object.fromEntries(fields.filter((key) => Object.hasOwn(metadata, key)).map((key) => [
    key, metadata[key].replace(/[\r\n]/g, " ").slice(0, 160),
  ]));
  return res.json(analyze(text, safeMetadata));
});

app.post("/api/extract-pdf", (req, res, next) => {
  if (parsing) return res.status(503).json({ error: "Es wird gerade ein PDF gelesen. Bitte gleich erneut versuchen." });
  parsing = true;
  res.once("close", () => { parsing = false; });
  return upload.single("pdf")(req, res, next);
}, async (req, res) => {
  const data = req.file?.buffer;
  if (!data || !data.subarray(0, 1024).includes(Buffer.from("%PDF-"))) {
    return res.status(400).json({ error: "Bitte eine gültige PDF-Datei auswählen." });
  }
  const parser = new PDFParse({ data: new Uint8Array(data), isEvalSupported: false, stopAtErrors: true });
  try {
    const info = await parser.getInfo();
    if (info.total > 100) return res.status(422).json({ error: "Das PDF hat mehr als 100 Seiten. Bitte die wichtigen Seiten als Text einfügen." });
    const { text } = await parser.getText();
    const cleaned = text.replace(/^--\s+\d+\s+of\s+\d+\s+--\s*$/gm, "").trim();
    if (!cleaned || cleaned.length > maxText) {
      return res.status(422).json({ error: "Das PDF enthält keinen oder zu viel lesbaren Text. Bitte die relevanten Zeilen als Text einfügen." });
    }
    return res.json({ text: cleaned });
  } catch {
    return res.status(422).json({ error: "Das PDF konnte nicht gelesen werden. Bitte den Berichtstext einfügen." });
  } finally {
    await parser.destroy().catch(() => {});
  }
});

app.use((err, _req, res, _next) => {
  if (err.code === "LIMIT_FILE_SIZE" || err.type === "entity.too.large") {
    return res.status(413).json({ error: "Datei oder Eingabe ist zu groß (PDF: maximal 10 MB)." });
  }
  if (err instanceof multer.MulterError || err.status === 400) {
    return res.status(400).json({ error: "Die Eingabe konnte nicht gelesen werden." });
  }
  return res.status(500).json({ error: "Die Anfrage konnte nicht verarbeitet werden. Bitte erneut versuchen." });
});

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  app.listen(port, "0.0.0.0", () => console.log("Werkstatt-Check läuft auf Port " + port + "."));
}

module.exports = { app };

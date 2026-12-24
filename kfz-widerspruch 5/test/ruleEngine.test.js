const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze } = require("../lib/ruleEngine");
const { demos } = require("../lib/demos");

test("beide Musterberichte decken alle acht Kategorien und genaue Cent-Summen ab", () => {
  const [first, second] = demos.map(({ text }) => analyze(text));
  assert.deepEqual([first.netCents, first.taxCents, first.grossCents], [127600, 24244, 151844]);
  assert.deepEqual([second.netCents, second.taxCents, second.grossCents], [87650, 16654, 104304]);
  assert.deepEqual(first.items.map(({ id }) => id), ["stunden", "upe", "verbringung", "beilack", "diagnose", "reinigung"]);
  assert.deepEqual(second.items.map(({ id }) => id), ["reparatur", "entsorgung", "diagnose", "verbringung", "upe"]);
  assert.equal(second.fields.pruefstelle, "DEKRA");
  assert.equal(second.kasko, true);
  assert.match(second.letter, /nicht ohne Weiteres übertragbar/);
});

test("deutsche Schreibweisen und eindeutige Beträge werden als Cent gelesen", () => {
  const result = analyze(["UPE-Aufschläge Kürzung: 1.234,50 €", "Probefahrt 245,00 EUR",
    "Reparaturweg −180,50", "Reinigung: 10,00 AW | Abzug 7,50 €",
    "Beilackierung 100,00 EUR auf 75,00 EUR, Differenz 25,00", "Entsorgung Abzug 1 000,01 €"].join("\n"));
  assert.deepEqual(result.items.map(({ cents }) => cents), [123450, 24500, 18050, 750, 2500, 100001]);
  assert.equal(result.assumedNet, true);
});

test("keine Summe bei leeren, mehrdeutigen und Bruttoangaben", () => {
  const empty = analyze("Überschrift ohne Positionen\nProbefahrt 10,00 € – nicht gekürzt");
  assert.equal(empty.netCents, 0);
  assert.equal(empty.letter, "");
  const result = analyze("Alle Beträge brutto.\nProbefahrt Abzug 20,00 €\nUPE 20,00 € und 32,00 € netto\nBeilackierung 20,00 % netto\nReinigung entfällt netto");
  assert.equal(result.netCents, 0);
  assert.equal(result.review.length, 4);
});

test("Brief verwendet Falldaten, bedingtes DSGVO-Argument und genau 14 Tage", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  const result = analyze(demos[0].text, { werkstatt: "Werkstatt Schmid", rechnung: "NEU-123" }, now);
  for (const expected of ["Werkstatt Schmid", "NEU-123", "HP-2025-41826", "FR-AB 482", "Muster Versicherung AG",
    "01.06.2026", "15.06.2026", "Art. 22 DSGVO", "VI ZR 53/09", "VI ZR 65/18"]) {
    assert.ok(result.letter.includes(expected), expected);
  }
  assert.doesNotMatch(analyze("UPE Abzug 20,00 €").letter, /Art. 22/);
});

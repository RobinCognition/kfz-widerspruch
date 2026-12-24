const rules = [
  ["stunden", "Stundenverrechnungssätze", /stunden(?:verrechnungs)?s[äa]tz|referenzwerkstatt|lohnverrechnung/i,
    "Bei fiktiver Haftpflichtabrechnung bitte die mühelose Erreichbarkeit, technische Gleichwertigkeit und marktüblichen Preise der benannten Werkstatt darlegen; Sonderkonditionen können einen Verweis nicht tragen (BGH VI ZR 53/09, VI ZR 259/09). Bei konkreter Reparatur ist ggf. das Werkstattrisiko zu prüfen (BGH VI ZR 253/22)."],
  ["upe", "UPE-Aufschläge", /\bUPE\b|ersatzteilaufschl[äa]g/i,
    "Bitte erläutern Sie die angesetzten Ersatzteilpreise. Regionale Üblichkeit und die Preise einer zumutbaren Vergleichswerkstatt sind bei Haftpflicht nach den allgemeinen Grundsätzen zu prüfen (BGH VI ZR 65/18)."],
  ["verbringung", "Verbringungskosten", /verbringung|transportkosten.*lack/i,
    "Bitte begründen Sie, weshalb die unfallbedingte Verbringung nicht erforderlich sein soll. Bei konkreter Haftpflichtabrechnung kann das Werkstattrisiko zu berücksichtigen sein (BGH VI ZR 253/22)."],
  ["beilack", "Beilackierung / Farbtonangleichung", /beilackier|farbtonangleich/i,
    "Bitte prüfen Sie die technische Notwendigkeit anhand der fahrzeugspezifischen Lackiervorgaben und der dokumentierten Farbtonabweichung. Kalkulationshinweise etwa von AZT/DAT ersetzen keine Einzelfallprüfung."],
  ["diagnose", "Probefahrt / Diagnose / Kalibrierung", /probefahrt|fehlerspeicher|kalibrier|diagnoselauf/i,
    "Bitte prüfen Sie die einschlägigen Herstellervorgaben und die Reparaturdokumentation für die konkrete Funktionsprüfung. Bei Haftpflicht kann bei konkreter Reparatur auch das Werkstattrisiko zu prüfen sein (BGH VI ZR 253/22)."],
  ["reinigung", "Reinigung / Schutzmaßnahmen", /reinigung|schutzma[ßs]nahme/i,
    "Bitte unterscheiden Sie reparaturbedingte Reinigung und Schutzmaßnahmen von allgemeinen Betriebskosten. Bei konkreter Haftpflichtabrechnung kann das Werkstattrisiko zu prüfen sein (BGH VI ZR 253/22)."],
  ["entsorgung", "Entsorgung / Kleinersatzteile", /entsorgung|kleinersatzteil|kleinmaterial/i,
    "Bitte erläutern Sie, ob die Position bereits an anderer Stelle berücksichtigt wurde, und prüfen Sie die belegten unfallbedingten Kosten im Haftpflichtfall nach § 249 BGB."],
  ["reparatur", "Reparaturweg / Arbeitszeit", /reparaturweg|instandsetzen\s+statt\s+erneuern|arbeitszeit|arbeitswerte/i,
    "Bitte begründen Sie den geänderten Reparaturweg oder Zeitansatz anhand der fahrzeugspezifischen Herstellervorgaben und des Sachverständigengutachtens. Bei konkreter Haftpflichtabrechnung kann das Werkstattrisiko zu prüfen sein (BGH VI ZR 253/22)."],
];

const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const amounts = /(?<![\d.,])(?<minus>[-−]\s*)?(?<whole>\d{1,3}(?:[. \u00a0\u202f]\d{3})+|\d+),(?<fraction>\d{2})(?![\d,.])(?<currency>\s*(?:€|EUR\b))?(?!\s*(?:%|€|EUR\b|AW\b|Std\b|\/\s*h\b))/giu;
const deduction = /(?:Kürzung|Abzug|Differenz|Abgesetzt|gekürzt|gestrichen)(?:\s+(?:netto|brutto|um|von|beträgt))?\s*[:=]?\s*$/i;
const fieldPatterns = {
  werkstatt: /^(?:Werkstatt(?:name)?|Reparaturbetrieb)\s*[:=]\s*(.+)$/im,
  schaden: /^(?:Schaden(?:s)?(?:nummer|[- ]Nr\.?)|Schaden[- ]?ID)\s*[:=]\s*(.+)$/im,
  kennzeichen: /^(?:Amtliches\s+)?Kennzeichen\s*[:=]\s*(.+)$/im,
  versicherung: /^(?:Versicherung(?:sname)?|Versicherer)\s*[:=]\s*(.+)$/im,
  rechnung: /^Rechnung(?:snummer|s[- ]Nr\.?|[- ]Nr\.?)\s*[:=]\s*(.+)$/im,
  pruefstelle: /^(?:Prüfstelle|Prüfdienstleister)\s*[:=]\s*(.+)$/im,
};

function analyze(text, metadata = {}, now = new Date()) {
  const normalized = text.replace(/[\u200b\ufeff]/g, "");
  const fields = Object.fromEntries(Object.entries(fieldPatterns).map(([key, pattern]) => [
    key, (metadata[key]?.trim() || normalized.match(pattern)?.[1]?.trim() || "").slice(0, 160),
  ]));
  const provider = normalized.match(/\b(ControlExpert|Audatex|Eucon|DEKRA)\b/i)?.[0];
  fields.pruefstelle ||= provider || "";
  const automationHint = Boolean(provider || /automatisiert|maschinell|algorithmisch/i.test(normalized));
  const lines = normalized.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const isSummary = (line) => /kürzungssumme|gesamtkürzung|gesamt(?:betrag|summe)|summe\s+(?:der\s+)?(?:kürzungen|abzüge)|^(?:gesamt|summe)\b/i.test(line);
  const basisLine = (line) => /^(?:alle|sämtliche)\b/i.test(line);
  const hasBasis = (line, basis) => new RegExp("\\b" + basis + "\\b", "i").test(line);
  const grossDeclared = lines.some((line) => (basisLine(line) || isSummary(line)) && hasBasis(line, "brutto"));
  const netDeclared = lines.some((line) => (basisLine(line) || isSummary(line)) && hasBasis(line, "netto"));
  const items = [];
  const review = [];
  for (const line of lines) {
    if (isSummary(line) || basisLine(line)) continue;
    const matched = rules.filter(([, , pattern]) => pattern.test(line));
    if (!matched.length) continue;
    if (/\b(?:keine\s+(?:Kürzung|Abzüge)|ohne\s+(?:Kürzung|Abzug)|nicht\s+gekürzt)\b/i.test(line)) continue;
    const candidates = [...line.matchAll(amounts)].map((match) => ({
      cents: Number(match.groups.whole.replace(/[.\s]/g, "")) * 100 + Number(match.groups.fraction),
      marked: deduction.test(line.slice(0, match.index)),
      negative: Boolean(match.groups.minus),
      currency: Boolean(match.groups.currency),
    }));
    const explicit = candidates.filter(({ negative, marked }) => negative || marked);
    const implied = candidates.filter(({ currency }) => currency);
    const selected = explicit.length ? explicit : (candidates.length === 1 ? implied : []);
    const possiblyGross = hasBasis(line, "brutto") || (grossDeclared && !hasBasis(line, "netto"));
    if (matched.length !== 1 || selected.length !== 1 || possiblyGross ||
      !Number.isSafeInteger(selected[0]?.cents) || selected[0].cents > 100_000_000) {
      review.push({ source: line.slice(0, 400), reason: possiblyGross
        ? "Bruttobetrag oder unklare Steuerbasis; bitte Nettokürzung ergänzen."
        : "Kategorie oder Kürzungsbetrag nicht eindeutig; bitte die Position einzeln mit Abzug ergänzen." });
      continue;
    }
    if (!selected[0].cents) continue;
    const [id, label, , argument] = matched[0];
    items.push({ id, label, argument, source: line.slice(0, 400), cents: selected[0].cents });
  }

  const netCents = items.reduce((total, item) => total + item.cents, 0);
  const taxCents = Math.round(netCents * 19 / 100);
  const grossCents = netCents + taxCents;
  const assumedNet = !!items.length && !netDeclared && items.some(({ source }) => !hasBasis(source, "netto"));
  const kasko = /\bkasko(?:schaden)?\b/i.test(normalized);
  const result = { fields, automationHint, kasko, items, review, netCents, taxCents, grossCents, assumedNet };
  return { ...result, letter: items.length ? buildLetter(result, now) : "" };
}

function buildLetter({ fields, automationHint, kasko, items, netCents }, now) {
  const date = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" });
  const deadline = new Date(now.getTime() + 14 * 86_400_000);
  const listed = items.map((item) => "• " + item.label + " – " + euro.format(item.cents / 100) + " netto\n  " + item.argument);
  return [
    (fields.werkstatt || "[Werkstatt/Absender]") + "\n[Anschrift des Absenders]",
    (fields.versicherung || "[Versicherung]") + "\n[Anschrift der Versicherung]",
    date.format(now),
    "Einwendungen gegen den Prüfbericht – Bitte um erneute Prüfung",
    "Schadennummer: " + (fields.schaden || "[ergänzen]") + "\nKennzeichen: " +
      (fields.kennzeichen || "[ergänzen]") + "\nRechnungsnummer: " + (fields.rechnung || "[ergänzen]") +
      (fields.pruefstelle ? "\nPrüfstelle: " + fields.pruefstelle : ""),
    "Sehr geehrte Damen und Herren,",
    "bitte prüfen Sie die nachfolgend aufgeführten Kürzungen anhand der beigefügten Unterlagen erneut und teilen Sie uns Ihre Begründung je Position mit.",
    kasko ? "Soweit es sich um einen Kaskofall handelt, bitten wir um Prüfung anhand der konkreten Versicherungsbedingungen und des vereinbarten Tarifs; die nachfolgend genannten Haftpflichtgrundsätze sind nicht ohne Weiteres übertragbar."
      : "Soweit es sich um einen Haftpflichtfall handelt, bitten wir um Prüfung des erforderlichen Herstellungsaufwands nach § 249 BGB. Die Hinweise zum Werkstattrisiko setzen unter anderem unfallbezogene Arbeiten voraus; bei Geltendmachung durch die Werkstatt aus abgetretenem Recht ist das Werkstattrisiko nicht auf diese übertragbar.",
    ...listed,
    automationHint ? "Bitte teilen Sie mit, ob eine natürliche Person die Entscheidung eigenständig getroffen hat. Falls eine betroffene natürliche Person einer ausschließlich automatisierten Entscheidung mit rechtlicher oder ähnlich erheblicher Wirkung unterliegt, bitten wir bei Anwendbarkeit des Art. 22 DSGVO um Klärung der Rechtsgrundlage und, soweit vorgesehen, um menschliches Eingreifen sowie die Möglichkeit zur Stellungnahme und Anfechtung." : "",
    "Der erfasste Nettodifferenzbetrag beträgt " + euro.format(netCents / 100) +
      ". Bitte zahlen Sie den nach der erneuten Prüfung geschuldeten Differenzbetrag bis zum " + date.format(deadline) +
      " (14 Tage ab Briefdatum) an den Anspruchsberechtigten bzw. den rechtlich zutreffenden Zahlungsempfänger. Bitte berücksichtigen Sie Umsatzsteuer nur, soweit sie tatsächlich angefallen und erstattungsfähig ist.",
    "Mit freundlichen Grüßen\n" + (fields.werkstatt || "[Name und Funktion]"),
    "Anlagen: [Rechnung, Gutachten, Reparaturnachweise – soweit vorhanden]",
  ].filter(Boolean).join("\n\n");
}

module.exports = { analyze };

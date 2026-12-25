const $ = (id) => document.getElementById(id);
const form = $("case-form");
const report = $("report");
const file = $("file");
const dropZone = $("drop-zone");
const status = $("status");
const letter = $("letter");
const demoControls = $("demos");
const inferred = new Map();
const buttons = [$("analyze"), $("pick-file")];
const money = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
let busy = false;

function setStatus(element, message, error = false) {
  element.textContent = message;
  element.classList.toggle("error", error);
}

function setBusy(value) {
  busy = value;
  for (const button of buttons) button.disabled = value;
  report.readOnly = value;
  for (const input of form.querySelectorAll("input[name]")) input.readOnly = value;
}

async function json(url, options) {
  const response = await fetch(url, options);
  const content = await response.json();
  if (!response.ok) throw new Error(content.error || "Bitte erneut versuchen.");
  return content;
}

function clearInferred() {
  for (const [name, value] of inferred) {
    const input = form.elements.namedItem(name);
    if (input.value === value) input.value = "";
  }
  inferred.clear();
}

function hideResults() {
  $("results").hidden = true;
  $("letter-panel").hidden = true;
  $("print-sheet").textContent = "";
}

function changeReport(text) {
  clearInferred();
  report.value = text;
  hideResults();
}

function draw(result) {
  for (const [name, value] of Object.entries(result.fields)) {
    const input = form.elements.namedItem(name);
    if (!input.value.trim() && value) {
      input.value = value;
      inferred.set(name, value);
    }
  }
  const hasItems = result.items.length > 0;
  $("totals").hidden = !hasItems;
  $("net").textContent = money.format(result.netCents / 100);
  $("gross").textContent = money.format(result.grossCents / 100);
  $("basis-note").hidden = !hasItems;
  $("basis-note").textContent = (result.assumedNet ? "Nicht gekennzeichnete Beträge wurden als netto gerechnet. Bitte prüfen. " : "") +
    "Brutto ist ein Rechenwert, kein Zahlungsanspruch.";
  $("empty").hidden = hasItems;
  $("kasko").hidden = !result.kasko;
  $("automation").hidden = !result.automationHint;
  $("findings").hidden = !hasItems;
  $("items").replaceChildren(...result.items.map((item) => {
    const row = document.createElement("tr");
    row.setAttribute("role", "row");
    const position = document.createElement("th");
    position.scope = "row";
    position.setAttribute("role", "rowheader");
    position.textContent = item.label;
    row.append(
      position,
      findingCell("source", item.source, "Kürzungsgrund laut Bericht"),
      findingCell("amount", money.format(item.cents / 100), "Netto"),
      findingCell("argument", item.argument, "Rechtsgrundlage / BGH-Verweis"),
    );
    return row;
  }));
  $("review").hidden = !result.review.length;
  $("review-lines").replaceChildren(...result.review.map(({ source, reason }) => {
    const li = document.createElement("li");
    li.textContent = source + " — " + reason;
    return li;
  }));
  letter.value = result.letter;
  setStatus($("letter-status"), "");
  $("letter-panel").hidden = !hasItems;
  $("results").hidden = false;
  $("results-title").focus();
}

function findingCell(className, text, mobileTitle) {
  const cell = document.createElement("td");
  cell.className = className;
  cell.setAttribute("role", "cell");
  const title = document.createElement("span");
  title.className = "mobile-label";
  title.setAttribute("aria-hidden", "true");
  title.textContent = mobileTitle;
  cell.append(title, text);
  return cell;
}

async function runAnalysis() {
  if (busy) return;
  const text = report.value.trim();
  if (!text) {
    setStatus(status, "Bitte zuerst ein PDF auswählen, Text einfügen oder ein Muster öffnen.", true);
    report.focus();
    return;
  }
  hideResults();
  setBusy(true);
  setStatus(status, "Bericht wird geprüft …");
  try {
    const result = await json("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, metadata: Object.fromEntries(new FormData(form)) }),
    });
    setStatus(status, "");
    draw(result);
  } catch (error) {
    setStatus(status, error.message || "Prüfung fehlgeschlagen.", true);
  } finally {
    setBusy(false);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  runAnalysis();
});
report.addEventListener("input", () => { clearInferred(); hideResults(); setStatus(status, ""); });
form.addEventListener("input", (event) => {
  if (event.target.name) {
    inferred.delete(event.target.name);
    if (!$("results").hidden) {
      hideResults();
      setStatus(status, "Falldaten geändert. Bitte erneut auf „Kürzungen prüfen“ klicken.");
    }
  }
});

async function extractPdf(pdf) {
  if (!pdf || busy) return;
  if (!/\.pdf$/i.test(pdf.name) && pdf.type !== "application/pdf") {
    setStatus(status, "Bitte eine PDF-Datei auswählen.", true);
    return;
  }
  if (pdf.size > 10 * 1024 * 1024) {
    setStatus(status, "Das PDF ist größer als 10 MB. Bitte den Berichtstext einfügen.", true);
    return;
  }
  setBusy(true);
  setStatus(status, "PDF wird gelesen …");
  try {
    const payload = new FormData();
    payload.set("pdf", pdf);
    const { text } = await json("/api/extract-pdf", { method: "POST", body: payload });
    changeReport(text);
    setStatus(status, "PDF gelesen. Klicken Sie auf „Kürzungen prüfen“.");
  } catch (error) {
    setStatus(status, error.message || "Das PDF konnte nicht gelesen werden.", true);
  } finally {
    setBusy(false);
  }
}

$("pick-file").addEventListener("click", () => file.click());
file.addEventListener("change", () => { extractPdf(file.files[0]); file.value = ""; });
for (const name of ["dragover", "dragleave", "drop"]) {
  dropZone.addEventListener(name, (event) => {
    event.preventDefault();
    dropZone.classList.toggle("drag", name === "dragover");
    if (name === "drop") extractPdf(event.dataTransfer.files[0]);
  });
}

async function loadDemos() {
  try {
    const demos = await json("/api/demos");
    for (const demo of demos) {
      const button = document.createElement("button");
      const description = document.createElement("small");
      button.type = "button";
      button.className = "button button-light demo";
      button.textContent = demo.title;
      description.textContent = demo.description;
      button.append(description);
      button.disabled = busy;
      button.addEventListener("click", () => {
        if (busy) return;
        form.reset();
        changeReport(demo.text);
        runAnalysis();
      });
      buttons.push(button);
    }
    demoControls.replaceChildren(...buttons.slice(2));
  } catch {
    demoControls.textContent = "Muster konnten nicht geladen werden. PDF oder Texteingabe sind weiterhin möglich.";
  }
}

$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(letter.value);
    setStatus($("letter-status"), "Schreiben kopiert.");
  } catch {
    letter.focus();
    letter.select();
    setStatus($("letter-status"), "Bitte den markierten Text manuell kopieren.", true);
  }
});
$("print").addEventListener("click", () => window.print());
window.addEventListener("beforeprint", () => { $("print-sheet").textContent = $("letter-panel").hidden ? "" : letter.value; });
$("email").addEventListener("click", () => {
  const subject = "Bitte um erneute Prüfung des Prüfberichts";
  const url = "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(letter.value);
  if (url.length > 7500) {
    setStatus($("letter-status"), "Das Schreiben ist für den direkten Entwurf zu lang. Bitte kopieren und in die E-Mail einfügen.");
    window.location.href = "mailto:?subject=" + encodeURIComponent(subject);
    return;
  }
  window.location.href = url;
});

for (const button of document.querySelectorAll("[data-dialog]")) {
  button.addEventListener("click", () => $(button.dataset.dialog).showModal());
}
loadDemos();

const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("../server");

let server;
let origin;
before(async () => {
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  origin = "http://127.0.0.1:" + server.address().port;
});
after(async () => { await new Promise((resolve) => server.close(resolve)); });
const post = (path, body) => fetch(origin + path, {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

test("health, demos and analyze respond without caching case data", async () => {
  const health = await fetch(origin + "/health");
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });
  const demos = await fetch(origin + "/api/demos");
  assert.equal(demos.status, 200);
  const reports = await demos.json();
  assert.equal(reports.length, 2);
  const response = await post("/api/analyze", { text: reports[0].text, metadata: { werkstatt: "Testwerkstatt" } });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).netCents, 127600);
});

test("analyze rejects empty input, wrong metadata and oversized bodies", async () => {
  for (const body of [{}, { text: "  " }, { text: "x".repeat(60001) }, { text: "ok", metadata: { schaden: 42 } }]) {
    assert.equal((await post("/api/analyze", body)).status, 400);
  }
  assert.equal((await post("/api/analyze", { text: "x".repeat(530000) })).status, 413);
  const response = await post("/api/analyze", { text: "Kein Betrag" });
  assert.deepEqual((await response.json()).items, []);
});

function samplePdf(label) {
  const content = label ? "BT /F1 12 Tf 48 700 Td (" + label + ") Tj ET" : "";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    "<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  for (const [index, object] of objects.entries()) {
    offsets.push(pdf.length);
    pdf += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
  }
  const startXref = pdf.length;
  pdf += "xref\n0 6\n0000000000 65535 f \n";
  for (const offset of offsets) pdf += String(offset).padStart(10, "0") + " 00000 n \n";
  return pdf + "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + startXref + "\n%%EOF\n";
}

const upload = (content) => {
  const body = new FormData();
  body.set("pdf", new Blob([content], { type: "application/pdf" }), "bericht.pdf");
  return fetch(origin + "/api/extract-pdf", { method: "POST", body });
};

test("PDF extraction works and rejects blank, invalid and oversized files", async () => {
  const ok = await upload(samplePdf("Probefahrt -48,50 EUR"));
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { text: "Probefahrt -48,50 EUR" });
  assert.equal((await upload(samplePdf())).status, 422);
  assert.equal((await upload("kein PDF")).status, 400);
  assert.equal((await upload(new Uint8Array(10 * 1024 * 1024 + 1))).status, 413);
});

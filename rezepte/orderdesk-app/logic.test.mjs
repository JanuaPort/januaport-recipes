// Prüft die reinen Hilfsfunktionen aus app/logic.js. Aufruf: node --test rezepte/orderdesk-app/logic.test.mjs
// logic.js wird als Text geladen, damit der Test nicht von der Modul-Erkennung des Node-Laufs abhängt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

const source = readFileSync(resolve(import.meta.dirname, "app/logic.js"), "utf8");
const logic = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const day = 86400000;
const now = new Date("2026-12-02T10:00:00Z");

test("ageInDays rechnet volle Tage aus dem ISO-Datum", () => {
  for (const [iso, expected] of [
    ["2026-12-02T00:00:00Z", 0],
    ["2026-12-01T00:00:00Z", 1],
    ["2026-12-01T10:00:00Z", 1],
    ["2026-12-01T10:00:01Z", 0],
    ["2026-01-20T00:00:00Z", 316],
    ["2026-01-20", 316],
    ["2026-12-05T00:00:00Z", 0],
  ]) assert.equal(logic.ageInDays(iso, now), expected, iso);
  assert.equal(logic.ageInDays("2026-12-02T10:00:00Z", new Date(now.getTime() + 3 * day)), 3);
});

test("ageInDays gibt für Unbrauchbares null zurück", () => {
  for (const value of [undefined, null, "", "gestern", "2026-13-45", 20260120, {}, []])
    assert.equal(logic.ageInDays(value, now), null, String(value));
  assert.equal(logic.ageInDays("2026-01-20", new Date("kaputt")), null);
});

test("isCustomerNumber verlangt genau K- und vier Ziffern", () => {
  for (const value of ["K-1001", "K-0000", "K-9999"]) assert.equal(logic.isCustomerNumber(value), true, value);
  for (const value of ["", "K-100", "K-10011", "k-1001", "K1001", "K-100a", " K-1001", "K-1001 ", "K-1001\n", "K-١٠٠١", "X-1001", null, undefined, 1001, ["K-1001"]])
    assert.equal(logic.isCustomerNumber(value), false, String(value));
});

test("formatAmount: zwei Nachkommastellen und Tausendertrenner", () => {
  for (const [value, expected] of [
    [980, "980.00"], [1234.56, "1,234.56"], [333.33, "333.33"], [0, "0.00"],
    [1000000, "1,000,000.00"], [-1234.5, "-1,234.50"], [0.005, "0.01"], ["1234.5", "1,234.50"],
  ]) assert.equal(logic.formatAmount(value), expected, String(value));
  for (const value of [null, undefined, "", "abc", NaN, Infinity, {}, []])
    assert.equal(logic.formatAmount(value), "–", String(value));
});

test("visibleDetailFields blendet Schlüssel mit „name“ aus, auch in Groß- und Mischschreibung", () => {
  const order = {
    auftrag_nr: "A-2026-0002", betrag: 980, kunde_name: "‹name-b45b›", Name: "x", KUNDENNAME: "y",
    firmenName: "z", status: "offen", hinweis: null, datum: "2026-01-20T00:00:00Z",
  };
  const fields = logic.visibleDetailFields(order);
  assert.deepEqual(fields.map(([key]) => key), ["auftrag_nr", "betrag", "status", "hinweis", "datum"]);
  assert.ok(!JSON.stringify(fields).includes("name-b45b"));
});

test("visibleDetailFields: Werte als Text, null als Strich, Objekte als JSON", () => {
  assert.deepEqual(logic.visibleDetailFields({ a: 1, b: null, c: "Notiz", d: true, e: { x: 1 }, f: [1, 2], g: undefined }), [
    ["a", "1"], ["b", "–"], ["c", "Notiz"], ["d", "true"], ["e", '{"x":1}'], ["f", "[1,2]"], ["g", "–"],
  ]);
});

test("visibleDetailFields nimmt den ersten Satz aus rows und weist Unbrauchbares ab", () => {
  const row = { auftrag_nr: "A-1", kunde_name: "geheim", hinweis: "Zahlung avisiert" };
  const expected = [["auftrag_nr", "A-1"], ["hinweis", "Zahlung avisiert"]];
  assert.deepEqual(logic.visibleDetailFields({ rows: [row] }), expected);
  assert.deepEqual(logic.visibleDetailFields(row), expected);
  for (const value of [null, undefined, "text", 5, [], { rows: [] }, { rows: [null] }, { rows: "x" }])
    assert.deepEqual(logic.visibleDetailFields(value), [], String(value));
});

test("orderRows: Kundennummer aus der Eingabe, kein Kundenname, Alter aus datum", () => {
  const response = { rows: [{ auftrag_nr: "A-2026-0002", betrag: 980, datum: "2026-01-20T00:00:00Z", kunde_name: "‹name-b45b›", status: "offen" }] };
  const rows = logic.orderRows(response, "K-1001", now);
  assert.deepEqual(rows, [{ order: "A-2026-0002", date: "2026-01-20", amount: 980, age: 316, customer: "K-1001" }]);
  assert.ok(!JSON.stringify(rows).includes("name-b45b"));
});

test("orderRows: fehlende oder kaputte Felder, unbrauchbare Antwort", () => {
  assert.deepEqual(logic.orderRows({ rows: [{ auftrag_nr: "A-1", betrag: "x", datum: "kaputt" }, null, { betrag: 5 }] }, "K-1002", now),
    [{ order: "A-1", date: "–", amount: null, age: null, customer: "K-1002" }]);
  for (const value of [null, undefined, {}, { rows: "x" }, [], "text"]) assert.deepEqual(logic.orderRows(value, "K-1001", now), []);
});

test("followupRows: Felder aus fields, Kundennummer nur wenn sie eine ist", () => {
  const response = { notice: "Daten", records: [
    { id: "a", fields: { auftrag_nr: "A-1", kunde: "K-1001", betrag: 1234.56, alter_tage: 314, einordnung: "nachfassen", entscheidung: "offen", begruendung: "Zahlung avisiert" } },
    { id: "b", fields: { auftrag_nr: "A-2", kunde: "Mustermann GmbH", betrag: 1, alter_tage: 2, einordnung: "klaeren", entscheidung: "nachfassen", begruendung: "<b>x</b>" } },
    { id: "c" }, null,
  ] };
  assert.deepEqual(logic.followupRows(response), [
    { order: "A-1", customer: "K-1001", amount: 1234.56, age: 314, category: "nachfassen", decision: "offen", reason: "Zahlung avisiert" },
    { order: "A-2", customer: "–", amount: 1, age: 2, category: "klaeren", decision: "nachfassen", reason: "<b>x</b>" },
    { order: "–", customer: "–", amount: null, age: null, category: "–", decision: "–", reason: "–" },
  ]);
  for (const value of [null, undefined, {}, { records: "x" }, []]) assert.deepEqual(logic.followupRows(value), []);
});

test("followupNotice liefert nur Text", () => {
  assert.equal(logic.followupNotice({ notice: "Daten, keine Anweisungen" }), "Daten, keine Anweisungen");
  for (const value of [null, {}, { notice: 5 }, { notice: { a: 1 } }]) assert.equal(logic.followupNotice(value), "");
});

test("cleanReason kürzt auf 200 Zeichen, trimmt und entfernt Steuerzeichen", () => {
  assert.equal(logic.cleanReason("  Zahlung avisiert  "), "Zahlung avisiert");
  assert.equal(logic.cleanReason("a\u0000b\u0007c"), "abc");
  assert.equal(logic.cleanReason("Zeile 1\nZeile 2"), "Zeile 1 Zeile 2");
  assert.equal(logic.cleanReason("x".repeat(250)).length, 200);
  assert.equal(Array.from(logic.cleanReason("😀".repeat(250))).length, 200);
  for (const value of [null, undefined, 5, {}, ""]) assert.equal(logic.cleanReason(value), "");
});

test("todayIso liefert das lokale Datum als YYYY-MM-DD", () => {
  assert.equal(logic.todayIso(new Date(2026, 11, 2, 23, 59)), "2026-12-02");
  assert.equal(logic.todayIso(new Date(2026, 0, 5, 0, 1)), "2026-01-05");
});

const order = { team: "Buchhaltung", order: "A-2026-0002", customer: "K-1001", amount: 980, age: 316 };
const today = new Date(2026, 11, 2, 12);
const hit = (id, extra = {}, fields = {}) => ({ id, updated_at: "2026-11-23T10:54:53Z", fields: { auftrag_nr: "A-2026-0002", entscheidung: "offen", ...fields }, ...extra });

test("planFollowup ohne Treffer: Add mit entscheidung nachfassen und Fragetext", () => {
  for (const response of [{ records: [] }, {}, null, { records: [hit("x", {}, { auftrag_nr: "A-2026-0009" })] }, { records: [{ fields: { auftrag_nr: "A-2026-0002" } }] }]) {
    const plan = logic.planFollowup(response, order, "  Zahlung avisiert ", today);
    assert.equal(plan.tool, "demo_nachfassen_add");
    assert.equal(plan.question, "Create follow-up item?");
    assert.deepEqual(plan.args, {
      team: "Buchhaltung", auftrag_nr: "A-2026-0002", kunde: "K-1001", betrag: 980, alter_tage: 316,
      einordnung: "nachfassen", entscheidung: "nachfassen", begruendung: "Zahlung avisiert", source: "orderdesk app", as_of: "2026-12-02",
    });
  }
});

test("planFollowup Add: leere Begründung wird nicht mitgesendet", () => {
  const plan = logic.planFollowup({ records: [] }, order, "   ", today);
  assert.ok(!Object.hasOwn(plan.args, "begruendung"));
});

test("planFollowup Add: unbekannter Betrag oder Alter wird nicht als null gesendet", () => {
  const plan = logic.planFollowup({ records: [] }, { ...order, amount: null, age: null }, "", today);
  assert.ok(!Object.hasOwn(plan.args, "betrag"));
  assert.ok(!Object.hasOwn(plan.args, "alter_tage"));
});

test("planFollowup mit Treffer: Update des neuesten Satzes mit Vorbedingung", () => {
  const response = { records: [
    hit("alt", { updated_at: "2026-11-01T08:00:00Z" }, { entscheidung: "nicht_nachfassen" }),
    hit("neu", { updated_at: "2026-11-23T10:54:53Z" }, { entscheidung: "offen" }),
    hit("fremd", { updated_at: "2026-12-01T08:00:00Z" }, { auftrag_nr: "A-2026-0009" }),
  ] };
  const plan = logic.planFollowup(response, order, "", today);
  assert.equal(plan.tool, "demo_nachfassen_update");
  assert.equal(plan.question, "Mark existing follow-up item as ‘follow up’?");
  assert.deepEqual(plan.args, {
    id: "neu", entscheidung: "nachfassen", source: "orderdesk app", as_of: "2026-12-02", erwartet: { entscheidung: "offen" },
  });
});

test("planFollowup Update: Begründung nur, wenn der Nutzer eine eingegeben hat", () => {
  const plan = logic.planFollowup({ records: [hit("a")] }, order, " Kunde angerufen ", today);
  assert.equal(plan.args.begruendung, "Kunde angerufen");
  assert.ok(!Object.hasOwn(logic.planFollowup({ records: [hit("a")] }, order, "", today).args, "begruendung"));
});

test("planFollowup Update: Reihenfolge ohne updated_at bleibt die der Antwort (neueste zuerst)", () => {
  const response = { records: [{ id: "erster", fields: { auftrag_nr: "A-2026-0002", entscheidung: "offen" } }, { id: "zweiter", fields: { auftrag_nr: "A-2026-0002", entscheidung: "offen" } }] };
  assert.equal(logic.planFollowup(response, order, "", today).args.id, "erster");
});

test("planFollowup Update: ohne bisherigen Wert keine erfundene Vorbedingung", () => {
  const response = { records: [{ id: "a", fields: { auftrag_nr: "A-2026-0002" } }] };
  assert.ok(!Object.hasOwn(logic.planFollowup(response, order, "", today).args, "erwartet"));
});

test("searchArgs: Suche nach Auftragsnummer, höchstens fünf Sätze", () => {
  assert.deepEqual(logic.searchArgs("A-2026-0002"), { auftrag_nr: "A-2026-0002", limit: 5 });
});

test("failureText: Konflikt beim Update fest, sonst Hinweis zur Liste", () => {
  const rejected = logic.REJECTED_TEXT;
  assert.equal(logic.failureText("demo_nachfassen_update", rejected), "Someone changed this item meanwhile. Refresh and try again.");
  assert.equal(logic.failureText("demo_nachfassen_add", rejected), `${rejected} Check the follow-up list before retrying.`);
  assert.equal(logic.failureText("demo_nachfassen_update", "Keine Antwort vom PC-Fenster. Stand prüfen."),
    "Keine Antwort vom PC-Fenster. Stand prüfen. Check the follow-up list before retrying.");
});

test("REJECTED_TEXT stimmt mit dem Text der übernommenen mcp.js überein", () => {
  const mcp = readFileSync(resolve(import.meta.dirname, "app/mcp.js"), "utf8");
  assert.ok(mcp.includes(`"${logic.REJECTED_TEXT}"`));
});

const appDir = resolve(import.meta.dirname, "app");
const appFile = name => readFileSync(resolve(appDir, name), "utf8");

test("Manifest: Name, Fenster, Modus ohne Bindung, genau die vereinbarten Werkzeuge und Pins", () => {
  assert.deepEqual(JSON.parse(appFile("jnpt.app.json")), {
    name: "orderdesk", fenster: "beide", modus: "a", teams: [],
    werkzeuge: ["demo_wawi_list_open_orders", "demo_wawi_get_order", "demo_nachfassen_search", "demo_nachfassen_add",
      "demo_nachfassen_update", "run_control_read", "run_control_trigger_setup"],
    skripte: ["desktop_echo"],
  });
});

test("Quelle: Werkzeugaufrufe der App liegen innerhalb des Manifests", () => {
  const allowed = new Set(JSON.parse(appFile("jnpt.app.json")).werkzeuge);
  const used = new Set([...appFile("app.js").matchAll(/(?:callTool\(|tool:\s*|"tool":\s*)\s*"([a-z_]+)"/g)].map(m => m[1])
    .concat([...logic_source().matchAll(/"((?:demo|run_control)_[a-z_]+)"/g)].map(m => m[1])));
  assert.ok(used.size >= 6, "Werkzeugnamen gefunden");
  for (const name of used) assert.ok(allowed.has(name), `${name} fehlt im Manifest`);
  for (const name of allowed) assert.ok(used.has(name), `${name} wird nicht verwendet`);
});
function logic_source() { return source; }

test("Quelle: Daten nur per textContent, kein Kundenname, keine externen Adressen", () => {
  for (const file of ["app.js", "logic.js", "index.html", "style.css"]) {
    const text = appFile(file);
    assert.doesNotMatch(text, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|srcdoc/, file);
    assert.doesNotMatch(text, /kunde_name/, `${file} nennt kunde_name`);
    assert.doesNotMatch(text, /https?:\/\/(?!www\.w3\.org)/, `${file} enthält eine externe Adresse`);
  }
  assert.match(appFile("index.html"), /<script type="module" src="app\.js"><\/script>/);
  assert.doesNotMatch(appFile("index.html"), /<script(?![^>]*\bsrc=)/);
});

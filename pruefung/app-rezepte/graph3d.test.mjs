// Reine Module der 3D-App: Auswahl der Daten, Laden, Anordnung und Kamera. Kein Browser, keine Anlage.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { ARTEN, VERBEN, fuegeHinzu, ladeAnlage, ladeUmfeld, leererGraph, leseUseCases, nachbarnVon, nurLesend } from "../../rezepte/graph3d-app/app/graph.js";
import { anordnen, neueAnordnung, ergaenze } from "../../rezepte/graph3d-app/app/anordnung.js";
import { neueKamera, dreheKamera, zoomKamera, projiziere, trefferAn, kameraMatrix, umfasse } from "../../rezepte/graph3d-app/app/kamera.js";

const app = resolve(import.meta.dirname, "../../rezepte/graph3d-app/app");
const knoten = (art, schluessel, name = schluessel) => ({ art, schluessel, name });
const kante = (von, art, nach, mehr = {}) => ({ von, art, nach, konfidenz: 1, quelle: "test", ...mehr });
const antwort = (k, e, gekuerzt = false) => ({ knoten: k, kanten: e, gekuerzt });

test("Aus der Use-Case-Liste bleiben nur ID und Name", () => {
  const voll = { usecases: [{ id: "u1", name: "eins", verantwortlich: "PERSON", angelegt_von: "PERSON", mitspieler: [{ name: "PERSON" }] }, { id: 7, name: "ohne Text-ID" }, { id: "u2" }] };
  assert.deepEqual(leseUseCases(voll), [{ id: "u1", name: "eins" }]);
  for (const kaputt of [null, {}, [], { usecases: null }, "text"]) assert.throws(() => leseUseCases(kaputt), /Antwort/);
  assert.deepEqual(leseUseCases({ usecases: [] }), []);
});

test("Freitext-Arten, Fachaussagen und unbekannte Arten kommen nie in den Graph", () => {
  const g = leererGraph();
  fuegeHinzu(g, "usecase:u1", antwort(
    [knoten("usecase", "u1", "eins"), knoten("integration", "erp"), knoten("verantwortung", "u1", "PERSON"), knoten("mitspieler", "u1:name:x", "PERSON"),
      knoten("fachbegriff", "zweck:x", "PERSON"), knoten("zugangsdaten", "geheim"), knoten("kartei", "k"), knoten("constructor", "x")],
    [kante("usecase:u1", "tag", "integration:erp"), kante("usecase:u1", "verantwortlich", "verantwortung:u1"), kante("usecase:u1", "mitspieler", "mitspieler:u1:name:x"),
      kante("kartei:k", "beruehrt_daten", "integration:erp"), kante("usecase:u1", "tag", "kartei:k", { konfidenz: 0.9 }),
      kante("usecase:u1", "tag", "zugangsdaten:geheim"), kante("usecase:u1", "constructor", "integration:erp"), kante("usecase:u1", "tag", "integration:fehlt")]));
  assert.deepEqual([...g.knoten.keys()].sort(), ["integration:erp", "usecase:u1"]);
  assert.deepEqual([...g.kanten.values()].map(e => [e.von, e.art, e.nach]), [["usecase:u1", "tag", "integration:erp"]]);
  assert.ok(!JSON.stringify([...g.knoten.values(), ...g.kanten.values()]).includes("PERSON"));
  for (const art of ["verantwortung", "mitspieler", "fachbegriff", "zugangsdaten", "app", "zeitplan", "nutzer"]) assert.ok(!Object.hasOwn(ARTEN, art), art);
  for (const verb of ["verantwortlich", "mitspieler", "extern", "zweck", "fasst_an", "beruehrt_daten", "verantwortet"]) assert.ok(!Object.hasOwn(VERBEN, verb), verb);
});

test("Dubletten fallen zusammen, Schreiben bleibt erhalten", () => {
  const g = leererGraph();
  const k = [knoten("integration", "erp"), knoten("werkzeug", "erp_x")];
  fuegeHinzu(g, "integration:erp", antwort(k, [kante("integration:erp", "werkzeug", "werkzeug:erp_x")]));
  const neu = fuegeHinzu(g, "integration:erp", antwort(k, [kante("integration:erp", "werkzeug", "werkzeug:erp_x", { schreibend: true, quelle: "andere" })]));
  assert.equal(g.knoten.size, 2);
  assert.equal(g.kanten.size, 1);
  assert.equal([...g.kanten.values()][0].schreibend, true);
  assert.deepEqual(neu, []);
  assert.deepEqual(nachbarnVon(g, "werkzeug:erp_x").map(n => [n.art, n.richtung, n.knoten.id, n.schreibend]), [["werkzeug", "nach", "integration:erp", true]]);
});

test("Gekürzt am Deckel ist etwas anderes als eine weitere Ebene", () => {
  const g = leererGraph();
  fuegeHinzu(g, "usecase:u1", antwort([knoten("usecase", "u1")], [], true));
  assert.equal(g.weitereEbenen, true);
  assert.equal(g.abgeschnitten, false);
  const viele = Array.from({ length: 500 }, (_, i) => knoten("werkzeug", `w${i}`));
  fuegeHinzu(g, "integration:erp", antwort([knoten("integration", "erp"), ...viele], viele.map(w => kante("integration:erp", "werkzeug", `werkzeug:${w.schluessel}`)), true));
  assert.equal(g.abgeschnitten, true);
});

test("Ungültige Graph-Antwort wird abgewiesen, der Graph bleibt unverändert", () => {
  for (const kaputt of [null, {}, { knoten: [] }, { knoten: {}, kanten: [] }]) {
    const g = leererGraph();
    assert.throws(() => fuegeHinzu(g, "usecase:u1", kaputt), /Antwort/);
    assert.equal(g.knoten.size, 0);
  }
});

function anlage({ faellt = new Set() } = {}) {
  const rufe = [];
  let offen = 0;
  return { rufe, async rufe_(name, args) {
    assert.equal(++offen, 1, "nur ein Aufruf zur Zeit");
    await Promise.resolve();
    offen--;
    rufe.push([name, args]);
    if (name === "usecase_list") return { usecases: ["a", "b", "c", "d", "e", "f"].map(id => ({ id, name: `Fall ${id}` })) };
    const id = args.knoten.split(":")[1];
    if (faellt.has(id)) throw new Error("abgewiesen");
    return antwort([knoten("usecase", id, `Fall ${id}`), knoten("integration", "erp")], [kante(`usecase:${id}`, "tag", "integration:erp")]);
  } };
}

test("Laden: erst die Liste, dann je Use Case ein Aufruf nacheinander, mit Fortschritt", async () => {
  const a = anlage(), stand = [];
  const g = await ladeAnlage(a.rufe_, { tiefe: 2, stand: (n, von) => stand.push([n, von]) });
  assert.deepEqual(a.rufe[0], ["usecase_list", {}]);
  assert.deepEqual(a.rufe[1], ["graph_nachbarn", { knoten: "usecase:a", tiefe: 2 }]);
  assert.equal(a.rufe.length, 7);
  assert.deepEqual(stand.at(0), [0, 6]);
  assert.deepEqual(stand.at(-1), [6, 6]);
  assert.equal(g.knoten.size, 7);
  assert.equal(g.kanten.size, 6);
  assert.equal(g.ohneAntwort, 0);
  assert.equal(g.abbruch, "");
});

test("Einzelne Fehler werden gezählt, drei hintereinander beenden das Laden", async () => {
  const einzeln = anlage({ faellt: new Set(["a", "b", "d"]) });
  const g = await ladeAnlage(einzeln.rufe_, { tiefe: 1 });
  assert.equal(g.ohneAntwort, 3);
  assert.equal(g.abbruch, "");
  assert.ok(g.knoten.has("usecase:a"), "Der Use Case selbst bleibt sichtbar");
  const reihe = anlage({ faellt: new Set(["b", "c", "d", "e", "f"]) });
  const h = await ladeAnlage(reihe.rufe_, { tiefe: 1 });
  assert.equal(h.abbruch, "abgewiesen");
  assert.equal(reihe.rufe.length, 5);
  assert.ok(h.knoten.has("integration:erp"), "Schon Geladenes bleibt stehen");
});

test("Anhalten beendet das Laden vor dem nächsten Aufruf; Fehler der Liste geht durch", async () => {
  const a = anlage(), halt = new AbortController();
  const g = await ladeAnlage(a.rufe_, { tiefe: 1, signal: halt.signal, stand: n => { if (n === 2) halt.abort(); } });
  assert.equal(a.rufe.length, 3);
  assert.equal(g.angehalten, true);
  await assert.rejects(ladeAnlage(async () => { throw new Error("kein Zugriff"); }, { tiefe: 1 }), /kein Zugriff/);
});

test("Umfeld nachladen nutzt denselben Filter und meldet neue Knoten", async () => {
  const g = leererGraph();
  fuegeHinzu(g, "integration:erp", antwort([knoten("integration", "erp")], []));
  const neu = await ladeUmfeld(async (name, args) => {
    assert.deepEqual([name, args], ["graph_nachbarn", { knoten: "integration:erp", tiefe: 1 }]);
    return antwort([knoten("integration", "erp"), knoten("werkzeug", "erp_x"), knoten("verantwortung", "v", "PERSON")], [kante("integration:erp", "werkzeug", "werkzeug:erp_x"), kante("verantwortung:v", "tag", "integration:erp")]);
  }, g, "integration:erp");
  assert.deepEqual(neu, ["werkzeug:erp_x"]);
  assert.ok(!g.knoten.has("verantwortung:v"));
});

test("Anordnung ist wiederholbar, endlich und stellt Verbundenes näher zusammen", () => {
  const ids = Array.from({ length: 40 }, (_, i) => `n${i}`);
  const kanten = ids.slice(1).map((id, i) => ({ von: ids[Math.floor(i / 4)], nach: id }));
  const lauf = () => { const a = neueAnordnung(ids, kanten); while (anordnen(a)); return a; };
  const a = lauf(), b = lauf();
  assert.deepEqual([...a.ort], [...b.ort]);
  assert.ok([...a.ort].every(Number.isFinite));
  const abstand = (i, j) => Math.hypot(...[0, 1, 2].map(k => a.ort[i * 3 + k] - a.ort[j * 3 + k]));
  const nah = kanten.map(e => abstand(ids.indexOf(e.von), ids.indexOf(e.nach)));
  let alle = 0, n = 0;
  for (let i = 0; i < 40; i++) for (let j = i + 1; j < 40; j++) { alle += abstand(i, j); n++; assert.ok(abstand(i, j) > 1, "Knoten liegen nicht aufeinander"); }
  assert.ok(nah.reduce((x, y) => x + y) / nah.length < alle / n * 0.7);
  assert.equal(anordnen(neueAnordnung([], [])), false);
});

test("Ergänzen behält die Orte und setzt Neues neben den Ausgangsknoten", () => {
  const a = neueAnordnung(["a", "b"], [{ von: "a", nach: "b" }]);
  while (anordnen(a));
  const vorher = [...a.ort];
  const c = ergaenze(a, ["a", "b", "c"], [{ von: "a", nach: "b" }, { von: "a", nach: "c" }]);
  assert.deepEqual([...c.ort].slice(0, 6), vorher);
  const d = Math.hypot(c.ort[6] - c.ort[0], c.ort[7] - c.ort[1], c.ort[8] - c.ort[2]);
  assert.ok(d > 0 && d < 40);
});

test("Kamera: Blickpunkt in der Mitte, Näheres wird größer, Drehen und Zoomen bleiben in Grenzen", () => {
  const k = neueKamera();
  k.abstand = 100;
  const m = kameraMatrix(k, 800, 600);
  const mitte = projiziere(m, k.ziel, 800, 600);
  assert.ok(Math.abs(mitte.x - 400) < 1e-3 && Math.abs(mitte.y - 300) < 1e-3);
  assert.equal(projiziere(m, [0, 0, 1e6], 800, 600)?.vorn ?? false, false, "hinter der Kamera ist nicht sichtbar");
  dreheKamera(k, 0, 1e4);
  assert.ok(Math.abs(k.neigung) < Math.PI / 2);
  zoomKamera(k, 1e-9); assert.ok(k.abstand > 0);
  zoomKamera(k, 1e12); assert.ok(k.abstand < 1e5);
});

test("Umfassen zeigt alle Punkte im Bild", () => {
  const k = neueKamera(), ort = new Float32Array([-90, 0, 0, 90, 10, 5, 0, -80, 60, 20, 70, -60]);
  for (const [b, h] of [[1200, 600], [400, 800]]) {
    umfasse(k, ort, [0, 1, 2, 3], b, h);
    const m = kameraMatrix(k, b, h);
    let weit = 0;
    for (let i = 0; i < 4; i++) {
      const p = projiziere(m, ort.subarray(i * 3, i * 3 + 3), b, h);
      assert.ok(p.vorn && p.x > 0 && p.x < b && p.y > 0 && p.y < h);
      weit = Math.max(weit, Math.abs(p.x / b - 0.5) * 2, Math.abs(p.y / h - 0.5) * 2);
    }
    assert.ok(weit > 0.7, `nutzt nur ${weit} der Fläche`);
  }
});

test("Treffer: der vordere Knoten gewinnt, daneben ist nichts", () => {
  const punkte = [{ id: "hinten", x: 100, y: 100, r: 12, tiefe: 50, vorn: true }, { id: "vorn", x: 104, y: 100, r: 10, tiefe: 20, vorn: true }, { id: "weg", x: 200, y: 200, r: 10, tiefe: 5, vorn: false }];
  assert.equal(trefferAn(punkte, 103, 100), "vorn");
  assert.equal(trefferAn(punkte, 90, 100), "hinten");
  assert.equal(trefferAn(punkte, 200, 200), null);
});

test("Quellen: kein fremder Server, kein HTML aus Antworten, kein Speichern, nur die zwei Lese-Werkzeuge", () => {
  const text = readdirSync(app).map(f => [f, readFileSync(resolve(app, f), "utf8")]);
  for (const [f, t] of text) {
    assert.doesNotMatch(t, /https?:\/\/(?!www\.w3\.org)/, f);
    assert.doesNotMatch(t, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|localStorage|sessionStorage|indexedDB|document\.cookie|new Worker|console\./, f);
  }
  const js = text.filter(([f]) => f.endsWith(".js") && f !== "mcp.js").map(([, t]) => t).join("\n");
  assert.deepEqual([...new Set(js.match(/"(?:graph|usecase|run|admin|script|kartei)_[a-z_]+"/g))].sort(), ['"graph_nachbarn"', '"usecase_list"']);
  const manifest = JSON.parse(readFileSync(resolve(app, "jnpt.app.json"), "utf8"));
  assert.deepEqual(manifest.werkzeuge, ["usecase_list", "graph_nachbarn"]);
  assert.equal(manifest.modus, "b");
  assert.deepEqual(manifest.skripte, []);
});

test("Die App ruft nur die zwei lesenden Werkzeuge auf, auch bei fremdem Namen", async () => {
  const gerufen = [], rufe = nurLesend(async name => { gerufen.push(name); return {}; });
  await rufe("usecase_list", {});
  await rufe("graph_nachbarn", {});
  for (const name of ["usecase_delete", "run_control_trigger_setup", "graph_nachbarn ", "", undefined, "constructor"]) await assert.rejects(rufe(name, {}), /ruft die App nicht auf/);
  assert.deepEqual(gerufen, ["usecase_list", "graph_nachbarn"]);
});

test("app.js reicht den Werkzeugaufruf nur durch die feste Liste", () => {
  const quelle = readFileSync(resolve(app, "app.js"), "utf8");
  assert.deepEqual(quelle.match(/.*callTool.*/g), ['import { callTool } from "./mcp.js";', "const rufe = nurLesend(callTool);"]);
});

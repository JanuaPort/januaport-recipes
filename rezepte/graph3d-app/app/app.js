import { callTool } from "./mcp.js";
import { ARTEN, VERBEN, ladeAnlage, ladeUmfeld, leererGraph, nachbarnVon, nurLesend } from "./graph.js";
import { anordnen, ergaenze, neueAnordnung } from "./anordnung.js";
import { dreheKamera, kameraMatrix, neueKamera, projiziere, trefferAn, umfasse, zoomKamera } from "./kamera.js";
import { neuerZeichner } from "./zeichner.js";

const $ = id => document.getElementById(id);
const GRUND = "#072a2d";
const FARBEN = { ablauf: "#eef5f5", daten: "#338ced", ausfuehrung: "#d28e05", zugang: "#e24d8b", sonstiges: "#9fb0b3" };
const LINIE = "#a9cdce";
const NAMEN_HOECHSTENS = 60;

const canvas = $("bild");
const schmal = matchMedia("(max-width: 760px)");
const ruhig = matchMedia("(prefers-reduced-motion: reduce)");

let zeichne = neuerZeichner(canvas, GRUND);
let graph = leererGraph();
let anordnung = neueAnordnung([], []);
let kamera = neueKamera();
let gewaehlt = null;
let ueber = null;
let laedt = false;
let halt = null;
let liste = false;
let dreht = false;
let folgt = true;
let angefordert = false;
let punkte = [];
const aus = new Set();

function el(name, eigenschaften = {}, ...kinder) {
  const e = document.createElement(name);
  Object.assign(e, eigenschaften);
  e.append(...kinder);
  return e;
}

function marke(art) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", `marke ${ARTEN[art].gruppe}`);
  svg.setAttribute("viewBox", "0 0 14 14");
  svg.setAttribute("aria-hidden", "true");
  const form = document.createElementNS(ns, "path");
  form.setAttribute("d", { kugel: "M7 0a7 7 0 1 0 .01 0z", quadrat: "M1 1h12v12H1z", raute: "M7 0l7 7-7 7-7-7z", dreieck: "M7 13L0 1h14z" }[ARTEN[art].form]);
  svg.append(form);
  return svg;
}

const suchtext = () => $("suche").value.trim().toLowerCase();
const sichtbar = k => !aus.has(k.art);
const passt = (k, text) => k.name.toLowerCase().includes(text);
const plural = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

// --- Bild ---

function neuZeichnen() {
  if (angefordert) return;
  angefordert = true;
  requestAnimationFrame(bild);
}

const ortVon = id => { const i = anordnung.platz.get(id) * 3; return anordnung.ort.subarray(i, i + 3); };

function einpassen(id) {
  const ziele = id ? [graph.knoten.get(id), ...nachbarnVon(graph, id).map(n => n.knoten)] : [...graph.knoten.values()];
  const plaetze = ziele.filter(sichtbar).map(k => anordnung.platz.get(k.id));
  umfasse(kamera, anordnung.ort, plaetze, canvas.clientWidth || 1, canvas.clientHeight || 1);
}

// Die Linie endet am Rand der Knoten, sonst liefe sie über die gezeichnete Kugel.
function kuerze(e) {
  const a = ortVon(e.von), b = ortVon(e.nach), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
  const ra = Math.min(0.45, ARTEN[graph.knoten.get(e.von).art].radius * 0.95 / l), rb = Math.min(0.45, ARTEN[graph.knoten.get(e.nach).art].radius * 0.95 / l);
  return [Array.from(a, (v, i) => v + (b[i] - v) * ra), Array.from(b, (v, i) => v + (a[i] - v) * rb)];
}

function rechneAnordnung() {
  const bis = performance.now() + (ruhig.matches ? 40 : 12);
  let weiter;
  do weiter = anordnen(anordnung); while (weiter && performance.now() < bis);
  return weiter;
}

function hervorgehoben() {
  const text = suchtext();
  if (gewaehlt) return new Set([gewaehlt, ...nachbarnVon(graph, gewaehlt).map(n => n.knoten.id)]);
  if (text) return new Set([...graph.knoten.values()].filter(k => passt(k, text)).map(k => k.id));
  return null;
}

function bild() {
  angefordert = false;
  if (!zeichne || liste || schmal.matches) return;
  const bewegt = rechneAnordnung();
  if (bewegt && ruhig.matches) { neuZeichnen(); return; }
  if (folgt) einpassen(gewaehlt);
  if (dreht) dreheKamera(kamera, 0.003, 0);
  const breite = canvas.clientWidth, hoehe = canvas.clientHeight, dichte = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(breite * dichte) || canvas.height !== Math.round(hoehe * dichte)) {
    canvas.width = Math.round(breite * dichte);
    canvas.height = Math.round(hoehe * dichte);
  }
  const matrix = kameraMatrix(kamera, breite, hoehe), stark = hervorgehoben();
  const knoten = [];
  punkte = [];
  for (const k of graph.knoten.values()) {
    if (!sichtbar(k)) continue;
    const { gruppe, form, radius } = ARTEN[k.art], ort = ortVon(k.id), p = projiziere(matrix, ort, breite, hoehe);
    knoten.push({ ort, farbe: FARBEN[gruppe], form, radius, staerke: !stark || stark.has(k.id) ? 1 : 0.22, rand: k.id === gewaehlt || k.id === ueber });
    punkte.push({ id: k.id, x: p.x, y: p.y, r: radius * p.masstab, tiefe: p.tiefe, vorn: p.vorn, knoten: k });
  }
  const kanten = [];
  for (const e of graph.kanten.values()) {
    if (!sichtbar(graph.knoten.get(e.von)) || !sichtbar(graph.knoten.get(e.nach))) continue;
    const an = gewaehlt && (e.von === gewaehlt || e.nach === gewaehlt);
    const [von, nach] = kuerze(e);
    kanten.push({ von, nach, farbe: LINIE, staerke: an ? 1 : stark ? 0.1 : 0.38 });
  }
  zeichne({ knoten, kanten, kamera: matrix, dichte });
  beschrifte(stark, breite, hoehe);
  if (bewegt || dreht) neuZeichnen();
}

// Namen in der Reihenfolge ihrer Wichtigkeit; ein Name, der einen anderen verdecken würde, bleibt weg.
function beschrifte(stark, breite, hoehe) {
  const rang = p => p.id === gewaehlt ? 0 : p.id === ueber ? 1 : stark?.has(p.id) ? 2 : p.knoten.art === "usecase" ? 3 : p.knoten.art === "werkzeug" ? 5 : 4;
  const belegt = [], ebene = $("namen");
  let n = 0;
  for (const p of punkte.filter(p => p.vorn && p.x > 0 && p.x < breite && p.y > 0 && p.y < hoehe && (!stark || stark.has(p.id) || p.id === ueber))
    .sort((a, b) => rang(a) - rang(b) || a.tiefe - b.tiefe)) {
    if (n === NAMEN_HOECHSTENS) break;
    const text = rang(p) > 1 && p.knoten.name.length > 34 ? p.knoten.name.slice(0, 33) + "…" : p.knoten.name;
    const w = text.length * (p.id === gewaehlt ? 8.4 : 6.8) + 6, x = Math.max(4, Math.min(breite - w, p.x - w / 2)), y = p.y + p.r * 1.05 + 3;
    const kasten = [x, y, x + w, y + 17];
    if (rang(p) > 1 && belegt.some(b => kasten[0] < b[2] && kasten[2] > b[0] && kasten[1] < b[3] && kasten[3] > b[1])) continue;
    belegt.push(kasten);
    const span = ebene.children[n] ?? ebene.appendChild(document.createElement("span"));
    span.textContent = text;
    span.className = p.id === gewaehlt ? "gewaehlt" : "";
    span.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    n++;
  }
  while (ebene.children.length > n) ebene.lastChild.remove();
}

// --- Liste, Filter, Angaben ---

function zeigeArten() {
  const anzahl = {};
  $("filter").hidden = graph.knoten.size === 0;
  for (const k of graph.knoten.values()) anzahl[k.art] = (anzahl[k.art] ?? 0) + 1;
  $("arten").replaceChildren(...Object.keys(ARTEN).filter(art => anzahl[art]).map(art => {
    const haken = el("input", { type: "checkbox", checked: !aus.has(art) });
    haken.addEventListener("change", () => {
      if (haken.checked) aus.delete(art); else aus.add(art);
      if (gewaehlt && !sichtbar(graph.knoten.get(gewaehlt))) waehle(null);
      zeigeListe();
      neuZeichnen();
    });
    return el("label", {}, haken, marke(art), ARTEN[art].mehrzahl, el("span", { className: "anzahl", textContent: anzahl[art] }));
  }));
}

function zeigeListe() {
  const text = suchtext(), grad = new Map();
  if (!liste && !schmal.matches && zeichne) return;
  for (const e of graph.kanten.values()) for (const id of [e.von, e.nach]) grad.set(id, (grad.get(id) ?? 0) + 1);
  const zeilen = [...graph.knoten.values()].filter(k => sichtbar(k) && passt(k, text))
    .sort((a, b) => Object.keys(ARTEN).indexOf(a.art) - Object.keys(ARTEN).indexOf(b.art) || a.name.localeCompare(b.name, "de"));
  $("zeilen").replaceChildren(...zeilen.map(k => el("tr", { className: k.id === gewaehlt ? "gewaehlt" : "" },
    el("td", {}, verweis(k)), el("td", { textContent: ARTEN[k.art].name }), el("td", { className: "zahl", textContent: grad.get(k.id) ?? 0 }))));
  if (!zeilen.length && !laedt) $("zeilen").append(el("tr", {}, el("td", { colSpan: 3, textContent: graph.knoten.size ? "Kein Objekt passt zu Suche und Filter." : $("leer").textContent })));
}

function verweis(k) {
  const knopf = el("button", { type: "button", className: "verweis", textContent: k.name });
  knopf.addEventListener("click", () => { aus.delete(k.art); waehle(k.id); zeigeArten(); $("angaben").focus({ preventScroll: !schmal.matches }); });
  return knopf;
}

function waehle(id) {
  gewaehlt = id;
  if (id) folgt = true;
  zeigeAngaben();
  zeigeListe();
  neuZeichnen();
}

function zeigeAngaben(meldung = "") {
  const k = graph.knoten.get(gewaehlt), feld = $("angaben");
  if (!k) { feld.replaceChildren(el("p", { className: "leise", textContent: "Wählen Sie ein Objekt im Bild oder in der Liste." })); return; }
  const gruppen = new Map();
  for (const n of nachbarnVon(graph, k.id)) {
    const titel = VERBEN[n.art][n.richtung];
    if (!gruppen.has(titel)) gruppen.set(titel, new Map());
    const alt = gruppen.get(titel).get(n.knoten.id);
    gruppen.get(titel).set(n.knoten.id, { ...n, schreibend: n.schreibend || alt?.schreibend });
  }
  const mehr = el("button", { type: "button", className: "haupt", textContent: "Verbindungen nachladen", disabled: laedt });
  mehr.addEventListener("click", () => umfeld(k.id));
  feld.replaceChildren(
    el("div", { className: "kopf" }, marke(k.art), el("div", {}, el("h2", { textContent: k.name }), el("p", { className: "leise", textContent: ARTEN[k.art].name }))),
    ...[...gruppen].flatMap(([titel, ziele]) => [el("h3", { textContent: `${titel} (${ziele.size})` }), el("ul", {}, ...[...ziele.values()].sort((a, b) => a.knoten.name.localeCompare(b.knoten.name, "de")).map(n =>
      el("li", {}, verweis(n.knoten), el("span", { className: "leise", textContent: ` ${ARTEN[n.knoten.art].name}${n.schreibend ? ", schreibt" : ""}` }))))]),
    ...(gruppen.size ? [] : [el("p", { className: "leise", textContent: "Keine Verbindung geladen." })]),
    mehr, el("p", { className: "leise", role: "status", textContent: meldung }));
}

// --- Laden ---

const rufe = nurLesend(callTool);

function uebernimm() {
  anordnung = ergaenze(anordnung, graph.knoten.keys(), [...graph.kanten.values()]);
  zeigeArten();
  zeigeListe();
  neuZeichnen();
}

function setzeLaedt(an) {
  laedt = an;
  $("refresh").disabled = an;
  $("tiefe").disabled = an;
  $("halt").hidden = !an;
  $("fortschritt").hidden = !an;
}

function zeigeHinweise(texte) {
  $("hinweise").hidden = texte.length === 0;
  $("hinweise").replaceChildren(...texte.map(t => el("p", { textContent: t })));
}

function zeigeLeer(text) {
  $("leer").textContent = text;
  $("leer").hidden = text === "";
}

async function lade() {
  if (laedt) return;
  setzeLaedt(true);
  halt = new AbortController();
  graph = leererGraph();
  anordnung = neueAnordnung([], []);
  folgt = true;
  waehle(null);
  uebernimm();
  zeigeHinweise([]);
  zeigeLeer("");
  $("status").textContent = "Lade Use Cases …";
  $("fortschritt").removeAttribute("value");
  try {
    graph = await ladeAnlage(rufe, { tiefe: Number($("tiefe").value), signal: halt.signal, stand: (n, von, bisher) => {
      graph = bisher;
      $("fortschritt").max = Math.max(1, von);
      $("fortschritt").value = n;
      $("status").textContent = `Use Case ${n} von ${von} gelesen …`;
      uebernimm();
    } });
    zeigeStand();
  } catch (fehler) {
    $("status").textContent = "Nicht geladen.";
    zeigeLeer(`${fehler.message} Dieses Bild braucht das Recht, Use Cases zu lesen (usecase:usecase_list). Das vergibt der Betreiber.`);
  } finally {
    setzeLaedt(false);
    uebernimm();
    zeigeAngaben();
  }
}

function zeigeStand() {
  const texte = [];
  if (graph.abbruch) texte.push(`Nach drei Fehlern in Folge angehalten: ${graph.abbruch} Fehlt das Recht graph:graph_nachbarn, vergibt es der Betreiber.`);
  if (graph.angehalten) texte.push("Angehalten. Zu sehen ist, was bis dahin geladen war.");
  if (graph.ohneAntwort && !graph.abbruch) texte.push(`Zu ${plural(graph.ohneAntwort, "Use Case", "Use Cases")} kam keine Antwort. Die Verbindungen fehlen im Bild.${graph.kanten.size ? "" : " Vermutlich fehlt das Recht graph:graph_nachbarn. Das vergibt der Betreiber."}`);
  if (graph.abgeschnitten) texte.push("Mindestens eine Antwort war gekürzt: JanuaPort liefert höchstens 500 Verbindungen je Abfrage. Das Bild ist unvollständig.");
  zeigeHinweise(texte);
  $("status").textContent = `${plural(graph.knoten.size, "Objekt", "Objekte")}, ${plural(graph.kanten.size, "Verbindung", "Verbindungen")}.${graph.weitereEbenen ? " Hinter manchen Objekten gibt es weitere Verbindungen." : ""}`;
  zeigeLeer(graph.knoten.size ? "" : "Ihr Zugang sieht keinen Use Case. Das Bild beginnt bei den Use Cases Ihrer Teams.");
}

async function umfeld(id) {
  if (laedt) return;
  setzeLaedt(true);
  $("halt").hidden = true;
  $("fortschritt").removeAttribute("value");
  zeigeAngaben("Lade …");
  let meldung;
  try {
    const neu = await ladeUmfeld(rufe, graph, id);
    meldung = neu.length ? `${plural(neu.length, "Objekt", "Objekte")} dazugekommen.` : "Keine weiteren Objekte.";
    uebernimm();
    zeigeStand();
  } catch (fehler) {
    meldung = fehler.message;
  }
  setzeLaedt(false);
  if (gewaehlt === id) zeigeAngaben(meldung); else zeigeAngaben();
}

// --- Bedienung ---

function zeigeAnsicht() {
  const alsListe = liste || schmal.matches || !zeichne;
  $("buehne").hidden = $("tasten").hidden = $("kamera").hidden = alsListe;
  $("liste").hidden = !alsListe;
  $("als-bild").disabled = !zeichne;
  $("als-bild").setAttribute("aria-pressed", String(!alsListe));
  $("als-liste").setAttribute("aria-pressed", String(alsListe));
  $("nur-liste").hidden = !schmal.matches && !!zeichne;
  $("nur-liste").textContent = zeichne ? "Das Bild braucht einen breiteren Bildschirm. Hier stehen dieselben Angaben." : "Dieser Browser kann das Bild nicht zeichnen (WebGL 2 fehlt). Hier stehen dieselben Angaben.";
  zeigeListe();
  neuZeichnen();
}

function setzeDrehen(an) {
  dreht = an;
  if (an) folgt = false;
  $("drehen").setAttribute("aria-pressed", String(an));
  neuZeichnen();
}

function bewege(tun) { folgt = false; tun(); neuZeichnen(); }

$("laden").addEventListener("submit", e => { e.preventDefault(); lade(); });
$("halt").addEventListener("click", () => halt.abort());
$("suche").addEventListener("input", () => { if (gewaehlt) waehle(null); else { zeigeListe(); neuZeichnen(); } });
$("als-bild").addEventListener("click", () => { liste = false; zeigeAnsicht(); });
$("als-liste").addEventListener("click", () => { liste = true; zeigeAnsicht(); });
$("drehen").addEventListener("click", () => setzeDrehen(!dreht));
$("naeher").addEventListener("click", () => bewege(() => zoomKamera(kamera, 0.8)));
$("weiter").addEventListener("click", () => bewege(() => zoomKamera(kamera, 1.25)));
$("alles").addEventListener("click", () => { waehle(null); folgt = true; neuZeichnen(); });
schmal.addEventListener("change", zeigeAnsicht);
new ResizeObserver(neuZeichnen).observe($("buehne"));

const finger = new Map();
let weg = 0;
const stelle = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const spreizung = () => { const [a, b] = [...finger.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };

canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); if (!finger.size) weg = 0; finger.set(e.pointerId, stelle(e)); });
canvas.addEventListener("pointermove", e => {
  const [x, y] = stelle(e), alt = finger.get(e.pointerId);
  if (!alt) {
    const id = trefferAn(punkte, x, y);
    if (id !== ueber) { ueber = id; canvas.classList.toggle("zeigt", !!id); neuZeichnen(); }
    return;
  }
  const vorher = finger.size === 2 ? spreizung() : 0;
  finger.set(e.pointerId, [x, y]);
  weg += Math.hypot(x - alt[0], y - alt[1]);
  if (finger.size === 2) { bewege(() => zoomKamera(kamera, vorher / Math.max(1, spreizung()))); return; }
  if (weg < 5) return;
  setzeDrehen(false);
  canvas.classList.add("zieht");
  bewege(() => dreheKamera(kamera, (alt[0] - x) * 0.006, (y - alt[1]) * 0.006));
});
for (const art of ["pointerup", "pointercancel"]) canvas.addEventListener(art, e => {
  const war = finger.delete(e.pointerId);
  canvas.classList.remove("zieht");
  if (war && art === "pointerup" && weg < 5 && !finger.size) waehle(trefferAn(punkte, ...stelle(e)));
});
canvas.addEventListener("pointerleave", () => { if (ueber) { ueber = null; neuZeichnen(); } });
canvas.addEventListener("wheel", e => { e.preventDefault(); bewege(() => zoomKamera(kamera, Math.exp(Math.max(-100, Math.min(100, e.deltaY)) * 0.0016))); }, { passive: false });
canvas.addEventListener("keydown", e => {
  const tun = {
    ArrowLeft: () => dreheKamera(kamera, -0.12, 0), ArrowRight: () => dreheKamera(kamera, 0.12, 0),
    ArrowUp: () => dreheKamera(kamera, 0, 0.12), ArrowDown: () => dreheKamera(kamera, 0, -0.12),
    "+": () => zoomKamera(kamera, 0.85), "-": () => zoomKamera(kamera, 1.18),
  }[e.key];
  if (tun) { e.preventDefault(); bewege(tun); }
  else if (e.key === "0") $("alles").click();
  else if (e.key === "Escape") waehle(null);
});
canvas.addEventListener("webglcontextlost", () => { zeichne = null; zeigeAnsicht(); });

zeigeAnsicht();
lade();

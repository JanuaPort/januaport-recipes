// Datenseite der App: was aus den Antworten übernommen wird und in welcher Reihenfolge geladen wird.
// Erlaubnislisten statt Sperrlisten: Eine neue Art des Kerns erscheint erst, wenn sie hier steht.

// gruppe bestimmt die Farbe, form unterscheidet die Arten innerhalb einer Gruppe.
export const ARTEN = Object.freeze({
  usecase: { name: "Use Case", mehrzahl: "Use Cases", gruppe: "ablauf", form: "kugel", radius: 6 },
  integration: { name: "Integration", mehrzahl: "Integrationen", gruppe: "daten", form: "kugel", radius: 5 },
  werkzeug: { name: "Werkzeug", mehrzahl: "Werkzeuge", gruppe: "daten", form: "raute", radius: 2.6 },
  kartei: { name: "Kartei", mehrzahl: "Karteien", gruppe: "daten", form: "quadrat", radius: 4.2 },
  sicht: { name: "Sicht", mehrzahl: "Sichten", gruppe: "daten", form: "dreieck", radius: 4 },
  skript: { name: "Skript", mehrzahl: "Skripte", gruppe: "ausfuehrung", form: "quadrat", radius: 4 },
  agentenprofil: { name: "Agenten-Profil", mehrzahl: "Agenten-Profile", gruppe: "ausfuehrung", form: "kugel", radius: 4.4 },
  geraet: { name: "Gerät", mehrzahl: "Geräte", gruppe: "ausfuehrung", form: "dreieck", radius: 4.4 },
  team: { name: "Team", mehrzahl: "Teams", gruppe: "zugang", form: "kugel", radius: 4.8 },
  token: { name: "Token", mehrzahl: "Tokens", gruppe: "zugang", form: "raute", radius: 4 },
  rolle: { name: "Rolle", mehrzahl: "Rollen", gruppe: "zugang", form: "quadrat", radius: 3.6 },
  ticket: { name: "Ticket", mehrzahl: "Tickets", gruppe: "sonstiges", form: "quadrat", radius: 3.4 },
});

export const VERBEN = Object.freeze({
  tag: { von: "Verknüpft mit", nach: "Verknüpft mit" },
  owner: { von: "Gehört dem Team", nach: "Im Besitz" },
  agent: { von: "Führt im Ablauf aus", nach: "Ausgeführt im Ablauf von" },
  skript: { von: "Führt im Ablauf aus", nach: "Ausgeführt im Ablauf von" },
  desktop: { von: "Führt im Ablauf aus", nach: "Ausgeführt im Ablauf von" },
  bindung: { von: "In der Kette gebunden an", nach: "Gebunden in der Kette von" },
  ruft: { von: "Ruft auf", nach: "Aufgerufen von" },
  werkzeug: { von: "Stellt bereit", nach: "Bereitgestellt von" },
  usecase: { von: "Gehört zum Use Case", nach: "Zugehörig" },
  nutzt: { von: "Nutzt", nach: "Genutzt von" },
  geraet: { von: "Läuft auf dem Gerät", nach: "Läuft hier" },
});

// Deckel des Kerns je Antwort (internal/wissensgraph, MaxKanten).
const KANTENDECKEL = 500;
// Danach ist nicht ein einzelner Use Case das Problem, sondern Sitzung, Recht oder Verbindung.
const FEHLER_IN_FOLGE = 3;

const istText = wert => typeof wert === "string" && wert !== "";

export function leererGraph() {
  return { knoten: new Map(), kanten: new Map(), weitereEbenen: false, abgeschnitten: false, ohneAntwort: 0, angehalten: false, abbruch: "" };
}

// Die Liste trägt Steckbriefe mit Namen von Menschen. Davon bleiben nur ID und Name des Use Case.
// Die App-Sitzung darf alles, was die Person darf. Darum steht hier fest, was die App aufruft.
const LESEND = Object.freeze(["usecase_list", "graph_nachbarn"]);

export function nurLesend(rufe) {
  return (name, args) => {
    if (!LESEND.includes(name)) return Promise.reject(new Error("Dieses Werkzeug ruft die App nicht auf."));
    return rufe(name, args);
  };
}

export function leseUseCases(antwort) {
  if (!Array.isArray(antwort?.usecases)) throw new Error("Unerwartete Antwort der Use-Case-Liste.");
  return antwort.usecases.filter(u => istText(u?.id) && istText(u?.name)).map(u => ({ id: u.id, name: u.name }));
}

function setzeKnoten(graph, art, schluessel, name) {
  const id = `${art}:${schluessel}`;
  if (graph.knoten.has(id)) return false;
  graph.knoten.set(id, { id, art, name: istText(name) ? name : schluessel });
  return true;
}

// Übernimmt eine Antwort und nennt die neuen Knoten. Knoten ohne erlaubte Verbindung bleiben weg.
export function fuegeHinzu(graph, start, antwort) {
  if (!Array.isArray(antwort?.knoten) || !Array.isArray(antwort?.kanten)) throw new Error("Unerwartete Antwort des Graph-Werkzeugs.");
  const erlaubt = new Map();
  for (const k of antwort.knoten) {
    if (istText(k?.art) && Object.hasOwn(ARTEN, k.art) && istText(k.schluessel)) erlaubt.set(`${k.art}:${k.schluessel}`, k);
  }
  const neu = [];
  const nimm = id => {
    const k = erlaubt.get(id);
    if (k && setzeKnoten(graph, k.art, k.schluessel, k.name)) neu.push(id);
  };
  nimm(start);
  for (const e of antwort.kanten) {
    // Konfidenz unter 1 heißt: Behauptung aus einer Fachwissen-Kartei, keine Konfiguration.
    if (!istText(e?.art) || !Object.hasOwn(VERBEN, e.art) || e.konfidenz !== 1 || !erlaubt.has(e.von) || !erlaubt.has(e.nach)) continue;
    nimm(e.von);
    nimm(e.nach);
    const id = `${e.von}|${e.art}|${e.nach}`;
    const alt = graph.kanten.get(id);
    graph.kanten.set(id, { von: e.von, art: e.art, nach: e.nach, schreibend: e.schreibend === true || alt?.schreibend === true });
  }
  if (antwort.gekuerzt === true) {
    // Der Kern setzt dasselbe Kennzeichen, wenn hinter der gefragten Tiefe noch etwas kommt.
    if (antwort.kanten.length >= KANTENDECKEL) graph.abgeschnitten = true;
    else graph.weitereEbenen = true;
  }
  return neu;
}

export async function ladeAnlage(rufe, { tiefe, stand = () => {}, signal } = {}) {
  const faelle = leseUseCases(await rufe("usecase_list", {}));
  const graph = leererGraph();
  let inFolge = 0;
  stand(0, faelle.length, graph);
  for (const [i, fall] of faelle.entries()) {
    if (signal?.aborted) { graph.angehalten = true; break; }
    const id = `usecase:${fall.id}`;
    setzeKnoten(graph, "usecase", fall.id, fall.name);
    try {
      fuegeHinzu(graph, id, await rufe("graph_nachbarn", { knoten: id, tiefe }));
      inFolge = 0;
    } catch (fehler) {
      graph.ohneAntwort++;
      if (++inFolge === FEHLER_IN_FOLGE) { graph.abbruch = fehler.message; break; }
    }
    stand(i + 1, faelle.length, graph);
  }
  return graph;
}

export async function ladeUmfeld(rufe, graph, id) {
  return fuegeHinzu(graph, id, await rufe("graph_nachbarn", { knoten: id, tiefe: 1 }));
}

export function nachbarnVon(graph, id) {
  const aus = [];
  for (const e of graph.kanten.values()) {
    if (e.von === id) aus.push({ art: e.art, richtung: "von", knoten: graph.knoten.get(e.nach), schreibend: e.schreibend });
    else if (e.nach === id) aus.push({ art: e.art, richtung: "nach", knoten: graph.knoten.get(e.von), schreibend: e.schreibend });
  }
  return aus;
}

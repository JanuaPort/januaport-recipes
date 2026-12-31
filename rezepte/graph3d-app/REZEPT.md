---
name: graph3d-app
titel: Zusammenhänge der eigenen Use Cases in 3D ansehen
ziel: Ein Mensch sieht im Raum, was an seinen Use Cases hängt, und findet zu jedem Objekt die Verbindungen.
stufe: 3
stand: durchdacht
version: 0.1.0
jnpt_ab: "0.93.0"
muster: [app-bauen]
integrationen: []
beisteller: []
---

# 3D-App zum Objekt-Graph

## 0. Stand und Einordnung

**Durchdacht**, Stufe 3 „Überblick behalten“. Lade-Regel, Manifest und gestoppter
Import sind mit dem echten Kern geprüft, ebenso die Antworten für eine Person
ohne Recht, nur mit Listenrecht und mit Team. Ein Anlagenbeleg einschließlich
Browser-Anmeldung steht aus. Die zwei Lesewerkzeuge gibt es seit 0.90.0, App-Rezepte seit
0.93.0; geprüft ist gegen den Kernstand vom 31.12.2026. Format: [App-Rezept](../../REZEPT-FORMAT.md#app-rezept).

## 1. Ziel und Passung

Die App zeigt die Use Cases einer Person als räumliches Bild: Welche
Integrationen, Karteien, Skripte, Agenten-Profile und Teams hängen daran, und wo
treffen sich zwei Abläufe? Passt zum Kennenlernen einer Anlage und für die
Frage „Was hängt noch an diesem System?“. Für die tägliche Arbeit ist die Liste
in der App oder die Admin-GUI schneller. Kein Ersatz für eine Rechteprüfung.

## 2. Rollen

| Wer | Aufgabe | Grenze |
|---|---|---|
| Mensch | Bild oder Liste ansehen, filtern, suchen, Objekt wählen | die App ändert nichts |
| KI beim Aufbau | Aufbau und Leseprüfung begleiten | Anleitung in `anweisung.md` |
| Betreiber | Team, Leserechte und Live-Fassung verwalten | entscheidet, wer die App öffnen darf |
| JanuaPort | prüft je Antwort, was die Person lesen darf | siehe Abschnitt 10 zu fehlenden Verbindungen |

Ein Geld-Schritt ist nicht enthalten.

## 3. Bausteine

`app/` enthält neun Textdateien ohne Abhängigkeiten oder Build-Schritt:

| Datei | Zweck |
|---|---|
| `graph.js` | was aus den Antworten übernommen wird, Ladereihenfolge, feste Werkzeugliste |
| `anordnung.js` | räumliche Anordnung |
| `kamera.js` | Drehen, Vergrößern, Einpassen, Treffersuche |
| `zeichner.js` | Zeichnen mit WebGL 2 |
| `app.js`, `index.html`, `style.css` | Oberfläche |
| `mcp.js` | Aufrufweg, identisch mit den anderen App-Rezepten |
| `jnpt.app.json` | Manifest |

Die App bringt **keine 3D-Bibliothek** mit und lädt nichts von fremden Servern.
Das hält die Quellen lesbar und erspart die Pflege einer fremden Version. Ein
Lizenzhinweis Dritter entfällt damit; es gilt die Lizenz dieses Repositorys.

Aufgerufen werden nur `usecase_list` und `graph_nachbarn`. Die Liste steht fest
im Code (`nurLesend` in `graph.js`), jeder andere Name wird abgewiesen.

## 4. Zugänge und Rechte

Manifest: `name=graph3d`, `fenster=browser`, `modus=b`, `teams=[]`, ohne
`token_id`, leere Pinliste. Träger ist die angemeldete Person. Sie braucht
`usecase:usecase_list` und `graph:graph_nachbarn` sowie Leserechte an den Objekten.

Die Sitzung trägt alle Werkzeugrechte der Person, auch schreibende. Die
Werkzeugliste im Manifest ist Information und begrenzt nichts. Deshalb die feste
Liste im Code und die Darstellung aller Namen als reiner Text. **Empfehlung:** die
App nur einem Team für Administratoren zuordnen und die Teams später erweitern.
Auch ein Administrator sieht hier nur, was sein Zugang als Mitglied lesen darf,
nicht die Verwaltungssicht der Admin-GUI.

## 5. Ablauf

1. Beim Öffnen liest die App die sichtbaren Use Cases, danach je Use Case einmal
   die Nachbarn. Die Aufrufe laufen nacheinander, der Fortschritt ist sichtbar.
   „Anhalten“ behält das bisher Geladene.
2. „Umfang“ stellt die Tiefe ein: direkte Verbindungen oder eine weitere Ebene
   (etwa die Werkzeuge einer Integration). Die zweite Ebene dauert länger.
3. Ein Klick auf ein Objekt nennt Name, Art und Verbindungen.
   „Verbindungen nachladen“ liest die Nachbarn dieses Objekts.
4. Filter und Suche gelten für Bild und Liste.
5. Ohne WebGL 2 und auf schmalen Bildschirmen steht dieselbe Auskunft als Liste.

Nach drei Fehlern in Folge hält das Laden an. Es gibt weder Polling noch
automatische Wiederholungen.

## 6. Agenten-Anweisung

[`anweisung.md`](anweisung.md) begleitet den Aufbau mit Platzhaltern für Team und
Personen der Zielanlage.

## 7. Aufbau-Handgriffe

Vom Repository-Root, nach der [Prüfung](../../pruefung/app-rezepte/README.md):

```text
python pruefung/app-rezepte/pack.py rezepte/graph3d-app/app <ARCHIV>
jnpt app import <ARCHIV> --name graph3d --team <TEAM>
```

Der App-Name `graph3d` wird Hostname unter `apps.<Domain>`; der Rezeptordner
bleibt `graph3d-app`. Die Antwort enthält `fassung` und `offene_punkte`:

| Offener Punkt | Betreiberaufgabe |
|---|---|
| `Werkzeug usecase_list fehlt`, `Werkzeug graph_nachbarn fehlt` | Kernversion prüfen, danach Personenrecht |
| `Teams leer` | Team der Zielanlage zuordnen |

**Die App ist nach Import nie live**; auch Wiederimport stoppt sie. Eine leere
Liste offener Punkte beweist keine vollständige Betriebsbereitschaft.

Der Betreiber richtet Browser-Apphost, privaten App-Listener, TLS und SSO ein,
prüft die Zuordnung und schaltet die Fassung ausdrücklich live: `jnpt live lesen`,
danach JSON an `jnpt live app_live_schalten` mit `name`, `fassung`, aktueller
`basis_fassung`, `ja: true`. Anschließend mit einer berechtigten Person anmelden.

## 8. Fehlerfälle

| Fall | Verhalten | Zuständig |
|---|---|---|
| Recht auf die Use-Case-Liste fehlt | leeres Bild, Hinweis nennt das Recht | Betreiber |
| Recht auf den Graph fehlt | nur Use Cases ohne Verbindungen, Hinweis nennt das Recht | Betreiber |
| kein sichtbarer Use Case | leeres Bild mit Erklärung | Betreiber prüft Teams |
| Antwort gekürzt (500 Verbindungen je Abfrage) | Hinweis „Das Bild ist unvollständig“ | Mensch, Objekt einzeln nachladen |
| Sitzung abgelaufen | Laden hält an, Hinweis zum Neuladen | Mensch |
| WebGL 2 fehlt oder fällt aus | Liste statt Bild | niemand |

## 9. Prüfsteine

- [ ] Kernprüfung, Mutationsproben und Browserprüfung bestehen.
- [ ] Importantwort abgearbeitet, Zustand `gestoppt` geprüft.
- [ ] Team und leere Pinliste geprüft, Fassung ausdrücklich live geschaltet.
- [ ] Auf Anlage: Person ohne Recht sieht ein leeres Bild, Person mit Team nur
  ihre Objekte; im Audit stehen nur die zwei Lesewerkzeuge.
- [ ] Ein Name mit HTML-Zeichen erscheint wörtlich in Bild, Angaben und Liste.

## 10. Grenzen

Kein Anlagenbeleg. Die App beginnt bei den Use Cases; ein Objekt ohne Use Case
erscheint nur, wenn es über „Verbindungen nachladen“ oder die zweite Ebene erreicht wird.
**Fehlt eine Verbindung, heißt das nicht, dass es keine gibt:** Der Kern
verschweigt, was die Person nicht lesen darf. Es gibt keinen Sprung in die
Admin-GUI, weil die Antworten keine Objekt-ID tragen. Gezeigt werden nur bekannte
Arten; eine neue Art des Kerns erscheint erst nach einer Anpassung von `graph.js`.
Offene Kernthemen: [Prüfung](../../pruefung/app-rezepte/README.md#offene-punkte-im-kern).

## 11. Datenschutz

Personen erscheinen nicht. Die Antworten des Kerns enthalten Namen von
Verantwortlichen und Mitspielern; `graph.js` verwirft sie vor der Übergabe an die
Oberfläche, ebenso Aussagen aus Fachwissen-Karteien. Die App speichert nichts
über die geöffnete Seite hinaus. Namen erscheinen über `textContent` als Text und
werden nicht als HTML ausgeführt. Audit und Aufbewahrung liegen auf der Anlage.

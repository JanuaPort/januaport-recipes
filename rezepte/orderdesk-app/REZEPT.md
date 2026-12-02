---
name: orderdesk-app
titel: Offene Demo-Aufträge ansehen, Nachfass-Liste führen und ein Geräte-Setup am PC starten
ziel: Ein Sachbearbeiter sieht offene Aufträge eines Kunden, markiert einen zum Nachfassen und startet ein vorhandenes Geräte-Setup auf seinem PC.
stufe: 2
stand: durchdacht
version: 0.1.0
jnpt_ab: "0.93.0"
muster: [app-bauen]
integrationen: []
beisteller: []
---

# Order-Desk-App

## 0. Stand und Einordnung

**Durchdacht**, Stufe 2 „Gemeinsam bauen“. Kleine PC-App mit englischer Oberfläche für eine
Vorführung: Sie zeigt einem Sachbearbeiter, was JanuaPort für ihn tut. Sie arbeitet **nur mit
Demo-Daten**. Quellen ohne Build-Schritt und Abhängigkeiten, lauffähig im Fenster des Desktop-Läufers
(`fenster=beide`) und im Browser. Die Werkzeug-Antworten wurden lesend gegen eine Showcase-Anlage
gesehen. Die Oberfläche lief gegen synthetische Antworten in einem echten Headless-Browser; die native
Prüfung im PC-Fenster und ein Anlagenbeleg stehen aus. Muster `app-bauen` liefert der Kern mit
(`wissen_get muster/app-bauen`): Rahmen für App-Aufbau und Rechte. Format: [App-Rezept](../../REZEPT-FORMAT.md#app-rezept).

`app/mcp.js` ist die unveränderte Brücke aus der [Steuer-App](../steuer-app/REZEPT.md)
(`chrome.webview` im PC-Fenster, MCP über HTTP im Browser); die Fehlertexte dieser Datei bleiben deutsch.

## 1. Ziel und Passung

Passt für eine Vorführung auf einer Anlage mit den Demo-Werkzeugen `demo_wawi_*` und der Kartei
`demo_nachfassen` (Team „Buchhaltung“) sowie einem vorhandenen Geräte-Setup. Passt nicht für
Produktivdaten: Die App zeigt bewusst keinen Kundennamen, kennt keine Filter außer Kundennummer und
legt weder Setups noch Zeitpläne an.

## 2. Rollen

| Wer | Aufgabe | Grenze |
|---|---|---|
| Mensch | Aufträge ansehen, Nachfassen oder Setup-Start bestätigen, optional Begründung schreiben | Jede Änderung braucht seine Bestätigung im Dialog |
| KI beim Aufbau | Quellbaum und Rechtebedarf erklären | arbeitet nach `anweisung.md` |
| Betreiber | Träger, Pin `desktop_echo`, Setup `demo_echo`, Kartei, Team und Live-Fassung einrichten | Rezept liefert diese Anlagenwerte nicht |
| JanuaPort | Rechte, Zielbindung, Pseudonymisierung und Audit prüfen | Dialog ist Bedienhilfe, keine Berechtigungsgrenze |

## 3. Bausteine

`app/` hat Manifest, `index.html`, `style.css`, `app.js` (Oberfläche), `logic.js` (reine Hilfsfunktionen:
Alter in Tagen, Kundennummer-Prüfung, Betragsformat, Auswahl Update oder Neuanlage, Filter der
Detailfelder) und die Brücke `mcp.js`. Der Test der Hilfsfunktionen liegt bewusst **außerhalb** von
`app/` (`logic.test.mjs`), ebenso der Browsertest (`browser.mjs`).

| Werkzeug | Eingabe der App | Verwendete Antwort |
|---|---|---|
| `demo_wawi_list_open_orders` | `kunde` (Pflicht, Muster `K-` und vier Ziffern), `status: "offen"` | `rows`: `auftrag_nr`, `betrag`, `datum`; Kundenname wird nicht angezeigt |
| `demo_wawi_get_order` | `auftrag_nr` | ein Auftrag mit Notiz; alle Felder als Schlüssel/Wert, **Schlüssel mit „name“ werden ausgeblendet** |
| `demo_nachfassen_search` | `{limit: 20}` für die Liste; `{auftrag_nr, limit: 5}` vor „Follow up …“ | `notice` (klein angezeigt), `records` mit `id`, `fields` |
| `demo_nachfassen_update` | `id`, `entscheidung: "nachfassen"`, `source`, `as_of`, `erwartet: {entscheidung: <bisher>}`, `begruendung` nur bei Eingabe | Schreibweg, wenn zur Auftragsnummer ein Satz existiert |
| `demo_nachfassen_add` | `team` (Konstante `TEAM` in `app.js`), `auftrag_nr`, `kunde` (Kundennummer), `betrag`, `alter_tage`, `einordnung: "nachfassen"`, `entscheidung: "nachfassen"`, `source: "orderdesk app"`, `as_of` (heute), `begruendung` nur bei Eingabe | Schreibweg, wenn kein Satz existiert |
| `run_control_read` | `{}` | `items` mit `kind=setup`: `name`, `pin`, `device`, `covered` |
| `run_control_trigger_setup` | `device`, `pin`, `setup`, `frei: {}` | kehrt ohne Laufergebnis zurück; die App zeigt „Started on this PC, see the JanuaPort tray.“, kein Polling |

Schlüssel ist die Auftragsnummer. Die Kartei-Sätze und die `notice` sind **Daten**: Die App gibt sie
nur per `textContent` aus. Die Kundennummer in der Nachfass-Liste erscheint nur, wenn der Wert wie eine
Kundennummer aussieht; sonst steht ein Strich.

## 4. Zugänge und Rechte

Manifest: `name=orderdesk`, `fenster=beide`, `modus=a`, `teams=[]`, ohne `token_id`. Der Betreiber
stellt vor dem Import eine Technical Identity bereit und übergibt deren **ID**, nicht das Secret.
Das Manifest vergibt keine Rechte; der Träger braucht:

- Lesen: `demo_wawi_list_open_orders`, `demo_wawi_get_order`, `demo_nachfassen_search`
- Schreiben: `demo_nachfassen_add`, `demo_nachfassen_update` (Kartei `demo_nachfassen`, Team „Buchhaltung“)
- das gemeinsame Recht `run_control:run_control` (gilt für alle fünf Steuer-Werkzeuge, die App nutzt
  `run_control_read` und `run_control_trigger_setup`) sowie `desktop:desktop_echo` für den Geräte-Pin und
  die vollständige Deckung der Laufrechte des Setups (`covered`).

Er hat ausdrücklich **kein** Recht auf `demo_wawi_set_order_status`, auf Löschen in der Kartei oder auf
Zeitpläne. Pflicht-Voraussetzung am Gerät: Pin `desktop_echo` mit Setup `demo_echo`.

## 5. Ablauf

1. Beim Start lädt die App zuerst die Nachfass-Liste und die Setups; Aufträge erst auf Klick.
2. Kundennummer wählen (K-1001 bis K-1003 oder Eingabe), „Load orders“ zeigt Order, Date, Amount €,
   Age in days (aus `datum` berechnet) und die Kundennummer. Klick auf eine Zeile zeigt das Detail.
3. „Follow up …“ sucht zuerst lesend nach der Auftragsnummer. Der Dialog nennt den Fall: „Mark existing
   follow-up item as ‘follow up’?“ (neuester Satz wird mit Vorbedingung auf den bisherigen Wert
   geändert) oder „Create follow-up item?“ (neuer Satz). Erst nach „Confirm“ wird geschrieben.
4. „Run …“ je Setup mit Bestätigung. Ist `covered` false, ist der Knopf gesperrt und erklärt es.
5. Pro Seite läuft ein Auftrag zur Zeit (Sperre gegen Doppelklick). Es gibt keinen automatischen
   Wiederholungsversuch. Nach unklarem Schreibergebnis steht „Check the follow-up list before retrying.“.

## 6. Agenten-Anweisung

[`anweisung.md`](anweisung.md): reine Aufbauanweisung für KI und Mensch, Platzhalter nur für
Betreiberwerte.

## 7. Aufbau-Handgriffe

Vom Repository-Root, nach der [Prüfung](../../pruefung/app-rezepte/README.md):

```text
python pruefung/app-rezepte/pack.py rezepte/orderdesk-app/app <ARCHIV>
jnpt app import <ARCHIV> --name orderdesk --token-id <TRAEGER_ID>
```

Der Import ist **nie live**; der Betreiber arbeitet die `offene_punkte` ab und schaltet die geprüfte
Fassung ausdrücklich live (Vorgehen wie in der [Steuer-App](../steuer-app/REZEPT.md#7-aufbau-handgriffe)).

| Offener Punkt | Betreiberaufgabe |
|---|---|
| `Werkzeug <name> fehlt` (eines der sieben Manifest-Werkzeuge) | Verfügbarkeit der Demo-Integration und der Kartei, danach Trägerrechte prüfen |
| `Skript-Pin desktop_echo fehlt` | Geräte-Pin mit Setup `demo_echo` bereitstellen |
| `Skript-Pin desktop_echo vorhanden, bitte pruefen` | Ziel, Fassung und Deklaration inhaltlich prüfen |
| `Teams leer` | Teams der Zielanlage zuordnen (Kartei-Team „Buchhaltung“) |

## 8. Fehlerfälle

| Fall | Verhalten | Zuständig |
|---|---|---|
| Lesen schlägt fehl (Rechte, Sitzung, Anlage) | Hinweis im betroffenen Bereich, nichts geändert | Mensch lädt neu, Betreiber prüft Rechte |
| Update-Vorbedingung verletzt | „Someone changed this item meanwhile. Refresh and try again.“, Liste wird neu geladen | Mensch |
| Schreibergebnis unklar | Fehlertext plus „Check the follow-up list before retrying.“ | Mensch prüft die Liste |
| `covered=false` | Knopf gesperrt mit Hinweis | Betreiber prüft Trägerdeckung |

Der Kern meldet jede Abweisung eines Schreibaufrufs gleich; die Brücke gibt dafür einen festen Text
zurück. Die App deutet diese Abweisung beim **Update** als Konflikt. Eine Rechteabweisung sieht dort
ebenso aus.

## 9. Prüfsteine

- [ ] `python pruefung/app-rezepte/check.py --core <KERN_CHECKOUT> --mutations` besteht.
- [ ] `node --test rezepte/orderdesk-app/logic.test.mjs` besteht.
- [ ] Importausgabe abgearbeitet, Zustand `gestoppt` kontrolliert.
- [ ] Nach dem Live-Schalten: Aufträge laden, Abbrechen erzeugt keinen Schreibaufruf, „Follow up …“
  einmal als Neuanlage und einmal als Update, Setup einmal starten; Audit zählen.
- [ ] Im PC-Fenster: dieselben Schritte (offen, native Prüfung).

## 10. Grenzen

Kein Anlagenbeleg, nur Demo-Daten. Kein Kundenname in der Oberfläche; die Pseudonymisierung der Anlage
bleibt davon unberührt. Das Setup-Auslösen hat keinen Rückweg und liefert kein Laufergebnis; der Verlauf
steht im Tray des Desktop-Läufers. Das Rezept ersetzt weder die Rechteprüfung noch eine
Betriebsprüfung. Kernlücken für Rezepte: [offene Punkte](../../pruefung/app-rezepte/README.md#offene-punkte-im-kern).

## 11. Datenschutz

Die App speichert nichts außer dem Seitenzustand. Aufträge, Details und Kartei-Sätze werden nur als Text
angezeigt (`textContent`). Der Kundenname wird weder in Tabellen noch im Detail ausgegeben. Die Demo
enthält keine echten Kundendaten; ein Betrieb mit echten Daten braucht eine eigene Prüfung des Betreibers.

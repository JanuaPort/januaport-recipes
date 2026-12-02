# Das Rezept-Format

Ein **Rezept** beschreibt, was eine KI zusammen mit einem Menschen braucht, um einen Use Case
auf einer JanuaPort-Anlage aufzubauen: Integrationen, Kartei-Satzarten, Zugänge, eine
Agenten-Anweisung, Skripte und Prüfsteine. Diese Datei legt fest, wie ein Rezept aufgebaut
ist und was nie darin steht (Format abgestimmt in JanuaPort/januaport#784).

## 1. Rezept und Muster

JanuaPort liefert **Muster** mit (`wissen_get muster/<name>` auf jeder Anlage). Ein Muster
beschreibt einen Lösungstyp für eine Problemklasse: Rollen, Vertragsgerüst, Fehlerklassen,
wann er nicht passt. Ein **Rezept** liefert die konkreten Teile, um ihn aufzubauen.

| | Muster | Rezept |
|---|---|---|
| Frage | Welcher Lösungstyp passt zu dieser Problemklasse? | Welche Teile brauche ich, um ihn auf meiner Anlage aufzubauen? |
| Ort | im JanuaPort-Binary, abrufbar über `wissen_get` | dieses Repository |
| Leser | KI und Mensch beim Entwerfen | der Bauer auf `/mcp` (KI mit Mensch) und der Admin |

Ein Rezept **verweist** auf seine Muster und wiederholt sie nicht. Damit es auch ohne
laufende Anlage verständlich ist, sagt es zu jedem Muster in einem Satz, was es beiträgt.

## 2. Aufbau im Repository

```
rezepte/<name>/
  REZEPT.md                 YAML-Kopf und Pflichtabschnitte
  anweisung.md              Agenten-Anweisung zum Einsetzen, Platzhalter in <…>
  satzarten/<satzart>.yaml  Betreiber-Datei für JNPT_KARTEIEN_DIR (falls das Rezept eine Kartei nutzt)
```

Für Betriebsrezepte gibt es keine weiteren Dateien. Die Satzart ist eine eigene Datei, weil sie wörtlich in
`JNPT_KARTEIEN_DIR` gelegt und mit `jnpt kartei check` geprüft wird. Die Anweisung ist eine
eigene Datei, weil sie wörtlich in einen Client kopiert wird. Alles andere steht in
`REZEPT.md`. Richtwerte: `REZEPT.md` 10–16 KiB, `anweisung.md` unter 4 KiB.

**Build-Rezept (#1230):** `rezepte/python-bibliotheken-bauen/README.md` trägt denselben
YAML-Kopf und dieselben Pflichtabschnitte. Es darf die lokale Baulogik, Offline-Tests,
eine Agenten-Anweisung und `beispiel/requirements.in`
mitliefern; der zugehörige wiederverwendbare Workflow liegt unter `.github/workflows/`.
Gebaut werden Lock und Wheels ausschließlich für das Betreiber-Repository. Gebaute
Wheels gehören nicht in den Rezeptkatalog. Diese Ausnahme betrifft den Bau, nicht
Programme, die auf einer Anlage laufen.

**Skript-Rezept (#1239, #1293):** `rezepte/pvs-desktop-rpa/README.md` und
`rezepte/geo-stichprobe/README.md` tragen denselben
YAML-Kopf und dieselben Pflichtabschnitte. Es darf einen Python-Fachkern als
Paket mit synthetischem Mock, Offline-Tests, Skript-Einstiegen und
Agenten-Anweisung mitbringen, aber keinen Adapter für ein konkretes Fremdprodukt.
Adapter für konkrete Fremdprodukte und deren Betriebspakete gehören ins Betreiber-Repository.
Ein Skript, das ausschließlich JanuaPort-Werkzeuge verwendet, darf seinen dünnen
Läufer-Einstieg und das Manifest mitliefern (GEO-Stichprobe, #1293);
ein bestandener Offline-Test ist kein Anlagenbeleg.

### App-Rezept

Ein App-Rezept trägt denselben YAML-Kopf und dieselben Pflichtabschnitte in
`REZEPT.md`, dazu `anweisung.md` für den Aufbau und einen lesbaren Quellordner:

```
rezepte/<name>/
  REZEPT.md
  anweisung.md
  app/
    jnpt.app.json
    index.html
    app.js
    mcp.js
    style.css
```

Quelle ist das Austauschformat des Kerns: `jnpt app export <name> --out <datei>`
liefert ein deterministisches, **unkomprimiertes TAR**. Es enthält bytegenau lexikografisch
nach POSIX-Pfad sortierte reguläre Dateien relativ zum App-Ordner, mit Modus 0644, mtime/uid/gid 0.
Im Manifest ist `teams` die leere Liste; `token_id` entfällt. Die veröffentlichten
Quellen entsprechen diesem ungebundenen Baum. Archive werden lokal daraus erzeugt,
nicht im Katalog abgelegt. `pruefung/app-rezepte/pack.py` erzeugt diesen TAR-Vertrag.

`jnpt.app.json` ist geschlossenes JSON mit höchstens 8192 Bytes. Felder:
`name`, `fenster` (`browser`, `pc`, `beide`), `modus` (`a`, `b`), `teams`,
`werkzeuge`, `skripte`, optional `tasten` und im gebundenen Modus a `token_id`. Bezeichner folgen
`[a-z0-9_]{1,48}`; der Rezeptordner verwendet weiter Bindestriche.
`tasten` (ab Kern 0.97.0) ordnet als Liste aus `{taste, pin, setup}` eindeutige
Kürzel aus `Strg+Alt+F1` bis `Strg+Alt+F12` dem Setup-Menüweg am Windows-Gerät zu;
`pin` und `setup` folgen `[a-z0-9_]{1,48}`, zusätzliche Rechte vergibt das Feld nicht.
Für Browser-Apps wählen die Rezepte App-Namen aus `[a-z0-9]{1,48}`:
Der App-Name wird Hostname unter `apps.<Domain>`, wo Unterstriche ungeeignet sind.
Die Beispiele heißen `steuer`, `monitor` und `orderdesk`; ihre Rezeptordner bleiben
`steuer-app`, `monitor-app` und `orderdesk-app`. Pin-Bezeichner dürfen weiter Unterstriche tragen.
Weitere eigene `.js`-Dateien neben `app.js` und `mcp.js` sind erlaubt (etwa `logic.js` mit
reinen Hilfsfunktionen); Tests dazu liegen außerhalb von `app/`.
`werkzeuge` beschreibt den Bedarf; Rechte kommen vom Träger. `skripte` bindet
die erlaubten Skript- und Geräte-Pins. Die Beispiele verwenden Browserfenster.

Der Betreiber importiert mit
`jnpt app import <datei> --name <name> [--token-id <id>] [--team <t>]…`.
Name, Teams und Token-ID stammen dabei ausschließlich von der Zielanlage.
Modus a benötigt **bereits beim Import** eine dort vergebene Token-ID. Das
ungebundene Modus-a-Manifest besteht `ParseManifest` erst nach dieser Zuordnung;
das ist Teil des Austauschformats. Modus b verwendet die angemeldete Person.
Eine Token-ID bezeichnet den Träger, sie ist kein Token-Klartext.

Die Antwort enthält `fassung` und `offene_punkte`. Zum Rezept gehört eine Liste,
wie diese Meldungen abzuarbeiten sind:

- `Werkzeug <name> fehlt`: Verfügbarkeit und anschließend Trägerrechte prüfen.
- `Skript-Pin <name> fehlt`: passenden Pin durch den Betreiber bereitstellen.
- `Skript-Pin <name> vorhanden, bitte pruefen`: Ziel, Fassung und Deklaration
  inhaltlich prüfen; gleicher Name reicht nicht als Bindungsnachweis.
- `Teams leer`: Teams auf der Zielanlage zuordnen.

Ein Import ist **nie live**: Er registriert `zustand=gestoppt`, auch beim
Wiederimport einer laufenden App. Er erzeugt keine Tokens, Teams oder Pins.
Danach prüft der Betreiber Träger, Teams, Pins und offene Punkte, konfiguriert den
Browser-App-Betrieb und schaltet die geprüfte Fassung ausdrücklich live.
Auch eine leere Liste offener Punkte ersetzt diese Prüfung nicht.

Für diese Quellen gelten höchstens **4 MiB und 1000 Dateien**, auch das fertige
TAR bleibt höchstens 4 MiB. Eigene `.js`-Dateien ersetzen Inline-Scripts;
Ereignisattribute und `javascript:`-Adressen werden ebenfalls abgewiesen.
Scripts werden nur als relative eigene `.js`-Dateien eingebunden; in URL-Attributen
sind nur relative Pfade, Fragmente sowie `http`, `https` und `mailto` erlaubt.
Eingebettete Dokumente (`srcdoc`, `<object>`, `<embed>`, `<base>`,
`meta http-equiv=refresh`) werden abgewiesen.
Erlaubt sind Textquellen einschließlich SVG; Binärdateien wie PNG und ICO sowie
Geheimnismuster gehören nicht hinein. Die Prüfung nutzt die echte
`skriptspeicher.PruefeAppDateien`- und `apps.ParseManifest`-Implementierung des
Kerns sowie den Import mit echtem SQLite-Adapter. Die zusätzliche Quellprüfung
hält die strengeren Regeln für Inline-Scripts und Textdateien ein.
Ausführung und bekannte Kerngrenzen: [Prüfung](pruefung/app-rezepte/README.md).
Felder und Regeln richten sich nach `januaport/internal/apps`, dessen `CLAUDE.md`,
`januaport/cmd/jnpt/CLAUDE.md` und dem Abschnitt „App-Rezepte“ in
`januaport/docs/security-model.md`.

## 3. Der YAML-Kopf

Der Kopf trägt nur, was ein späterer Katalog maschinell braucht. Alles andere steht im Text.

| Schlüssel | Pflicht | Bedeutung |
|---|---|---|
| `name` | ja | gleich dem Ordnernamen, `[a-z0-9-]` |
| `titel` | ja | ein Satz, was aufgebaut wird |
| `ziel` | ja | ein Satz Ziel, wer was tut |
| `stufe` | ja | Stufe des Stufenwegs: `1` „Sicher verbinden“, `2` „Gemeinsam bauen“ (Use Cases und Abläufe bauen), `3` „Überblick behalten“; Rezepte meist `2`, Überwachungs-/Monitor-Rezepte `3` |
| `stand` | ja | `durchdacht` (ausgearbeitet, kein Lauf) · `erprobt` (gegen eine Anlage gelaufen) · `belegt` (im Betrieb bei einem Kunden) |
| `version` | ja | SemVer des Rezepts |
| `jnpt_ab` | ja | kleinste JanuaPort-Version, gegen die der Stand gilt |
| `muster` | ja | Namen der Muster ohne Präfix `muster/` |
| `integrationen` | ja | je Integration: `rolle` (vorgeschlagener Name), `art` (`rest` · `upstream` · `sql` · `datei`), bei Datei `typ`, `vertrag` (Repo/Pfad), `werkzeuge` (ohne Integrationspräfix), optional `optional: true` |
| `satzarten` | nein | Pfade der Satzart-Dateien im Rezeptordner |
| `beisteller` | nein | Repo/Pfad wiederverwendbarer Programme |

Verweise auf andere Repositories schreiben `Repo/Pfad` und meinen `main`, bis die
Repositories Versionen tragen. Werkzeugnamen stehen ohne Präfix; auf der Anlage heißen sie
`<integration>_<werkzeug>`.

## 4. Pflichtabschnitte von `REZEPT.md`

| Nr. | Abschnitt | Inhalt |
|---|---|---|
| 0 | Stand und Einordnung | Stand ehrlich (woraus erprobt oder belegt, ohne Kunde und Ort), Stufe, Muster mit je einem Satz |
| 1 | Ziel und Passung | ein Satz Ziel · passt, wenn … · passt nicht, wenn … |
| 2 | Rollen | Mensch · KI · JanuaPort · Roboter oder Skript, je *tut* und *tut ausdrücklich nicht*; der Geld-Schritt ist benannt |
| 3 | Bausteine | Integrationen (Vertrag, Werkzeuge tool-genau, Pseudonymisierung) · Satzart (Status-Automat, Übergangsrechte) · Beisteller und Skripte (Verweis oder Schritt-Vertrag) |
| 4 | Zugänge und Rechte | je Abnehmer: Token als Platzhalter · Besitzer · Scopes tool-genau · was er ausdrücklich nicht hat |
| 5 | Ablauf | nummerierte Schritte; Idempotenz und „ein Lauf zur Zeit" ausdrücklich |
| 6 | Agenten-Anweisung | wofür, wohin, welche Platzhalter → `anweisung.md` |
| 7 | Aufbau-Handgriffe | Admin (Tabelle: was · wofür · Zuschnitt · wann) · Bauer auf `/mcp` · Mitspieler außerhalb der Anlage |
| 8 | Fehlerfälle | Fall · Erkennung · Verhalten · wer löst |
| 9 | Prüfsteine | abhakbar, nur Zähler und Audit, keine Inhalte |
| 10 | Grenzen | was Rezept, Produkt, KI und Roboter nicht halten |
| 11 | Datenschutz | was pseudonymisiert ankommt, was Klartext bleibt und warum, kein roher Eingang im Chat, Aufräumen |

## 5. Wie Bausteine referenziert werden

- **Integrationen** über ihren Vertrag oder ihre Spec in `januaport-integrations`. Ein Rezept
  legt **keine eigene Spec** an. Fehlt eine, gehört sie als Beitrag nach
  `januaport-integrations`, nicht als Anhang ins Rezept.
- **Kartei-Satzarten** als Datei im Rezeptordner, generisch benannt (kein Kunden- oder
  Produktname im Satzart- oder Feldnamen). Jede Datei muss `jnpt kartei check` bestehen.
- **Skripte und Beisteller:** Wiederverwendbare Programme liegen in `januaport-plugins` und
  werden per Repo/Pfad referenziert. Gibt es dort noch keins, beschreibt das Rezept die
  Schritte als **Vertrag** (Schritt · Eingabe · Ausgabe · Invarianten) und legt keinen
  eigenen Code bei.
  Ausnahmen sind Build-, Skript- und App-Rezept aus §2; die Prüfregeln und
  Beisteller des Läufers bleiben in `januaport-plugins` maßgeblich.
- **Agenten-Anweisung** als reiner Text ohne Client-Syntax, Platzhalter in spitzen Klammern.
  Sie trägt die harten Regeln des Rezepts, vor allem die Freigabe durch den Menschen.

## 6. Was nie in einem Rezept steht

1. **Kundendaten:** keine Beträge, Verwendungszwecke, Beleg- oder Rechnungsnummern, IBANs,
   Namen, Postfach-Inhalte, auch nicht leicht verändert. Braucht es ein Beispiel, wird es
   erfunden und als erfunden gekennzeichnet (`RE-0000-BEISPIEL`).
2. **Kennungen einer Anlage oder eines Kunden:** kein Kundenname, kein Ort, keine Branche
   des Kunden, bei dem erprobt wurde, kein Produktname des Fachsystems, gegen das erprobt
   wurde, keine Hostnamen, Domains, IP-Adressen, Tenant- oder Client-IDs, keine Token-,
   Team- oder Nutzer-Labels, keine Zeitpläne und Mengengerüste aus dem Betrieb, keine
   Bildschirmfotos. Ein Fachsystem-Name ist nur erlaubt, wenn das Rezept für dieses Produkt
   gebaut ist **und** kein Rückschluss auf einen Kunden entsteht.
3. **Secrets:** keine Tokens, Schlüssel, Passwörter, EBICS-Schlüssel oder Zertifikate, auch
   nicht als Beispielwert in echter Form. Wo ein Wert hingehört, steht der Ort (Vault,
   Anmeldeinformationsspeicher), nie der Wert.

Geprüft wird das bei jedem Merge: Der Secret-Scan (gitleaks, samt IBAN- und Mail-Regel) läuft
über alle Branches, dazu kommen eine Suchliste im Prüfbericht und das Review.

## 7. Beiträge

Es gilt [`CONTRIBUTING.md`](CONTRIBUTING.md). Für Rezepte zusätzlich:

- **Neu schreiben, nicht bereinigen.** Ein Rezept entsteht aus der Erfahrung mit einem Use
  Case, nicht aus dessen Betriebsdokument. Wer eine Kundendatei „kundenfrei macht", lässt
  zuverlässig etwas stehen.
- **Stand ehrlich:** `erprobt` nur, wenn es gegen eine Anlage gelaufen ist; `belegt` nur im
  Betrieb bei einem Kunden. Im Abschnitt 0 steht, woraus.
- **Grenzen sind Pflicht.** Ein Rezept ohne Abschnitt „Grenzen" wird nicht aufgenommen.
- **Keine eigene Spec im Rezept** (§5).
- **Die drei Punkte aus §6.**

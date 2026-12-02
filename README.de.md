# januaport-recipes

[English](README.md) · **Deutsch**

Rezepte für JanuaPort: Use-Case-Muster, die eine KI und ein Mensch gemeinsam auf einer JanuaPort-Anlage bauen.

JanuaPort ist ein self-hosted MCP-Gateway. Es verbindet KI-Assistenten fein berechtigt mit den
bestehenden Systemen eines Unternehmens und protokolliert die Zugriffe in einem append-only Audit-Log. Der
Kern von JanuaPort ist proprietäre Software der JanuaPort GmbH und nicht Teil dieses Repositorys. Dieses
Repository ist einer der offenen Ränder darum herum.

- **Lizenz:** Apache License 2.0 ([`LICENSE`](LICENSE), [`NOTICE`](NOTICE))
- **Links:** [januaport.ai](https://januaport.ai) · [Sicherheitsrichtlinie](SECURITY.md) · [Beiträge](CONTRIBUTING.md)

Keine Kundendaten, keine Schlüssel, keine Betreiberwerte in diesem Repository.

---

## Was hier liegt

Ein **Rezept** beschreibt, was eine KI zusammen mit einem Menschen braucht, um einen Use Case auf einer
JanuaPort-Anlage aufzubauen: Integrationen, Kartei-Satzarten, Zugänge, eine Agenten-Anweisung, Skripte und
Prüfsteine. Aufbau und Regeln: [`REZEPT-FORMAT.md`](REZEPT-FORMAT.md).

App-Rezepte enthalten lesbare Browser-Quellen und die Anleitung zum Import als
unkomprimiertes TAR mit `jnpt app import`. Der Import bleibt immer gestoppt;
Träger, Teams, Pins, offene Punkte und das ausdrückliche Live-Schalten liegen
beim Betreiber. Siehe [App-Rezept](REZEPT-FORMAT.md#app-rezept) und
[Prüfung](pruefung/app-rezepte/README.md).

Jedes Rezept nennt seinen Stand ehrlich, in drei Stufen: **durchdacht** (ausgearbeitet, kein Lauf),
**erprobt** (gegen eine Anlage gelaufen) und **belegt** (im Betrieb bei einem Kunden).

| Rezept | Ziel | Stand |
|---|---|---|
| [`rezepte/steuer-app`](rezepte/steuer-app/REZEPT.md) | Zeitpläne ansehen, an/aus schalten und ein vorhandenes Geräte-Setup über die Steuer-Werkzeuge auslösen. | **Durchdacht.** Kern-Ladeprüfung und Import geprüft; Anlagenbeleg offen. |
| [`rezepte/monitor-app`](rezepte/monitor-app/REZEPT.md) | Den kuratierten Use-Case-Monitor im Browser lesen. | **Durchdacht.** Kern-Ladeprüfung und Import geprüft; Anlagenbeleg offen. |
| [`rezepte/orderdesk-app`](rezepte/orderdesk-app/REZEPT.md) | Kleine PC-App mit englischer Oberfläche für Vorführungen: offene Aufträge ansehen, einen in der Kartei zum Nachfassen markieren und ein Geräte-Setup am PC starten. Nur Demo-Daten. | **Durchdacht.** Quellprüfung und Lauf im Headless-Browser gegen synthetische Antworten bestanden; native Prüfung im PC-Fenster und Anlagenbeleg offen. |
| [`rezepte/drehbuch-desktop-schritt`](rezepte/drehbuch-desktop-schritt/REZEPT.md) | Ein Drehbuch-Agent bereitet in der Kartei vor, ein gepinntes Python-Skript führt den Desktop-Schritt aus und die KI wertet das Kartei-Ergebnis aus. | **Durchdacht.** Stufe 2; gemeinsame Live-Abnahme mit der Anlage offen. |
| [`rezepte/geo-stichprobe`](rezepte/geo-stichprobe/README.md) | Nennung und Zitat von januaport.ai bei 13 festen Fragen an zwei KI-Suchen als datensparsames Trend-Signal messen. | **Erprobt.** Stufe 2; auf einer Anlage gelaufen (03.11.2026, 13 × 2 Fragen, 26 Kartei-Sätze). |
| [`rezepte/pvs-desktop-rpa`](rezepte/pvs-desktop-rpa/README.md) | PVS-Annahme und zwei Monitor-Ansichten mit Python-Fachkern, synthetischem Mock und Offline-Tests vorbereiten. | **Durchdacht.** Echter Adapter und Ergebnisübergabe an den Läufer offen. |
| [`rezepte/python-bibliotheken-bauen`](rezepte/python-bibliotheken-bauen/README.md) | Aus einer kurzen requirements.in Wheels für Python 3.12 und ein Hash-Lock bauen, gegenprüfen und als PR im Betreiber-Repository vorschlagen. | **Erprobt.** Stufe 2; belegt mit Linux-Server-Pins (Showcase, 29.10.); Windows-Desktop-Pins durchdacht. |
| [`rezepte/zahlungseingang`](rezepte/zahlungseingang/REZEPT.md) | Die KI ordnet Zahlungseingänge aus dem Kontoauszug Belegen zu, ein Mensch gibt je Fall frei, ein Roboter bucht in einem Fachsystem ohne Schnittstelle. | **Erprobt.** Bei einem Pilotkunden gegen den echten Betrieb gelaufen; die Abnahme steht aus. Satzart, Anweisung und Roboter-Skripte sind für die Veröffentlichung neu geschrieben. |

Baue die Order-Desk-App aus app/ auf der Zielanlage auf. Lies REZEPT.md und den
Abschnitt App-Rezept in REZEPT-FORMAT.md. Verwende nur die vom Kern beschriebenen
Manifestfelder und die sieben Werkzeuge aus app/jnpt.app.json. Der App-Name ist orderdesk
(Hostname unter apps.<Domain>); der Rezeptordner bleibt orderdesk-app. Die Datei
app/mcp.js ist die unveränderte Brücke der Steuer-App; ändere sie nicht.

Das Manifest vergibt keine Rechte. Lass den Betreiber <TRAEGER_ID> und <TEAMS> bestimmen und
dem Träger geben: Lesen auf demo_wawi_list_open_orders, demo_wawi_get_order und
demo_nachfassen_search, Schreiben auf demo_nachfassen_add und demo_nachfassen_update (Kartei
demo_nachfassen, Team <TEAM>), das gemeinsame Recht run_control:run_control und desktop:<PIN>
für den Geräte-Pin. Voraussetzung am Gerät sind der Pin desktop_echo und das Setup demo_echo;
prüfe die vollständige Trägerdeckung der Laufrechte. Passt das Team der Kartei nicht zu
Buchhaltung, ändere die Konstante TEAM oben in app/app.js in einer neuen, geprüften Fassung.

Führe die Quell- und Kernprüfung aus und die Tests der Hilfsfunktionen
(node --test rezepte/orderdesk-app/logic.test.mjs). Erzeuge das deterministische TAR aus app/
und importiere administrativ mit neuer Träger-ID. Halte fassung und die vollständige Liste
offene_punkte fest. Der Import ist nie live und bleibt auch beim Wiederimport gestoppt.

Lass den Betreiber jeden offenen Punkt sowie Browser-Apphost, Listener und SSO prüfen und die
geprüfte Fassung ausdrücklich live schalten. Prüfe danach Lesen, Abbrechen und je einen
bestätigten Schreibauftrag (Neuanlage und Update) anhand von Audit und Zählern. Das Starten
eines Setups hat keinen Rückweg. Nach unklarem Schreibergebnis zuerst die Nachfass-Liste prüfen,
nicht blind wiederholen. Es gibt nur Demo-Daten. Zeige keinen Kundennamen und berichte nur Zähler
und Befunde, keine Inhalte oder Zugangsdaten.

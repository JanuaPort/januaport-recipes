# Python-Bibliotheken bauen

Arbeite im Skriptordner `<ordner>` für Ziel `<linux oder windows>`.
Schlage Paketnamen und erforderliche Versionsgrenzen in `requirements.in` vor.
Verwende eine Anforderung je Zeile. Starte den Build nach der Paketwahl durch
den Menschen. Lege den PR mit Lock und Wheels zur Prüfung vor; berichte nur
Paketnamen, Versionen, Größe und Prüfergebnis.

Herkunft ist PyPI, geprüft sind nur die Hashes.
Der Betreiber prüft Auswahl und Lizenzen. Der Mensch prüft und mergt den PR
und pinnt anschließend den Commit wie bisher. Baue und pinne nicht am Läufer.
Bei fehlendem Wheel eine andere Paketversion vorschlagen oder das Paket weglassen.
Bei einem Fehler vor der Veröffentlichung die letzte erfolgreiche Ausgabe behalten.
Ein lokaler Build zur Zeit; Linux- und Windows-Ziele in getrennte Skriptordner legen.

Nutzen mehrere Skripte dieselben Bibliotheken, baue ein geteiltes Paket unter
`pakete/<name>/<nummer>` (name aus a-z, 0-9, _ und -; nummer ab 1 ohne führende Null).
Ändere nie eine bestehende Nummer und lösche keine, um sie neu zu bauen; lege die
nächste Nummer an. Die Eingabe steht in `pakete/<name>/requirements.in`, nie im
Nummernordner; dort liegen nur `requirements.lock` und `wheels/`.
Das Skript verweist im Manifest mit
`requirements: pakete/<name>/<nummer>/requirements.lock` und hat dann kein eigenes
Lock und kein `wheels/`. Das braucht JanuaPort ab 1.22.0 und je nach Ziel den
Skript-Läufer ab 1.5.0, den Windows-Läufer ab 1.2.0 (Pins aus Git: dazu
Skript-Läufer ab 1.6.0) oder den Linux-Läufer ab 0.3.1. Pins auf Linux-Servern
kommen nur aus dem Skript-Speicher; dort importiert ein Mensch das Paket.
Sage dem Menschen ehrlich: Auf Geräten sind bisher nur reine Python-Pakete belegt,
keine Pakete mit Binär-Wheels.

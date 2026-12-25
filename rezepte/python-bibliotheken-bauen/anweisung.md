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
nächste Nummer mit eigener `requirements.in` an.
Sage dem Menschen ehrlich: Die Läufer verstehen den Paketverweis im Skript-Manifest
noch nicht. Er ist im Bau und erst mit einem kommenden Release nutzbar; erfinde
keine Manifest-Angabe dafür.

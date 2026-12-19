# Vision – „Die vergessene Expedition“

> Arbeitstitel. Projekt-Codename: `expedition-22`.

## Ein Satz

Ein charmantes 3D-Rollenspiel im Browser, in dem eine Gruppe beweglicher Spielzeugfiguren durch eine liebevoll gebaute Klötzchen-Diorama-Welt zieht und in rundenbasierten Kämpfen mit **Timing, Parieren und Gruppen-Kombos** gegen die „Graue Flut“ antritt.

## Die Idee in drei Zutaten

| Zutat | Was wir übernehmen | Was wir **nicht** übernehmen |
| --- | --- | --- |
| Expedition-RPG (Vorbild: Expedition 33) | Gruppe auf Expedition, rundenbasierte Kämpfe mit aktiver Verteidigung, Bosskämpfe mit eigenen Regeln | Geschichte, Figuren, Namen, Malerin-Motiv, Optik |
| Klötzchen-Spiele (Vorbild: LEGO-Spiele) | Humor, zerstörbare Kisten, Sammel-Taler, Geheimnisse, Figurenfähigkeiten zum Lösen von Hindernissen | Markenzeichen, Original-Steine, Lizenzfiguren |
| Spielzeugfiguren (Vorbild: Playmobil-Proportionen) | Großer Kopf, einfacher Körper, C-Hände, einfache Gesichter | Original-Modelle, Logos, Markennamen |

Weitere Zutaten: Paper Mario (übersichtliche Kampfbühne, Timing-Treffer), Octopath Traveler (Schwächen brechen Schilde), Zelda (kleine Umgebungsrätsel), Darkest Dungeon (Vorräte und Entscheidungen als spätere Ausbaustufe).

**Wichtig:** Wir bauen kein Spiel nach. Welt, Geschichte, Figuren und Grafik sind eigenständig. Die Begriffe „Playmobil“ und „LEGO“ sind Marken und tauchen im Spiel selbst nicht auf – im Spiel heißt es „Spielzeugfiguren“ und „Klötzchen“.

## Die Geschichte (eigenständig)

Die Welt ist ein Spielzeugland – ein riesiges Diorama auf einem vergessenen Dachboden. Vor 22 Jahren brach die **22. Expedition** aus dem Grenzdorf auf, um herauszufinden, woher der graue Staub kommt, der langsam alles überzieht. Sie kam nie zurück.

Wo die **Graue Flut** hinkommt, verlieren Dinge ihre Farbe, Figuren werden steif und Tiere wild. Die Dorfbewohner sagen: „Was vergessen wird, wird grau.“

Ritter **Konrad**, die Magierin **Mira** und die Waldläuferin **Wren** folgen den Spuren der verschollenen Expedition. Am Ende wartet nicht ein böser Zauberer, sondern die **Spieluhr-Königin** im Turm aus Kartons – die Figur, die seit Jahrzehnten darauf wartet, dass jemand wieder mit ihr spielt.

Leitmotiv: **Farbe = Erinnerung.** Jedes befreite Gebiet bekommt seine Farben zurück. Das ist zugleich unser wichtigstes visuelles Fortschrittssignal.

## Die Gebiete (Gesamtspiel)

1. **Das Grenzdorf** – Start, Händlerin, Schmied, erste Quests. *(MVP)*
2. **Der verwunschene Wald** – Pilzlinge, Käfer, Ruine, Schrein, Boss Moosbart der Waldtroll. *(MVP)*
3. **Die versunkene Stadt** – Wasser, Aufziehmaschinen, Unterwasser-Ruinen, Erfinder Tüftel tritt bei.
4. **Das vergessene Schlachtfeld** – Zinnsoldaten-Skelette, alte Rüstungen, Festung.
5. **Der Turm aus Kartons** – Finale mit mehreren Bossphasen und Auflösung.

Jedes Gebiet hat: einen offensichtlichen Hauptweg, einen schwereren Nebenweg mit besserer Belohnung, versteckte Stellen, kleine Nebenquests und einen Boss.

## Die Säulen des Spiels

1. **Erkunden macht Spaß** – Überall ist etwas zu zerschlagen, zu finden oder zu öffnen. Jede Figur kann etwas, was die anderen nicht können.
2. **Kämpfe sind aktiv** – Rundenbasiert, aber jede Aktion verlangt Aufmerksamkeit: Timing beim Angriff, Ausweichen und Parieren bei der Verteidigung.
3. **Die Gruppe zählt** – Schwächen, Schilde und Kombos belohnen eine durchdachte Zusammenstellung.
4. **Die Welt reagiert** – Besiegte Bosse färben Gebiete wieder ein, gerettete Figuren eröffnen Händler und Wege.
5. **Klein, aber liebevoll** – Zehn gute Gegner statt hundert mittelmäßiger.

## Die Figuren

| Figur | Rolle | Im Kampf | In der Welt |
| --- | --- | --- | --- |
| **Konrad**, Ritter | Tank / Nahkampf | Schwert, Schildabwehr, Betäuben, starke Konter | Bricht rissige Mauern auf |
| **Mira**, Magierin | Magie / Unterstützung | Feuer, Eis, Blitz, Heilung | Öffnet magische Barrieren |
| **Wren**, Waldläuferin | Fernkampf / Tempo | Pfeile, kritische Treffer, Schwachstellen markieren | Entdeckt versteckte Pfade |
| **Tüftel**, Erfinder *(nach MVP)* | Technik | Bomben, Aufzieh-Helfer, Rüstung verbessern | Repariert Maschinen |

## Das Kampfsystem

- **Runden nach Tempo.** Wer schneller ist, handelt früher.
- **Energie.** Normale Angriffe laden Energie, Fähigkeiten verbrauchen sie.
- **Timing-Angriff.** Ein Zeiger läuft über eine Leiste: *Perfekt* = 150 %, *Gut* = 100 %, *Daneben* = 60 % Schaden.
- **Aktive Verteidigung.** Ein Ring schrumpft auf das Ziel zu.
  - *Ausweichen* (Umschalt): großzügiges Fenster, kein Schaden.
  - *Parieren* (Leertaste): enges Fenster, kein Schaden **und** Gegenangriff. Knapp daneben = *Blocken*, halber Schaden.
  - Gegner greifen teilweise mehrfach im eigenen Rhythmus an.
- **Schwächen & Schilde.** Gegner haben Schilde. Treffer mit ihrer Schwäche (Schwert, Pfeil, Feuer, Eis, Blitz) brechen ein Schild. Ohne Schilde ist der Gegner **gebrochen**: Er setzt eine Runde aus und nimmt +50 % Schaden.
- **Kombos.** Zwei Figuren mit genug Energie führen gemeinsam eine Spezialaktion aus, z. B. *Feuerfessel* (Konrad hält fest, Mira zündet).
- **Bosse** haben eigene Regeln: Moosbart lädt einen Stampfangriff auf, den man nur durch Brechen seiner Schilde unterbrechen kann.

## Grafik-Leitlinien

- Low-Poly aus Grundformen, bewusst „Spielzeug“: glänzender Kunststoff, abgerundete Kanten, satte Farben.
- Boden aus großen Klötzchen-Platten mit Noppen – die Welt ist ein Diorama mit sichtbarer Kante.
- Übergroße Pilze, Blumen, Bäume aus Kegeln und Kugeln.
- Vor dem Boss: entsättigte, graue Waldfarben. Danach: volle Farbe.
- Einfache, übertriebene Animationen: Hüpfen, Wackeln, Umfallen.

## Was wir bewusst nicht tun

Keine Open World, keine Multiplayer-Funktion, keine realistische Physik, keine eingesprochenen Sprachaufnahmen, keine Gesichtsanimation, keine hundert Gegnertypen. Dialoge werden dagegen mit den Stimmen des Systems (Web Speech API) vorgelesen, jeder Sprecher mit eigener Stimmfarbe.

## Erfolgskriterium für das MVP

> Macht es Spaß, durch die Welt zu laufen, Dinge zu entdecken und die Kämpfe zu spielen?

Ein Durchlauf von 30–60 Minuten, bei dem Testspieler ohne Erklärung verstehen, wie Timing und Parieren funktionieren, und den Boss im zweiten oder dritten Versuch schaffen.

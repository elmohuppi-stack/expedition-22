# Die vergessene Expedition

Ein Spielzeugfiguren-Rollenspiel im Browser. Eine Gruppe beweglicher Figuren zieht durch eine
liebevoll gebaute Klötzchen-Welt, kämpft in rundenbasierten Gefechten mit **Timing, Parieren und
Gruppen-Kombos** und vertreibt die Graue Flut, die Farben und Erinnerungen verschluckt.

Dies ist der **vertikale Prototyp** (Gebiete 1 und 2: Grenzdorf und verwunschener Wald).
Vision und Plan stehen in [`docs/VISION.md`](docs/VISION.md) und [`docs/PLAN.md`](docs/PLAN.md).

## Starten

Voraussetzung: Node.js 18 oder neuer.

```bash
npm install
npm run dev        # Entwicklungsserver, öffnet http://localhost:5173
```

Produktionsbuild:

```bash
npm run build      # schreibt nach dist/
npm run preview    # lokale Vorschau des Builds
```

## Steuerung

| Taste | Erkunden | Kampf |
| --- | --- | --- |
| WASD / Pfeile | Laufen | Menü wählen (W/S, Pfeile), 1–9 direkt |
| Umschalt | Rennen | Ausweichen (bei Verteidigung) |
| Leertaste | Springen | Angriff im goldenen Feld bestätigen; **parieren** bei Verteidigung |
| F | Schlagen (Kisten, Überraschungsangriff) | – |
| E / Enter | Sprechen, Truhe öffnen, Objekt benutzen | Bestätigen |
| Tab | Figur an der Spitze wechseln | – |
| J / I | Journal / Gruppe | – |
| Esc | Pausenmenü | Zurück |
| M | Ton an/aus | – |
| Maus ziehen, Mausrad, ←→ | Kamera drehen und zoomen | – |

Alle Tasten lassen sich auch mit der Maus bedienen (Menüs anklicken, Zielmarker anklicken).

**Gamepad** (Standard-Belegung, z. B. Xbox- oder PlayStation-Controller im Browser):
linker Stick laufen und drehen · rechter Stick Kamera · D-Pad wie Pfeiltasten · A bestätigen, sprechen, angreifen ·
B zurück · X springen, parieren · Y schlagen · RT rennen, ausweichen · LB Gruppe · RB Figur wechseln ·
Select Journal · Start Pause. Der Controller muss vor dem Start mit einem Tastendruck „aufgeweckt“ werden.

## Spielprinzip

- **Erkunden:** Offene Wege, versteckte Pfade, Kisten und Fässer zum Zerschlagen, Truhen, Farbkristalle.
  Jede Figur kann in der Welt etwas, das die anderen nicht können:
  - **Konrad** (Ritter) bricht rissige Mauern auf.
  - **Mira** (Magierin) löst magische Barrieren.
  - **Wren** (Waldläuferin) liest Spuren und findet versteckte Trittsteine.
- **Kampf:** Reihenfolge nach Tempo. Jede Figur hat Energie (max. 9).
  - *Angriff:* Ein Zeiger läuft über eine Leiste. Trifft er das goldene Feld, gibt es Bonusschaden.
  - *Verteidigung:* Ein Ring schrumpft auf die Figur zu. **Leertaste** im richtigen Moment = perfekte
    Parade (kein Schaden, Gegenangriff). **Umschalt** = Ausweichen. Knapp daneben = Blocken (halber Schaden).
  - *Schwächen und Schilde:* Trifft man die Schwäche eines Gegners, bricht ein Schild. Ohne Schilde ist
    der Gegner gebrochen: Er setzt aus und nimmt mehr Schaden.
  - *Kombos:* Zwei Figuren mit genug Energie führen gemeinsam eine Aktion aus.
  - *Boss Moosbart:* Lädt alle drei Züge den Erdbebenstampf auf. Brechen seiner Schilde unterbricht ihn.
    Unter der Hälfte seiner Lebenspunkte wird er wütend.
- **Fortschritt:** Levelaufstieg mit neuen Fähigkeiten, Waffen beim Schmied (Taler + Kristalle),
  Tränke bei Pia, Quests im Journal. Besiegte Gegner bleiben besiegt, und nach dem Boss kehren die Farben zurück.
- **Speichern:** Automatisch im Browser (LocalStorage) alle 20 Sekunden und nach jeder wichtigen Änderung.
  Im Titelmenü gibt es „Fortsetzen“.
- **Entspannter Modus:** Größere Timing-Fenster und weniger Schaden, im Titelmenü oder in der Pause einstellbar.

## Projektstruktur

```
index.html                 Einstieg (HTML-Gerüst)
vite.config.js
docs/
  VISION.md                Vision, Figuren, Welt, Kampfsystem
  PLAN.md                  Phasen, Architektur, Risiken, Backlog
src/
  main.js                  startet das Spiel
  engine/
    Game.js                Zustandsmaschine (Titel, Erkunden, Dialog, Menü, Kampf), Spielschleife
    Input.js               Tastatur und Maus, Druckzeitpunkte für präzises Timing
    Audio.js               Synthetische Soundeffekte (Web Audio API, keine Dateien)
    Tween.js               Animationshilfen, als Promises verkettbar
    util.js                Mathe und Zufall (deterministisch für die Welt)
  world/
    World.js               Gebiete Dorf, Wald, Ruine, Schrein, See; Kollision; Graue Flut
    Explorer.js            Spielersteuerung, Kamera, Gefolge, Gegner-Patrouillen, Interaktionen
    Props.js               Bäume, Pilze, Häuser, Kisten, Truhen, Brunnen, Mauern ...
  characters/
    Figure.js              Spielzeugfiguren-Baukasten und Gegnermodelle, Animationen
    Party.js               Gruppe: Level, Werte, Erfahrung
  combat/
    Combat.js              Kampfbühne, Rundenablauf, Schaden, Schilde, Kombos, Menüs
    Timing.js              Angriffsleiste und Verteidigungsring
    EnemyAI.js             Zielwahl und Angriffsmuster der Gegner
  data/
    characters.js          Figuren, Fähigkeiten, Kombos
    enemies.js             Gegnertypen, Angriffe, Begegnungen in der Welt
    items.js               Gegenstände, Shop, Schmied
    quests.js              Quests
    npcs.js                Dorfbewohner und ihre Dialoge
  state/
    Save.js                Spielstand im LocalStorage
  ui/
    UI.js                  HUD, Dialoge, Panels (Journal, Gruppe, Shop, Schmiede, Pause)
    dom.js                 kleine DOM-Hilfsfunktionen
    style.css              Optik
```

## Technik

- **Three.js** für die 3D-Darstellung. Alle Figuren und Umgebungen sind aus Grundformen gebaut,
  es gibt bewusst keine externen Modelle und Texturen.
- **Vite** als Entwicklungsserver und Bundler. Ohne weitere Laufzeit-Abhängigkeiten.
- **Web Audio API** für Soundeffekte.
- **Zustand und Speicher:** Ein einziges `state`-Objekt, das in `Save.js` gespeichert wird.
  Inhalte (Gegner, Fähigkeiten, Quests) liegen als Daten in `src/data/`.

## Bekannte Einschränkungen

- Nur die ersten beiden Gebiete sind spielbar. Gebiet 3 bis 5 (versunkene Stadt, Schlachtfeld, Turm) sind noch nicht gebaut.
- Die Timing-Fenster sind nach Gefühl gewählt und noch nicht getestet. Ein Playtest mit 3–5 Personen ist der nächste Schritt (siehe `docs/PLAN.md`).
- Musik fehlt. Es gibt nur synthetische Effekte.
- Die Kampfbühne zeigt die Labels der Gegner teilweise überlappend, wenn viele Gegner gleichzeitig stehen.
- Der Spielstand liegt nur im Browser. Ein Wechsel des Browsers oder Löschen der Website-Daten löscht ihn.

## Hinweis zu Namen und Marken

„Playmobil“, „LEGO“, „Expedition 33“ und „Octopath“ sind Marken bzw. Titel anderer Anbieter.
Dieses Spiel ist ein eigenständiger Entwurf mit eigener Welt, eigener Geschichte und eigenen Figuren.
Die Marken tauchen im Spiel nicht auf.

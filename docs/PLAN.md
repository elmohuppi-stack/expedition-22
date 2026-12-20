# Entwicklungsplan

Die Zeitangaben sind grobe Planungswerte für einen fokussierten, KI-gestützten Entwicklungsprozess – keine Zusagen. Der größte Risikofaktor ist nicht die Technik, sondern die **Menge an Inhalten** (Gegner, Gebiete, Animationen, Texte).

## Stand heute: vertikaler Prototyp (Phase 0)

Dieser Prototyp beweist das komplette Spielprinzip in **zwei** Gebieten (Grenzdorf und verwunschener Wald), komplett aus Code-Geometrie – ohne Blender-Assets.

| Bereich | Umgesetzt im Prototyp |
| --- | --- |
| Erkundung | Third-Person-Kamera (Maus ziehen, Mausrad), WASD, Springen, Kollision, Figurenwechsel mit Tab |
| Welt | Klötzchen-Diorama, Dorf und Wald als getrennte Gebiete mit Tor und Vorschau hinter dem Zaun, Ruine, Schrein, versteckter Pfad, Boss-Lichtung, Graue Flut → Farbe nach dem Boss |
| Interaktion | Kisten/Fässer zerschlagen (Taler, Kristalle), Truhen, NPCs, Figurenfähigkeiten (Mauer, Barriere, Pfad) |
| Kampf | Eigene Kampfbühne, Tempo-Reihenfolge, Energie, Timing-Angriff, Ausweichen/Parieren/Blocken, Schwächen & Schilde, Kombos, Tränke |
| Gruppe | 3 spielbare Figuren, Rekrutierung, Level, Werte, neue Fähigkeiten durch Level |
| Gegner | 5 Gegnertypen + Boss Moosbart mit Spezialmechanik |
| Wirtschaft | Händlerin (Tränke), Schmied (Waffenstufen gegen Taler + Kristalle) |
| Quests | 10 Quests mit Journal |
| Speicher | Automatisches Speichern in LocalStorage, „Fortsetzen“ im Titelbildschirm |
| Menüs | Pausenmenü mit Reitern (Menü, Tastatur & Maus, Gamepad), Link zur Spieleübersicht auf Titel- und Pausenbildschirm, feste Panelhöhe, dunkle HP-Leiste mit hellem Balken |
| Sound | Synthetische Effekte über die Web Audio API; Dialoge als vorab erzeugte Gemini-TTS-Audiodateien (`npm run vertonen`, `public/audio/dialog/`), Browser-Stimmen als Notlösung (`src/engine/Speech.js`) |

## Phasen bis zum ersten runden MVP

| Phase | Inhalt | Aufwand | Ergebnis |
| --- | --- | --- | --- |
| 1 | Bewegung, Kamera, erste 3D-Welt | 1–2 Wochen | ✅ im Prototyp enthalten, Feinschliff: Kamera-Kollision, Steuerung per Gamepad |
| 2 | Figuren, Gegner, Kampfsystem | 2–3 Wochen | ✅ Kern enthalten; Körper der Figuren kommt als Blender-GLB mit Skelett und Knien (`public/models/basisfigur.glb`); der Gehzyklus ist aus Blender, Arme und Angriffe sind noch prozedural; offen: Angriffs- und Trefferanimation aus Blender, Köpfe/Frisuren/Rüstungen als Modelle, Gegner als GLB, Status-Effekte (Gift, Brand) |
| 3 | Gruppe, Inventar, Fähigkeiten | 2–3 Wochen | ✅ Grundlage enthalten; offen: Ausrüstungsslots, Fähigkeitenbaum, Accessoires |
| 4 | Quests, Dialoge, Spielgebiete | 3–4 Wochen | Teilweise; Gebietswechsel per Tor mit sichtbarer Vorschau ist umgesetzt; Level-Loader mit Datendateien und Lager am Brunnen sind umgesetzt; offen: Dialogsystem mit Verzweigungen, Gebiet 3 |
| 5 | Bosse, Balancing, Sound, Polishing | 2–4 Wochen | Musik (synthetisch) ist umgesetzt; offen: Partikel, Kamerafahrten, Balancing mit Testspielern |

Summe: ca. **10–16 Wochen** bis zu einem kleinen, runden Spiel mit 2–3 Gebieten.

## Nächste konkrete Schritte (Backlog, priorisiert)

1. **Playtest-Runde** mit 3–5 Personen: Werden Parieren und Timing ohne Erklärung verstanden? Zu schwer, zu leicht?
2. ✅ **Level-Loader**: Gebiete liegen als JSON in `src/data/gebiete/` (`geo.json` für die gemeinsame Geografie, `dorf.json`, `wald.json`). `src/data/gebiete.js` lädt sie und leitet die Torprüfung ab. Ein neues Gebiet ist eine JSON-Datei plus ein Eintrag in `gebiete.js`.
3. **Asset-Pipeline**: Ein Basis-Figurenmodell in Blender (GLB) mit Skelett, austauschbare Köpfe/Frisuren/Rüstungen.
4. **TypeScript-Migration** der Datenmodelle (Charaktere, Gegner, Items), sobald die Strukturen stabil sind.
5. ✅ **Lager am Brunnen** (Dorf): Rasten heilt die Gruppe, die Vorratskiste lagert Gegenstände ein, die Gruppe wählt den Anführer, und zwei Ausbauten (Schlafplätze: +15 % EP; Werkbank: −20 % Taler bei Waffen) kosten einmal Taler/Kristalle. Daten in `src/data/lager.js`. Offen: Lager an weiteren Orten, weitere Ausbauten.
6. **Gebiet 3 – die versunkene Stadt** mit Erfinder Tüftel und Wasser-/Maschinenrätseln.
7. ✅ **Musik**: synthetische Themen in `src/data/musik.js` (Dorf, Wald, Kampf, Boss), gespielt von `src/engine/Music.js`. Themenwechsel mit Überblendung; „Ton aus“ stummt auch die Musik. Offen: eigene Titelmusik, Musik per Audiodatei statt Synthese.
8. **Physik mit Rapier** nur dort, wo Rätsel sie brauchen (schiebbare Kisten, Wippen).

## Architektur

```
src/
├── main.js              Einstieg: Titelbildschirm, Spielstart
├── engine/
│   ├── Game.js          Zustandsmaschine (Erkunden / Kampf / Dialog / Menü), Spielschleife
│   ├── Input.js         Tastatur, Maus, Tasten-„Flanken“
│   ├── Audio.js         Synthetische Soundeffekte (Web Audio)
│   ├── Music.js         Hintergrundmusik: Planer und Überblendung der Themen
│   └── Tween.js         Kleine Animationshilfen
├── world/
│   ├── World.js         Aufbau eines Gebiets (Dorf, Wald, Ruine, Boss-Lichtung); Kollision; Farbwechsel; Vorschau des Nachbargebiets
│   ├── Props.js         Bäume, Pilze, Häuser, Kisten, Truhen, Klötzchen-Boden
│   └── Explorer.js      Spielersteuerung, Kamera, Interaktionen, Gegner-Patrouillen
├── characters/
│   ├── Figure.js        Spielzeugfiguren-Baukasten + Gegnermodelle
│   └── Party.js         Gruppe, Level, Werte, Ausrüstung
├── combat/
│   ├── Combat.js        Kampfbühne, Rundenablauf, Schaden, Schwächen, Kombos
│   ├── Timing.js        Timing-Leiste (Angriff) und Verteidigungsring (Parieren)
│   └── EnemyAI.js       Zielwahl und Angriffsmuster der Gegner
├── data/
│   ├── characters.js    Figuren, Fähigkeiten, Kombos
│   ├── enemies.js       Gegnertypen, Schwächen, Angriffsmuster
│   ├── gebiete.js       Lädt die Gebiete und baut die Torprüfung
│   ├── gebiete/         Gebietsdaten als JSON: geo.json, dorf.json, wald.json
│   ├── items.js         Gegenstände, Shop, Schmied
│   ├── lager.js         Lager am Brunnen: Ausbauten und ihre Boni
│   ├── musik.js         Musikthemen (Takt, Tonfolge, Klang)
│   └── quests.js        Quests
├── state/
│   └── Save.js          Spielstand, LocalStorage
└── ui/
    ├── UI.js            HUD, Dialoge, Menüs (Pause mit Reitern), Journal, Shop
    └── style.css
```

### Leitprinzipien

- **Daten statt Code** für Inhalte: neue Gegner, Fähigkeiten und Quests sind Einträge in `src/data/`.
- **Gebiete getrennt**: Jedes Gebiet ist eine eigene Szene. Sie wird beim Betreten aufgebaut und beim Verlassen entsorgt. Das Nachbargebiet ist nur als Sichtvorschau hinter dem Zaun zu sehen und hat dort keine Kollision.
- **Ein Zustand, ein Speicherort**: alles, was gespeichert wird, liegt in `state` (siehe `Save.js`).
- **Kampf in eigener Szene**: Erkundungsszene und Kampfbühne sind getrennt; der Wechsel ist billig und robust.
- **Keine Abhängigkeit außer Three.js**, bis ein echter Bedarf entsteht.

## Risiken

| Risiko | Gegenmaßnahme |
| --- | --- |
| Inhaltsmenge (Modelle, Gegner, Texte) | Baukasten-Figuren, wiederverwendbare Gegnerbasis, wenige, aber besondere Gegner |
| Timing fühlt sich im Browser unfair an | Fenster großzügig, visuelle + akustische Hinweise, Einstellbare Schwierigkeit |
| Markenrecht (Playmobil, LEGO, Expedition 33) | Eigene Namen, eigene Geschichte, eigene Modelle; Marken nie im Spiel nennen |
| Scope Creep | Jedes Gebiet erst nach Playtest des vorherigen |

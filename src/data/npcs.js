/**
 * Figuren im Dorf. talk(state) liefert Dialogzeilen [Sprecher, Text] und optional eine Aktion,
 * die das Spiel nach dem Dialog ausführt.
 */
export const NPCS = [
  {
    id: 'hilde', name: 'Hilde', x: -3.2, z: 40.2,
    look: { shirt: 0xc8463d, pants: 0x4a3a5a, hairStyle: 'long', hair: 0xb9b2a8, accent: 0xe8c547 },
    marker: (s) => !s.flags.talkedHilde,
    talk(s) {
      if (!s.flags.talkedHilde) {
        return {
          lines: [
            ['Hilde', 'Konrad! Gut, dass du da bist. Hast du es gesehen? Der Waldrand ist schon wieder grauer geworden.'],
            ['Hilde', 'Vor 22 Jahren brach die 22. Expedition auf, um die Graue Flut aufzuhalten. Keiner von ihnen kam zurück.'],
            ['Hilde', 'Alle Spuren führen zur Lichtung im Norden. Dort haust ein Waldtroll – Moosbart. Seit er da ist, wird alles grau.'],
            ['Konrad', 'Dann gehe ich hin. Allein wird das aber schwer.'],
            ['Hilde', 'Frag Mira im runden Turm. Und im Wald soll eine Waldläuferin von Pilzlingen eingekreist sein – hilf ihr!'],
            ['Hilde', 'Pia verkauft Tränke, Bernd verbessert Waffen. Beide nehmen Taler – Bernd will außerdem Farbkristalle.'],
            ['Hilde', 'Und schau beim alten Fritz am Lagerfeuer vorbei. Er weiß, wie man kämpft. Viel Glück, Expedition 23!'],
          ],
          action: 'talkedHilde',
        };
      }
      if (s.flags.bossDefeated) {
        return { lines: [
          ['Hilde', 'Sieh nur, der Wald hat seine Farben zurück! Die Kinder spielen schon wieder am Waldrand.'],
          ['Hilde', 'Aber Moosbart sagte, er sei nur „vergessen worden“ … Wer vergisst denn einen Troll? Die Spur führt weiter zur versunkenen Stadt.'],
        ] };
      }
      if (!s.party.includes('mira')) return { lines: [['Hilde', 'Mira wohnt im runden Turm im Osten des Dorfes. Sie ist etwas eigen, aber sehr mächtig.']] };
      if (!s.party.includes('wren')) return { lines: [['Hilde', 'Die Waldläuferin soll östlich des Waldwegs festsitzen, hinter dem ersten Wäldchen.']] };
      return { lines: [['Hilde', 'Ihr seid bereit, glaube ich. Moosbart wartet auf der Lichtung im Norden. Verbessert vorher eure Waffen bei Bernd!']] };
    },
  },
  {
    id: 'pia', name: 'Pia', x: 10, z: 45.1, rot: 0,
    look: { shirt: 0xe94f64, pants: 0x3f6fc4, hairStyle: 'pony', hair: 0x2a1d14, accent: 0xffffff },
    talk: () => ({ lines: [['Pia', 'Willkommen an Pias Trankstand! Alles frisch abgefüllt, garantiert ohne Grauschleier.']], action: 'shop' }),
  },
  {
    id: 'bernd', name: 'Bernd', x: -8.3, z: 50.4, rot: -0.6,
    look: { shirt: 0x6b4a2b, pants: 0x2f2f35, hairStyle: 'bowl', hair: 0x1d1d22, beard: 0x1d1d22, accent: 0x4a4d55 },
    talk: () => ({ lines: [['Bernd', 'Taler und Farbkristalle her – dann wird aus deinem Holzspielzeug eine richtige Waffe.']], action: 'smith' }),
  },
  {
    id: 'mira', name: 'Mira', x: 12, z: 39.2, rot: 0, recruit: 'mira',
    look: null, // nutzt das Aussehen aus data/characters.js
    marker: (s) => s.flags.talkedHilde && !s.party.includes('mira'),
    talk(s) {
      if (!s.flags.talkedHilde) return { lines: [['Mira', 'Ein Ritter vor meinem Turm? Sprich erst mit Hilde. Die plant doch wieder irgendwas.']] };
      return {
        lines: [
          ['Mira', 'Du willst in den grauen Wald? Endlich passiert mal was!'],
          ['Mira', 'Mein Feuer macht Pilzlingen Beine, mein Eis kühlt Irrlichter ab. Und magische Barrieren? Kinderspiel.'],
          ['Konrad', 'Willkommen bei der Expedition, Mira.'],
          ['System', 'Mira schließt sich an! Mit Tab wechselst du die Figur an der Spitze.'],
        ],
        action: 'joinMira',
      };
    },
  },
  {
    id: 'fritz', name: 'Opa Fritz', x: -5.4, z: 53.4, rot: 1.6,
    look: { shirt: 0x7a8f5a, pants: 0x5a4a3a, hairStyle: 'bowl', hair: 0xeeeeee, beard: 0xeeeeee },
    talk(s) {
      const tips = [
        [['Opa Fritz', 'Ich war Koch der 22. Expedition – der Einzige, der zurückkam. Lass dir ein paar Kampftipps geben.'],
          ['Opa Fritz', 'Wenn ein Ring auf dich zuschrumpft: Drück die LEERTASTE, genau wenn er den Kreis berührt. Perfekte Parade – kein Schaden und ein Gegenangriff!'],
          ['Opa Fritz', 'UMSCHALT ist Ausweichen: leichter zu treffen, bringt aber keinen Gegenangriff. Wer zu früh drückt, wird getroffen.']],
        [['Opa Fritz', 'Beim Angreifen läuft ein Zeiger über eine Leiste. Drück, wenn er im goldenen Feld ist – das gibt Bonusschaden und Energie.']],
        [['Opa Fritz', 'Jeder Gegner hat Schilde. Triffst du seine Schwäche, bricht ein Schild. Ohne Schilde ist er GEBROCHEN: er setzt aus und nimmt mehr Schaden.']],
        [['Opa Fritz', 'Zu zweit seid ihr stärker: Kombos kosten bei beiden Figuren Energie, treffen aber gewaltig.']],
        [['Opa Fritz', 'Mit F zerschlägst du Kisten. Und wenn du einen Gegner mit F erwischst, bevor er dich sieht, hast du einen Überraschungsvorteil.']],
      ];
      const i = (s.flags.fritzTip || 0) % tips.length;
      return { lines: tips[i], action: 'fritzTip' };
    },
  },
];

import { easeInOut } from './util.js';

/**
 * Minimaler Tween-Manager. Alles läuft über die Spielschleife (update(dt)),
 * damit Animationen und Wartezeiten im Kampf sauber als Promises verkettet werden können.
 */
export class Tweens {
  constructor() {
    this.list = [];
  }

  /** Animiert Zahlen-Eigenschaften eines Objekts, z. B. mesh.position. */
  to(obj, props, dur, ease = easeInOut) {
    const from = {};
    for (const k in props) from[k] = obj[k];
    return this.run(dur, (k) => {
      for (const p in props) obj[p] = from[p] + (props[p] - from[p]) * k;
    }, ease);
  }

  /** Ruft fn(k) mit k von 0 bis 1 auf. */
  run(dur, fn, ease = easeInOut) {
    return new Promise((resolve) => {
      this.list.push({ t: 0, dur: Math.max(dur, 0.0001), fn, ease, resolve });
    });
  }

  wait(sec) {
    return this.run(sec, () => {});
  }

  update(dt) {
    if (!this.list.length) return;
    const done = [];
    for (const tw of this.list) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.ease(k));
      if (k >= 1) done.push(tw);
    }
    if (done.length) {
      this.list = this.list.filter((t) => !done.includes(t));
      done.forEach((t) => t.resolve());
    }
  }
}

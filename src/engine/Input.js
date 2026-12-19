const BLOCK_DEFAULT = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

/**
 * Gamepad-Knöpfe (Standard-Belegung) auf bestehende Tastencodes. So greift die gesamte Tastenlogik
 * (Menüs, Kampf-Timing, Erkundung) ohne Änderungen. A bestätigt, X springt und pariert.
 */
const PAD_BUTTONS = {
  0: 'Enter', // A: bestätigen, Angriff, sprechen
  1: 'KeyQ', // B: zurück, schließen
  2: 'Space', // X: springen, parieren
  3: 'KeyF', // Y: schlagen
  4: 'KeyI', // LB: Gruppe
  5: 'Tab', // RB: Figur wechseln
  8: 'KeyJ', // Select: Journal (im Kampf wirkt es wie J: Angriff/Parade)
  9: 'Escape', // Start: Pausenmenü
  12: 'ArrowUp',
  13: 'ArrowDown',
  14: 'ArrowLeft',
  15: 'ArrowRight',
};
/** Gehaltene Knöpfe: RT lässt die Figur rennen und dient im Kampf als Ausweichen. */
const PAD_HELD = { 7: 'ShiftLeft' };
const PAD_DEADZONE = 0.15;
const PAD_NAV = 0.6;

/** Tastatur und Maus. "pressed" enthält nur die Tasten, die seit dem letzten Frame gedrückt wurden. */
export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressed = new Set();
    /** Zeitstempel (performance.now) des letzten Drucks je Taste – für präzises Parier-Timing. */
    this.pressTime = new Map();
    /** dx/dy: Linksziehen (Kamera); turnX: Rechtsziehen und seitliches Wischen (Umgebung drehen). */
    this.mouse = { dx: 0, dy: 0, wheel: 0, turnX: 0, dragging: false, turning: false };
    this.enabled = true;
    /** Gamepad: Sticks (-1..1, mit Totzone) und die Knöpfe, die gerade gehalten werden. */
    this.pad = { lx: 0, ly: 0, rx: 0, ry: 0 };
    this.padOn = new Set();
    this.navOn = new Set();

    /** Pointer-Lock: Die Maus ist im Spiel gefangen und liefert endlose Bewegung. Nur in der Erkundung erlaubt. */
    this.canvas = canvas;
    this.locked = false;
    this.lockAllowed = false;
    /** Wird aufgerufen, wenn die Maus unerwartet freigegeben wurde (z. B. durch ESC). */
    this.onLockLost = null;
    document.addEventListener('pointerlockchange', () => {
      const now = document.pointerLockElement === canvas;
      const was = this.locked;
      this.locked = now;
      if (was && !now) this.onLockLost?.();
    });

    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (BLOCK_DEFAULT.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      this.pressed.add(e.code);
      this.pressTime.set(e.code, e.timeStamp || performance.now());
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());

    // Linke Taste: Kamera ziehen und Angriff. Rechte Taste: Umgebung drehen.
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      this.mouse.lastX = e.clientX;
      this.mouse.lastY = e.clientY;
      if (this.lockAllowed && !this.locked) this.requestLock();
      if (e.button === 2) {
        this.mouse.turning = true;
        return;
      }
      if (e.button !== 0) return;
      this.mouse.dragging = true;
      this.pressed.add('Mouse0');
      this.pressTime.set('Mouse0', e.timeStamp || performance.now());
    });
    addEventListener('pointerup', () => {
      this.mouse.dragging = false;
      this.mouse.turning = false;
    });
    addEventListener('pointermove', (e) => {
      if (this.locked) {
        // Gefangene Maus: X dreht die Umgebung, Y neigt die Kamera
        this.mouse.turnX += e.movementX;
        this.mouse.dy += e.movementY;
        return;
      }
      if (this.mouse.dragging) {
        this.mouse.dx += e.clientX - this.mouse.lastX;
        this.mouse.dy += e.clientY - this.mouse.lastY;
      } else if (this.mouse.turning) {
        this.mouse.turnX += e.clientX - this.mouse.lastX;
      }
      this.mouse.lastX = e.clientX;
      this.mouse.lastY = e.clientY;
    });
    canvas.addEventListener('wheel', (e) => {
      // Trackpad: seitliches Wischen dreht die Umgebung, senkrechtes zoomt.
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) this.mouse.turnX -= e.deltaX * 0.5;
      else this.mouse.wheel += Math.sign(e.deltaY);
      e.preventDefault();
    }, { passive: false });
  }

  requestLock() {
    try {
      const p = this.canvas.requestPointerLock?.();
      p?.catch?.(() => {});
    } catch {
      /* Browser verweigert die Sperre – dann bleibt die Maus frei */
    }
  }

  /** Gibt die Maus frei, falls sie gerade gefangen ist. */
  releaseLock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  isDown(...codes) {
    return codes.some((c) => this.down.has(c));
  }

  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  /** Liefert die früheste Druckzeit der angegebenen Tasten in diesem Frame oder null. */
  pressedAt(...codes) {
    let t = null;
    for (const c of codes) {
      if (this.pressed.has(c)) {
        const pt = this.pressTime.get(c);
        if (t === null || pt < t) t = pt;
      }
    }
    return t;
  }

  /**
   * Liest den ersten verbundenen Gamepad aus. Knopf-Flanken landen in `pressed` (für den nächsten Frame),
   * gehaltene Knöpfe in `down`. Der linke Stick navigiert zusätzlich in Menüs (Pfeil-Ereignisse).
   */
  pollPad(now = performance.now()) {
    const pads = navigator.getGamepads?.() ?? [];
    const pad = Array.from(pads).find((p) => p && p.connected);
    if (!pad) {
      for (const code of this.padOn) this.down.delete(code);
      this.padOn.clear();
      this.navOn.clear();
      this.pad = { lx: 0, ly: 0, rx: 0, ry: 0 };
      return;
    }
    const dz = (v) => (Math.abs(v) < PAD_DEADZONE ? 0 : (v - Math.sign(v) * PAD_DEADZONE) / (1 - PAD_DEADZONE));
    const lx = dz(pad.axes[0] ?? 0), ly = dz(pad.axes[1] ?? 0);
    this.pad = { lx, ly, rx: dz(pad.axes[2] ?? 0), ry: dz(pad.axes[3] ?? 0) };

    const held = {};
    for (const [i, c] of Object.entries({ ...PAD_BUTTONS, ...PAD_HELD })) held[c] = !!pad.buttons[i]?.pressed;
    for (const [code, on] of Object.entries(held)) {
      if (on && !this.padOn.has(code)) {
        this.padOn.add(code);
        this.down.add(code);
        this.pressed.add(code);
        this.pressTime.set(code, now);
      } else if (!on && this.padOn.has(code)) {
        this.padOn.delete(code);
        this.down.delete(code);
      }
    }

    const nav = { ArrowUp: ly < -PAD_NAV, ArrowDown: ly > PAD_NAV, ArrowLeft: lx < -PAD_NAV, ArrowRight: lx > PAD_NAV };
    for (const [code, on] of Object.entries(nav)) {
      if (on && !this.navOn.has(code)) {
        this.navOn.add(code);
        this.pressed.add(code);
        this.pressTime.set(code, now);
      } else if (!on) this.navOn.delete(code);
    }
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.dx = 0;
    this.mouse.dy = 0;
    this.mouse.wheel = 0;
    this.mouse.turnX = 0;
    // Nach dem Leeren: Gamepad-Flanken gelten für den nächsten Frame.
    this.pollPad();
  }
}

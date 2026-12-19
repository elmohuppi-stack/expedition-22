const BLOCK_DEFAULT = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

/** Tastatur und Maus. "pressed" enthält nur die Tasten, die seit dem letzten Frame gedrückt wurden. */
export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressed = new Set();
    /** Zeitstempel (performance.now) des letzten Drucks je Taste – für präzises Parier-Timing. */
    this.pressTime = new Map();
    /** dx/dy: Linksziehen (Kamera); turnX: Rechtsziehen und seitliches Wischen (Figur drehen). */
    this.mouse = { dx: 0, dy: 0, wheel: 0, turnX: 0, dragging: false, turning: false };
    this.enabled = true;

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

    // Linke Taste: Kamera ziehen und Angriff. Rechte Taste: Figur drehen.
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
        // Gefangene Maus: X dreht die Figur, Y neigt die Kamera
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
      // Trackpad: seitliches Wischen dreht die Figur, senkrechtes zoomt.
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

  endFrame() {
    this.pressed.clear();
    this.mouse.dx = 0;
    this.mouse.dy = 0;
    this.mouse.wheel = 0;
    this.mouse.turnX = 0;
  }
}

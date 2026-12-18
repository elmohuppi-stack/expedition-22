const BLOCK_DEFAULT = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

/** Tastatur und Maus. "pressed" enthält nur die Tasten, die seit dem letzten Frame gedrückt wurden. */
export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressed = new Set();
    /** Zeitstempel (performance.now) des letzten Drucks je Taste – für präzises Parier-Timing. */
    this.pressTime = new Map();
    this.mouse = { dx: 0, dy: 0, wheel: 0, dragging: false };
    this.enabled = true;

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

    canvas.addEventListener('pointerdown', (e) => {
      this.mouse.dragging = true;
      this.mouse.lastX = e.clientX;
      this.mouse.lastY = e.clientY;
      this.pressed.add('Mouse0');
      this.pressTime.set('Mouse0', e.timeStamp || performance.now());
    });
    addEventListener('pointerup', () => (this.mouse.dragging = false));
    addEventListener('pointermove', (e) => {
      if (!this.mouse.dragging) return;
      this.mouse.dx += e.clientX - this.mouse.lastX;
      this.mouse.dy += e.clientY - this.mouse.lastY;
      this.mouse.lastX = e.clientX;
      this.mouse.lastY = e.clientY;
    });
    canvas.addEventListener('wheel', (e) => {
      this.mouse.wheel += Math.sign(e.deltaY);
      e.preventDefault();
    }, { passive: false });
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
  }
}

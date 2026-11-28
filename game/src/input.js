// Keyboard, mouse and pointer-lock plumbing. Clicks are exposed as short-lived
// requests so a frame can act on them without losing one between updates.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.jumpQueued = false;
    this.lookDX = 0;
    this.lookDY = 0;
    this.breakQueued = false;
    this.placeQueued = false;
    this.selectQueued = 0;
    this.wheelQueued = 0;
    this.locked = false;
    this.onEscape = null;
    this.onLockChange = null;

    window.addEventListener('keydown', (event) => {
      if (event.code === 'Escape') {
        if (this.onEscape) this.onEscape();
        return;
      }
      if (event.code === 'Space') {
        this.jumpQueued = true;
        event.preventDefault();
      }
      if (/^Digit[1-5]$/.test(event.code)) this.selectQueued = Number(event.code.slice(5));
      if (event.code === 'KeyR' && this.onRestart) this.onRestart();
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.jumpQueued = false;
    });

    canvas.addEventListener('mousedown', (event) => {
      if (!this.locked) return;
      if (event.button === 0) this.breakQueued = true;
      if (event.button === 2) this.placeQueued = true;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());

    window.addEventListener('mousemove', (event) => {
      if (!this.locked) return;
      this.lookDX += event.movementX || 0;
      this.lookDY += event.movementY || 0;
    });

    window.addEventListener('wheel', (event) => {
      if (!this.locked) return;
      this.wheelQueued += Math.sign(event.deltaY);
      event.preventDefault();
    }, { passive: false });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  }

  isDown(code) {
    return this.keys.has(code);
  }

  consumeJump() {
    const value = this.jumpQueued;
    this.jumpQueued = false;
    return value;
  }

  consumeLook() {
    const delta = { x: this.lookDX, y: this.lookDY };
    this.lookDX = 0;
    this.lookDY = 0;
    return delta;
  }

  consumeBreak() {
    const value = this.breakQueued;
    this.breakQueued = false;
    return value;
  }

  consumePlace() {
    const value = this.placeQueued;
    this.placeQueued = false;
    return value;
  }

  consumeSelect() {
    const value = this.selectQueued;
    this.selectQueued = 0;
    return value;
  }

  consumeWheel() {
    const value = this.wheelQueued;
    this.wheelQueued = 0;
    return value;
  }

  requestLock() {
    const result = this.canvas.requestPointerLock?.();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  }

  releaseLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  resetTransient() {
    this.jumpQueued = false;
    this.breakQueued = false;
    this.placeQueued = false;
    this.lookDX = 0;
    this.lookDY = 0;
    this.keys.clear();
  }
}

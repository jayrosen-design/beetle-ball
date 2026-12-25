// One thumb anywhere rolls the ball. A second finger or the right mouse button looks around. Keys and gamepads work too.
import { clamp } from './util.js';

const REACH = 58; // pixels from the resting point to the ring
const FULL = 30; // pixels to full speed: a thumb that rests anywhere near the ring rolls as fast as one on it
const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyQ: 'lookLeft', KeyE: 'lookRight' };

export default class Input {
  constructor(surface, stick) {
    this.surface = surface;
    this.stick = stick;
    this.knob = stick.firstElementChild;
    this.on = false;
    this.down = new Set();
    this.move = null; // the finger that rolls
    this.look = null; // the finger that turns the view
    this.turned = 0;
    this.onDash = () => {};
    this.onPause = () => {};
    this.onTouch = () => {};

    surface.addEventListener('pointerdown', (e) => this.press(e));
    surface.addEventListener('pointermove', (e) => this.drag(e));
    ['pointerup', 'pointercancel'].forEach((n) => window.addEventListener(n, (e) => this.lift(e)));
    surface.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // a long press must stay a thumb that rolls, not a menu or a magnifier
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (!this.on) return;
      if (e.code === 'Escape' || e.code === 'KeyP') { this.onPause(); return; }
      if (e.target.closest?.('button')) return;
      if (e.code === 'Space' || e.code.startsWith('Shift')) { e.preventDefault(); if (!e.repeat) this.onDash(); } else if (KEYS[e.code]) { e.preventDefault(); this.down.add(KEYS[e.code]); this.onTouch('keys'); }
    });
    window.addEventListener('keyup', (e) => this.down.delete(KEYS[e.code]));
    window.addEventListener('blur', () => this.down.clear()); // keys only: a thumb on the glass is still there
  }

  release() {
    this.down.clear();
    this.move = null;
    this.look = null;
    this.stick.hidden = true;
  }

  press(e) {
    if (!this.on) return;
    e.preventDefault();
    document.activeElement?.blur?.();
    try { this.surface.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
    this.onTouch(e.pointerType);
    if (e.button === 2 || (this.move && !this.look)) this.look = { id: e.pointerId, x: e.clientX };
    else if (!this.move) {
      this.move = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
      this.show();
    }
  }

  drag(e) {
    if (!this.move && !this.look && this.on && e.buttons) this.press(e); // the finger was lost and is back
    else if (this.look?.id === e.pointerId) {
      this.turned += (e.clientX - this.look.x) * 0.006;
      this.look.x = e.clientX;
    } else if (this.move?.id === e.pointerId) {
      const m = this.move;
      m.x = e.clientX;
      m.y = e.clientY;
      // the resting point follows a thumb that wanders off
      const d = Math.hypot(m.x - m.x0, m.y - m.y0);
      if (d > REACH * 1.25) { const k = 1 - (REACH * 1.25) / d; m.x0 += (m.x - m.x0) * k; m.y0 += (m.y - m.y0) * k; }
      this.show();
    }
  }

  lift(e) {
    if (this.look?.id === e.pointerId) this.look = null;
    if (this.move?.id === e.pointerId) { this.move = null; this.stick.hidden = true; }
  }

  show() {
    const m = this.move;
    this.stick.hidden = false;
    this.stick.style.transform = `translate(${m.x0}px, ${m.y0}px)`;
    const [dx, dy] = [m.x - m.x0, m.y - m.y0];
    const k = Math.min(1, REACH / (Math.hypot(dx, dy) || 1));
    this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  }

  /** Where to roll, as right and forward in view, and how far the view was turned by hand. */
  read(dt) {
    let x = 0;
    let y = 0;
    if (this.move) {
      const [dx, dy] = [this.move.x - this.move.x0, this.move.y - this.move.y0];
      const d = Math.hypot(dx, dy);
      const k = d < 6 ? 0 : clamp((d - 2) / (FULL - 2), 0, 1) / d;
      x = dx * k;
      y = -dy * k;
    }
    const { down } = this;
    x += (down.has('right') ? 1 : 0) - (down.has('left') ? 1 : 0);
    y += (down.has('up') ? 1 : 0) - (down.has('down') ? 1 : 0);
    let turn = this.turned + ((down.has('lookRight') ? 1 : 0) - (down.has('lookLeft') ? 1 : 0)) * dt * 2.4;
    this.turned = 0;
    let pad = null;
    try { pad = [...navigator.getGamepads()].find((p) => p?.connected); } catch { /* not allowed here */ }
    if (pad) {
      const dead = (v) => (Math.abs(v) < 0.16 ? 0 : v);
      x += dead(pad.axes[0]);
      y -= dead(pad.axes[1]);
      turn += dead(pad.axes[2] ?? 0) * dt * 2.6;
      const dash = pad.buttons.slice(0, 4).some((b) => b.pressed);
      if (dash && !this.padDash) this.onDash();
      this.padDash = dash;
    }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y, turn, manual: Boolean(this.look) };
  }
}

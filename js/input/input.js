// Keyboard, gamepad and on-screen touch controls, merged into one snapshot per game step.
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyZ: 'jump', Space: 'jump', KeyK: 'jump',
  KeyX: 'shoot', KeyJ: 'shoot',
  KeyC: 'swap', KeyQ: 'swap', KeyE: 'swap',
};
const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'shoot', 'swap'];

export class Input {
  constructor() {
    this.keys = new Set();
    this.touch = {};
    this.latch = new Set();
    this.prev = {};
    this.active = false;   // only steal game keys while a stage is being played
    addEventListener('keydown', e => {
      const a = KEYS[e.code];
      if (!a || !this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.latch.add(a);
      this.keys.add(a);
    });
    addEventListener('keyup', e => { const a = KEYS[e.code]; if (a) this.keys.delete(a); });
    addEventListener('blur', () => { this.keys.clear(); this.touch = {}; });
  }

  // D-pad: one finger, read by its angle from the pad's centre (diagonals allowed).
  bindDpad(el) {
    let id = null;
    const set = e => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const dead = r.width * 0.14;
      const t = this.touch;
      t.left = dx < -dead && Math.abs(dx) > Math.abs(dy) * 0.45;
      t.right = dx > dead && Math.abs(dx) > Math.abs(dy) * 0.45;
      t.up = dy < -dead && Math.abs(dy) > Math.abs(dx) * 0.6;
      t.down = dy > dead && Math.abs(dy) > Math.abs(dx) * 0.6;
      for (const k of ['left', 'right', 'up', 'down']) el.classList.toggle(k, !!t[k]);
    };
    const end = e => {
      if (e.pointerId !== id) return;
      id = null;
      for (const k of ['left', 'right', 'up', 'down']) { this.touch[k] = false; el.classList.remove(k); }
    };
    el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); set(e); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  bindButton(el, action) {
    const ids = new Set();
    const up = e => { ids.delete(e.pointerId); if (!ids.size) { this.touch[action] = false; el.classList.remove('on'); } };
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      ids.add(e.pointerId);
      el.setPointerCapture(e.pointerId);
      this.touch[action] = true; this.latch.add(action); el.classList.add('on');
    });
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  pad() {
    const out = {};
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const b = i => gp.buttons[i] && gp.buttons[i].pressed;
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      out.left ||= b(14) || ax < -0.4; out.right ||= b(15) || ax > 0.4;
      out.up ||= b(12) || ay < -0.5; out.down ||= b(13) || ay > 0.5;
      out.jump ||= b(0); out.shoot ||= b(2) || b(1); out.swap ||= b(3) || b(4) || b(5);
      out.pause ||= b(9);
    }
    return out;
  }

  // Held state plus "pressed this step" edges. A tap shorter than one step still counts once.
  poll() {
    const pad = this.pad();
    const out = {};
    for (const a of ACTIONS) {
      const held = this.keys.has(a) || !!this.touch[a] || !!pad[a];
      out[a] = held || this.latch.has(a);
      out[a + 'Pressed'] = (held && !this.prev[a]) || this.latch.has(a);
      this.prev[a] = held;
    }
    out.pausePressed = !!pad.pause && !this.prev.pause;
    this.prev.pause = !!pad.pause;
    this.latch.clear();
    return out;
  }
}

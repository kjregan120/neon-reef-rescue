// Chiptune sound effects and music made live with Web Audio: no sound files.
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const freq = n => { const m = /^([A-G]#?)(\d)$/.exec(n); return 440 * 2 ** ((NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12); };

// Tokens are sixteenth notes: a note, '-' to hold the one before, '.' for a rest.
const SONGS = {
  title: {
    bpm: 108,
    lead: 'C5 - E5 - G5 - E5 - C6 - - - B5 - G5 - A5 - - - G5 - E5 - F5 - - - E5 - - - D5 - F5 - A5 - F5 - B5 - - - A5 - F5 - G5 - - - - - - - . . . . . . . .',
    bass: 'C3 - . . G2 - . . C3 - . . G2 - . . F2 - . . C3 - . . F2 - . . C3 - . . D3 - . . A2 - . . D3 - . . A2 - . . G2 - . . D3 - . . G2 - . . B2 - . .',
    drums: 'k . . . h . . . s . . . h . . . ',
  },
  stage: {
    bpm: 140,
    lead: 'E5 . G5 . C6 . G5 . A5 . G5 . E5 . D5 . C5 . D5 . E5 . G5 . E5 - - . . . . . ' +
      'F5 . A5 . C6 . A5 . G5 . E5 . C5 . D5 . E5 - - . D5 - - . C5 - - - . . . . ' +
      'A4 . C5 . E5 . A5 . G5 . E5 . C5 . E5 . F5 . E5 . D5 . C5 . D5 - - . . . . . ' +
      'F5 . F5 . A5 . C6 . B5 . A5 . G5 . F5 . E5 - - . G5 - - . C6 - - - . . . . ',
    bass: 'C3 . C4 . C3 . C4 . C3 . C4 . C3 . C4 . A2 . A3 . A2 . A3 . A2 . A3 . A2 . A3 . ' +
      'F2 . F3 . F2 . F3 . F2 . F3 . F2 . F3 . G2 . G3 . G2 . G3 . G2 . G3 . G2 . G3 . ' +
      'A2 . A3 . A2 . A3 . A2 . A3 . A2 . A3 . F2 . F3 . F2 . F3 . F2 . F3 . F2 . F3 . ' +
      'D3 . D4 . D3 . D4 . D3 . D4 . D3 . D4 . G2 . G3 . G2 . G3 . G2 . B2 . D3 . G3 . ',
    drums: 'k . h . s . h . k . k . s . h h ',
  },
  boss: {
    bpm: 160,
    lead: 'A4 . A4 . C5 . A4 . E5 . D5 . C5 . B4 . A4 . A4 . C5 . E5 . G5 - - . F5 - E5 . ' +
      'F4 . F4 . A4 . F4 . C5 . B4 . A4 . G4 . E4 . G#4 . B4 . E5 . G#5 - - . E5 - - . ',
    bass: 'A2 A2 A3 A2 A2 A2 A3 A2 A2 A2 A3 A2 A2 A2 A3 A2 A2 A2 A3 A2 A2 A2 A3 A2 A2 A2 A3 A2 G2 G2 G3 G2 ' +
      'F2 F2 F3 F2 F2 F2 F3 F2 F2 F2 F3 F2 F2 F2 F3 F2 E2 E2 E3 E2 E2 E2 E3 E2 E2 E2 E3 E2 E2 E2 E3 E2 ',
    drums: 'k . h k s . h . k . h k s . s s ',
  },
};

function parse(str) {
  const toks = str.trim().split(/\s+/);
  return toks.map((t, i) => {
    if (t === '-' || t === '.') return null;
    let len = 1;
    while (toks[i + len] === '-') len++;
    return { f: freq(t), len };
  });
}
for (const s of Object.values(SONGS)) { s.L = parse(s.lead); s.B = parse(s.bass); s.D = s.drums.trim().split(/\s+/); }

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.song = null;
    this.want = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : 0.5; this.out.connect(this.ctx.destination);
      this.mus = this.ctx.createGain(); this.mus.gain.value = 0.32; this.mus.connect(this.out);
      this.fx = this.ctx.createGain(); this.fx.gain.value = 0.7; this.fx.connect(this.out);
      const len = this.ctx.sampleRate * 0.5, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      if (this.want) this.music(this.want);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  pause(p) { if (this.ctx) (p ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }

  tone(type, f0, f1, dur, vol, delay = 0, dest = this.fx) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noise(dur, vol, cutoff, delay = 0, dest = this.fx, at) {
    const c = this.ctx, t = at != null ? at : c.currentTime + delay;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = 'lowpass'; f.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t); s.stop(t + dur + 0.02);
  }

  sfx(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const T = (...a) => this.tone(...a);
    switch (name) {
      case 'jump': T('square', 330, 660, 0.09, 0.12); break;
      case 'land': this.noise(0.04, 0.12, 900); break;
      case 'shoot': T('sine', 620, 1250, 0.07, 0.22); break;
      case 'shell': T('triangle', 300, 900, 0.12, 0.3); T('square', 600, 300, 0.08, 0.06, 0.05); break;
      case 'empty': T('square', 160, 140, 0.08, 0.1); break;
      case 'hit': T('square', 260, 120, 0.06, 0.12); break;
      case 'pop': T('sine', 500, 1500, 0.12, 0.25); T('triangle', 1760, 2400, 0.1, 0.12, 0.07); break;
      case 'hurt': T('square', 440, 110, 0.22, 0.16); this.noise(0.12, 0.15, 2000); break;
      case 'pit': T('sine', 900, 200, 0.3, 0.2); break;
      case 'heal': [660, 880, 1100, 1320].forEach((f, i) => T('triangle', f, f, 0.08, 0.2, i * 0.05)); break;
      case 'energy': [500, 750, 1000].forEach((f, i) => T('square', f, f, 0.06, 0.08, i * 0.05)); break;
      case 'pearl': T('sine', 1320, 1760, 0.08, 0.2); T('sine', 1760, 2640, 0.1, 0.15, 0.06); break;
      case 'check': ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => T('triangle', freq(n), freq(n), 0.12, 0.22, i * 0.07)); break;
      case 'door': this.noise(0.45, 0.2, 400); T('square', 70, 50, 0.4, 0.08); break;
      case 'thud': T('sine', 140, 40, 0.3, 0.45); this.noise(0.2, 0.25, 500); break;
      case 'bjump': T('square', 120, 260, 0.15, 0.1); break;
      case 'throw': T('sawtooth', 200, 500, 0.15, 0.08); break;
      case 'roll': this.noise(0.5, 0.18, 700); T('triangle', 90, 160, 0.5, 0.15); break;
      case 'ebubble': T('sine', 260, 520, 0.1, 0.12); break;
      case 'puff': T('sine', 180, 520, 0.15, 0.2); break;
      case 'bosshit': T('square', 330, 140, 0.08, 0.16); break;
      case 'tink': T('triangle', 2200, 1800, 0.05, 0.2); break;
      case 'fill': T('square', 880, 880, 0.03, 0.05); break;
      case 'swap': T('triangle', 500, 1000, 0.08, 0.2); break;
      case 'die': ['G5', 'E5', 'C5', 'G4', 'C4'].forEach((n, i) => T('triangle', freq(n), freq(n), 0.14, 0.22, i * 0.1)); break;
      case 'bossdown': for (let i = 0; i < 8; i++) T('sine', 400 + i * 150, 900 + i * 200, 0.15, 0.15, i * 0.12); break;
      case 'clear': ['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6', 'G6'].forEach((n, i) => T('square', freq(n), freq(n), i === 7 ? 0.5 : 0.12, 0.1, i * 0.11)); break;
      case 'start': ['G5', 'C6'].forEach((n, i) => T('square', freq(n), freq(n), 0.12, 0.08, i * 0.1)); break;
    }
  }

  music(name) {
    this.want = name;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.song = null;
    if (!name || !this.ctx) return;
    const s = SONGS[name];
    this.song = s;
    this.step = 0;
    this.next = this.ctx.currentTime + 0.08;
    const dur = 60 / s.bpm / 4;
    const tick = () => {
      if (this.ctx.state !== 'running') { this.next = this.ctx.currentTime + 0.05; return; }
      while (this.next < this.ctx.currentTime + 0.15) {
        const t = this.next, i = this.step;
        const l = s.L[i % s.L.length], b = s.B[i % s.B.length], d = s.D[i % s.D.length];
        if (l) this.note('square', l.f, t, l.len * dur * 0.92, 0.12);
        if (b) this.note('triangle', b.f, t, b.len * dur * 0.9, 0.3);
        if (d === 'k') { this.noteAt('sine', 150, 45, t, 0.12, 0.5); }
        else if (d === 's') this.noise(0.09, 0.22, 3500, 0, this.mus, t);
        else if (d === 'h') this.noise(0.03, 0.07, 9000, 0, this.mus, t);
        this.step++;
        this.next += dur;
      }
    };
    tick();
    this.timer = setInterval(tick, 30);
  }

  note(type, f, t, dur, vol) { this.noteAt(type, f, f, t, dur, vol); }
  noteAt(type, f0, f1, t, dur, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.mus);
    o.start(t); o.stop(t + dur + 0.02);
  }
}

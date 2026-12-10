// Wires the game to the page: menus, the fixed-step loop, sound, saving and screen fitting.
import { W, H } from './core/config.js';
import { Game } from './core/game.js';
import { reef1 } from './levels/reef1.js';
import { Renderer } from './render2d/renderer.js';
import { bossPortrait } from './render2d/art.js';
import { Input } from './input/input.js';
import { Sound } from './audio/sound.js';

const $ = id => document.getElementById(id);
const SAVE_KEY = 'neon-reef-rescue';
const save = (() => {
  const d = { diff: 'easy', owned: ['bubble'], cleared: {}, muted: false };
  try { return Object.assign(d, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { return d; }
})();
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode: play without saving */ } };

const STAGES = [reef1];
const game = new Game();
const R = new Renderer($('cv'));
const input = new Input();
const snd = new Sound();
let playing = false, paused = false, stage = reef1, toastT = 0;

/* ---------- screen fitting and touch ---------- */

const scr = $('screen');
const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch()) document.body.classList.add('touch');
addEventListener('touchstart', () => { if (!document.body.classList.contains('touch')) { document.body.classList.add('touch'); fit(); } }, { passive: true });

function fit() {
  const vw = innerWidth, vh = innerHeight;
  const touch = document.body.classList.contains('touch');
  const portrait = vh > vw * 1.05;
  document.body.classList.toggle('portrait', portrait);
  const reserve = touch && portrait ? Math.min(vh * 0.4, 280) : 0;
  const margin = touch ? 0 : 32;
  const s = Math.max(0.8, Math.min((vw - margin) / W, (vh - reserve - margin) / H));
  scr.style.width = Math.floor(W * s) + 'px';
  scr.style.height = Math.floor(H * s) + 'px';
  scr.style.setProperty('--u', (W * s / 100).toFixed(2) + 'px');
}
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 200));
fit();

input.bindDpad($('dpad'));
input.bindButton($('tJump'), 'jump');
input.bindButton($('tShoot'), 'shoot');
input.bindButton($('tSwap'), 'swap');
for (const el of document.querySelectorAll('.pad, .screen')) el.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- menus ---------- */

function show(id) {
  for (const o of document.querySelectorAll('.ov')) o.classList.toggle('show', o.id === id);
  document.body.classList.toggle('in-menu', !!id);
  const first = id && $(id).querySelector('button:not([disabled])');
  if (first && !document.body.classList.contains('touch')) first.focus({ preventScroll: true });
}

function setDiff(d) {
  save.diff = d; store();
  for (const b of document.querySelectorAll('[data-diff]')) b.setAttribute('aria-pressed', String(b.dataset.diff === d));
  $('diffNote').textContent = d === 'easy'
    ? 'Easy: bumps hurt half as much and Pinchwell goes down twice as fast.'
    : 'Normal: closer to the classic challenge. Still no game over.';
}
for (const b of document.querySelectorAll('[data-diff]')) b.addEventListener('click', () => setDiff(b.dataset.diff));
setDiff(save.diff === 'normal' ? 'normal' : 'easy');

function buildSelect() {
  const grid = $('stageGrid');
  grid.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const s = STAGES[i];
    const b = document.createElement('button');
    b.className = 'stagecard';
    if (s) {
      const done = save.cleared[s.id];
      const art = bossPortrait(!!done);
      art.className = 'portrait';
      const name = document.createElement('b'); name.textContent = s.boss;
      const place = document.createElement('span'); place.textContent = s.name;
      const st = document.createElement('em');
      st.textContent = done ? `Clean! ${done.pearls} of ${done.total} pearls` : 'Needs cleaning';
      b.append(art, name, place, st);
      if (done) b.classList.add('done');
      b.addEventListener('click', () => { stage = s; startStage(); });
    } else {
      b.disabled = true;
      b.classList.add('locked');
      const q = document.createElement('i'); q.textContent = '?';
      const name = document.createElement('b'); name.textContent = 'Coming soon';
      b.append(q, name);
    }
    grid.append(b);
  }
}

function startStage() {
  snd.unlock();
  game.start(stage, { diff: save.diff, owned: save.owned });
  R.setLevel(game.lv);
  playing = true; paused = false;
  input.active = true;
  show(null);
  $('pearls').textContent = '0';
  $('pearlTotal').textContent = '/' + game.pearlTotal;
  setWeapon(game.weapon());
  document.body.classList.toggle('one-weapon', game.owned.length < 2);
  drain();
}

function setPaused(p) {
  if (!playing || game.mode === 'done') return;
  paused = p;
  input.active = !p;
  snd.pause(p);
  show(p ? 'ovPause' : null);
}

function quit() {
  playing = false; paused = false;
  input.active = false;
  snd.pause(false);
  snd.music('title');
  buildSelect();
  show('ovSelect');
}

function setWeapon(w) {
  $('wname').textContent = w.name;
  $('wname').style.setProperty('--wc', w.suit[0]);
  $('tSwap').style.setProperty('--wc', w.suit[0]);
}

function toast(text, big) {
  const t = $('toast');
  t.textContent = text;
  t.classList.toggle('big', !!big);
  t.classList.add('show');
  toastT = big ? 150 : 90;
}

function onClear(e) {
  if (!save.owned.includes('shell')) save.owned.push('shell');
  const prev = save.cleared[stage.id];
  save.cleared[stage.id] = { pearls: Math.max(prev ? prev.pearls : 0, e.pearls), total: e.total };
  store();
  $('clearPearls').textContent = `You found ${e.pearls} of ${e.total} glow pearls.`;
  input.active = false;
  setTimeout(() => { snd.sfx('clear'); show('ovClear'); }, 250);
  setTimeout(() => { if (!playing || game.mode === 'done') snd.music('title'); }, 1400);
}

/* ---------- events from the game ---------- */

function drain() {
  for (const e of game.events) {
    switch (e.name) {
      case 'music': snd.music(e.song); break;
      case 'pearl': $('pearls').textContent = String(e.count); snd.sfx('pearl'); break;
      case 'check': toast('Checkpoint!'); snd.sfx('check'); break;
      case 'swap': setWeapon(e.weapon); toast(e.weapon.name); snd.sfx('swap'); break;
      case 'start': toast('Shoot the gunky critters to set them free!'); snd.sfx('start'); break;
      case 'bossname': toast('Pinchwell the hermit crab', true); break;
      case 'respawn': toast('Back to the checkpoint. You can do it!'); break;
      case 'hurt': if (navigator.vibrate) try { navigator.vibrate(25); } catch (err) { /* not allowed */ } snd.sfx('hurt'); break;
      case 'clear': onClear(e); break;
      default: snd.sfx(e.name);
    }
  }
  game.events.length = 0;
}

/* ---------- loop ---------- */

const STEP = 1000 / 60;
let last = performance.now(), acc = 0, idle = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, now - last);
  last = now;
  if (playing && !paused) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      const inp = input.poll();
      if (inp.pausePressed) { setPaused(true); break; }
      game.update(inp);
      drain();
      acc -= STEP; n++;
    }
    if (n === 5) acc = 0;
    R.draw(game);
  } else {
    acc = 0;
    if (paused) { const inp = input.poll(); if (inp.pausePressed) setPaused(false); }
    if (!playing) R.drawIdle(idle++);
  }
  if (toastT > 0 && --toastT === 0) $('toast').classList.remove('show');
}
requestAnimationFrame(frame);

/* ---------- buttons and keys ---------- */

$('btnPlay').addEventListener('click', () => { snd.unlock(); snd.music('title'); buildSelect(); show('ovSelect'); });
$('btnBack').addEventListener('click', () => show('ovTitle'));
$('btnResume').addEventListener('click', () => setPaused(false));
$('btnQuit').addEventListener('click', quit);
$('btnAgain').addEventListener('click', startStage);
$('btnSelect').addEventListener('click', quit);
$('btnPause').addEventListener('click', () => setPaused(!paused));

function setMute(m) {
  save.muted = m; store();
  snd.setMuted(m);
  $('btnMute').setAttribute('aria-pressed', String(m));
}
snd.muted = !!save.muted;
setMute(!!save.muted);
$('btnMute').addEventListener('click', () => { snd.unlock(); setMute(!save.muted); });

const fsEl = document.documentElement;
const canFull = !!(fsEl.requestFullscreen || fsEl.webkitRequestFullscreen);
if (!canFull) document.body.classList.add('no-full');
function toggleFull() {
  const on = document.fullscreenElement || document.webkitFullscreenElement;
  try {
    if (on) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const r = (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl);
      if (r && r.then) r.then(() => window.screen.orientation && window.screen.orientation.lock && window.screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
    }
  } catch (e) { /* the frame may not allow full screen */ }
}
$('btnFull').addEventListener('click', toggleFull);
document.addEventListener('fullscreenchange', () => { $('btnFull').setAttribute('aria-pressed', String(!!document.fullscreenElement)); setTimeout(fit, 100); });

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyP' || e.code === 'Escape') { if (playing && game.mode !== 'done') { e.preventDefault(); setPaused(!paused); } }
  else if (e.code === 'KeyM') { snd.unlock(); setMute(!save.muted); }
  else if (e.code === 'KeyF' && canFull) toggleFull();
});
addEventListener('pointerdown', () => snd.unlock(), { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !paused) setPaused(true); });

// Pip on the title screen.
{
  const c = $('pipArt').getContext('2d');
  c.imageSmoothingEnabled = false;
  c.drawImage(R.pl.bubble.standS, 0, 0);
}
show('ovTitle');

// Open with ?debug to poke at the game from the browser console (window.__reef.game).
if (location.search.includes('debug')) window.__reef = { game, startStage };

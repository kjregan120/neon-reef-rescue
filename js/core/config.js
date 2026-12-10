// Shared numbers for the game. Distances are in pixels of the 320x192 screen, speeds in pixels per frame (60 fps).
export const W = 320;
export const H = 192;
export const T = 16;
export const ROOM_H = 192;

export const PHYS = {
  grav: 0.22, maxFall: 5, run: 1.4, jumpV: -4.9, jumpCut: -1.2,
  ladder: 1.3, coyote: 7, buffer: 8,
};

export const PLAYER = {
  w: 10, h: 20, maxHp: 28, maxEnergy: 28,
  shotCool: 9, maxShots: 3, shotSpeed: 4.2,
  hurtT: 18, invulnT: 90,
};

// Both settings are gentle: there is no game over, pits only cost health, and checkpoints are close together.
export const DIFFS = {
  easy: { key: 'easy', name: 'Easy', dmg: 0.5, bossHit: 2, pitDmg: 2, dropChance: 0.5, bossPause: 1.5, bossRoll: 2.3 },
  normal: { key: 'normal', name: 'Normal', dmg: 1, bossHit: 1, pitDmg: 4, dropChance: 0.3, bossPause: 1, bossRoll: 3 },
};

export const WEAPONS = {
  bubble: { id: 'bubble', name: 'Bubble Blaster', cost: 0, suit: ['#ff3d8b', '#b8156a'], bar: '#8ff8ff' },
  shell: { id: 'shell', name: 'Shell Spin', cost: 2, suit: ['#ffa21f', '#c8590b'], bar: '#ffb84d' },
};
export const WEAPON_ORDER = ['bubble', 'shell'];

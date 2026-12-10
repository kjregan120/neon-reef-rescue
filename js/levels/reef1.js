// Stage 1, Glowing Grotto: a lower cave, a kelp climb to the upper reef, a drop back down, then Pinchwell's gate.
// The map is carved out of solid rock with rectangles, which keeps every row the same length.
// Entity rows (ty) are the tile a walker stands in, or a floater's middle.
const COLS = 180, ROWS = 24;

function build() {
  const g = Array.from({ length: ROWS }, () => Array(COLS).fill('#'));
  const ents = [];
  const fill = (x0, y0, x1, y1, ch) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch; };
  const air = (x0, y0, x1, y1) => fill(x0, y0, x1, y1, '.');
  const e = (type, tx, ty, more) => ents.push({ type, tx, ty, ...more });

  // Lower cave (bottom screen, floor at row 21).
  air(1, 13, 63, 20);
  e('check', 3, 20);
  e('pearl', 9, 17); e('pearl', 10, 17); e('pearl', 11, 17);
  e('crab', 15, 20);
  air(20, 21, 22, 23);                     // first gap
  fill(26, 19, 28, 20, '#');               // a step
  e('pearl', 27, 17);
  e('jelly', 32, 16);
  fill(36, 20, 38, 20, '^');               // urchin patch
  e('crab', 42, 20);
  air(46, 21, 51, 23);                     // wide gap with a coral ledge in it
  fill(48, 18, 49, 18, '=');
  e('pearl', 48, 16); e('pearl', 49, 16);
  e('jelly', 51, 14);
  e('anemone', 56, 20);
  e('hp', 58, 20);
  air(61, 9, 61, 12);                      // kelp ladder up through the ceiling
  fill(61, 9, 61, 20, 'H');

  // Upper reef (top screen, floor at row 9).
  air(56, 1, 122, 8);
  e('pearl', 57, 7);
  e('check', 64, 8);
  e('pearl', 67, 6); e('pearl', 68, 6);
  e('puffer', 71, 5);
  air(74, 9, 76, 10); fill(74, 10, 76, 10, '^');   // small urchin trough
  fill(80, 7, 82, 8, '#'); e('anemone', 81, 6);
  air(86, 9, 95, 10); fill(86, 10, 95, 10, '^');   // long trough, crossed on a raft
  e('plat', 86, 9, { range: 8 });
  e('pearl', 89, 6); e('pearl', 90, 6); e('pearl', 91, 6);
  e('jelly', 92, 4);
  e('puffer', 100, 4);
  e('crab', 104, 8);
  fill(106, 6, 107, 6, '='); fill(110, 4, 111, 4, '=');
  e('pearl', 107, 5); e('bighp', 111, 3);
  air(116, 9, 117, 12);                    // drop back down
  e('pearl', 116, 7);

  // Last stretch (bottom screen) and the boss arena.
  air(112, 13, 159, 20);
  e('check', 120, 20);
  e('crab', 127, 20);
  fill(131, 19, 132, 20, '#'); e('pearl', 131, 17);
  e('fish', 135, 16);
  e('fish', 138, 14);
  air(139, 21, 141, 23);
  e('jelly', 140, 17);
  e('anemone', 146, 20);
  e('crab', 150, 20);
  e('hp', 152, 20);
  e('check', 155, 20);
  e('bighp', 157, 20);
  fill(160, 17, 160, 20, 'D');
  air(161, 13, 178, 20);

  return { rows: g.map(r => r.join('')), ents };
}

export const reef1 = {
  id: 'grotto',
  name: 'Glowing Grotto',
  boss: 'Pinchwell',
  ...build(),
  door: { tx: 160, ty0: 17, ty1: 20 },
  arenaCam: 160 * 16,
  bossAt: { tx: 171, ty: 20 },
};

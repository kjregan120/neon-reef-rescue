# Neon Reef Rescue

A side-scrolling run-and-gun platformer in a glowing coral reef, written in plain HTML, CSS and JavaScript (no npm, no build tools to install).

Pip, a young diver with a bubble blaster, cleans gunk off the reef's critters. At the end of each reef waits a gunked-up guardian; cleaning it gives Pip its power.

## Play

- Open `dist/neon-reef-rescue.html` directly: it is the whole game in one file.
- Or serve the folder (for example `python -m http.server`) and open `index.html`.

Controls: arrows or WASD to move and climb, Z / Space to jump, X to shoot (hold to keep firing), C to swap weapons, P to pause, M for sound, F for full screen. Gamepads work. On phones and tablets an on-screen pad appears.

Made for younger players: there is no game over, pits only cost a little health, checkpoints are close together, and Easy (the default) halves damage and makes the boss go down twice as fast.

## Status

Phase 1, a vertical slice: one full stage (Glowing Grotto), one boss (Pinchwell the hermit crab), and his weapon (Shell Spin). The stage select shows five more reefs to come.

## Layout

- `js/core/`: game rules and state, with no drawing and no DOM, so another renderer (for example 3D) can be added later.
- `js/levels/`: stage maps, carved from rock with rectangles.
- `js/render2d/`: the canvas renderer and all the art, drawn in code.
- `js/input/`, `js/audio/`: controls, and chiptune music and effects made with Web Audio.
- `tools/bundle.mjs`: `node tools/bundle.mjs` rebuilds `dist/neon-reef-rescue.html`. Run it before committing source changes.

Open `index.html?debug` to get `window.__reef.game` in the browser console.

## License

MIT

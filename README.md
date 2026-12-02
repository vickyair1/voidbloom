[![best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/vickyair1/voidbloom/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/vickyair1/voidbloom/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# VOID BLOOM — harvest the light, dodge the thorns

A complete, original twin-stick arcade shooter that runs offline in desktop Chrome from its own files. An entry for [make.fun's "Make the best arcade game" bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

You fly the last seed-ship in a void garden overrun by thorns. Fell them, harvest the light-seeds they drop, chain your combo — and every fifth wave the Thornmother comes for the bloom herself.

## What is in the game

- **Twin-stick flight**: WASD/arrows to fly, mouse to aim, hold click or Space to fire, Shift or right-click to dash through danger with a brief window of invulnerability.
- **Five thorn kinds plus a boss**: Drifters hunt you, Mites swarm, Weavers braid through your fire, Splitters burst into mites, Spitters keep their distance and lob orbs, Bulwarks shrug off light fire — and the Thornmother (every 5th wave) fires radial orb rings, births mites and telegraphs a lunging charge.
- **Waves that escalate**: a spawn budget buys harder mixes each wave, with a banner, a wave-clear bonus and a gift power-up between waves.
- **Scoring that pays for risk**: kills and seeds feed a combo chain worth up to ×8; grazing an orb at the last instant pays bonus points and keeps the chain alive. Dying breaks the chain. Crossing ×4, ×6 and ×8 announces a BLOOMING milestone with a rising arpeggio, and the chain bar turns amber, then red, as the chain is about to break.
- **Power-ups**: Triple Bloom (spread shot), Rapid Petals (fire rate), Thorn Shield (absorbs one hit), Seed Magnet, Nova Bomb (clears the field) and rare Extra Lives.
- **A complete arcade loop**: title screen with a live autopilot demo, score at the top, lives counted in the top-right corner, wave number at the top-left, pause, and a game-over panel with the final score, wave reached, kills, seeds, grazes and accuracy. Best score is kept between visits; restarts are instant.
- **Feel**: petal-shaped fire that can never be mistaken for the thorns' round magenta orbs (each orb wears a thin danger ring marking its true reach), thorn spikes on every enemy kind, kill shockwave rings and petal bursts, hit-stop on big kills, dash trails, screenshake, hit-flash, muzzle flash, floating score text that never prints over itself, a low-life heartbeat vignette — and a fair death: nearby orbs vanish when you lose a life so the next one starts readable. The Thornmother paints her charge lane on the garden floor while she telegraphs, so dodging the lunge is a decision, never a guess. A one-line control hint rides the first wave and fades as the fight begins.
- **Synthesised sound, no audio files**: shots, explosions, grazes, power-ups, boss alarms and a minor-key bass loop made live with WebAudio. **M** quiets it entirely.
- **Deterministic screenshot scenes**: open with `?shot=title|play|boss|end&seed=7` to replay a fixed scene frame for frame.

## Play it

Serve `game/` with any static server and open `index.html` — no install, no network. With Node: `node serve.ts`, then http://localhost:8080.

## Files

- `main.ts` — the handover program; `vendor/makefun-game.ts` is the kit's file, unchanged.
- `game/` — the playable game as static files: `index.html`, `src/config.js` (all tuning in one place), `src/random.js` (seeded RNG), `src/world.js` (rules: ship, thorns, boss, waves, combo scoring), `src/render.js` (backdrop, sprites, HUD, screens), `src/input.js` (keyboard and mouse), `src/audio.js` (WebAudio synth), `src/shots.js` (deterministic screenshot scenes with autopilot), `src/main.js` (loop and screens).
- `screenshots/` — four real renders of the game: mid-wave action, the title, the Thornmother, and game over.

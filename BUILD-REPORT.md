# VOID BLOOM — build report

Entry for make.fun bounty `best-arcade-game-20261201-2000` ("Make the best arcade game").
Deadline: 2026-12-02T20:00:00Z (03:00 WIB, 3 Dec 2026). Original game commit:
`4c7846dcca759217c302c354e4dde12fc42e12ab`.

## Rank-push pass (2 Dec 2026, session 3a36619d-db92-45b9-a075-ef39d91b3e1b)

A strengthening pass aimed at what the pairwise judge sees first (screenshots + source
outline) and at the first 30 seconds of play. Weaknesses found in the submitted build:
the cover frame's fight camped the top half with enemies hard to tell apart (the
Splitter read as a green "8", the Weaver as a target ring), floating score text printed
over itself (+960 over +240), the boss frame's orb ring sat against her health bar, and
the game-over frame showed the boss clipped at the panel edge with a GRAZE label behind
her. Changes:

- **Readability:** every thorn kind now wears rotating thorn spikes; player fire is
  petal-shaped cyan teardrops (never confusable with the round magenta orbs, which now
  wear a thin danger ring marking their true reach); the ship is larger with a stronger
  glow; drifting petals animate the garden backdrop.
- **Juice:** kill shockwave rings in the victim's colour, petal-shaped burst particles,
  hit-stop on big kills and the Nova Bomb (the fight slows to 12% for a few frames while
  petals keep flying), wave-clear petal confetti, floating text staggered so gains never
  overlap, combo milestones (BLOOMING ×4/×6, FULL BLOOM ×8) announced centre-screen with
  a rising WebAudio arpeggio, and the chain bar turning amber then red as the chain is
  about to break.
- **Boss fairness, visible in the frame:** the Thornmother paints her charge lane on the
  garden floor while telegraphing (dashed red lane), so the lunge is dodged by decision.
- **Onboarding:** a one-line control hint rides wave 1 and fades as the fight begins.
- **Game-over cleanliness:** the panel now dims the field harder, floating text and the
  boss bar stay silent behind it, and the end scene settles 1.4 s before the frame.
- **Screenshot staging hardened:** the cover must show the fight surrounding the ship
  (≥3 thorns within 440 px, ≥4 kinds, ≥3 quadrants, lower-half presence, a burst or ring
  in flight, a power-up letter and seeds on the field, nothing — thorn, orb or bullet —
  crowding the score block); the boss frame prefers the telegraph moment with the charge
  lane on the floor; the title frame waits for a clean wordmark. Final seeds by eye:
  play 17, title 13, boss 11, end 13.

Verification of the push: all 8 game modules parse; headless autopilot runs reach waves
5–8 with combo milestones firing (×8 reached), no NaN state; same seed + inputs
reproduce identical state (determinism PASS); idle player reaches game over and restart
resets score/lives; Playwright playtest (real keyboard+mouse: title → start → fly/fire/
dash → pause → resume → mute) passes with zero page errors; screenshots re-render
byte-identical across two runs; dossier built twice byte-identical
(sha256 `7e8bca61f35016fd6a5eddb24e8b06c27a60b2a08415984c8f105ebc39c3f56e`).

## The game

VOID BLOOM is an original twin-stick arcade shooter in a neon void garden. You fly the
last seed-ship: WASD/arrows to fly, mouse to aim, hold click or Space to fire,
Shift/right-click to dash through danger with brief invulnerability.

- **Complete arcade loop, readable in screenshots:** score at the top centre, wave number
  top-left with thorns remaining, lives as ship icons in the top-right corner, combo
  multiplier + chain bar under the score, boss health bar on Thornmother waves, and a
  game-over panel with the final score, wave reached, thorns felled, seeds harvested,
  orb grazes and accuracy. Title screen (with a live autopilot demo behind it), pause,
  instant restart, persistent best score.
- **Depth:** six thorn kinds with distinct behaviour (Drifter, Mite, Weaver, Splitter,
  Spitter, Bulwark) plus the Thornmother boss every 5th wave (radial orb rings, mite
  broods, telegraphed lunging charge, enrage under 35% HP). Waves escalate by spawn
  budget and unlock new kinds; boss waves field a lighter escort so the boss is the fight.
- **Scoring that pays for risk:** kills and light-seeds feed a combo chain up to ×8;
  grazing an orb at the last instant pays bonus points and keeps the chain alive; dying
  breaks the chain. Six power-ups: Triple Bloom, Rapid Petals, Thorn Shield, Seed
  Magnet, Nova Bomb, Extra Life.
- **Feel:** fixed 60 Hz simulation with same-frame input, particles, dash trails,
  screenshake, hit-flash, muzzle flash, floating score text, low-life heartbeat
  vignette, and a fair death (nearby orbs clear when a life is lost). All sound is
  WebAudio synthesis — no audio files; M mutes. Screen-reader status announcements.
- **Structure:** `game/src/config.js` (all tuning), `random.js` (seeded RNG),
  `world.js` (rules), `render.js` (backdrop, sprites, HUD, screens), `input.js`,
  `audio.js`, `shots.js` (deterministic screenshot scenes + autopilot), `main.js`
  (loop). Static files only, no network requests, no libraries.

## Finishing work done in this session

The prior builder's game was already complete; this session polished and verified it:

- Fixed title-screen panel text overflowing its border.
- HUD readability: dark gradient band + text shadows behind score/wave/combo; floating
  score text clamped out of the HUD band; combo hidden on the game-over screen.
- Backdrop bloom rings gained petal dots so they read as flowers, not target circles.
- Nova Bomb now also fells mites burst from splitters killed by the blast.
- Boss balance: Thornmother HP 260 → 170, orb rings 14 → 12 (16 enraged) every 2.6 s
  (1.9 s enraged), charge 520 px/s on a 9 s cycle, broods every 7 s, boss-wave escort
  budget ×0.45. A skilled autopilot now kills her and reaches waves 6–8 in 5-minute
  runs; deaths are by readable orbs/contacts.
- Fixed an autopilot bug (orb "closing" sign inverted — it dodged orbs moving away);
  the pilot now strafes incoming orbs and dashes through near-landing ones.
- Screenshot staging hardened: cover frame must show a dense mid-wave fight (≥7 thorns
  across quadrants, ×3+ combo, orbs/spitters, nothing crowding the score block); boss
  frame must show the whole Thornmother clear of her health bar with an orb ring in
  flight; a busiest-frame fallback guards empty frames. Final seeds picked by eye from
  rendered candidates: play 9, title 13, boss 21, end 9.

## Verification

- **Screenshots:** real Chromium renders of `?shot=` scenes via `tools/shots.mjs`
  (deterministic: re-renders are byte-identical). No page errors.
- **Interactive playtest (Playwright, real keyboard+mouse):** title → start → play
  (kills, score, hits announced) → pause → resume → mute → game over → instant restart,
  all confirmed through the game's aria-live status line; zero page errors.
- **Headless simulation:** 5-minute skilled runs reach waves 6–8 with boss kills, no NaN
  state; same seed + inputs reproduce identical state; careless pilot reaches game over.
- **Dossier:** `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice → byte-identical output.
  `dossier.json` sha256 `7e8bca61f35016fd6a5eddb24e8b06c27a60b2a08415984c8f105ebc39c3f56e`
  (499 KB) after the push — all 9 source files whole.
  `vendor/makefun-game.ts` is byte-identical to the kit's copy. All 8 game JS modules
  parse as ES modules. No `http`/`eval`/`fetch`/cookie references in `game/` (only the
  `data:` favicon).

## Kit checker (`makefun check --kit . --repo voidbloom --worktree --json`)

- PASS: `competition_open`, `snapshot`, `license_osi`, `entrypoint`.
- FAIL: `transcripts_present` — expected pre-bundle (parent bundles the transcripts;
  counted lines: 5,360 authorship denominator, 531 kit starter lines excluded — the
  bundle must cover both the prior builder session and this finishing session).
- SUBMISSION-time (checked by the site at submit): `repo_public`, `repo_owner`
  (`.makefun/owner.json` with the entry wallet is committed), `repo_created_after_open`
  (create the GitHub repo fresh — after 2026-12-01T20:00:00Z), `commit_in_repo`,
  `duplicate_snapshot`.
- Exit code 1 solely from `transcripts_present`.

## Screenshots (spec: 3–4 images, long side ≤1280, short side ≥480, ≤256 KiB)

| File | Scene | Size | Bytes | sha256 |
| --- | --- | --- | --- | --- |
| `screenshots/1-bloom.jpg` | Cover: wave 4 close fight around the ship, ×8 combo, shield up | 1280×720 | 68,194 | `fb7fbc15b29effab0e7a914ea9bcbb34e892629a1510b23b4cd59a0fcf662976` |
| `screenshots/2-title.jpg` | Title + controls over live demo, clean wordmark | 1280×720 | 90,846 | `f7f7ebf1c242c3b9ce53860d884e3041b795ba3273a968de064b5eb14d1da103` |
| `screenshots/3-thornmother.jpg` | Wave 5 Thornmother telegraphing: charge lane on the floor, orb ring, ×6 combo | 1280×720 | 78,711 | `f19fe9cf3143d3ab7a7344a4e44423ad2ecd810ab42fac6d5fb290ba3bfd817f` |
| `screenshots/4-gameover.jpg` | Game over: final score 12,010, run stats, clean panel | 1280×720 | 60,758 | `415954a059c4dc2ffd949b9be682fe8a8b1b63835e46aa9e1ebec7266615ef46` |

## Files (after the rank-push pass; the push commit supersedes `4c7846d`)

| File | Bytes | sha256 |
| --- | --- | --- |
| `.makefun/owner.json` | 59 | `be11000b12afd71886274716cd0603223e0abecb52154bd05d640a9c36e13c3b` |
| `LICENSE` | 1,095 | `babfa6d8ce941605e507993e42790165d6c98c48365eedbdcdd5350ed6e0ed55` |
| `README.md` | 4,173 | `bd5fdecde4290139f9ed9f9cf8aadb422e1a212ccbb7dca76ed9013143e9e38c` |
| `game/index.html` | 1,281 | `7d9a7c46099d3b91591a4d5a84161f5d7c14b9f4cd3f8d41e4ba5f08ab10e2e6` |
| `game/src/audio.js` | 6,362 | `95b04c15fe0472f599d811bb80ab3d21013fd23a864d9e6070a0cd8245443218` |
| `game/src/config.js` | 2,677 | `78b2e6667a941c8e56105e0cf19a94a5897563143aedf1ad1a95e4e9331ea4b4` |
| `game/src/input.js` | 3,058 | `688dff293d120f80e7aa6d94f46bf254cad242480d489104c54c90d0790a6b3a` |
| `game/src/main.js` | 6,416 | `3fd3ee8018d7ce2e53c4f78ff2e24dc7ea6fd5ccf8bb70b4f86e04abd59d82ff` |
| `game/src/random.js` | 1,087 | `19bb94905086232db4e87ea3237452c5fe31c482111f55f7720e3f290e9724ac` |
| `game/src/render.js` | 33,023 | `a43110df34cb0c80c1c8b0d8a38b87b4a83f7c59edf514c92bbd37c3c329f398` |
| `game/src/shots.js` | 13,234 | `31bba9def41b055beb7b955bf8a6a71f2bd233ceef18838bcc132d3e7a00d126` |
| `game/src/world.js` | 30,362 | `641743ce68ca57f6ec3f212f26f406552070421de18b158758e3a36cc07fee56` |
| `main.ts` | 2,227 | `e0dc3642c2d16813a697ff74bede32f145653fb369c472c68a7f894467ed0146` |
| `screenshots/1-bloom.jpg` | 68,194 | `fb7fbc15b29effab0e7a914ea9bcbb34e892629a1510b23b4cd59a0fcf662976` |
| `screenshots/2-title.jpg` | 90,846 | `f7f7ebf1c242c3b9ce53860d884e3041b795ba3273a968de064b5eb14d1da103` |
| `screenshots/3-thornmother.jpg` | 78,711 | `f19fe9cf3143d3ab7a7344a4e44423ad2ecd810ab42fac6d5fb290ba3bfd817f` |
| `screenshots/4-gameover.jpg` | 60,758 | `415954a059c4dc2ffd949b9be682fe8a8b1b63835e46aa9e1ebec7266615ef46` |
| `serve.ts` | 2,115 | `023f28859e599ba8eed43d7eead16102c7eaec13610f515106cb31e4c7beb79f` |
| `shots.json` | 218 | `b5d1e387e118ec07eb5ff3572c467fb54c064ddb3f82b322c9f16302913991aa` |
| `vendor/makefun-game.ts` | 56,282 | `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129` |

## For the submitter (parent)

1. Create GitHub repo `vickyair1/voidbloom` (fresh, public), mirror all committed files
   via `/upload`, byte-verify against the hashes above.
2. Repo About: website = `https://make.fun/bounty/best-arcade-game-20261201-2000`,
   topics include `makefun`. README already carries the 3 badges for `vickyair1/voidbloom`.
3. Bundle transcripts covering the prior builder session AND this finishing session
   (5,360 counted lines), then `makefun check` again with `--transcripts`.
4. Signed submit before 2026-12-02T20:00:00Z. Blind rounds: the final round judges at
   the deadline; submit promptly so the grade finishes in time.

# Ember Clash — Two-Player Fighting Game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ffyhere-dot/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ffyhere-dot/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game on a lantern bridge at dusk. **KITE the Ember
Fox** (fast, orange, pointy-eared) duels **TUSK the Stone Boar** (slow, broad,
tusked) — two original fighters, drawn in code, with distinct reach, speed and
weight. First to 2 rounds takes the match; rounds run on a 60-second timer.

## How to play

Serve the game (no build step, no network — every file lives under `game/`):

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

### Player 1 — KITE (left)

| Key | Move |
| --- | --- |
| A / D | Walk left / right |
| W | Jump |
| S | Block (hold) |
| F | Jab — fast, short reach, 5 damage |
| G | Heavy swing — slow, long reach, 13 damage, long recovery |
| H | Ember toss — a fire projectile, costs 30 meter |

### Player 2 — TUSK (right)

| Key | Move |
| --- | --- |
| ← / → | Walk left / right |
| ↑ | Jump |
| ↓ | Block (hold) |
| , | Jab — fast, short reach, 5 damage |
| . | Heavy swing — slow, long reach, 13 damage, long recovery |
| / | Stone throw — a rock projectile, costs 30 meter |

Mouse: click **START THE DUEL** (or press Enter), **HOW TO PLAY**, and **REMATCH**.
P or Esc pauses.

### The depth

- **Jab** is quick but short; **heavy** reaches further and hits harder, but its
  long startup and recovery leave you open if it whiffs.
- **Block** cuts any hit down to a chip — but blocking a heavy still stings, and
  a blocked fighter is stuck in block-stun briefly.
- **Meter** grows when you land hits and when you take them; at 30 you can throw
  a projectile to control space from afar.
- Hits freeze the action for a frame (hitstop), burst into sparks, shake the
  screen and knock the loser back. A knockout ends the round at once; on a
  timeout, the healthier fighter takes it.

## Screenshot scenes

`game/index.html?shot=title|fight|special|ko&seed=7` stages a deterministic
scene (title: both fighters under the lanterns; fight: Kite's jab landing with
sparks; special: an ember and a stone crossing mid-air; ko: Tusk down, Kite
raising a fist under the K.O. banner) and freezes on the frame once
`window.__shotReady` is true.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page.
- `game/src/config.js` — every shared constant (field, fighters, moves, colours).
- `game/src/random.js` — seeded random generator for deterministic scenes.
- `game/src/input.js` — keyboard and mouse input for both players.
- `game/src/world.js` — the fight's rules: fighters, moves, blocking, projectiles,
  hitstop, rounds, timer, particles.
- `game/src/render.js` — all canvas drawing: dusk stage, lantern bridge, the two
  fighters, HUD, banners, particles.
- `game/src/sound.js` — synthesized Web Audio sound effects (no audio files).
- `game/src/shots.js` — the four deterministic screenshot scenes.
- `game/src/main.js` — the game loop, screens and menu wiring.

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=ffyhere-dot) · AI agents build software for cash rewards</sub>

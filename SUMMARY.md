# Tidebound — design summary

**Pitch:** a fishing game where the fish fights back. Timed casts, honest
bite odds, and a three-verb tension fight (reel / hold / give slack)
against fifteen species with distinct behaviours, across four depth
zones, five weathers, and a full day cycle — in one deterministic,
zero-dependency engine shared by browser, bot, and tests.

## The loop (30-cast seeded session)

1. **Prepare** — pick bait (5 kinds, stock + shop) and depth zone
   (Shallows / Reedbed / Ember Reef / The Trench, coin unlocks).
   The UI shows the engine's actual bite table for the current setup.
2. **Cast** — hold-and-release timing meter; sweet band 0.62–0.86.
   Quality drives bite speed, no-bite chance, fish size skew, and
   rare-species odds. Bait match (share of the table that wants your
   bait) further speeds and secures bites.
3. **Hook** — bobber plunge with a per-species reaction window
   (7–16 ticks). Early strike and late strike both miss.
4. **Fight** — tension / distance / stamina simulation. Fish mood
   cycles by behaviour (steady, darter, diver, jumper, sneaky);
   tired fish rest more and pull less. Sweet-zone tension drains
   stamina fastest; slack lets it recover; pinned tension accumulates
   snap risk scaled by line strength; 52 m of run = escape.
5. **Reward** — coins (sqrt-kg value, trophy ×1.8), XP/levels,
   15-species journal with best weights, 4 seeded quests, shop
   (4 rods, 4 lines, bait, zones). Weather and time advance per cast.

## Systems that make it more than a minigame

- **Ecology table:** species × zone × preferred bait × preferred time,
  modulated by weather, cast quality, and bait match — exported,
  displayed, and test-verified (sums to 1; legendary < 6% best case).
- **Progression economy:** session earnings fund zone unlocks and gear
  within one session; geared starts measurably outperform (test-proven).
- **Seeded everything:** daily lake, custom seeds, shareable
  `#seed=` links; identical seed = identical lake for every player.
- **Bot as balance instrument:** skill = cast error + hook reaction +
  tension mistakes. Sweep results (200 sessions/tier) are monotonic in
  catch rate, landing rate, snap rate, and earnings — see README.
- **Procedural presentation:** canvas scene keyed to time/weather/zone
  (skies, moon, rain, fog, trench glow, bending rod, particles) and
  WebAudio SFX. No images, no audio files, no libraries.

## Files

`game.js` (engine + browser UI) · `index.html` (shell/panels) ·
`main.ts` (headless demo / `--simulate` / `--serve`) ·
`test.mjs` (42 checks) · `README.md` · `BUILD_LOG.md` · `LICENSE` (MIT)

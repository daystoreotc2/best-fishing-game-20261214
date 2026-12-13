# 🎣 Tidebound — the lake that fights back

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/daystoreotc2/best-fishing-game-20261214/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/daystoreotc2/best-fishing-game-20261214/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Most fishing games are a waiting simulator with a progress bar. Tidebound is
a **fight**: time your cast into the sweet band, read the bobber, hook inside
a shrinking window, then work a live tension curve — reel, hold, give slack —
against a fish with a personality, while the weather turns and the light dies.
One Moon Leviathan waits in the trench. It does not care about your feelings.

**Play:** open `index.html` in any browser (or `node main.ts --serve`).
No build step, no libraries, no assets — canvas art and WebAudio sound,
generated procedurally. Mouse, touch, and keyboard (SPACE / ↓) all work.

## How to play

A session is **30 casts** on one seeded lake. Before each cast, choose:

- **Bait** — worm (free forever), sweet corn, shrimp, spinner lure, glow grub.
  Every species has a favourite; the right bait shifts the species mix *and*
  makes bites faster and surer. The odds panel shows the engine's real table.
- **Depth zone** — Shallows → Reedbed → Ember Reef → The Trench, unlocked with
  coins. Deeper water holds richer, meaner fish and darker art.

**Hold to charge the cast, release in the green band** (0.62–0.86). Sweet
casts bite sooner, skew bigger, and lift rare-fish odds; soft casts land in
the weeds, overshoots spook the pool. When the bobber **plunges**, tap fast —
each species gives you a different hook window, and striking at shadows or
sleeping through the bite both miss.

Then the fight. The fish cycles moods by behaviour — darters run, divers pull
deep, jumpers spike tension then give slack windows, sneakers sit calm and
bolt. **Hold to reel** (gains line, spikes tension), **release to hold**
(tension settles; holding it in the 42–82 sweet zone drains stamina fastest),
**give slack** when it runs (tension dumps, fish takes line, stamina recovers
a little — no free wins by waiting). Pin the tension near the top and snap
risk accumulates until the line parts; let it run past 52 m and it shakes the
hook. Tire it out and bring it inside 9 m to land it.

**Weather** (sunny / breezy / rain / fog / storm) and **time of day**
(dawn / day / dusk / night) roll forward as you fish and change what bites —
rain and storms bite hard but wobble your tension; catfish and trench fish
own the night. Landed fish pay coins (trophies ×1.8), fill the **15-species
collection journal**, advance **four daily quests**, and fund the **tackle
shop**: four rods, four lines (better line = real snap headroom), bait stock,
and zone unlocks. The **daily lake** is the same for everyone, and any seed
is a shareable link — same seed, same weather, quests, and fish.

## Why it's the best fishing game (the engineering)

- **One deterministic engine, three front doors.** The same `game.js` powers
  the browser game, a headless bot (`node main.ts`), and the invariant tests
  (`node test.mjs`). Same seed + same actions = bit-identical session.
- **Skill is measured, not vibes.** The bot plays by the exact rules you do —
  cast timing error, hook reaction, and tension discipline are its skill
  knobs. Over 200 sessions × 30 casts per tier: **casual** lands 60.8% of
  casts (65.5% of hooked fish, 32.8% snaps), **keen** 75.9% (81.0% / 14.8%),
  **pro** 82.8% (86.8% / 6.5%) — monotonic in every metric, and humans
  fumble more than bots, so there's headroom to grow into.
- **Honest odds.** The bite table is exported and displayed in-game; tests
  prove every zone/bait table sums to 1, preferred bait and sweet casts
  genuinely move rare-fish odds, and the legendary stays under 6% even
  perfectly set up. No hidden thumb on the scale.
- **A fight with a turning point.** Fish tire: runs shorten, rests lengthen,
  pull fades — you feel the moment the fight turns. Snap risk is an
  accumulator scaled by line strength, so upgrades buy headroom, not immunity.
  Tests hammer 40 sessions asserting tension/distance/stamina bounds and a
  never-negative economy; geared starts provably catch and earn more.
- **Polish without assets.** Time-of-day skies, moon and stars, drifting
  storm clouds, rain streaks, fog, zone-darkened water with bioluminescent
  trench fish, a rod that bends with tension, splash particles, and a full
  procedural WebAudio soundscape.

## Commands

```sh
node main.ts                    # headless bot plays a full daily session
node main.ts --seed my-lake --skill 0.92
node main.ts --simulate 200     # balance sweep per skill tier
node main.ts --serve            # serve the browser game on :8077
node test.mjs                   # 42 invariant/balance checks, exit 0 = pass
```

## Files

| File | What |
|---|---|
| `index.html` | Browser shell (HUD, panels, controls) |
| `game.js` | Deterministic engine + canvas/WebAudio UI, zero deps |
| `main.ts` | Headless demo / simulate / serve (Node stdlib only) |
| `test.mjs` | Determinism, odds, economy, physics, balance tests |
| `SUMMARY.md` / `BUILD_LOG.md` | Design summary and build record |

Built for the make.fun bounty
[Make the best fishing game](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200).
New to make.fun? Join with my referral: https://make.fun/?ref=r0r79t3g

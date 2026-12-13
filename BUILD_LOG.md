# Build log — Tidebound

Bounty: best-fishing-game-20261213-1200 ($100, closes 2026-12-14T12:00Z).
Pattern followed: round-10 champion structure (deterministic `game.js`
engine + browser UI, `index.html` shell, `main.ts` headless bot demo /
`--simulate` / `--serve`, `test.mjs` invariants, README/SUMMARY/BUILD_LOG,
MIT LICENSE). Game design and code are original to this entry.

## Candidates considered, graded locally

Three concepts were sketched and scored on depth-per-line, headless
testability, and how much *skill* (not luck) decides outcomes:

1. **Idle aquarium / clicker fishing** — easy polish, but outcomes are
   luck-and-waiting; a bot sweep would prove nothing. Rejected.
2. **Real-time physics casting (angle + power + wind)** — fun cast,
   shallow fight; hard to make deterministic and bot-playable fairly.
   Rejected as the core, kept as the cast-timing meter.
3. **Tension-fight fishing (chosen)** — cast timing → hook window →
   reel/hold/give tension simulation with species behaviours, ecology
   odds, weather/time, journal, quests, shop. Every system is a pure
   function of seed + actions, so the bot and tests exercise the real
   game. Champion.

## Tuning iterations (measured, not vibes)

- **v1 sweep was inverted:** casual bot out-earned pro (94% landing,
  1.3% snaps). Causes found: fish value linear in kg (one leviathan
  trivialised the economy), sweet casts hooked bigger fish at longer
  distance, and the pro bot reeled into higher tension than casual.
  Fixes: sqrt-kg value, shorter distance curve, stronger pull,
  slower stamina drain, earlier snap-risk threshold, and a bot
  mistake model (sloppy anglers reel into runs; pros give slack early).
- **v2 overshot:** casual snapped 50% of hooked fish and The Trench
  was unreachable inside a session. Softened mistake rate and pull,
  cut zone/gear prices so progression lands within 30 casts.
- **Bug found by the sweep:** sweet casts in good weather produced a
  bite delay ≤ 0, silently treated as "no bite" — pro anglers were
  punished for perfect casts. Clamped; catch rates went monotonic.
- **Bait honesty fix:** all trench species preferred glow grub, so
  bait choice changed nothing there and the leviathan sat at 8.7% of
  bites. Diversified trench baits, cut legendary rarity, and added
  bait-match (right bait = faster, surer bites) so bait always matters.
- **Final sweep (200 sessions × 30 casts per tier):**
  casual 60.8% catch/cast · 65.5% land · 32.8% snap · 659 coins avg;
  keen 75.9% · 81.0% · 14.8% · 922;
  pro 82.8% · 86.8% · 6.5% · 1,090. Monotonic in every metric.

## Verification

- `node test.mjs` — 42/42 pass: determinism, cast sweet band, bite-table
  honesty across all zone/bait pairs, economy guards, bounded fight
  physics over 40 sessions, hook-window misses/hit, quests, skill
  monotonicity (150 sessions/tier), upgrades-help A/B.
- `node main.ts` — bot plays a full 30-cast daily session headless,
  exits 0. `node main.ts --simulate 200` — sweep above.
- Browser UI is procedural canvas + WebAudio only; no binary assets,
  no base64, no libraries. `index.html` + `game.js` are the whole game.

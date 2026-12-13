// Tidebound invariant + balance tests. `node test.mjs` — exit 0 = pass.
// These test the claims the README makes: determinism, a real cast
// sweet band, honest bite odds, a sound economy, bounded fight physics,
// skill that actually matters, and upgrades that actually help.
import {
  createGame, step, botAction, playSession, simulate, castQuality,
  biteTable, buy, selectBait, selectZone, questProgress,
  SPECIES, ZONES, BAITS, RODS, LINES, dailySeed,
} from "./game.js";

let passed = 0, failed = 0;
function check(name, cond, detail = "") {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name} ${detail}`); }
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

console.log("determinism");
{
  const a = playSession("same-lake", 0.8, 30);
  const b = playSession("same-lake", 0.8, 30);
  check("same seed + same bot = identical session",
    a.caught === b.caught && a.coins === b.coins && a.earned === b.earned &&
    JSON.stringify(a.journal) === JSON.stringify(b.journal) && a.bestKg === b.bestKg);
  const c = playSession("other-lake", 0.8, 30);
  check("different seed = different lake", a.earned !== c.earned || a.caught !== c.caught);
  check("daily seed is stable within a day", dailySeed(new Date("2026-12-14T01:00:00Z")) === dailySeed(new Date("2026-12-14T23:00:00Z")));
}

console.log("cast timing");
{
  check("sweet band centre is the best cast", castQuality(0.74) === 1);
  check("sweet band beats soft and overshot", castQuality(0.74) > castQuality(0.3) && castQuality(0.74) > castQuality(1));
  check("quality rises toward the band", castQuality(0.2) < castQuality(0.45) && castQuality(0.45) < castQuality(0.62));
  check("quality falls past the band", castQuality(0.86) > castQuality(0.95) && castQuality(0.95) > castQuality(1));
  check("quality always in 0..1", [0, 0.25, 0.5, 0.74, 0.9, 1].every((p) => castQuality(p) >= 0 && castQuality(p) <= 1));
}

console.log("bite odds are honest");
{
  const g = createGame("odds", {});
  g.unlocked = { shallows: true, reedbed: true, reef: true, trench: true };
  for (const zone of Object.keys(ZONES)) {
    selectZone(g, zone);
    for (const bait of Object.keys(BAITS)) {
      g.bait = bait; g.castQuality = 0.9;
      const table = biteTable(g);
      const sum = table.reduce((s, r) => s + r.p, 0);
      if (!near(sum, 1, 1e-9) || table.some((r) => r.sp.zone !== zone || r.p <= 0)) {
        check(`bite table valid in ${zone} with ${bait}`, false);
      }
    }
  }
  check("every zone/bait bite table sums to 1 with only local species", true);
  // preferred bait must genuinely move the odds
  selectZone(g, "trench"); g.castQuality = 0.9;
  g.bait = "worm";
  const wormP = biteTable(g).find((r) => r.sp.id === "leviathan").p;
  g.bait = "glow";
  const glowP = biteTable(g).find((r) => r.sp.id === "leviathan").p;
  check("glow grub lifts leviathan odds", glowP > wormP * 1.3, `${wormP} -> ${glowP}`);
  check("legendary stays legendary even perfectly set up", glowP < 0.06, `p=${glowP}`);
  // sweet cast lifts rare species
  g.castQuality = 0.2;
  const poorP = biteTable(g).find((r) => r.sp.id === "leviathan").p;
  g.castQuality = 1;
  const sweetP = biteTable(g).find((r) => r.sp.id === "leviathan").p;
  check("sweet cast lifts rare-fish odds", sweetP > poorP * 1.4, `${poorP} -> ${sweetP}`);
}

console.log("species / zone / bait coverage");
{
  check("15 species", SPECIES.length === 15);
  check("every species has a real zone and bait",
    SPECIES.every((s) => ZONES[s.zone] && BAITS[s.bait] && s.kg[0] < s.kg[1] && s.window >= 7));
  check("every zone holds at least 3 species",
    Object.keys(ZONES).every((z) => SPECIES.filter((s) => s.zone === z).length >= 3));
  check("exactly one legendary", SPECIES.filter((s) => s.legendary).length === 1);
}

console.log("economy");
{
  const g = createGame("shop", { coins: 50 });
  check("cannot buy what you cannot afford", buy(g, "zone", "trench") === false && g.coins === 50);
  check("buying bait stocks it and charges once", buy(g, "bait", "glow") === true && g.stock.glow === 1 && g.coins === 32);
  check("locked zone cannot be selected", selectZone(g, "reef") === false);
  check("unaffordable rod refused", buy(g, "rod") === false);
  const rich = createGame("rich", { coins: 5000 });
  check("zone unlock selects it", buy(rich, "zone", "trench") === true && rich.zone === "trench");
  check("rod and line tiers advance", buy(rich, "rod") && buy(rich, "line") && rich.rod === 1 && rich.line === 1);
  check("top tiers are finite", (() => {
    for (let i = 0; i < 6; i++) { buy(rich, "rod"); buy(rich, "line"); }
    return rich.rod === RODS.length - 1 && rich.line === LINES.length - 1 && rich.coins >= 0;
  })());
  check("bait selection needs stock", selectBait(createGame("x", {}), "glow") === false);
}

console.log("fight physics stays bounded");
{
  let ok = true, fights = 0;
  for (let i = 0; i < 40 && ok; i++) {
    const g = createGame("physics-" + i, { sessionCasts: 30 });
    let guard = 0;
    while (!g.over && guard++ < 30000) {
      step(g, botAction(g, 0.65));
      if (g.coins < 0) ok = false;
      if (g.phase === "fighting" && g.fish) {
        fights++;
        const f = g.fish;
        if (!(f.tension >= 0 && f.tension <= 115)) ok = false;
        if (!(f.distance >= 0 && f.distance <= 60)) ok = false;
        if (!(f.stamina <= f.maxStamina + 1e-9)) ok = false;
        if (!(f.kg >= f.sp.kg[0] - 1e-9 && f.kg <= f.sp.kg[1] + 1e-9)) ok = false;
      }
      if (!["idle", "waiting", "bite", "fighting", "result"].includes(g.phase)) ok = false;
    }
    if (!g.over || g.casts !== 30) ok = false;
    if (g.caught + g.snapped + g.escaped > g.hooked) ok = false;
    if (g.hooked > g.bites) ok = false;
  }
  check("40 sessions: tension/distance/stamina/kg bounded, coins never negative, sessions complete", ok);
  check("fights actually happened", fights > 500, `fight ticks=${fights}`);
}

console.log("hook window");
{
  // find a seed whose first sweet cast gets a bite, then test both misses
  let seed = null;
  for (let i = 0; i < 200 && !seed; i++) {
    const g = createGame("hook-" + i, {});
    step(g, { type: "cast", power: 0.74 });
    if (g.biteIn > 0) seed = "hook-" + i;
  }
  check("found a biting seed", !!seed);
  const early = createGame(seed, {});
  step(early, { type: "cast", power: 0.74 });
  step(early, { type: "hook" }); // struck before any bite
  check("hooking at shadows misses", early.phase === "result" && early.missed === 1 && early.hooked === 0);
  const late = createGame(seed, {});
  step(late, { type: "cast", power: 0.74 });
  let guard = 0;
  while (late.phase !== "result" && guard++ < 300) step(late, { type: "wait" });
  check("sleeping through the bite window misses", late.missed === 1 && late.hooked === 0);
  const sharp = createGame(seed, {});
  step(sharp, { type: "cast", power: 0.74 });
  guard = 0;
  while (sharp.phase === "waiting" && guard++ < 300) step(sharp, { type: "wait" });
  step(sharp, { type: "hook" });
  check("hooking inside the window hooks", sharp.phase === "fighting" && sharp.hooked === 1);
}

console.log("quests");
{
  const g = playSession("quest-check", 0.85, 30);
  check("four quests on the board", g.quests.length === 4);
  check("questDone matches done flags", g.questDone === g.quests.filter((q) => q.done).length);
  check("progress is clamped to goal", g.quests.every((q) => questProgress(g, q) <= q.goal));
  check("a good session completes quests", g.questDone >= 2, `done=${g.questDone}`);
}

console.log("skill matters (balance sweep, 150 sessions/tier)");
{
  const casual = simulate(150, 0.35);
  const keen = simulate(150, 0.65);
  const pro = simulate(150, 0.92);
  console.log(`    casual catch/cast ${(casual.catchPerCast * 100).toFixed(1)}% land ${(casual.landRate * 100).toFixed(1)}% snap ${(casual.snapRate * 100).toFixed(1)}% earned ${casual.avgEarned.toFixed(0)}`);
  console.log(`    keen   catch/cast ${(keen.catchPerCast * 100).toFixed(1)}% land ${(keen.landRate * 100).toFixed(1)}% snap ${(keen.snapRate * 100).toFixed(1)}% earned ${keen.avgEarned.toFixed(0)}`);
  console.log(`    pro    catch/cast ${(pro.catchPerCast * 100).toFixed(1)}% land ${(pro.landRate * 100).toFixed(1)}% snap ${(pro.snapRate * 100).toFixed(1)}% earned ${pro.avgEarned.toFixed(0)}`);
  check("catch rate rises with skill", casual.catchPerCast < keen.catchPerCast && keen.catchPerCast < pro.catchPerCast);
  check("landing rate rises with skill", casual.landRate < keen.landRate && keen.landRate < pro.landRate);
  check("snap rate falls with skill", casual.snapRate > keen.snapRate && keen.snapRate > pro.snapRate);
  check("earnings rise with skill", casual.avgEarned < keen.avgEarned && keen.avgEarned < pro.avgEarned);
  check("casual play is forgiving, not hopeless", casual.landRate > 0.45 && casual.catchPerCast > 0.4);
  check("pro play is strong, not automatic", pro.landRate > 0.7 && pro.landRate < 0.93);
  check("journal fills over a session", pro.avgSpecies > 7, `avg=${pro.avgSpecies}`);
}

console.log("upgrades help");
{
  const run = (coins) => {
    let caught = 0, earned = 0;
    for (let i = 0; i < 60; i++) {
      const g = createGame("upgrade-" + i, { sessionCasts: 30, coins });
      let guard = 0;
      while (!g.over && guard++ < 30000) step(g, botAction(g, 0.7));
      caught += g.caught; earned += g.earned;
    }
    return { caught, earned };
  };
  const base = run(40), geared = run(2500);
  console.log(`    base caught ${base.caught} earned ${base.earned} · geared caught ${geared.caught} earned ${geared.earned}`);
  check("starting geared catches and earns more", geared.caught > base.caught && geared.earned > base.earned);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

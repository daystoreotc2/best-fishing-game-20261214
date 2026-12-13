// Tidebound — a deterministic fishing game with a living lake.
// One engine, three front doors: the browser game, a headless bot that
// plays a full session by the exact same rules, and an invariant test
// suite. Same seed + same actions = bit-identical session everywhere.
// Zero dependencies, zero assets: canvas art and WebAudio are procedural.
//
// The loop: pick bait + depth zone -> time the cast meter -> read the
// bobber and hook inside the bite window -> fight the fish on a tension
// curve (reel / hold / give slack) without snapping the line or letting
// it run to freedom -> sell, fill the journal, finish quests, upgrade.

export const HELP = [
  "TIDEBOND — cast, hook, and land fish without snapping the line.",
  "Choose bait + depth zone, time the cast meter into the sweet band,",
  "hook when the bobber plunges, then work the tension: reel to gain",
  "line, hold to tire the fish in the sweet zone, give slack when it",
  "runs. Pinned tension snaps the line; too much distance loses it.",
  "Weather and time of day change what bites. Fill the journal,",
  "finish quests, and spend coins on rods, line, and better bait.",
].join("\n");

// ---------------------------------------------------------------- RNG
export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function dailySeed(date = new Date()) {
  const d = date.toISOString().slice(0, 10);
  return "tidebound-daily-" + d;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- data
// behavior: steady | darter (short violent runs) | diver (sustained deep
// pull) | jumper (tension spikes, slack windows) | sneaky (long calm,
// sudden bolt). pull = tension pressure, stamina = fight length,
// window = hook reaction ticks (bigger = more forgiving).
export const SPECIES = [
  { id: "minnow",   name: "Silver Minnow",  zone: "shallows", rarity: 30, kg: [0.05, 0.4],  coins: 6,   pull: 0.35, stamina: 18,  window: 14, behavior: "steady", bait: "worm",   time: "day",   hue: 200 },
  { id: "perch",    name: "Reed Perch",     zone: "shallows", rarity: 22, kg: [0.3, 1.4],   coins: 11,  pull: 0.55, stamina: 30,  window: 12, behavior: "darter", bait: "worm",   time: "dawn",  hue: 95 },
  { id: "carp",     name: "Amber Carp",     zone: "shallows", rarity: 14, kg: [1.2, 6.5],   coins: 9,   pull: 0.8,  stamina: 62,  window: 11, behavior: "diver",  bait: "corn",   time: "dusk",  hue: 35 },
  { id: "boot",     name: "Old Boot",       zone: "shallows", rarity: 4,  kg: [0.8, 1.2],   coins: 1,   pull: 0.3,  stamina: 8,   window: 16, behavior: "steady", bait: "worm",   time: "day",   hue: 25, junk: true },
  { id: "trout",    name: "Glass Trout",    zone: "reedbed",  rarity: 20, kg: [0.5, 2.8],   coins: 17,  pull: 0.75, stamina: 44,  window: 9,  behavior: "jumper", bait: "spinner",time: "dawn",  hue: 175 },
  { id: "pike",     name: "Thorn Pike",     zone: "reedbed",  rarity: 11, kg: [1.5, 7.5],   coins: 16,  pull: 1.05, stamina: 66,  window: 8,  behavior: "darter", bait: "spinner",time: "dusk",  hue: 130 },
  { id: "catfish",  name: "Mud Catfish",    zone: "reedbed",  rarity: 10, kg: [2.0, 11],    coins: 12,  pull: 1.0,  stamina: 88,  window: 12, behavior: "diver",  bait: "shrimp", time: "night", hue: 260 },
  { id: "koi",      name: "Paper Koi",      zone: "reedbed",  rarity: 3.5,kg: [0.8, 3.2],   coins: 34,  pull: 0.7,  stamina: 52,  window: 10, behavior: "sneaky", bait: "corn",   time: "day",   hue: 12 },
  { id: "snapper",  name: "Ember Snapper",  zone: "reef",     rarity: 16, kg: [1.0, 5.5],   coins: 15,  pull: 1.05, stamina: 70,  window: 9,  behavior: "darter", bait: "shrimp", time: "day",   hue: 8 },
  { id: "ray",      name: "Veil Ray",       zone: "reef",     rarity: 7,  kg: [3.0, 14],    coins: 18,  pull: 1.25, stamina: 110, window: 11, behavior: "diver",  bait: "shrimp", time: "night", hue: 285 },
  { id: "marlin",   name: "Spear Marlin",   zone: "reef",     rarity: 4,  kg: [8, 32],      coins: 26,  pull: 1.55, stamina: 125, window: 7,  behavior: "jumper", bait: "spinner",time: "dawn",  hue: 215 },
  { id: "lantern",  name: "Lanternfish",    zone: "trench",   rarity: 15, kg: [0.4, 2.0],   coins: 26,  pull: 0.85, stamina: 58,  window: 9,  behavior: "sneaky", bait: "glow",   time: "night", hue: 55 },
  { id: "viper",    name: "Trench Viperfish",zone: "trench",  rarity: 8,  kg: [1.5, 6.0],   coins: 34,  pull: 1.45, stamina: 105, window: 7,  behavior: "darter", bait: "shrimp",   time: "night", hue: 160 },
  { id: "leviathan",name: "Moon Leviathan", zone: "trench",   rarity: 0.5,kg: [25, 80],     coins: 70,  pull: 2.1,  stamina: 220, window: 8,  behavior: "diver",  bait: "glow",   time: "night", hue: 240, legendary: true },
  { id: "chest",    name: "Sunken Cache",   zone: "trench",   rarity: 1.6,kg: [4, 9],       coins: 50,  pull: 0.9,  stamina: 70,  window: 14, behavior: "steady", bait: "worm",   time: "dusk",  hue: 45, junk: true },
];
export const ZONES = {
  shallows: { name: "Shallows", depth: "1–3 m", unlock: 0,   blurb: "Warm, forgiving, full of first fish." },
  reedbed:  { name: "Reedbed",  depth: "3–7 m", unlock: 40,  blurb: "Trout leap and pike ambush in the reeds." },
  reef:     { name: "Ember Reef",depth: "8–18 m",unlock: 140, blurb: "Snapper, rays, and marlin in open water." },
  trench:   { name: "The Trench",depth: "40 m+", unlock: 380, blurb: "Dark water. Glowing things. Legends." },
};
export const BAITS = {
  worm:    { name: "Worm",        price: 0,  stock: Infinity, blurb: "Free forever. Honest bait." },
  corn:    { name: "Sweet Corn",  price: 4,  stock: 0, blurb: "Carp and koi cannot resist." },
  shrimp:  { name: "Shrimp",      price: 7,  stock: 0, blurb: "Catfish, snapper, ray food." },
  spinner: { name: "Spinner Lure",price: 12, stock: 0, blurb: "Flash for trout, pike, marlin." },
  glow:    { name: "Glow Grub",   price: 18, stock: 0, blurb: "The only thing trench fish see." },
};
export const RODS = [
  { name: "Bamboo Rod",   price: 0,    reel: 1.0,  control: 1.0 },
  { name: "Willow Rod",   price: 90,  reel: 1.22, control: 1.12 },
  { name: "Carbon Rod",   price: 260,  reel: 1.45, control: 1.25 },
  { name: "Tidecaller",   price: 700, reel: 1.75, control: 1.45 },
];
export const LINES = [
  { name: "Twine Line",   price: 0,   strength: 1.0 },
  { name: "Braided Line", price: 70, strength: 1.28 },
  { name: "Steel Leader", price: 220, strength: 1.6 },
  { name: "Moonthread",   price: 600, strength: 2.05 },
];
export const WEATHERS = ["sunny", "breezy", "rain", "fog", "storm"];
export const TIMES = ["dawn", "day", "dusk", "night"];
// weather bite multiplier + tension wobble; storms bite hard, fight harder
const WEATHER_FX = {
  sunny: { bite: 1.0, wobble: 0.0 }, breezy: { bite: 1.12, wobble: 0.15 },
  rain: { bite: 1.3, wobble: 0.25 }, fog: { bite: 0.92, wobble: 0.1 },
  storm: { bite: 1.45, wobble: 0.55 },
};

// ---------------------------------------------------------------- state
export function createGame(seed = dailySeed(), opts = {}) {
  const rng = mulberry32(hashSeed(seed));
  const g = {
    seed: String(seed), rng, tick: 0,
    phase: "idle", // idle | waiting | bite | fighting | result
    coins: opts.coins ?? 40, xp: 0, level: 1,
    rod: 0, line: 0,
    bait: "worm", zone: "shallows",
    stock: { worm: Infinity, corn: 3, shrimp: 2, spinner: 2, glow: 0 },
    unlocked: { shallows: true, reedbed: false, reef: false, trench: false },
    casts: 0, bites: 0, hooked: 0, caught: 0, snapped: 0, escaped: 0, missed: 0,
    earned: 0, bestKg: 0, bestName: "",
    journal: {}, // speciesId -> {count, bestKg}
    weather: WEATHERS[Math.floor(rng() * 3)], timeIdx: Math.floor(rng() * 4),
    castsInWeather: 0,
    castPower: 0, castQuality: 0, waitTicks: 0, biteIn: 0, biteLeft: 0,
    fish: null, // {sp, kg, stamina, maxStamina, distance, tension, mood, moodLeft, snapRisk}
    lastCatch: null, message: "Pick bait and a zone, then cast.",
    log: [], quests: [], questDone: 0,
    sessionCasts: opts.sessionCasts ?? 30,
    over: false,
  };
  g.quests = makeQuests(g);
  return g;
}
function makeQuests(g) {
  const pool = [
    { id: "catch5",  text: "Land 5 fish",            goal: 5,   reward: 40,  metric: () => g.caught },
    { id: "catch12", text: "Land 12 fish",           goal: 12,  reward: 120, metric: () => g.caught },
    { id: "big3",    text: "Land a fish over 3 kg",  goal: 3,   reward: 60,  metric: () => g.bestKg },
    { id: "big10",   text: "Land a fish over 10 kg", goal: 10,  reward: 200, metric: () => g.bestKg },
    { id: "earn300", text: "Earn 300 coins fishing", goal: 300, reward: 80,  metric: () => g.earned },
    { id: "species6",text: "Journal 6 species",      goal: 6,   reward: 150, metric: () => Object.keys(g.journal).length },
    { id: "species10",text: "Journal 10 species",    goal: 10,  reward: 400, metric: () => Object.keys(g.journal).length },
    { id: "clean5",  text: "5 catches, no snaps",    goal: 5,   reward: 90,  metric: () => (g.snapped === 0 ? g.caught : 0) },
  ];
  // deterministic shuffle, keep the first four as today's board
  const idx = pool.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(g.rng() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, 4).map((i) => ({ ...pool[i], done: false }));
}
export function questProgress(g, q) {
  return clamp(q.metric(), 0, q.goal);
}
function checkQuests(g) {
  for (const q of g.quests) {
    if (!q.done && q.metric() >= q.goal) {
      q.done = true; g.questDone++;
      g.coins += q.reward;
      pushLog(g, `Quest complete: ${q.text} (+${q.reward} coins)`);
    }
  }
}
function pushLog(g, s) {
  g.log.push(s);
  if (g.log.length > 40) g.log.shift();
}
export function timeOfDay(g) { return TIMES[g.timeIdx % 4]; }

// ---------------------------------------------------------------- shop
export function buy(g, kind, id) {
  if (kind === "bait") {
    const b = BAITS[id];
    if (!b || b.price === 0 || g.coins < b.price) return false;
    g.coins -= b.price; g.stock[id] = (g.stock[id] || 0) + 1;
    pushLog(g, `Bought ${b.name} (-${b.price})`);
    return true;
  }
  if (kind === "zone") {
    const z = ZONES[id];
    if (!z || g.unlocked[id] || g.coins < z.unlock) return false;
    g.coins -= z.unlock; g.unlocked[id] = true; g.zone = id;
    pushLog(g, `Unlocked ${z.name} (-${z.unlock})`);
    return true;
  }
  if (kind === "rod" || kind === "line") {
    const table = kind === "rod" ? RODS : LINES;
    const next = table[g[kind] + 1];
    if (!next || g.coins < next.price) return false;
    g.coins -= next.price; g[kind]++;
    pushLog(g, `Bought ${next.name} (-${next.price})`);
    return true;
  }
  return false;
}
export function selectBait(g, id) {
  if (BAITS[id] && (g.stock[id] > 0 || id === "worm")) { g.bait = id; return true; }
  return false;
}
export function selectZone(g, id) {
  if (ZONES[id] && g.unlocked[id]) { g.zone = id; return true; }
  return false;
}

// ------------------------------------------------------- what bites here
// Weighted species table for the current zone/bait/weather/time/cast.
// Preferred bait x3.2, preferred time x1.9, sweet cast lifts rarity,
// storm + rain lift bite rate. Exported so tests/UI can show odds.
export function biteTable(g) {
  const tod = timeOfDay(g);
  const rows = SPECIES.filter((s) => s.zone === g.zone).map((sp) => {
    let w = sp.rarity;
    if (sp.bait === g.bait) w *= 3.2;
    else if (g.bait !== "worm") w *= 0.45; // wrong fancy bait is worse than worm
    if (sp.time === tod) w *= 1.9;
    if (sp.rarity <= 4) w *= 0.55 + g.castQuality * 1.1; // sweet casts find rare fish
    if (g.weather === "rain" || g.weather === "storm") w *= sp.junk ? 0.8 : 1.25;
    return { sp, w };
  });
  const total = rows.reduce((a, r) => a + r.w, 0);
  return rows.map((r) => ({ sp: r.sp, p: r.w / total }));
}
function rollSpecies(g) {
  const table = biteTable(g);
  let r = g.rng();
  for (const row of table) { r -= row.p; if (r <= 0) return row.sp; }
  return table[table.length - 1].sp;
}

// ---------------------------------------------------------------- actions
// step(g, action) is the single doorway. Actions:
//  {type:"cast", power:0..1}  {type:"wait"}  {type:"hook"}
//  {type:"reel"} {type:"hold"} {type:"give"} {type:"next"}
// Cast quality peaks in the 0.62..0.86 sweet band: too soft lands in
// the weeds, too hard overshoots and spooks the pool.
export function castQuality(power) {
  const p = clamp(power, 0, 1);
  if (p >= 0.62 && p <= 0.86) return 1 - Math.abs(p - 0.74) / 0.12 * 0.25;
  if (p < 0.62) return clamp(p / 0.62, 0, 1) * 0.72;
  return clamp(1 - (p - 0.86) / 0.14, 0, 1) * 0.72;
}
export function step(g, action) {
  if (g.over || !action) return g;
  g.tick++;
  const type = typeof action === "string" ? action : action.type;
  if (g.phase === "idle" && type === "cast") doCast(g, clamp(action.power ?? 0.74, 0, 1));
  else if (g.phase === "waiting" && type === "wait") doWait(g);
  else if (g.phase === "waiting" && type === "hook") { // struck at shadows
    g.missed++; endCast(g, "You struck at a shadow — nothing there.");
  } else if (g.phase === "bite" && type === "hook") doHook(g);
  else if (g.phase === "bite" && type === "wait") {
    if (--g.biteLeft <= 0) { g.missed++; endCast(g, "Too slow — the bobber settles. It got away."); }
  } else if (g.phase === "fighting" && (type === "reel" || type === "hold" || type === "give")) {
    doFight(g, type);
  } else if (g.phase === "result" && type === "next") {
    g.phase = "idle"; g.message = "Pick bait and a zone, then cast.";
    if (g.casts >= g.sessionCasts) g.over = true;
  }
  return g;
}
function doCast(g, power) {
  if (g.stock[g.bait] !== Infinity) {
    if (g.stock[g.bait] <= 0) { g.bait = "worm"; }
    else g.stock[g.bait]--;
  }
  g.casts++;
  g.castPower = power;
  g.castQuality = castQuality(power);
  const fx = WEATHER_FX[g.weather];
  // bait match: share of the bite table that actually wants this bait.
  // Right bait = faster, surer bites, on top of shifting the species mix.
  const match = biteTable(g).filter((r) => r.sp.bait === g.bait).reduce((s, r) => s + r.p, 0);
  g.baitMatch = match;
  // bite delay: sweet cast + good weather = fast interest; some casts
  // (poor quality, fog, wrong bait) simply never get a bite.
  const noBiteP = clamp(0.42 - g.castQuality * 0.24 - (fx.bite - 1) * 0.25 - match * 0.14, 0.04, 0.46);
  g.biteIn = g.rng() < noBiteP ? -1
    : Math.max(4, Math.round(lerp(46, 10, clamp(g.castQuality * fx.bite * (0.55 + match * 0.45) * (0.6 + g.rng() * 0.7), 0, 1))));
  g.waitTicks = 0;
  g.phase = "waiting";
  g.message = g.castQuality > 0.85 ? "Perfect cast — right in the pocket."
    : g.castQuality > 0.55 ? "Decent cast. Watch the bobber…"
    : power < 0.5 ? "Soft cast, close to the dock. Watch the bobber…"
    : "Overshot! That splash spooked half the pool…";
}
function doWait(g) {
  g.waitTicks++;
  if (g.biteIn > 0 && g.waitTicks >= g.biteIn) {
    const sp = rollSpecies(g);
    g.pending = sp;
    g.biteLeft = sp.window;
    g.bites++;
    g.phase = "bite";
    g.message = "The bobber PLUNGES — hook it!";
  } else if (g.waitTicks > 70) {
    endCast(g, "No bites. The water stays smug and still.");
  }
}
function doHook(g) {
  const sp = g.pending;
  // kg skewed toward small; sweet casts skew big. Trophy = top 8% of range.
  const skew = Math.pow(g.rng(), lerp(1.9, 1.15, g.castQuality));
  const kg = +(lerp(sp.kg[0], sp.kg[1], skew)).toFixed(2);
  const sizeFrac = (kg - sp.kg[0]) / (sp.kg[1] - sp.kg[0] || 1);
  g.fish = {
    sp, kg, sizeFrac,
    maxStamina: sp.stamina * (0.75 + sizeFrac * 0.7),
    stamina: sp.stamina * (0.75 + sizeFrac * 0.7),
    distance: 18 + g.castPower * 9, // metres of line out
    tension: 34, mood: "calm", moodLeft: 6, snapRisk: 0,
    fightTicks: 0,
  };
  g.hooked++;
  g.phase = "fighting";
  g.message = `Hooked something ${sizeFrac > 0.8 ? "HUGE" : sizeFrac > 0.5 ? "heavy" : "lively"}! Work the tension.`;
}
const MOODS = {
  steady: ["calm", "calm", "run", "rest"],
  darter: ["calm", "run", "run", "rest", "calm"],
  diver: ["dive", "dive", "calm", "rest"],
  jumper: ["calm", "jump", "run", "rest", "jump"],
  sneaky: ["calm", "calm", "calm", "bolt", "rest"],
};
function nextMood(g, f) {
  const table = MOODS[f.sp.behavior];
  f.mood = table[Math.floor(g.rng() * table.length)];
  // tired fish rest more and run shorter — the fight visibly turns
  const tired = 1 - f.stamina / f.maxStamina;
  if (g.rng() < tired * 0.45) f.mood = "rest";
  f.moodLeft = Math.round((f.mood === "rest" ? 7 : f.mood === "calm" ? 8 : 5) * (0.7 + g.rng() * 0.7));
}
function doFight(g, action) {
  const f = g.fish;
  const rod = RODS[g.rod], line = LINES[g.line];
  f.fightTicks++;
  if (--f.moodLeft <= 0) nextMood(g, f);
  const tired = 1 - f.stamina / f.maxStamina;
  const pullBase = f.sp.pull * (0.7 + f.sizeFrac * 0.65) * (1 - tired * 0.45);
  const moodPull = { calm: 0.55, rest: 0.15, run: 1.5, dive: 1.3, jump: 1.15, bolt: 1.9 }[f.mood];
  const wobble = (g.rng() - 0.5) * 2 * WEATHER_FX[g.weather].wobble * 6;
  let dTension = pullBase * moodPull * 8.4 + wobble;
  let dDistance = 0;
  if (action === "reel") {
    dTension += 9 / rod.control;
    // reeling against a run gains almost nothing and spikes tension
    const gain = rod.reel * (f.mood === "run" || f.mood === "bolt" ? 0.15 : f.mood === "dive" ? 0.4 : 0.95);
    dDistance -= gain * clamp(1.25 - f.tension / 130, 0.25, 1.2);
  } else if (action === "hold") {
    dTension -= 3.4 * rod.control;
    dDistance += (f.mood === "run" || f.mood === "bolt") ? 0.55 : 0.08;
  } else { // give slack: tension dumps, fish takes line
    dTension -= 17 * rod.control;
    dDistance += f.mood === "rest" ? 0.7 : 1.5;
  }
  f.tension = clamp(f.tension + dTension, 0, 115);
  f.distance = clamp(f.distance + dDistance, 0, 60);
  // stamina drains fastest with tension held in the 42..82 sweet zone;
  // slack line lets the fish recover a little — no free wins by waiting
  if (f.tension >= 42 && f.tension <= 82) f.stamina -= 1.05 + f.tension / 70;
  else if (f.tension > 82) f.stamina -= 0.9;
  else f.stamina = Math.min(f.maxStamina, f.stamina + 0.35);
  // snap risk accumulates only while pinned near the limit, scaled by
  // line strength: a better line buys real headroom, not immunity
  if (f.tension > 88) f.snapRisk += (f.tension - 88) / (7 * line.strength);
  else f.snapRisk = Math.max(0, f.snapRisk - 0.6);
  if (f.snapRisk >= 10 || f.tension >= 115) {
    g.snapped++;
    endCast(g, `SNAP! The line parts — the ${f.sp.name} keeps your ${BAITS[g.bait].name}.`);
    g.fish = null; return;
  }
  if (f.distance >= 52) {
    g.escaped++;
    endCast(g, `It ran to the deep and shook the hook. The ${f.sp.name} is gone.`);
    g.fish = null; return;
  }
  if (f.stamina <= 0 && f.distance <= 9) return landFish(g);
  if (f.stamina <= 0) { f.mood = "rest"; f.moodLeft = Math.max(f.moodLeft, 4); }
  if (f.fightTicks > 420) { // stalemate: it finds a snag
    g.escaped++;
    endCast(g, "It wraps the line around a snag and is gone.");
    g.fish = null;
  }
}
function landFish(g) {
  const f = g.fish;
  const trophy = f.sizeFrac >= 0.92;
  // value grows with sqrt(kg): trophies pay, but one leviathan does not
  // trivialise the whole shop economy
  const value = Math.max(1, Math.round(f.sp.coins * (0.6 + Math.sqrt(f.kg)) * (trophy ? 1.8 : 1)));
  g.coins += value; g.earned += value; g.caught++;
  g.xp += Math.round(4 + f.kg * 2 + (f.sp.legendary ? 60 : 0));
  g.level = 1 + Math.floor(Math.sqrt(g.xp / 60));
  if (f.kg > g.bestKg) { g.bestKg = f.kg; g.bestName = f.sp.name; }
  const j = g.journal[f.sp.id] || (g.journal[f.sp.id] = { count: 0, bestKg: 0 });
  const isNew = j.count === 0;
  j.count++; j.bestKg = Math.max(j.bestKg, f.kg);
  g.lastCatch = { name: f.sp.name, kg: f.kg, value, trophy, isNew, legendary: !!f.sp.legendary, junk: !!f.sp.junk, hue: f.sp.hue };
  pushLog(g, `Landed ${f.sp.name} ${f.kg} kg (+${value} coins)${trophy ? " TROPHY!" : ""}${isNew ? " — new journal entry!" : ""}`);
  endCast(g, `${trophy ? "🏆 TROPHY! " : ""}${f.sp.name}, ${f.kg} kg — sold for ${value} coins.${isNew ? " New journal entry!" : ""}`);
  g.fish = null;
  checkQuests(g);
}
function endCast(g, message) {
  g.message = message;
  g.phase = "result";
  // the lake breathes: time advances every cast, weather every few
  g.timeIdx = (g.timeIdx + 1) % 4;
  if (++g.castsInWeather >= 4) {
    g.castsInWeather = 0;
    g.weather = WEATHERS[Math.floor(g.rng() * WEATHERS.length)];
    pushLog(g, `Weather turns: ${g.weather}.`);
  }
  checkQuests(g);
}

// ---------------------------------------------------------------- bot
// The bot plays by the same rules a human does: it must time casts,
// react inside the bite window, and read tension/mood to reel, hold, or
// give. Skill (0..1) is cast error + hook reaction + tension discipline,
// which is what makes the balance sweep meaningful.
export function botPrepare(g, skill = 0.8) {
  // spend like a sensible angler: unlock zones, upgrade line before rod
  // (snaps lose fish), keep preferred bait stocked for the best zone
  for (const z of ["reedbed", "reef", "trench"]) {
    if (!g.unlocked[z] && g.coins >= ZONES[z].unlock + 40) buy(g, "zone", z);
  }
  if (g.coins > 320) buy(g, "line");
  if (g.coins > 420) buy(g, "rod");
  const bestZone = ["trench", "reef", "reedbed", "shallows"].find((z) => g.unlocked[z]);
  selectZone(g, bestZone);
  const tod = timeOfDay(g);
  // pick the bait whose preferred species are biting now in this zone
  let bestBait = "worm", bestScore = -1;
  for (const bait of Object.keys(BAITS)) {
    if (bait !== "worm" && (g.stock[bait] || 0) <= 0 && g.coins < BAITS[bait].price + 15) continue;
    let score = 0;
    for (const sp of SPECIES) {
      if (sp.zone !== g.zone || sp.junk) continue;
      if (sp.bait === bait) score += sp.coins * (sp.time === tod ? 1.9 : 1);
    }
    score -= BAITS[bait].price * 0.6;
    if (score > bestScore) { bestScore = score; bestBait = bait; }
  }
  if (bestBait !== "worm" && (g.stock[bestBait] || 0) <= 0) buy(g, "bait", bestBait);
  if (!selectBait(g, bestBait)) selectBait(g, "worm");
  return skill;
}
export function botAction(g, skill = 0.8) {
  if (g.phase === "idle") {
    botPrepare(g, skill);
    const err = (g.rng() - 0.5) * 2 * (1 - skill) * 0.24;
    return { type: "cast", power: clamp(0.74 + err, 0.05, 1) };
  }
  if (g.phase === "waiting") return { type: "wait" };
  if (g.phase === "bite") {
    // reaction: skilled bots hook almost instantly; sloppy ones dither
    const react = 1 + Math.floor((1 - skill) * 12 * g.rng());
    return g.biteLeft > g.pending.window - react ? { type: "wait" } : { type: "hook" };
  }
  if (g.phase === "fighting") {
    const f = g.fish;
    // sloppy anglers sometimes reel straight into a run — the classic
    // way to snap a line; pros almost never do
    if (f.tension < 100 && g.rng() < (1 - skill) * 0.2) return { type: "reel" };
    const hi = 58 + skill * 14;           // reel ceiling
    const panic = 90 - skill * 6;         // pros give slack earlier
    if (f.tension > panic) return { type: "give" };
    if ((f.mood === "run" || f.mood === "bolt") && f.tension > hi - 8) return { type: "hold" };
    if (f.stamina <= 0) return { type: "reel" };
    if (f.tension < hi) return { type: "reel" };
    return { type: "hold" };
  }
  return { type: "next" };
}
export function playSession(seed, skill = 0.8, sessionCasts = 30) {
  const g = createGame(seed, { sessionCasts });
  let guard = 0;
  while (!g.over && guard++ < 30000) step(g, botAction(g, skill));
  return g;
}
export function simulate(n = 200, skill = 0.8) {
  let casts = 0, caught = 0, hooked = 0, snapped = 0, escaped = 0, coins = 0, species = 0, quests = 0, best = 0, legendary = 0;
  for (let i = 0; i < n; i++) {
    const g = playSession("sim-" + i, skill, 30);
    casts += g.casts; caught += g.caught; hooked += g.hooked;
    snapped += g.snapped; escaped += g.escaped; coins += g.earned;
    species += Object.keys(g.journal).length; quests += g.questDone;
    best = Math.max(best, g.bestKg);
    legendary += (g.journal.leviathan?.count || 0);
  }
  return {
    n, skill, casts, caught, hooked, snapped, escaped,
    catchPerCast: caught / casts, landRate: hooked ? caught / hooked : 0,
    snapRate: hooked ? snapped / hooked : 0,
    avgEarned: coins / n, avgSpecies: species / n, avgQuests: quests / n,
    bestKg: best, legendary,
  };
}
export function renderText(g) {
  const lines = [];
  lines.push(`🎣 TIDEBOND · seed ${g.seed} · ${timeOfDay(g)} · ${g.weather} · ${ZONES[g.zone].name} (${ZONES[g.zone].depth})`);
  lines.push(`coins ${g.coins} · level ${g.level} · ${RODS[g.rod].name} · ${LINES[g.line].name} · bait ${BAITS[g.bait].name}`);
  lines.push(`casts ${g.casts}/${g.sessionCasts} · caught ${g.caught} · snapped ${g.snapped} · escaped ${g.escaped} · best ${g.bestName || "—"} ${g.bestKg || ""}${g.bestKg ? " kg" : ""}`);
  const water = "≈".repeat(46);
  if (g.phase === "waiting") lines.push(`\n  🧍🎣${" ".repeat(6 + Math.round(g.castPower * 20))}🔴\n  ${water}\n  waiting… ${g.waitTicks}t`);
  else if (g.phase === "bite") lines.push(`\n  🧍🎣${" ".repeat(10)}💦\n  ${water}\n  !! BITE !! hook within ${g.biteLeft} ticks`);
  else if (g.phase === "fighting" && g.fish) {
    const f = g.fish;
    const tBar = "█".repeat(Math.round(f.tension / 5)).padEnd(20, "░");
    const sBar = "█".repeat(Math.round(20 * Math.max(0, f.stamina) / f.maxStamina)).padEnd(20, "░");
    lines.push(`\n  🧍🎣${"─".repeat(Math.max(2, Math.round(f.distance / 2)))}🐟 ${f.sp.name} ${f.kg} kg (${f.sp.behavior}, ${f.mood})`);
    lines.push(`  tension [${tBar}] ${Math.round(f.tension)}${f.tension > 82 ? " DANGER" : f.tension >= 42 ? " sweet" : ""}`);
    lines.push(`  stamina [${sBar}] · distance ${f.distance.toFixed(1)} m`);
  } else lines.push(`\n  🧍🎣\n  ${water}`);
  lines.push("\n" + g.message);
  lines.push("Quests: " + g.quests.map((q) => `${q.done ? "✓" : "○"} ${q.text} (${questProgress(g, q)}/${q.goal}, +${q.reward})`).join(" · "));
  const j = Object.entries(g.journal);
  if (j.length) lines.push("Journal: " + j.map(([id, v]) => `${SPECIES.find((s) => s.id === id).name}×${v.count} (${v.bestKg}kg)`).join(", "));
  return lines.join("\n");
}

// ---------------------------------------------------------------- browser UI
// Everything below runs only in a browser. Art is drawn on canvas and
// sound is synthesized with WebAudio — no images, no audio files.
if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const canvas = $("cv"), ctx = canvas.getContext("2d");
  const params = new URLSearchParams(location.hash.slice(1));
  let g = createGame(params.get("seed") || dailySeed(), { sessionCasts: 30 });
  let charging = false, chargeStart = 0, chargePower = 0;
  let holding = { reel: false, give: false };
  let muted = false, audio = null;
  const particles = [];
  let panelSig = "";

  function beep(freq, dur = 0.12, type = "sine", gain = 0.05, slide = 0) {
    if (muted) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), gn = audio.createGain();
      o.type = type; o.frequency.value = freq;
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), audio.currentTime + dur);
      gn.gain.setValueAtTime(gain, audio.currentTime);
      gn.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      o.connect(gn).connect(audio.destination);
      o.start(); o.stop(audio.currentTime + dur);
    } catch { /* audio is decoration, never fatal */ }
  }
  const sfx = {
    cast: () => beep(520, 0.25, "sine", 0.04, 420),
    splash: () => beep(190, 0.18, "triangle", 0.06, -110),
    bite: () => { beep(880, 0.1, "square", 0.035); setTimeout(() => beep(1174, 0.14, "square", 0.035), 90); },
    hook: () => beep(330, 0.15, "sawtooth", 0.04, 260),
    snap: () => beep(1400, 0.3, "sawtooth", 0.06, -1250),
    catch: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.16, "triangle", 0.05), i * 95)),
    coin: () => beep(1568, 0.09, "square", 0.03),
    bad: () => beep(160, 0.22, "triangle", 0.05, -60),
  };
  function burst(x, y, n, color, speed = 2.4) {
    for (let i = 0; i < n; i++) particles.push({
      x, y, vx: (Math.random() - 0.5) * speed * 2, vy: -Math.random() * speed * 1.6,
      life: 34 + Math.random() * 26, color, r: 1.5 + Math.random() * 2.6,
    });
  }
  let prevPhase = g.phase, prevCaught = 0, prevSnapped = 0;
  function react() {
    const W = canvas.width, H = canvas.height, waterY = H * 0.52;
    if (g.phase === "bite" && prevPhase !== "bite") { sfx.bite(); burst(W * 0.68, waterY, 16, "#dff4ff"); }
    if (g.phase === "fighting" && prevPhase === "bite") { sfx.hook(); burst(W * 0.68, waterY, 22, "#ffffff", 3.2); }
    if (g.caught > prevCaught) { sfx.catch(); burst(W * 0.3, waterY - 30, 42, "#ffd75e", 3.6); }
    if (g.snapped > prevSnapped) { sfx.snap(); burst(W * 0.45, waterY - 60, 20, "#ff8a7a"); }
    if (g.phase === "result" && prevPhase !== "result" && g.caught === prevCaught && g.snapped === prevSnapped) sfx.bad();
    prevPhase = g.phase; prevCaught = g.caught; prevSnapped = g.snapped;
  }
  function act(action) { step(g, action); react(); syncPanels(); }
  // --- input: one big button + keyboard, phase-aware
  function pressStart() {
    if (g.phase === "idle" && !charging) { charging = true; chargeStart = performance.now(); }
    else if (g.phase === "bite") act({ type: "hook" });
    else if (g.phase === "fighting") holding.reel = true;
    else if (g.phase === "result") act({ type: "next" });
  }
  function pressEnd() {
    if (charging) {
      charging = false;
      sfx.cast();
      act({ type: "cast", power: chargePower });
      setTimeout(() => sfx.splash(), 260);
    }
    holding.reel = false;
  }
  const big = $("bigBtn");
  big.addEventListener("pointerdown", (e) => { e.preventDefault(); pressStart(); });
  big.addEventListener("pointerup", pressEnd);
  big.addEventListener("pointerleave", () => { holding.reel = false; });
  $("giveBtn").addEventListener("pointerdown", (e) => { e.preventDefault(); holding.give = true; });
  $("giveBtn").addEventListener("pointerup", () => { holding.give = false; });
  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (e.code === "Space") { e.preventDefault(); pressStart(); }
    if (e.code === "ArrowDown" || e.code === "KeyS") holding.give = true;
    if (e.code === "KeyM") toggleMute();
  });
  addEventListener("keyup", (e) => {
    if (e.code === "Space") pressEnd();
    if (e.code === "ArrowDown" || e.code === "KeyS") holding.give = false;
  });
  function toggleMute() { muted = !muted; $("muteBtn").textContent = muted ? "🔇 Sound off" : "🔊 Sound on"; }
  $("muteBtn").addEventListener("click", toggleMute);
  $("dailyBtn").addEventListener("click", () => newSession(dailySeed()));
  $("shareBtn").addEventListener("click", async () => {
    const url = location.origin + location.pathname + "#seed=" + encodeURIComponent(g.seed);
    try { await navigator.clipboard.writeText(url); $("shareBtn").textContent = "✓ Link copied"; }
    catch { prompt("Copy your seed link:", url); }
    setTimeout(() => { $("shareBtn").textContent = "🔗 Share seed"; }, 1800);
  });
  $("seedBtn").addEventListener("click", () => {
    const s = $("seedInput").value.trim();
    if (s) newSession(s);
  });
  function newSession(seed) {
    g = createGame(seed, { sessionCasts: 30 });
    prevPhase = g.phase; prevCaught = 0; prevSnapped = 0; panelSig = "";
    history.replaceState(null, "", "#seed=" + encodeURIComponent(seed));
    syncPanels(true);
  }
  // --- engine tick (150 ms): bite windows stay human, fights readable
  setInterval(() => {
    if (g.over) { syncPanels(); return; }
    if (g.phase === "waiting" || g.phase === "bite") act({ type: "wait" });
    else if (g.phase === "fighting") act({ type: holding.give ? "give" : holding.reel ? "reel" : "hold" });
  }, 150);

  // --- DOM panels: bait/zone pickers, shop, journal, quests, odds, log
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function syncPanels(force = false) {
    $("hud").textContent =
      `🪙 ${g.coins} · Lv ${g.level} · ${RODS[g.rod].name} · ${LINES[g.line].name} · ` +
      `${timeOfDay(g)} · ${g.weather} · cast ${Math.min(g.casts + (g.phase === "idle" ? 1 : 0), g.sessionCasts)}/${g.sessionCasts} · caught ${g.caught}`;
    $("msg").textContent = g.over
      ? `Session over — ${g.caught} fish, ${g.earned} coins earned, best ${g.bestName || "—"} ${g.bestKg ? g.bestKg + " kg" : ""}. Start a new seed or replay the daily!`
      : g.message;
    big.textContent = g.over ? "🎣 New session (daily)"
      : charging ? "🎯 Release in the sweet band!"
      : g.phase === "idle" ? "🎣 Hold to charge cast"
      : g.phase === "waiting" ? "👀 Watch the bobber…"
      : g.phase === "bite" ? "❗ HOOK IT!"
      : g.phase === "fighting" ? "🌀 Hold to reel"
      : "➡️ Next cast";
    big.classList.toggle("bite", g.phase === "bite");
    $("giveBtn").style.visibility = g.phase === "fighting" ? "visible" : "hidden";
    const sig = [g.coins, g.phase, g.bait, g.zone, g.rod, g.line, g.caught,
      JSON.stringify(g.stock), JSON.stringify(g.unlocked), g.log.length,
      g.quests.map((q) => q.done).join("")].join("|");
    if (!force && sig === panelSig) return;
    panelSig = sig;
    // bait picker
    const baitBox = $("baits"); baitBox.innerHTML = "";
    for (const [id, b] of Object.entries(BAITS)) {
      const btn = el("button", "chip" + (g.bait === id ? " on" : ""),
        `${b.name}${id === "worm" ? " ∞" : " ×" + (g.stock[id] || 0)}`);
      btn.title = b.blurb;
      btn.disabled = g.phase !== "idle" || (id !== "worm" && !(g.stock[id] > 0));
      btn.addEventListener("click", () => { selectBait(g, id); syncPanels(true); });
      baitBox.appendChild(btn);
    }
    // zone picker
    const zoneBox = $("zones"); zoneBox.innerHTML = "";
    for (const [id, z] of Object.entries(ZONES)) {
      const locked = !g.unlocked[id];
      const btn = el("button", "chip" + (g.zone === id ? " on" : ""),
        locked ? `🔒 ${z.name} · ${z.unlock}🪙` : `${z.name} ${z.depth}`);
      btn.title = z.blurb;
      btn.disabled = g.phase !== "idle" || (locked && g.coins < z.unlock);
      btn.addEventListener("click", () => {
        if (locked) { if (buy(g, "zone", id)) sfx.coin(); }
        else selectZone(g, id);
        syncPanels(true);
      });
      zoneBox.appendChild(btn);
    }
    // odds for current setup (the engine's real bite table)
    const odds = biteTable(g).filter((r) => r.p > 0.015)
      .sort((a, b) => b.p - a.p)
      .map((r) => `${r.sp.name} ${Math.round(r.p * 100)}%`).join(" · ");
    $("odds").textContent = "Biting here now: " + odds;
    // shop
    const shop = $("shop"); shop.innerHTML = "";
    for (const [id, b] of Object.entries(BAITS)) {
      if (b.price === 0) continue;
      const btn = el("button", "shopBtn", `${b.name} — ${b.price}🪙`);
      btn.title = b.blurb; btn.disabled = g.coins < b.price;
      btn.addEventListener("click", () => { if (buy(g, "bait", id)) sfx.coin(); syncPanels(true); });
      shop.appendChild(btn);
    }
    for (const kind of ["rod", "line"]) {
      const table = kind === "rod" ? RODS : LINES;
      const next = table[g[kind] + 1];
      const btn = el("button", "shopBtn",
        next ? `${kind === "rod" ? "🎣" : "🧵"} ${next.name} — ${next.price}🪙` : `${kind === "rod" ? "🎣" : "🧵"} Best ${kind} owned`);
      btn.disabled = !next || g.coins < next.price;
      btn.addEventListener("click", () => { if (buy(g, kind)) sfx.coin(); syncPanels(true); });
      shop.appendChild(btn);
    }
    // quests
    const qb = $("quests"); qb.innerHTML = "";
    for (const q of g.quests) {
      qb.appendChild(el("div", "quest" + (q.done ? " done" : ""),
        `${q.done ? "✓" : "○"} ${q.text} — ${questProgress(g, q)}/${q.goal} (+${q.reward}🪙)`));
    }
    // journal: every species, silhouette until caught
    const jb = $("journal"); jb.innerHTML = "";
    for (const sp of SPECIES) {
      const j = g.journal[sp.id];
      const card = el("div", "jcard" + (j ? " got" : ""));
      card.appendChild(el("div", "jfish", j ? "🐟" : "❔"));
      card.lastChild.style.filter = j ? `hue-rotate(${sp.hue - 200}deg)` : "grayscale(1) opacity(.4)";
      card.appendChild(el("div", "jname", j ? sp.name : "???"));
      card.appendChild(el("div", "jmeta", j ? `×${j.count} · best ${j.bestKg} kg` : ZONES[sp.zone].name));
      if (sp.legendary) card.classList.add("legendary");
      jb.appendChild(card);
    }
    $("log").innerHTML = "";
    for (const line of g.log.slice(-7).reverse()) $("log").appendChild(el("div", "logLine", line));
    $("seedLabel").textContent = "Seed: " + g.seed;
  }
  big.addEventListener("click", () => { if (g.over) newSession(dailySeed()); });

  // --- canvas scene: sky by time/weather, dock, angler, bending rod,
  // line to bobber or fish, underwater silhouettes, rain, particles
  const SKIES = {
    dawn: ["#2b3a67", "#e8906f", "#ffd9a0"], day: ["#3d8fd1", "#8fd0f2", "#e8f7ff"],
    dusk: ["#33244d", "#c65d7b", "#ffb37a"], night: ["#060b24", "#14224d", "#27406e"],
  };
  function drawFishShape(x, y, size, hue, flip, alpha = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -1 : 1, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `hsl(${hue} 70% 55%)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-size * 0.9, 0); ctx.lineTo(-size * 1.55, -size * 0.55);
    ctx.lineTo(-size * 1.55, size * 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(size * 0.55, -size * 0.12, size * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#123";
    ctx.beginPath(); ctx.arc(size * 0.58, -size * 0.12, size * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function draw(now) {
    const W = canvas.width, H = canvas.height, waterY = H * 0.52;
    const t = now / 1000, tod = timeOfDay(g);
    // charge meter oscillates 0..1..0 while held — timing is the skill
    if (charging) {
      const cyc = ((now - chargeStart) / 1150) % 2;
      chargePower = cyc < 1 ? cyc : 2 - cyc;
      syncPanels();
    }
    const sky = ctx.createLinearGradient(0, 0, 0, waterY);
    SKIES[tod].forEach((c, i) => sky.addColorStop(i / 2, c));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, waterY);
    if (tod === "night") {
      ctx.fillStyle = "#f4f1de";
      ctx.beginPath(); ctx.arc(W * 0.82, H * 0.13, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = SKIES.night[0];
      ctx.beginPath(); ctx.arc(W * 0.82 + 11, H * 0.13 - 6, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.85)";
      for (let i = 0; i < 70; i++) {
        const sx = (i * 173) % W, sy = (i * 97) % (waterY * 0.8);
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else {
      const sunY = tod === "day" ? H * 0.14 : waterY - H * 0.1;
      ctx.fillStyle = tod === "day" ? "#fff3b0" : "#ffb37a";
      ctx.beginPath(); ctx.arc(W * 0.82, sunY, 30, 0, Math.PI * 2); ctx.fill();
    }
    // clouds drift; storm clouds are dark and fast
    const cloudSpeed = g.weather === "storm" ? 26 : g.weather === "breezy" ? 14 : 6;
    ctx.fillStyle = g.weather === "storm" ? "rgba(40,45,60,.9)" : g.weather === "rain" ? "rgba(90,105,125,.85)" : "rgba(255,255,255,.8)";
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 260 + t * cloudSpeed) % (W + 240)) - 120, cy = 34 + (i % 3) * 30;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 58, 17, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 36, cy + 5, 42, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // distant hills + reeds
    ctx.fillStyle = tod === "night" ? "#0d1b33" : "#4a7d5a";
    ctx.beginPath(); ctx.moveTo(0, waterY);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, waterY - 26 - Math.sin(x * 0.008 + 2) * 22);
    ctx.lineTo(W, waterY); ctx.closePath(); ctx.fill();
    // water: deeper zones are darker, trench is near-black with glow
    const depthDark = { shallows: 0, reedbed: 0.18, reef: 0.38, trench: 0.72 }[g.zone];
    const wg = ctx.createLinearGradient(0, waterY, 0, H);
    wg.addColorStop(0, `hsl(199 75% ${52 - depthDark * 34}%)`);
    wg.addColorStop(1, `hsl(222 80% ${20 - depthDark * 13}%)`);
    ctx.fillStyle = wg; ctx.fillRect(0, waterY, W, H - waterY);
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1.6;
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 14) {
        const y = waterY + 8 + r * 22 + Math.sin(x * 0.03 + t * (1.6 + r * 0.4)) * 3;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // ambient fish silhouettes of this zone swim below
    const zoneFish = SPECIES.filter((s) => s.zone === g.zone);
    zoneFish.forEach((sp, i) => {
      const fx = ((i * 211 + t * (14 + i * 5)) % (W + 160)) - 80;
      const fy = waterY + 46 + (i % 4) * 34 + Math.sin(t * 1.4 + i * 2) * 7;
      drawFishShape(fx, fy, 13 + (i % 3) * 5, sp.hue, false, 0.34);
      if (g.zone === "trench") { // bioluminescent lure glow
        ctx.fillStyle = "rgba(255,225,120,.8)";
        ctx.beginPath(); ctx.arc(fx + 20, fy - 12, 3, 0, Math.PI * 2); ctx.fill();
      }
    });
    // dock + angler
    const dockY = waterY + 6;
    ctx.fillStyle = "#7a5230"; ctx.fillRect(0, dockY, W * 0.24, 12);
    ctx.fillStyle = "#5d3d22";
    for (let i = 0; i < 5; i++) ctx.fillRect(14 + i * 42, dockY + 10, 9, 34);
    const ax = W * 0.15, ay = dockY;
    ctx.strokeStyle = "#22304a"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 4, ay - 34); ctx.stroke(); // legs
    ctx.beginPath(); ctx.moveTo(ax + 4, ay - 34); ctx.lineTo(ax + 10, ay - 66); ctx.stroke(); // torso
    ctx.fillStyle = "#f2c79b";
    ctx.beginPath(); ctx.arc(ax + 13, ay - 76, 11, 0, Math.PI * 2); ctx.fill(); // head
    ctx.fillStyle = "#e4572e";
    ctx.beginPath(); ctx.ellipse(ax + 13, ay - 85, 15, 5, 0, 0, Math.PI * 2); ctx.fill(); // hat
    // rod bends with tension; line runs to bobber / fish
    const tension = g.phase === "fighting" && g.fish ? g.fish.tension : 0;
    const bend = tension / 115;
    const handX = ax + 26, handY = ay - 58;
    const tipX = handX + 128 - bend * 46, tipY = handY - 74 + bend * 58;
    ctx.strokeStyle = "#3a2a18"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(handX - 16, handY + 12);
    ctx.quadraticCurveTo(handX + 66, handY - 58 + bend * 30, tipX, tipY); ctx.stroke();
    ctx.strokeStyle = "#22304a"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(ax + 10, ay - 60); ctx.lineTo(handX, handY); ctx.stroke(); // arm
    let target = null;
    if (g.phase === "waiting" || g.phase === "bite") {
      const bx = W * 0.34 + g.castPower * W * 0.5;
      const plunge = g.phase === "bite" ? 13 : Math.sin(t * 3.2) * 3.5 + (g.waitTicks > g.biteIn - 6 && g.biteIn > 0 ? Math.sin(t * 14) * 2.5 : 0);
      target = { x: bx, y: waterY + plunge };
      ctx.fillStyle = "#e4572e";
      ctx.beginPath(); ctx.arc(bx, waterY + plunge, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(bx, waterY + plunge - 3, 8, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(bx, waterY + 3, 15 + Math.sin(t * 4) * 4, 4, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (g.phase === "fighting" && g.fish) {
      const f = g.fish;
      const fx = W * 0.3 + (f.distance / 52) * W * 0.62;
      const fy = waterY + 34 + Math.sin(t * (f.mood === "rest" ? 1 : 5)) * 9
        + (f.mood === "dive" ? 42 : f.mood === "jump" ? -46 : 0);
      target = { x: fx, y: Math.max(waterY - 26, fy) };
      drawFishShape(target.x, target.y, 17 + f.sizeFrac * 30, f.sp.hue, true, 0.95);
      if (f.mood === "jump" && Math.random() < 0.5) burst(target.x, waterY, 2, "#dff4ff", 2);
    } else if (g.phase === "result" && g.lastCatch) {
      drawFishShape(ax + 74, ay - 96 + Math.sin(t * 3) * 4, 24, g.lastCatch.hue, false, 1);
    }
    if (target) {
      ctx.strokeStyle = tension > 82 ? "rgba(255,90,70,.95)" : "rgba(240,248,255,.85)";
      ctx.lineWidth = tension > 82 ? 2.4 : 1.5;
      ctx.beginPath(); ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo((tipX + target.x) / 2, Math.max(tipY, target.y) + 26 - bend * 30, target.x, target.y);
      ctx.stroke();
    }
    // rain / storm streaks, fog band
    if (g.weather === "rain" || g.weather === "storm") {
      ctx.strokeStyle = "rgba(200,225,255,.55)"; ctx.lineWidth = 1.4;
      const slant = g.weather === "storm" ? 9 : 4;
      for (let i = 0; i < 90; i++) {
        const rx = (i * 137 + t * 340) % W, ry = (i * 89 + t * 520) % H;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - slant, ry + 15); ctx.stroke();
      }
    }
    if (g.weather === "fog") {
      ctx.fillStyle = "rgba(225,235,242,.42)";
      ctx.fillRect(0, waterY - 54, W, 92);
    }
    // particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.16; p.life--;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life / 26);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // cast meter with sweet band, or tension + stamina bars
    const barX = W * 0.3, barW = W * 0.44, barY = H - 44;
    if (charging || g.phase === "idle") {
      ctx.fillStyle = "rgba(10,20,35,.72)";
      ctx.beginPath(); ctx.roundRect(barX - 8, barY - 26, barW + 16, 52, 10); ctx.fill();
      ctx.fillStyle = "#31435f"; ctx.fillRect(barX, barY, barW, 14);
      ctx.fillStyle = "#57cc7a";
      ctx.fillRect(barX + barW * 0.62, barY, barW * 0.24, 14); // sweet band
      ctx.fillStyle = "#ffd75e";
      ctx.fillRect(barX + barW * 0.735, barY - 3, 3, 20); // perfect centre
      const p = charging ? chargePower : 0;
      ctx.fillStyle = "#fff";
      ctx.fillRect(barX + barW * p - 2, barY - 5, 4, 24);
      ctx.font = "600 13px system-ui"; ctx.fillStyle = "#eaf4ff";
      ctx.fillText(charging ? "Release in the green!" : "Hold the button / SPACE to charge your cast", barX, barY - 8);
    } else if (g.phase === "fighting" && g.fish) {
      const f = g.fish;
      ctx.fillStyle = "rgba(10,20,35,.72)";
      ctx.beginPath(); ctx.roundRect(barX - 8, barY - 34, barW + 16, 62, 10); ctx.fill();
      ctx.fillStyle = "#31435f"; ctx.fillRect(barX, barY - 16, barW, 13);
      ctx.fillStyle = "rgba(87,204,122,.55)";
      ctx.fillRect(barX + barW * 0.42, barY - 16, barW * 0.4, 13); // sweet zone
      ctx.fillStyle = f.tension > 82 ? "#ff5a46" : f.tension >= 42 ? "#ffd75e" : "#7ac7ff";
      ctx.fillRect(barX, barY - 16, barW * clamp(f.tension / 115, 0, 1), 13);
      ctx.fillStyle = "#31435f"; ctx.fillRect(barX, barY + 5, barW, 9);
      ctx.fillStyle = "#b18cff";
      ctx.fillRect(barX, barY + 5, barW * clamp(f.stamina / f.maxStamina, 0, 1), 9);
      ctx.font = "600 13px system-ui"; ctx.fillStyle = "#eaf4ff";
      ctx.fillText(`${f.sp.name} ${f.kg} kg · ${f.mood} · tension ${Math.round(f.tension)}${f.tension > 82 ? " — GIVE SLACK!" : ""}`, barX, barY - 22);
    }
    requestAnimationFrame(draw);
  }
  syncPanels(true);
  requestAnimationFrame(draw);
}

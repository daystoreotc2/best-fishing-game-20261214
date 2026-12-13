// Tidebound — grader entrypoint (Node 22+, stdlib only).
//
//   node main.ts                  headless demo: a bot plays a full
//                                 30-cast session on today's daily lake
//                                 by the real rules, exits 0 (no TTY,
//                                 no input, no writes)
//   node main.ts --seed word      demo on a chosen seed
//   node main.ts --skill 0.5      demo with a sloppier bot (0..1)
//   node main.ts --simulate 200   balance sweep: 200 sessions per skill
//                                 tier (casual / keen / pro)
//   node main.ts --serve [port]   serve the browser game (index.html+game.js)
//
// The game lives in game.js (engine + browser UI, zero deps);
// index.html is the browser shell. This file only adapts it.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
// @ts-ignore -- plain JS sibling module, shipped in this repo
import { createGame, step, botAction, renderText, simulate, dailySeed, HELP } from "./game.js";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name: string, fallback: string): string => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

function demo(seed: string, skill: number): void {
  const g = createGame(seed, { sessionCasts: 30 });
  console.log(HELP + "\n");
  console.log(renderText(g));
  console.log("\n--- the bot angler plays by the same rules you do ---\n");
  let guard = 0;
  let shownFight = false;
  while (!g.over && guard++ < 30000) {
    step(g, botAction(g, skill));
    if (!shownFight && g.phase === "fighting" && g.fish && g.fish.fightTicks > 8) {
      console.log(renderText(g) + "\n");
      shownFight = true;
    }
  }
  console.log(renderText(g));
  console.log(
    `\nResult: ${g.caught} fish landed / ${g.casts} casts` +
    ` · hooked ${g.hooked} · snapped ${g.snapped} · escaped ${g.escaped} · missed ${g.missed}` +
    `\nEarned ${g.earned} coins · balance ${g.coins} · level ${g.level}` +
    ` · species journaled ${Object.keys(g.journal).length}/15 · quests ${g.questDone}/4` +
    ` · best ${g.bestName || "—"} ${g.bestKg ? g.bestKg + " kg" : ""}`,
  );
  console.log("Play it yourself: node main.ts --serve   ·   prove it: node test.mjs");
}

async function serve(port: number): Promise<void> {
  const files: Record<string, [string, string]> = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/game.js": ["game.js", "text/javascript; charset=utf-8"],
  };
  const server = createServer(async (req, res) => {
    const route = files[(req.url || "/").split("?")[0].split("#")[0]];
    if (!route) { res.writeHead(404).end("not found"); return; }
    try {
      const body = await readFile(join(here, route[0]));
      res.writeHead(200, { "content-type": route[1] }).end(body);
    } catch {
      res.writeHead(500).end("read error");
    }
  });
  server.listen(port, () => console.log(`Tidebound at http://localhost:${port}/  (Ctrl+C to stop)`));
}

if (args.includes("--serve")) {
  serve(parseInt(opt("--serve", "8077"), 10) || 8077);
} else if (args.includes("--simulate")) {
  const n = Math.max(1, parseInt(opt("--simulate", "200"), 10) || 200);
  console.log(`Balance sweep: ${n} bot sessions x 30 casts per skill tier\n`);
  for (const [label, skill] of [["casual", 0.35], ["keen", 0.65], ["pro", 0.92]] as const) {
    const r = simulate(n, skill);
    console.log(
      `${label.padEnd(7)} skill ${skill} · catch/cast ${(r.catchPerCast * 100).toFixed(1)}%` +
      ` · land hooked ${(r.landRate * 100).toFixed(1)}% · snap ${(r.snapRate * 100).toFixed(1)}%` +
      ` · avg earned ${r.avgEarned.toFixed(0)} coins · species ${r.avgSpecies.toFixed(1)}/15` +
      ` · quests ${r.avgQuests.toFixed(1)}/4 · best ${r.bestKg} kg · leviathans ${r.legendary}`,
    );
  }
} else {
  demo(
    opt("--seed", dailySeed()),
    Math.max(0, Math.min(1, parseFloat(opt("--skill", "0.8")) || 0.8)),
  );
}

import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const ROOT = join(import.meta.dirname, ".."); const PACKAGE = join(ROOT, "packages/tla-ts"); const CLI = join(PACKAGE, "dist/cli.js");
const programs = join(ROOT, "bench/programs"); mkdirSync(programs, { recursive: true });
writeFileSync(join(programs, "Tiny.tla"), "---- MODULE Tiny ----\nEXTENDS Naturals\nVARIABLE x\nInit == x = 0\nNext == x < 3 /\\ x' = x + 1\nSpec == Init /\\ [][Next]_x\n====\n");
writeFileSync(join(programs, "Tiny.cfg"), "SPECIFICATION Spec\nCHECK_DEADLOCK FALSE\n");
writeFileSync(join(programs, "counter.ts"), "let count = 0;\nexport const increment = () => { count = Math.min(200, count + 1); };\nexport const small = () => count <= 200;\n");
const bench = (name: string) => join(PACKAGE, "benchmarks", name);
const cases: [string, string, string[]][] = [
  ["tiny", programs, ["-workers", "1", "Tiny.tla"]],
  ["tiny-4w", programs, ["-workers", "4", "Tiny.tla"]],
  ["philosophers", bench("philosophers"), ["-workers", "1", "-fp", "0", "Philosophers.tla"]],
  ["philosophers-4w", bench("philosophers"), ["-workers", "4", "-fp", "0", "Philosophers.tla"]],
  ["typescript", programs, ["-workers", "1", "counter.ts"]],
];
const runtimes: [string, string[]][] = [["node", ["node", CLI]], ["bun", ["bun", CLI]], ["bun-empty", ["bun", "-e", "0"]], ["node-empty", ["node", "-e", "0"]]];
const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];
for (const [name, cwd, args] of cases) {
  const times = new Map(runtimes.map(([r]) => [r, [] as number[]]));
  for (let i = 0; i < 21; i++) for (const [r, command] of runtimes) {
    const start = performance.now(); spawnSync(command[0], [...command.slice(1), ...(r.endsWith("empty") ? [] : args)], { cwd, stdio: "ignore" });
    if (i > 0) times.get(r)?.push(performance.now() - start);
  }
  console.log(name.padEnd(17), [...times].map(([r, v]) => `${r} ${median(v).toFixed(0)} ms`).join("  "));
}
for (const [name, cwd, args] of cases) {
  const dir = join(process.argv[2], name); mkdirSync(dir, { recursive: true });
  spawnSync("bun", ["--cpu-prof", "--cpu-prof-interval=100", `--cpu-prof-dir=${dir}`, CLI, ...args], { cwd, stdio: "ignore" });
}

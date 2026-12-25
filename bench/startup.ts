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
const entries = ["cli", "parallel-worker", "successor-supervisor", "successor-worker", "typed-tier-worker", "sany-standard-data", "host-intl-data"].map((name) => `dist/${name}.js`);
const variants: [string, string[]][] = [
  ["split", ["--splitting", "--format=esm"]],
  ["split-min", ["--splitting", "--format=esm", "--minify"]],
  ["cjs-bytecode", ["--format=cjs", "--bytecode", "--minify"]],
];
const runtimes: [string, string[]][] = [["node", ["node", CLI]], ["bun", ["bun", CLI]]];
for (const [name, flags] of variants) {
  const out = join(PACKAGE, `dist-${name}`);
  const build = spawnSync("bun", ["build", ...entries, "--target=bun", "--packages=external", ...flags, `--outdir=${out}`], { cwd: PACKAGE, encoding: "utf8" });
  for (const asset of ["js-tla-realm.json", "js-tla-runtime.json", "js-tla-runtime.streams"]) spawnSync("cp", [join(PACKAGE, "dist", asset), out]);
  const check = spawnSync("bun", [join(out, "cli.js"), "-workers", "4", "Tiny.tla"], { cwd: programs, encoding: "utf8" });
  console.log("VARIANT", name, "build", build.status, build.stderr.slice(-300), "run", check.status, `${check.stdout}${check.stderr}`.slice(-200).replaceAll("\n", " | "));
  spawnSync("sh", ["-c", `du -sh ${out}`], { stdio: "inherit" });
  runtimes.push([name, ["bun", join(out, "cli.js")]]);
}
const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];
for (const [name, cwd, args] of cases) {
  const times = new Map(runtimes.map(([r]) => [r, [] as number[]]));
  for (let i = 0; i < 16; i++) for (const [r, command] of runtimes) {
    const start = performance.now(); spawnSync(command[0], [...command.slice(1), ...(r.endsWith("empty") ? [] : args)], { cwd, stdio: "ignore" });
    if (i > 0) times.get(r)?.push(performance.now() - start);
  }
  console.log(name.padEnd(17), [...times].map(([r, v]) => `${r} ${median(v).toFixed(0)} ms`).join("  "));
}

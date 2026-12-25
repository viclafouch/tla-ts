import { readdirSync, readFileSync, statSync } from "node:fs";
for (const dir of process.argv.slice(2)) {
  const files = readdirSync(dir).map((f) => `${dir}/${f}`).sort((a, b) => statSync(b).size - statSync(a).size);
  const p = JSON.parse(readFileSync(files[0], "utf8"));
  const dt = p.timeDeltas; const self = new Map<number, number>();
  p.samples.forEach((id: number, i: number) => self.set(id, (self.get(id) ?? 0) + Math.max(0, dt[i])));
  const by = new Map<string, number>(); let total = 0;
  const nodes = new Map(p.nodes.map((n: any) => [n.id, n]));
  for (const [id, t] of self) { const c = (nodes.get(id) as any).callFrame; const k = `${c.functionName || "(anon)"} ${c.url.split("/").at(-1)}:${c.lineNumber}`; by.set(k, (by.get(k) ?? 0) + t); total += t; }
  console.log(`\n== ${files[0].split("/").at(-2)} total ${(total / 1e6).toFixed(1)}s`);
  for (const [k, t] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 28)) console.log(`${(t / 1e3).toFixed(0).padStart(7)} ms ${((100 * t) / total).toFixed(1).padStart(5)}%  ${k}`);
}

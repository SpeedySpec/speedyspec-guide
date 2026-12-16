/**
 * Draws each benchmark's SVG from its raw numbers, beside it: `content/benchmarks/<seam>/<bench>.json` →
 * `<bench>.svg`. With no arguments it redraws every benchmark.
 *
 *   bun run bench:graph [content/benchmarks/<seam>/<bench>.json …]
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { type BenchDoc, benchGraphSvg } from '../packages/app/src/bench-graph.ts';

const root = join(import.meta.dir, '..', 'content', 'benchmarks');
const given = process.argv.slice(2);
const files = given.length > 0 ? given : readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => readdirSync(join(root, d.name)).filter((f) => f.endsWith('.json')).map((f) => join(root, d.name, f)));
for (const file of files) {
  const doc = (await Bun.file(file).json()) as BenchDoc;
  const out = file.replace(/\.json$/, '.svg');
  await Bun.write(out, benchGraphSvg(doc));
  process.stderr.write(`${out}: ${doc.symbols.length} symbols\n`);
}

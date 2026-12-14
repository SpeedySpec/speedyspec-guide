/**
 * The benchmark graphs and the raw numbers they are drawn from, `content/benchmarks/<seam>/<bench>.{svg,json}`,
 * served as they are at `/benchmarks/<seam>/<bench>.{svg,json}`, so a seam page can show a graph and link its numbers.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { guideDirs } from '../../../model/data.ts';

const TYPES: Record<string, string> = { svg: 'image/svg+xml', json: 'application/json' };

export const getStaticPaths: GetStaticPaths = () => {
  const root = join(guideDirs().content, 'benchmarks');
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      readdirSync(join(root, d.name))
        .filter((f) => TYPES[f.split('.').pop() ?? ''] !== undefined)
        .map((file) => ({ params: { seam: d.name, file }, props: { path: join(root, d.name, file) } })),
    );
};

export const GET: APIRoute = ({ params, props }) =>
  new Response(readFileSync((props as { path: string }).path), { headers: { 'Content-Type': TYPES[String(params.file).split('.').pop()!]! } });

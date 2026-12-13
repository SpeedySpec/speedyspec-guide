import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { BenchmarkFiles } from '../src/index.ts';

function content(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'benchmarks-'));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), body);
  }
  return dir;
}

const bench = (name: string, ids: string[]) => JSON.stringify({ bench: name, unit: 'ns', symbols: ids.map((id) => ({ id, native: { median: 1 }, wordpress: { median: 2 } })) });

describe('BenchmarkFiles', () => {
  test('lists each seam folder’s benchmarks and the symbols they measure', async () => {
    const dir = content({
      'benchmarks/query/wpdb.json': bench('wpdb', ['method:wpdb::esc_like']),
      'benchmarks/query/wpdb.svg': '<svg/>',
      'benchmarks/README.md': '#',
      'benchmarks/hooks/core.json': bench('core', ['function:add_filter', 'function:apply_filters']),
    });
    expect(await new BenchmarkFiles(dir).benchmarks()).toEqual([
      { file: 'benchmarks/hooks/core.json', seam: 'hooks', bench: 'core', symbols: ['function:add_filter', 'function:apply_filters'] },
      { file: 'benchmarks/query/wpdb.json', seam: 'query', bench: 'wpdb', symbols: ['method:wpdb::esc_like'] },
    ]);
  });

  test('none without a benchmarks folder', async () => {
    expect(await new BenchmarkFiles(content({ 'x.md': '#' })).benchmarks()).toEqual([]);
  });
});

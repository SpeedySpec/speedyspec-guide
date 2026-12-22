import { describe, expect, test } from 'bun:test';
import type { Edge, GuideSymbol, Inventory } from '@speedyspec-guide/domain';
import { benchEligible } from '../src/bench-eligible.ts';
import type { ConversionState } from '../src/conversion.ts';
import { BenchmarkEligible } from '../src/validate/rules.ts';
import type { ValidationContext } from '../src/validate/rule.ts';

const sym = (id: string): GuideSymbol => ({ id, kind: id.split(':')[0] as GuideSymbol['kind'], name: id.split(':').slice(1).join(':'), file: 'f.php', line: 1 });
const calls = (from: string, to: string): Edge => ({ from, to, kind: 'calls' });
const inventory = (ids: string[], edges: Edge[]): Inventory => ({ base: 'wp', version: '7.2-RC2', symbols: ids.map(sym), edges, unresolved: [] });
const seamOf = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 'query']));

describe('benchEligible', () => {
  const ids = ['function:a', 'function:b', 'function:c'];
  const chain = [calls('function:a', 'function:b'), calls('function:b', 'function:c')];

  test('a symbol that reaches PHP is blocked by it', () => {
    const states: Record<string, ConversionState> = { 'function:a': 'runtime', 'function:b': 'runtime' };
    const r = benchEligible(inventory(ids, chain), states, seamOf(ids));
    expect(r.seams.query!.eligible).toEqual([]);
    expect(r.seams.query!.blocked).toEqual({ 'function:a': ['function:c'], 'function:b': ['function:c'] });
  });

  test('every symbol is eligible once its dependencies are native', () => {
    const states: Record<string, ConversionState> = { 'function:a': 'runtime', 'function:b': 'runtime', 'function:c': 'runtime' };
    expect(benchEligible(inventory(ids, chain), states, seamOf(ids)).seams.query!.eligible).toEqual(ids);
  });

  test('a ported but not loaded dependency blocks too', () => {
    const states: Record<string, ConversionState> = { 'function:a': 'runtime', 'function:b': 'runtime', 'function:c': 'ported' };
    expect(benchEligible(inventory(ids, chain), states, seamOf(ids)).seams.query!.blocked['function:a']).toEqual(['function:c']);
  });

  test('a cycle of native symbols ends and is eligible', () => {
    const two = ['function:a', 'function:b'];
    const states: Record<string, ConversionState> = { 'function:a': 'runtime', 'function:b': 'runtime' };
    const cycle = [calls('function:a', 'function:b'), calls('function:b', 'function:a')];
    expect(benchEligible(inventory(two, cycle), states, seamOf(two)).seams.query!.eligible).toEqual(two);
  });

  test('a call to something not in the inventory (a PHP built-in) blocks nothing', () => {
    const states: Record<string, ConversionState> = { 'function:a': 'runtime' };
    expect(benchEligible(inventory(['function:a'], [calls('function:a', 'function:strlen')]), states, seamOf(['function:a'])).seams.query!.eligible).toEqual(['function:a']);
  });

  test('a hook it fires blocks it through the default listener WordPress registers on it', () => {
    const all = ['function:a', 'filter:f', 'function:listener', 'function:other'];
    const states: Record<string, ConversionState> = { 'function:a': 'runtime' };
    const at = (file: string) => ({ kind: 'source' as const, base: 'wp' as const, file, from: 1, to: 1 });
    const edges: Edge[] = [
      { from: 'function:a', to: 'filter:f', kind: 'fires' },
      { from: 'filter:f', to: 'function:listener', kind: 'runs', at: at('wp-includes/default-filters.php') },
      // A listener some other file adds (a theme, an admin screen) isn't there by default.
      { from: 'filter:f', to: 'function:other', kind: 'runs', at: at('wp-admin/includes/screen.php') },
    ];
    expect(benchEligible(inventory(all, edges), states, seamOf(all)).seams.query!.blocked).toEqual({ 'function:a': ['function:listener'] });
  });

  test("a polyfill the engine provides is native and its WordPress body doesn't count", () => {
    const all = ['function:a', 'function:mb_chr', 'function:_mb_chr'];
    const polyfill = (id: string): GuideSymbol => ({ ...sym(id), file: 'wp-includes/compat.php' });
    const inv: Inventory = { ...inventory(all, [calls('function:a', 'function:mb_chr'), calls('function:mb_chr', 'function:_mb_chr')]), symbols: all.map(polyfill) };
    const states: Record<string, ConversionState> = { 'function:a': 'runtime', 'function:mb_chr': 'runtime' };
    expect(benchEligible(inv, states, seamOf(all)).seams.query!.eligible).toEqual(['function:a', 'function:mb_chr']);
  });

  test('a polyfill the engine does not provide is still walked', () => {
    const all = ['function:a', 'function:clamp', 'function:p'];
    const inv: Inventory = { ...inventory(all, [calls('function:a', 'function:clamp'), calls('function:clamp', 'function:p')]), symbols: all.map((id) => ({ ...sym(id), file: 'wp-includes/compat.php' })) };
    const states: Record<string, ConversionState> = { 'function:a': 'runtime', 'function:clamp': 'runtime' };
    expect(benchEligible(inv, states, seamOf(all)).seams.query!.blocked['function:a']).toEqual(['function:p']);
  });

  test('classes are not benchmarked and PHP symbols are neither eligible nor blocked', () => {
    const all = ['class:K', 'method:K::m', 'function:p'];
    const states: Record<string, ConversionState> = { 'class:K': 'runtime', 'method:K::m': 'runtime' };
    const r = benchEligible(inventory(all, []), states, seamOf(all)).seams.query!;
    expect(r.eligible).toEqual(['method:K::m']);
    expect(r.blocked).toEqual({});
  });
});

describe('BenchmarkEligible', () => {
  const ctx = (eligible: string[], symbols: string[]) =>
    ({
      benchEligible: { seams: { query: { eligible, blocked: {} } } },
      benchmarks: [{ file: 'benchmarks/query/wpdb.json', seam: 'query', bench: 'wpdb', symbols }],
    }) as unknown as ValidationContext;

  test('a benchmarked symbol that is not eligible fails', async () => {
    expect(await BenchmarkEligible.check(ctx(['function:b'], ['function:a', 'function:b']))).toEqual([
      { rule: 'BenchmarkEligible', where: 'benchmarks/query/wpdb.json', message: 'benchmarks function:a, whose dependencies are not all native in the query seam (generated/bench-eligible.json)' },
    ]);
  });

  test('passes once every benchmarked symbol is eligible', async () => {
    expect(await BenchmarkEligible.check(ctx(['function:a', 'function:b'], ['function:a', 'function:b']))).toEqual([]);
  });

  test('a benchmark with no bench-eligible.json fails', async () => {
    const c = { benchEligible: null, benchmarks: [{ file: 'benchmarks/query/wpdb.json', seam: 'query', bench: 'wpdb', symbols: ['function:a'] }] } as unknown as ValidationContext;
    expect((await BenchmarkEligible.check(c)).map((f) => f.message)).toEqual(['needs generated/bench-eligible.json (bun run guide bench-eligible)']);
  });

  test('no benchmarks, nothing to check', async () => {
    expect(await BenchmarkEligible.check({ benchEligible: null, benchmarks: [] } as unknown as ValidationContext)).toEqual([]);
  });
});

/**
 * `generated/bench-eligible.json`: which native symbols may be benchmarked against WordPress. A partly ported symbol
 * is expected to be about as fast as WordPress or slower, so only a symbol whose dependencies are all native is
 * measured: it is `runtime` in `conversion.json`, and so is every WordPress function, method and class it reaches.
 * It reaches what it calls (`calls`, which include the literal callbacks it hands to `preg_replace_callback()`,
 * `array_map()` and the like), and through each hook it fires (`fires`), the listeners WordPress registers on that
 * hook by default (`runs` edges from `wp-includes/default-filters.php`). The static call graph doesn't see the
 * runtime's ports, so a bench still checks that no port it reaches is a PHP adapter.
 *
 * A polyfill the runtime's own PHP provides (`engineProvided()` in `conversion.ts`) is native and ends the walk: the
 * engine's function answers, so WordPress's body behind `function_exists()`, and what it calls, never runs.
 */
import type { Inventory } from '@speedyspec-guide/domain';
import { type ConversionState, ENGINE_PROVIDED_POLYFILLS, POLYFILL_FILE } from './conversion.ts';

export interface SeamBenchEligibility {
  /** Native functions and methods whose dependencies are all native, sorted. */
  eligible: string[];
  /** Each native function or method that isn't eligible, and the symbols that aren't native it reaches, sorted. */
  blocked: Record<string, string[]>;
}

export interface BenchEligibleFile {
  seams: Record<string, SeamBenchEligibility>;
}

const BENCHED = new Set(['function', 'method']);
const HOOKS = new Set(['filter', 'action']);
/** Where WordPress registers the listeners every request has. */
const DEFAULT_LISTENERS = 'wp-includes/default-filters.php';

/** Eligibility per seam: `seamOf` is `assignment.json`'s map from each symbol to its seam. */
export function benchEligible(inventory: Inventory, states: Record<string, ConversionState>, seamOf: Record<string, string>): BenchEligibleFile {
  const known = new Set(inventory.symbols.map((s) => s.id));
  const callees = new Map<string, string[]>();
  const hooks = new Set(inventory.symbols.filter((s) => HOOKS.has(s.kind)).map((s) => s.id));
  const follows = (e: Inventory['edges'][number]) =>
    e.kind === 'calls' || e.kind === 'fires' || (e.kind === 'runs' && e.at?.kind === 'source' && e.at.file === DEFAULT_LISTENERS);
  for (const e of inventory.edges) {
    if (!follows(e) || !known.has(e.to)) continue;
    const list = callees.get(e.from);
    if (list) list.push(e.to);
    else callees.set(e.from, [e.to]);
  }
  const native = (id: string) => states[id] === 'runtime';
  const allowed = new Set(ENGINE_PROVIDED_POLYFILLS);
  const engine = new Set(inventory.symbols.filter((s) => allowed.has(s.id) && POLYFILL_FILE.test(s.file) && native(s.id)).map((s) => s.id));
  // The non-native symbols reachable from a native one, walking native symbols only (a PHP one is a leaf: it
  // blocks, and what it calls doesn't matter).
  const blockers = (start: string): string[] => {
    if (engine.has(start)) return [];
    const seen = new Set<string>([start]);
    const found = new Set<string>();
    const stack = [start];
    while (stack.length > 0) {
      for (const next of callees.get(stack.pop()!) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        // A hook is neither native nor PHP: walk on to its default listeners.
        if (engine.has(next)) continue;
        if (hooks.has(next) || native(next)) stack.push(next);
        else found.add(next);
      }
    }
    return [...found].sort();
  };
  const seams: Record<string, SeamBenchEligibility> = {};
  for (const s of [...inventory.symbols].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const seam = seamOf[s.id];
    if (!seam || !BENCHED.has(s.kind) || !native(s.id)) continue;
    const entry = (seams[seam] ??= { eligible: [], blocked: {} });
    const b = blockers(s.id);
    if (b.length === 0) entry.eligible.push(s.id);
    else entry.blocked[s.id] = b;
  }
  return { seams };
}

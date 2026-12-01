/** `generated/conversion.json`: which WordPress symbols SpeedySpec has converted to Rust. */
import type { GuideSymbol } from '@speedyspec-guide/domain';

/** Rust the runtime registers, or Rust in a speedyspec-server port the runtime doesn't boot yet. PHP has no entry. */
export type ConversionState = 'runtime' | 'ported';

export interface ConversionFile {
  states: Record<string, ConversionState>;
}

/** The kinds a state is given: hooks and globals follow from the functions that fire or hold them. */
const KINDS = new Set(['function', 'class', 'method', 'constant']);

/** A call to a native function: `N\\name(` through the facades' `use SpeedySpec\\…\\Native as N;`, or a full name. */
const NATIVE_CALL = /\bN\\[A-Za-z_]\w*\s*\(|\\?SpeedySpec\\(?:\w+\\)+Native\\\w+\s*\(/;

/**
 * The ids of `methods` whose body in its facade calls a native function, so the method runs in Rust; one whose body
 * is PHP (a facade that declares a WordPress class over WordPress's own method bodies) does not. `text(file)` reads a
 * facade file; a method's body runs from its declaration line to the brace that closes it.
 */
export function nativeBodied(methods: GuideSymbol[], text: (file: string) => string): Set<string> {
  const out = new Set<string>();
  for (const m of methods) {
    if (m.kind !== 'method') continue;
    const lines = text(m.file).split('\n');
    let depth = 0;
    let opened = false;
    const body: string[] = [];
    for (let i = m.line - 1; i < lines.length; i++) {
      const line = lines[i]!;
      body.push(line);
      for (const ch of line) {
        if (ch === '{') {
          depth++;
          opened = true;
        } else if (ch === '}') depth--;
      }
      if (opened && depth <= 0) break;
    }
    if (NATIVE_CALL.test(body.join('\n'))) out.add(m.id);
  }
  return out;
}

/**
 * The state of each WordPress symbol SpeedySpec has converted. `runtimeIds` is what the runtime registers (its
 * Reflection); `ported` is what the server's PHP facades declare. The runtime beats a port. Reflection lists no private
 * method, so a method in `nativeMethods` (its facade body calls a native) on a class the runtime registers is in the
 * runtime too; a private method whose body is PHP stays `ported`.
 */
export function conversionStates(wordpress: GuideSymbol[], runtimeIds: Set<string>, ported: Set<string>, nativeMethods: Set<string> = new Set()): Record<string, ConversionState> {
  const states: Record<string, ConversionState> = {};
  for (const s of wordpress) {
    if (!KINDS.has(s.kind)) continue;
    const owner = s.kind === 'method' ? `class:${s.id.slice('method:'.length, s.id.lastIndexOf('::'))}` : null;
    if (runtimeIds.has(s.id) || (owner !== null && nativeMethods.has(s.id) && runtimeIds.has(owner))) states[s.id] = 'runtime';
    else if (ported.has(s.id)) states[s.id] = 'ported';
  }
  return states;
}

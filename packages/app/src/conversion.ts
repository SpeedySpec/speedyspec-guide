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

/** WordPress's polyfills: `compat.php`, `compat-utf8.php` and the like. Each declares a symbol only when PHP lacks it. */
export const POLYFILL_FILE = /(^|\/)compat[\w-]*\.php$/;

/**
 * The polyfills the runtime's own PHP is known to provide: 8.5.12 (the platform's `speedyspec-php/php-version`), built
 * with mbstring and gd (its `tests/extensions.rs`). Checked with `php -n` on the runtime's static binary. It has no
 * gettext extension and no `clamp()`, so `_` and `clamp` are not here and stay WordPress's PHP. A polyfill joins this
 * list only after the same check; `PolyfillProvidedByEngine` fails a `compat*.php` `ported_symbols` entry not on it.
 */
export const ENGINE_PROVIDED_POLYFILLS: readonly string[] = [
  'function:mb_chr',
  'function:mb_ord',
  'function:mb_substr',
  'function:mb_strlen',
  'function:utf8_encode',
  'function:utf8_decode',
  'function:array_is_list',
  'function:str_contains',
  'function:str_starts_with',
  'function:str_ends_with',
  'function:array_find',
  'function:array_find_key',
  'function:array_any',
  'function:array_all',
  'function:array_first',
  'function:array_last',
  'constant:IMAGETYPE_AVIF',
  'constant:IMG_AVIF',
  'constant:IMAGETYPE_HEIF',
];

/**
 * The polyfills the runtime's own PHP already provides: the WordPress symbols in a `compat*.php` file that a seam lists
 * in `ported_symbols` and that are in `ENGINE_PROVIDED_POLYFILLS`. WordPress declares each behind `function_exists()`
 * or `defined()`, so in the runtime the engine's function or constant answers and the polyfill is never declared; they
 * count as `runtime`, not PHP. A listed polyfill not on the allowlist stays out (and fails validation).
 */
export function engineProvided(wordpress: GuideSymbol[], seams: { portedSymbols?: string[] }[]): Set<string> {
  const listed = new Set(seams.flatMap((s) => s.portedSymbols ?? []));
  const allowed = new Set(ENGINE_PROVIDED_POLYFILLS);
  return new Set(wordpress.filter((s) => listed.has(s.id) && allowed.has(s.id) && POLYFILL_FILE.test(s.file)).map((s) => s.id));
}

/**
 * The state of each WordPress symbol SpeedySpec has converted. `runtimeIds` is what the runtime registers (its
 * Reflection); `ported` is what the server's PHP facades declare. The runtime beats a port. Reflection lists no private
 * method, so a method in `nativeMethods` (its facade body calls a native) on a class the runtime registers is in the
 * runtime too; a private method whose body is PHP stays `ported`. A polyfill in `engine` (see `engineProvided()`) is in
 * the runtime: the engine's own function or constant stands in for it.
 */
export function conversionStates(wordpress: GuideSymbol[], runtimeIds: Set<string>, ported: Set<string>, nativeMethods: Set<string> = new Set(), engine: Set<string> = new Set()): Record<string, ConversionState> {
  const states: Record<string, ConversionState> = {};
  for (const s of wordpress) {
    if (!KINDS.has(s.kind)) continue;
    const owner = s.kind === 'method' ? `class:${s.id.slice('method:'.length, s.id.lastIndexOf('::'))}` : null;
    if (runtimeIds.has(s.id) || engine.has(s.id) || (owner !== null && nativeMethods.has(s.id) && runtimeIds.has(owner))) states[s.id] = 'runtime';
    else if (ported.has(s.id)) states[s.id] = 'ported';
  }
  return states;
}

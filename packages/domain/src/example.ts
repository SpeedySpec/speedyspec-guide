/** Where an example runs: WordPress's own code, or the SpeedySpec runtime's native port. */
export type Side = 'wordpress' | 'runtime';

export const SIDES: readonly Side[] = ['wordpress', 'runtime'];

/** What an example printed, returned (PHP's `var_export`, or null when it didn't return) and threw. */
export interface ExampleOutcome {
  output: string;
  return: string | null;
  error: string | null;
}

/**
 * The folder a symbol's examples live in, under `seams/<seam>/examples/`: the symbol's page slug with `/` and `#` as
 * `--` (`get_posts`, `class--WP_Query--have_posts`, `SpeedySpec.Secrets.get_secret`). The site's `exampleFolder()`
 * gives the same names.
 */
export function exampleFolder(id: string): string {
  const colon = id.indexOf(':');
  const kind = id.slice(0, colon);
  const name = id.slice(colon + 1);
  const clean = (s: string) =>
    s
      .replace(/\{\$?([^}]*)\}/g, (_, inner: string) => `{${inner.replace(/[^A-Za-z0-9_]+/g, '-').replace(/^-+|-+$/g, '')}}`)
      .replace(/[^A-Za-z0-9_.{}-]/g, '-');
  if (kind === 'method') {
    const at = name.lastIndexOf('::');
    return `${exampleFolder(`class:${name.slice(0, at)}`)}--${clean(name.slice(at + 2))}`;
  }
  const slug = clean(name.replaceAll('\\', '.'));
  return ['class', 'filter', 'action', 'global', 'constant'].includes(kind) ? `${kind}--${slug}` : slug;
}

/** An example file and what it must do. `id` is `<seam>/<symbol folder>/<name>`. */
export interface Example {
  id: string;
  seam: string;
  symbol: string;
  name: string;
  file: string;
  sides: Side[];
  /** Whether its seam's setup makes a multisite install (WordPress side only). */
  multisite: boolean;
  expect: ExampleOutcome;
  /** The example's PHP, as written. */
  code: string;
}

export interface ExampleRun extends ExampleOutcome {
  id: string;
  side: Side;
}

export interface ExampleResult {
  id: string;
  side: Side;
  passed: boolean;
  actual: ExampleOutcome;
  expected: ExampleOutcome;
}

/** Compares a run with what was expected. An expected error ending in `*` matches any error starting with the rest. */
export function compareExample(expected: ExampleOutcome, run: ExampleRun): ExampleResult {
  const actual: ExampleOutcome = { output: run.output, return: run.return, error: run.error };
  const error =
    expected.error !== null && expected.error.endsWith('*')
      ? actual.error !== null && actual.error.startsWith(expected.error.slice(0, -1))
      : expected.error === actual.error;
  return { id: run.id, side: run.side, passed: error && expected.output === actual.output && expected.return === actual.return, actual, expected };
}

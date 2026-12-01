/**
 * URL slugs for symbol ids. Functions are bare names (`add_filter`); classes, hooks, globals and constants are prefixed
 * with their kind (`class/WP_Hook`, `filter/the_content`), so `class:WP_Scripts` and `function:wp_scripts` don't share a
 * path on a case-insensitive file system. A namespace's `\` becomes `.`. Methods live on their class page, as an anchor.
 */

const PREFIXED = new Set(['class', 'filter', 'action', 'global', 'constant']);

export function symbolSlug(id: string): string {
  const colon = id.indexOf(':');
  const kind = id.slice(0, colon);
  const name = id.slice(colon + 1);
  if (kind === 'method') {
    const { page, anchor } = methodAnchor(id);
    return `${page}#${anchor}`;
  }
  const slug = clean(name.replaceAll('\\', '.'));
  return PREFIXED.has(kind) ? `${kind}/${slug}` : slug;
}

/** A method's class page slug and its anchor there. */
export function methodAnchor(id: string): { page: string; anchor: string } {
  const name = id.slice('method:'.length);
  const at = name.lastIndexOf('::');
  return { page: symbolSlug(`class:${name.slice(0, at)}`), anchor: clean(name.slice(at + 2)) };
}

/** `{$var}` parts become `{var}` (anything but letters, digits and `_` inside them becomes `-`); every other
 * character outside `[A-Za-z0-9_.{}-]` becomes `-`. */
function clean(name: string): string {
  return name
    .replace(/\{\$?([^}]*)\}/g, (_, inner: string) => `{${inner.replace(/[^A-Za-z0-9_]+/g, '-').replace(/^-+|-+$/g, '')}}`)
    .replace(/[^A-Za-z0-9_.{}-]/g, '-');
}

/** The folder under `seams/<seam>/examples/` holding a symbol's examples: its slug with `#` and `/` as `--`. */
export function exampleFolder(id: string): string {
  return symbolSlug(id).replaceAll('#', '--').replaceAll('/', '--');
}

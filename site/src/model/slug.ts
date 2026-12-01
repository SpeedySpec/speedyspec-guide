/**
 * URL slugs for symbol ids: the domain's (`@speedyspec-guide/domain`), the one implementation the toolchain's
 * examples gate uses too, and the site's helpers over them.
 */
import { symbolSlug } from '@speedyspec-guide/domain';

export { methodAnchor, symbolSlug } from '@speedyspec-guide/domain';

/** The id among `ids` whose slug is `slug`. */
export function symbolFromSlug(slug: string, ids: Set<string>): string | undefined {
  for (const id of ids) if (symbolSlug(id) === slug) return id;
  return undefined;
}

/** Throws when two of the ids would share a page, ignoring case (macOS and Windows file systems do). */
export function assertUniqueSlugs(ids: string[]): void {
  const seen = new Map<string, string>();
  for (const id of [...ids].sort()) {
    const slug = symbolSlug(id).toLowerCase();
    const other = seen.get(slug);
    if (other !== undefined && other !== id) throw new Error(`${other} and ${id} would both be at ${slug}`);
    seen.set(slug, id);
  }
}

/**
 * Every id's slug, unique ignoring case: ids that would still collide (`global:post_ID` and `global:post_id`) are
 * taken in sorted order and the second and later get `~2`, `~3`… The same ids always give the same slugs.
 */
export function uniqueSlugs(ids: string[]): Map<string, string> {
  const out = new Map<string, string>();
  const taken = new Map<string, number>();
  for (const id of [...new Set(ids)].sort()) {
    const slug = symbolSlug(id);
    if (id.startsWith('method:')) {
      out.set(id, slug);
      continue;
    }
    const n = (taken.get(slug.toLowerCase()) ?? 0) + 1;
    taken.set(slug.toLowerCase(), n);
    out.set(id, n === 1 ? slug : `${slug}~${n}`);
  }
  return out;
}

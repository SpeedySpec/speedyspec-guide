/**
 * What each page shows, as plain objects built from the guide's data. Components only render these. A link whose page
 * doesn't exist has `href: null`, and is shown as text.
 */
import type { GuideSymbol, Side } from '@speedyspec-guide/domain';
import type { ContentEntry, ExampleFile, GuideData } from './data.ts';
import { indexOf } from './index-of.ts';
import { exampleFolder } from '@speedyspec-guide/domain';
import { methodAnchor, symbolSlug } from './slug.ts';
import { type SpeedySpecVerdict, speedyspecProvenance, speedyspecVerdict, wordpressProvenance } from './verdict.ts';

export type Section = 'wordpress' | 'speedyspec';

export interface MemberView {
  id: string;
  kind: GuideSymbol['kind'];
  name: string;
  slug: string;
  href: string | null;
  verdict: SpeedySpecVerdict;
  circular: boolean;
  methods?: MemberView[];
}

export interface SeamView {
  id: string;
  name: string;
  job: string;
  ported: boolean;
  /** Files of an unported seam that are wholly native (seam.yaml `ported_files`). */
  portedFiles: string[];
  /** Functions and classes of an unported seam that are native in files that are not (seam.yaml `ported_symbols`). */
  portedSymbols: Link[];
  roles: { role: string; members: MemberView[] }[];
}

export interface Link {
  id: string;
  name: string;
  href: string | null;
  circular: boolean;
}

export interface ExampleView {
  id: string;
  name: string;
  title: string;
  code: string;
  sides: { side: Side; status: 'passed' | 'failed' | 'not-run'; detail?: string }[];
}

export interface SymbolView {
  id: string;
  kind: GuideSymbol['kind'];
  name: string;
  signature?: string;
  /** Each parameter as source text, from this section's inventory. */
  params?: string[];
  returns?: string;
  /** A hook's firing call at its home site. */
  call?: { fn: string; args: string[] };
  /** Where this section's inventory says the symbol is defined; `native` for the runtime's own. */
  file?: string;
  line?: number;
  /** Whether WordPress has the symbol (SpeedySpec-only symbols are not in its inventory). */
  inWordPress: boolean;
  seam: SeamView;
  role: string;
  provenance: { wordpress: ReturnType<typeof wordpressProvenance>; speedyspec: ReturnType<typeof speedyspecProvenance> };
  verdict: ReturnType<typeof speedyspecVerdict>;
  edges: { kind: string; label: string; to: Link }[];
  callsInto: { seam: string; symbols: Link[] }[];
  fires: { id: string; name: string; href: string | null; dynamic: boolean }[];
  examples: ExampleView[];
  content: ContentEntry | null;
  methods?: SymbolView[];
}

const OUT: Record<string, string> = { reads: 'reads', writes: 'writes', calls: 'calls', runs: 'runs', 'undone-by': 'undone by', alias: 'alias of', matches: 'matches' };
const IN: Record<string, string> = { reads: 'read by', writes: 'written by', calls: 'called by', runs: 'run by', 'undone-by': 'undoes', alias: 'aliased by', matches: 'matched by' };

/** An example as a page shows it: its title (the code's first comment), code and how it ran on each side. */
export function exampleView(e: ExampleFile, d: GuideData): ExampleView {
  const { title, code } = splitTitle(e.code);
  return {
    id: e.id,
    name: e.name,
    title: title ?? e.name,
    code,
    sides: e.sides.map((side) => {
      const r = d.examples.results?.results.find((x) => x.id === e.id && x.side === side);
      if (!r) return { side, status: 'not-run' as const };
      return r.passed ? { side, status: 'passed' as const } : { side, status: 'failed' as const, detail: difference(r.expected, r.actual) };
    }),
  };
}

/** The folder under `seams/<seam>/examples/` holding a symbol's examples (the domain's, which the examples gate uses). */
export { exampleFolder };

/** The page a symbol is on in a section (its own, or its class's with an anchor for a method), or null when there is
 * none. Every link and every built page goes through this. */
export function pageOf(id: string, section: Section, d: GuideData): string | null {
  const ix = indexOf(d);
  if (id.startsWith('method:')) {
    const cls = `class:${id.slice('method:'.length, id.lastIndexOf('::'))}`;
    if (!ix.hasPage(cls, section)) return null;
    return `/${section}/${ix.seamOf(cls)}/${ix.slug(cls)}/#${methodAnchor(id).anchor}`;
  }
  return ix.hasPage(id, section) ? `/${section}/${ix.seamOf(id)}/${ix.slug(id)}/` : null;
}


function nameOf(id: string, d: GuideData): string {
  return indexOf(d).symbol(id)?.name ?? id.slice(id.indexOf(':') + 1);
}

function kindOf(id: string, d: GuideData): GuideSymbol['kind'] {
  return indexOf(d).symbol(id)?.kind ?? (id.slice(0, id.indexOf(':')) as GuideSymbol['kind']);
}

function together(a: string, b: string, d: GuideData): boolean {
  return indexOf(d).component(a)?.has(b) === true;
}

function member(id: string, section: Section, d: GuideData): MemberView {
  const view: MemberView = {
    id,
    kind: kindOf(id, d),
    name: nameOf(id, d),
    slug: indexOf(d).slug(id),
    href: pageOf(id, section, d),
    verdict: speedyspecVerdict(id, d).verdict,
    circular: indexOf(d).component(id) !== undefined,
  };
  if (view.kind === 'class') view.methods = indexOf(d).methodsOf(id, section).map((m) => member(m, section, d));
  return view;
}

/**
 * A seam with its members grouped by role, in seam.yaml order; members in no role go last, under "other". The
 * WordPress section shows WordPress's symbols only; the SpeedySpec section adds the runtime symbols the seam lists.
 */
export function seamView(seamId: string, section: Section, d: GuideData): SeamView {
  const ix = indexOf(d);
  const key = `seam|${seamId}|${section}`;
  const memo = ix.memo.get(key) as SeamView | undefined;
  if (memo) return memo;
  const seam = d.seams.find((s) => s.id === seamId);
  if (!seam) throw new Error(`no seam ${seamId}`);
  const ids = [...ix.wordpressMembers(seamId), ...(section === 'speedyspec' ? ix.runtimeMembers(seamId) : [])];
  const members = new Set(ids.filter((id) => !id.startsWith('method:')));
  const placed = new Set<string>();
  const roles: SeamView['roles'] = [];
  for (const [role, list] of Object.entries(seam.roles)) {
    const here = list.filter((id) => members.has(id) && !placed.has(id));
    for (const id of here) placed.add(id);
    if (here.length > 0) roles.push({ role, members: here.map((id) => member(id, section, d)) });
  }
  const rest = [...members].filter((id) => !placed.has(id));
  const byName = (a: MemberView, b: MemberView) => a.name.localeCompare(b.name);
  if (Object.keys(seam.roles).length === 0) {
    // A seam that declares no roles is grouped by kind.
    for (const [role, kinds] of KIND_GROUPS) {
      const here = rest.filter((id) => kinds.includes(kindOf(id, d)));
      if (here.length > 0) roles.push({ role, members: here.map((id) => member(id, section, d)).sort(byName) });
    }
  } else if (rest.length > 0) {
    roles.push({ role: 'other', members: rest.map((id) => member(id, section, d)).sort(byName) });
  }
  const view = { id: seam.id, name: seam.name, job: seam.job, ported: seam.ported, portedFiles: seam.portedFiles ?? [], portedSymbols: (seam.portedSymbols ?? []).map((id) => ({ id, name: nameOf(id, d), href: pageOf(id, section, d), circular: false })), roles };
  ix.memo.set(key, view);
  return view;
}

/** A seam SpeedySpec adds, with no WordPress symbols: it exists only under /speedyspec/. */
export function speedyspecOnly(seamId: string, d: GuideData): boolean {
  const ix = indexOf(d);
  return ix.wordpressMembers(seamId).length === 0 && ix.runtimeMembers(seamId).length > 0;
}

/** A seam's page: its WordPress page, or its SpeedySpec page when it has no WordPress symbols. */
export function seamHref(seamId: string, d: GuideData): string {
  return speedyspecOnly(seamId, d) ? `/speedyspec/${seamId}/` : `/wordpress/${seamId}/`;
}

/** The seams the WordPress section shows. */
export function wordpressSeams(d: GuideData): GuideData['seams'] {
  return d.seams.filter((s) => !speedyspecOnly(s.id, d));
}

const KIND_GROUPS: [string, string[]][] = [
  ['functions', ['function']],
  ['classes', ['class']],
  ['hooks', ['filter', 'action']],
  ['globals', ['global']],
  ['constants', ['constant']],
];

/** The role a member is listed under in its seam's view. */
function roleOf(id: string, view: SeamView): string | undefined {
  return view.roles.find((r) => r.members.some((m) => m.id === id))?.role;
}

export interface RailView {
  seam: { id: string; name: string };
  /** Every role of the seam; only the current symbol's role lists its members, the others link to the seam page. */
  roles: { role: string; href: string; members: MemberView[] | null }[];
}

/** The rail for one page: bounded by the current role, however large the seam. */
export function railView(id: string, section: Section, d: GuideData): RailView {
  const ix = indexOf(d);
  const seamId = ix.seamOf(id);
  if (!seamId) throw new Error(`${id} is in no seam`);
  const view = seamView(seamId, section, d);
  const owner = id.startsWith('method:') ? `class:${id.slice('method:'.length, id.lastIndexOf('::'))}` : id;
  const current = roleOf(owner, view);
  return {
    seam: { id: view.id, name: view.name },
    roles: view.roles.map((r) => ({ role: r.role, href: `/${section}/${view.id}/#role-${r.role}`, members: r.role === current ? r.members : null })),
  };
}

/**
 * The rail for a seam's own pages (the seam index and the pages about it): every role, none expanded.
 *
 * @param seamId
 *     The seam.
 * @param section
 *     Which reference the page is in.
 * @param d
 *     The guide's data.
 * @return
 *     A rail with each role linking to its place on the seam page.
 */
export function seamRailView(seamId: string, section: Section, d: GuideData): RailView {
  const view = seamView(seamId, section, d);
  return { seam: { id: view.id, name: view.name }, roles: view.roles.map((r) => ({ role: r.role, href: `/${section}/${view.id}/#role-${r.role}`, members: null })) };
}

function link(id: string, from: string, section: Section, d: GuideData): Link {
  return { id, name: nameOf(id, d), href: pageOf(id, section, d), circular: together(from, id, d) };
}

/** Everything a symbol's page shows. */
export function symbolView(id: string, section: Section, d: GuideData): SymbolView {
  const ix = indexOf(d);
  const seamId = ix.seamOf(id);
  if (!seamId) throw new Error(`${id} is in no seam`);
  const seam = d.seams.find((s) => s.id === seamId)!;
  const ownerId = id.startsWith('method:') ? `class:${id.slice('method:'.length, id.lastIndexOf('::'))}` : id;
  const role = roleOf(ownerId, seamView(seamId, section, d)) ?? 'other';
  const sym = section === 'speedyspec' ? (ix.runtimeSymbol(id) ?? ix.symbol(id)) : ix.symbol(id);

  const edges: SymbolView['edges'] = [];
  const seen = new Set<string>();
  const addEdge = (kind: string, label: string, other: string) => {
    const key = `${label}|${other}`;
    if (seen.has(key) || other === id) return;
    seen.add(key);
    edges.push({ kind, label, to: link(other, id, section, d) });
  };
  for (const e of seam.edges) {
    if (e.from === id) addEdge(e.kind, OUT[e.kind] ?? e.kind, e.to);
    if (e.to === id) addEdge(e.kind, IN[e.kind] ?? e.kind, e.from);
  }
  const at = { from: { get: (k: string) => ix.edgesFrom(k) }, to: { get: (k: string) => ix.edgesTo(k) } };
  const sameSeam = (e: { from: string; to: string }) => ix.seamOf(e.from) === seamId && ix.seamOf(e.to) === seamId;
  for (const e of at.from.get(id) ?? []) if (['reads', 'writes', 'calls', 'runs'].includes(e.kind) && sameSeam(e)) addEdge(e.kind, OUT[e.kind]!, e.to);
  for (const e of at.to.get(id) ?? []) if (['reads', 'writes', 'calls', 'runs'].includes(e.kind) && sameSeam(e)) addEdge(e.kind, IN[e.kind]!, e.from);

  const groups = new Map<string, Link[]>();
  for (const e of ix.crossSeamFrom(id)) {
    const name = d.seams.find((s) => s.id === e.toSeam)?.name ?? e.toSeam;
    const list = groups.get(name) ?? [];
    if (!list.some((l) => l.id === e.to)) list.push(link(e.to, id, section, d));
    groups.set(name, list);
  }

  const fires = (at.from.get(id) ?? [])
    .filter((e) => e.kind === 'fires')
    .map((e) => ({ id: e.to, name: nameOf(e.to, d), href: pageOf(e.to, 'wordpress', d), dynamic: ix.symbol(e.to)?.dynamic === true }));

  const folder = exampleFolder(id);
  const examples: ExampleView[] = d.examples.files
    .filter((e) => e.seam === seamId && e.symbol === folder)
    // A porting pair reads before, then after.
    .sort((a, b) => (order(a.name) < order(b.name) ? -1 : order(a.name) > order(b.name) ? 1 : 0))
    .map((e) => exampleView(e, d));

  const view: SymbolView = {
    id,
    kind: sym?.kind ?? kindOf(id, d),
    name: nameOf(id, d),
    ...(sym?.signature ? { signature: sym.signature } : {}),
    ...(sym?.params ? { params: sym.params } : {}),
    ...(sym?.returns ? { returns: sym.returns } : {}),
    ...(sym?.call ? { call: sym.call } : {}),
    ...(sym ? { file: sym.file, line: sym.line } : {}),
    inWordPress: ix.wordpressSymbol(id) !== undefined,
    seam: seamView(seamId, section, d),
    role,
    provenance: { wordpress: wordpressProvenance(id, d), speedyspec: speedyspecProvenance(id, d) },
    verdict: speedyspecVerdict(id, d),
    edges,
    callsInto: [...groups].map(([seamName, symbols]) => ({ seam: seamName, symbols })),
    fires,
    examples,
    content: ix.content(section, id),
  };
  if (view.kind === 'class') view.methods = ix.methodsOf(id, section).map((m) => symbolView(m, section, d));
  return view;
}

/** What differed between an expected and an actual outcome, field by field. */
function difference(expected: { output: string; return: string | null; error: string | null }, actual: { output: string; return: string | null; error: string | null }): string {
  const parts: string[] = [];
  for (const field of ['return', 'error', 'output'] as const) {
    if (expected[field] !== actual[field]) parts.push(`expected ${field} ${JSON.stringify(expected[field])}, got ${JSON.stringify(actual[field])}`);
  }
  return parts.join('; ');
}

/** An example's heading (its first `//` comment line after `<?php`) and its code without the tag or that line. */
function splitTitle(source: string): { title?: string; code: string } {
  const lines = source.replace(/^<\?php\s*\n/, '').split('\n');
  const first = lines[0]?.match(/^\/\/\s*(.+)$/);
  return first ? { title: first[1]!.trim(), code: lines.slice(1).join('\n') } : { code: lines.join('\n') };
}

/** Sort key for an example: "-after" sorts after its "-before". */
function order(name: string): string {
  return name.replace(/-after$/, '-~after');
}

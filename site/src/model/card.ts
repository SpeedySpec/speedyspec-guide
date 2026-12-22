/**
 * The symbol card at the top of a symbol page (Presentation Model): what each panel says and the definition's lines,
 * worked out here so `SymbolCard.astro` only renders.
 */
import type { GuideData } from './data.ts';
import { indexOf } from './index-of.ts';
import type { SpeedySpecVerdict } from './verdict.ts';
import { pageOf, type Section, type SymbolView } from './views.ts';
import { type Tone, wordpressSourceText } from './wording.ts';

export interface Panel {
  side: Section;
  /** WordPress: a label and tone. SpeedySpec: the verdict, rendered as its pill. */
  chip: { label: string; tone: Tone } | { verdict: SpeedySpecVerdict };
  main: string;
  small: string | null;
  greyed: boolean;
  /** The other section's page of the symbol, on the panel for the side the reader is not on. */
  href: string | null;
}

export interface Definition {
  label: 'Definition' | 'Fired at' | 'Registered at' | 'Defined in';
  /** `wp-includes/plugin.php:116`, or `Native (Rust)` for the runtime's own. */
  where: string;
  /** Code lines as displayed; null when there is no code to show. */
  lines: string[] | null;
}

export interface CardView {
  panels: [Panel, Panel];
  definition: Definition;
}

export interface SlimView {
  definition: Definition;
  strip: string;
}

const INDENT = '    ';

/** Code lines: `head(`, one item per line with a comma on all but the last, `)`; one line when there are none. */
function block(open: string, items: string[], close: string): string[] {
  if (items.length === 0) return [`${open}()${close}`];
  return [`${open}(`, ...items.map((x, i) => `${INDENT}${x}${i < items.length - 1 ? ',' : ''}`), `)${close}`];
}

/**
 * A definition's lines.
 *
 * @param head
 *     What comes before the parameters: `function add_filter`, `public static name`. Unused for a hook's call.
 * @param params
 *     Each parameter as source text.
 * @param returns
 *     The return type, when declared.
 * @param call
 *     A hook's firing call, shown in place of a definition.
 * @return
 *     The lines as displayed.
 */
export function definitionLines(head: string, params: string[], returns?: string, call?: { fn: string; args: string[] }): string[] {
  if (call) return block(call.fn, call.args, '');
  return block(head, params, returns ? `: ${returns}` : '');
}

function where(view: SymbolView): string {
  if (view.file === 'native') return 'Native (Rust)';
  return view.file === undefined ? '' : `${view.file}:${view.line}`;
}

function definition(view: SymbolView): Definition {
  const at = where(view);
  if (view.kind === 'filter' || view.kind === 'action') {
    return view.call ? { label: 'Fired at', where: at, lines: definitionLines('', [], undefined, view.call) } : { label: 'Registered at', where: at, lines: null };
  }
  if (view.kind === 'constant' || view.kind === 'global') return { label: 'Defined in', where: at, lines: null };
  const sig = view.signature;
  if (!sig) return { label: 'Definition', where: at, lines: null };
  const open = sig.indexOf('(');
  if (view.kind === 'class' || open < 0) return { label: 'Definition', where: at, lines: [sig] };
  const head = `${view.kind === 'function' ? 'function ' : ''}${sig.slice(0, open)}`;
  // Data extracted before parameter lists existed has only the signature: show it whole on one line.
  return { label: 'Definition', where: at, lines: view.params ? definitionLines(head, view.params, view.returns) : [`${head}${sig.slice(open)}`] };
}

function wordpressPanel(view: SymbolView, section: Section, d: GuideData): Panel {
  const href = section === 'wordpress' ? null : pageOf(view.id, 'wordpress', d);
  if (!view.inWordPress) return { side: 'wordpress', chip: { label: 'Not in WordPress', tone: 'muted' }, main: 'Not in WordPress', small: null, greyed: true, href: null };
  const p = view.provenance.wordpress;
  if (p.removed) return { side: 'wordpress', chip: { label: 'Removed', tone: 'bad' }, main: `Removed in ${p.removed}`, small: p.since ? `Since ${p.since}` : null, greyed: false, href };
  const small = wordpressSourceText(p);
  if (!p.released) return { side: 'wordpress', chip: { label: 'In trunk', tone: 'new' }, main: 'Not in a release yet', small, greyed: false, href };
  return { side: 'wordpress', chip: { label: 'In WordPress', tone: 'ok' }, main: p.since ? `Since ${p.since}` : 'Since: not known yet', small, greyed: false, href };
}

/**
 * Whether SpeedySpec runs the symbol natively. Reflection lists functions and classes but never hooks, so a hook is
 * native when code that fires it is: its seam is ported, or any file that fires it (its home among them) is one of
 * the seam's ported files. Which file is the home does not decide it.
 */
function native(view: SymbolView, d: GuideData): boolean {
  if (view.kind !== 'filter' && view.kind !== 'action') return view.provenance.speedyspec.native;
  const seam = d.seams.find((s) => s.id === view.seam.id);
  if (seam === undefined) return false;
  if (seam.ported) return true;
  const ported = new Set(seam.portedFiles ?? []);
  if (view.file !== undefined && ported.has(view.file)) return true;
  return indexOf(d)
    .edgesTo(view.id)
    .some(({ kind, at }) => kind === 'fires' && at?.kind === 'source' && at.base === 'wp' && ported.has(at.file));
}

function speedyspecPanel(view: SymbolView, section: Section, d: GuideData): Panel {
  const href = section === 'speedyspec' ? null : pageOf(view.id, 'speedyspec', d);
  const s = view.provenance.speedyspec;
  const chip = { verdict: view.verdict.verdict };
  // No SpeedySpec history also reads `added: 'unreleased'`; only a native symbol is truly unreleased.
  // A removed symbol is no longer in the runtime, so Removed is checked before whether it is native.
  if (s.removed) return { side: 'speedyspec', chip, main: `Removed in ${s.removed}`, small: `Since ${s.added}`, greyed: false, href };
  if (!native(view, d)) return { side: 'speedyspec', chip, main: "Runs WordPress's PHP", small: 'Not ported to Rust yet', greyed: true, href };
  return { side: 'speedyspec', chip, main: s.added === 'unreleased' ? 'Unreleased' : `Since ${s.added}`, small: 'Native (Rust)', greyed: false, href };
}

/** The full card: the two panels and the definition. */
export function cardView(view: SymbolView, section: Section, d: GuideData): CardView {
  return { panels: [wordpressPanel(view, section, d), speedyspecPanel(view, section, d)], definition: definition(view) };
}

/** A method's slim card: its definition and one line with the two panels' main lines. */
export function slimView(view: SymbolView, section: Section, d: GuideData): SlimView {
  const [w, s] = cardView(view, section, d).panels;
  return { definition: definition(view), strip: `WordPress: ${w.main} · SpeedySpec: ${s.main}` };
}

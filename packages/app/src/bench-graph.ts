/**
 * A benchmark's graph, drawn from its raw numbers (`content/benchmarks/<seam>/<bench>.json`, as speedyspec-server's
 * `scripts/bench-export.sh` writes them), so a graph is always redrawn from the numbers beside it.
 *
 * Horizontal grouped bars: one row per symbol, native above WordPress, each bar's median printed at its tip and its
 * confidence interval in the bar's tooltip. The axis is linear unless the medians span more than 100x, then log.
 * Colours are the reference palette's first two categorical slots, with their dark-mode steps; text stays in text
 * colours.
 */

export interface BenchTime {
  median: number;
  low: number;
  high: number;
}

export interface BenchDoc {
  bench: string;
  server: string;
  wordpress: string;
  machine: string;
  unit: 'ns';
  symbols: { id: string; native: BenchTime; wordpress: BenchTime }[];
}

const WIDTH = 960;
const LABEL_RIGHT = 300;
const PLOT_LEFT = 312;
const PLOT_RIGHT = 860;
const TOP = 96;
const ROW = 36;
const BAR = 10;
const GAP = 4;
const RADIUS = 4;

/** Nanoseconds as people read them: `120 ns`, `2.5 µs`, `1.25 ms`, `1.5 s`. */
export function formatNs(ns: number): string {
  const [value, unit] = ns >= 1e9 ? [ns / 1e9, 's'] : ns >= 1e6 ? [ns / 1e6, 'ms'] : ns >= 1e3 ? [ns / 1e3, 'µs'] : [ns, 'ns'];
  return `${Number(value.toPrecision(3))} ${unit}`;
}

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** The symbol as a row label: without its kind (`method:wpdb::esc_like` is `wpdb::esc_like`). */
const label = (id: string) => id.slice(id.indexOf(':') + 1);

interface Scale {
  log: boolean;
  x(ns: number): number;
  ticks: number[];
}

function scale(values: number[]): Scale {
  const max = Math.max(...values);
  const min = Math.min(...values.filter((v) => v > 0));
  const width = PLOT_RIGHT - PLOT_LEFT;
  if (max / min > 100) {
    const lo = Math.floor(Math.log10(min));
    const hi = Math.ceil(Math.log10(max));
    const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => 10 ** (lo + i));
    return { log: true, ticks, x: (ns) => PLOT_LEFT + ((Math.log10(Math.max(ns, 10 ** lo)) - lo) / (hi - lo || 1)) * width };
  }
  const raw = max / 4;
  const step = [1, 2, 2.5, 5, 10].map((m) => m * 10 ** Math.floor(Math.log10(raw))).find((s) => s >= raw)!;
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => Number((i * step).toPrecision(12)));
  return { log: false, ticks, x: (ns) => PLOT_LEFT + (ns / top) * width };
}

/** A bar from the baseline at `x0` to `x1`: square at the baseline, its data end rounded. */
function bar(x0: number, x1: number, y: number): string {
  const w = Math.max(x1 - x0, 1);
  const r = Math.min(RADIUS, w, BAR / 2);
  const f = (n: number) => Number(n.toFixed(2));
  return `M${f(x0)},${f(y)}H${f(x0 + w - r)}A${r},${r} 0 0 1 ${f(x0 + w)},${f(y + r)}V${f(y + BAR - r)}A${r},${r} 0 0 1 ${f(x0 + w - r)},${f(y + BAR)}H${f(x0)}Z`;
}

export function benchGraphSvg(doc: BenchDoc): string {
  const s = scale(doc.symbols.flatMap((r) => [r.native.median, r.wordpress.median]));
  const height = TOP + doc.symbols.length * ROW + 40;
  const bottom = TOP + doc.symbols.length * ROW;
  const out: string[] = [];
  const title = `${doc.bench}: native against WordPress`;
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" role="img" aria-labelledby="t d" font-family="system-ui, -apple-system, sans-serif" font-size="12">`,
    `<title id="t">${escape(title)}</title>`,
    `<desc id="d">Median time per call, native and stock WordPress, for each of ${doc.symbols.length} symbols. The raw numbers are in ${escape(doc.bench)}.json beside this file.</desc>`,
    '<style>',
    'svg{--surface:#ffffff;--text-primary:#191919;--text-secondary:#666666;--grid:#e6e6e6;--native:#257de0;--wordpress:#f47230}',
    '@media (prefers-color-scheme: dark){svg{--surface:#191919;--text-primary:#efefef;--text-secondary:#9c9c9c;--grid:#333333;--native:#338ced;--wordpress:#e76624}}',
    '.surface{fill:var(--surface)}.t1{fill:var(--text-primary)}.t2{fill:var(--text-secondary)}.grid{stroke:var(--grid);stroke-width:1}.axis{stroke:var(--text-secondary);stroke-width:1}',
    '.bar.native,.key.native{fill:var(--native)}.bar.wordpress,.key.wordpress{fill:var(--wordpress)}',
    '</style>',
    `<rect class="surface" width="${WIDTH}" height="${height}"/>`,
    `<text class="t1" x="16" y="26" font-size="16" font-weight="600">${escape(title)}</text>`,
    `<text class="t2" x="16" y="46">Median time per call, ${s.log ? 'log' : 'linear'} scale. server ${escape(doc.server.slice(0, 7))}, WordPress ${escape(doc.wordpress.slice(0, 7))}, ${escape(doc.machine)}</text>`,
    `<rect class="key native" x="16" y="62" width="12" height="12" rx="2"/><text class="t1" x="34" y="72">native</text>`,
    `<rect class="key wordpress" x="96" y="62" width="12" height="12" rx="2"/><text class="t1" x="114" y="72">WordPress</text>`,
  );
  for (const t of s.ticks) {
    const x = Number(s.x(t).toFixed(2));
    out.push(`<line class="grid" x1="${x}" y1="${TOP - 6}" x2="${x}" y2="${bottom}"/>`, `<text class="t2" x="${x}" y="${bottom + 18}" text-anchor="middle">${escape(formatNs(t))}</text>`);
  }
  out.push(`<line class="axis" x1="${PLOT_LEFT}" y1="${TOP - 6}" x2="${PLOT_LEFT}" y2="${bottom}"/>`);
  doc.symbols.forEach((r, i) => {
    const y = TOP + i * ROW;
    const name = escape(label(r.id));
    out.push(`<text class="t1" x="${LABEL_RIGHT}" y="${y + BAR + GAP / 2 + 4}" text-anchor="end">${name}</text>`);
    (['native', 'wordpress'] as const).forEach((side, j) => {
      const t = r[side];
      const by = y + j * (BAR + GAP);
      const x1 = s.x(t.median);
      const who = side === 'native' ? 'native' : 'WordPress';
      out.push(
        `<path class="bar ${side}" d="${bar(PLOT_LEFT, x1, by)}"><title>${name}, ${who}: median ${escape(formatNs(t.median))} (${escape(formatNs(t.low))} – ${escape(formatNs(t.high))})</title></path>`,
        `<text class="t2" x="${Number((Math.max(x1, PLOT_LEFT + 1) + 6).toFixed(2))}" y="${by + BAR - 1}" font-size="11">${escape(formatNs(t.median))}</text>`,
      );
    });
  });
  out.push('</svg>');
  return `${out.join('\n')}\n`;
}

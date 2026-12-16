import { describe, expect, test } from 'bun:test';
import { type BenchDoc, benchGraphSvg, formatNs } from '../src/bench-graph.ts';

const doc = (symbols: BenchDoc['symbols']): BenchDoc => ({
  bench: 'wpdb',
  server: '0123456789abcdef0123456789abcdef01234567',
  wordpress: '1ccce2133e92fad7cea0837fb5da432ea6ba980f',
  machine: 'Darwin arm64, Apple M2',
  unit: 'ns',
  symbols,
});
const two = doc([
  { id: 'method:wpdb::esc_like', native: { median: 120, low: 110, high: 130 }, wordpress: { median: 480, low: 470, high: 490 } },
  { id: 'method:wpdb::quote_identifier', native: { median: 2500, low: 2400, high: 2600 }, wordpress: { median: 1500, low: 1450, high: 1550 } },
]);

describe('formatNs', () => {
  test('ns, µs and ms', () => {
    expect(formatNs(120)).toBe('120 ns');
    expect(formatNs(2500)).toBe('2.5 µs');
    expect(formatNs(1_250_000)).toBe('1.25 ms');
  });
});

describe('benchGraphSvg', () => {
  const svg = benchGraphSvg(two);

  test('one row per symbol, two bars each, labelled native and WordPress', () => {
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.match(/class="bar native"/g)!.length).toBe(2);
    expect(svg.match(/class="bar wordpress"/g)!.length).toBe(2);
    expect(svg).toContain('>wpdb::esc_like<');
    expect(svg).toContain('>wpdb::quote_identifier<');
    expect(svg).toContain('>native<');
    expect(svg).toContain('>WordPress<');
  });

  test('the medians are printed at the bar tips, and each bar has a tooltip with its interval', () => {
    expect(svg).toContain('>120 ns<');
    expect(svg).toContain('>480 ns<');
    expect(svg).toContain('>2.5 µs<');
    expect(svg).toContain('<title>wpdb::esc_like, native: median 120 ns (110 ns – 130 ns)</title>');
  });

  test('the title names the bench, the server and WordPress commits and the machine', () => {
    expect(svg).toContain('wpdb: native against WordPress');
    expect(svg).toContain('server 0123456');
    expect(svg).toContain('WordPress 1ccce21');
    expect(svg).toContain('Darwin arm64, Apple M2');
  });

  test('a linear axis unless the medians span more than 100x', () => {
    expect(svg).toContain('linear scale');
    const wide = benchGraphSvg(doc([{ id: 'function:a', native: { median: 10, low: 9, high: 11 }, wordpress: { median: 5000, low: 4900, high: 5100 } }]));
    expect(wide).toContain('log scale');
  });

  test('a light and a dark palette, and text in text colours', () => {
    expect(svg).toContain('prefers-color-scheme: dark');
    expect(svg).toContain('#257de0');
    expect(svg).toContain('#f47230');
  });

  test('the same input gives the same bytes', () => {
    expect(benchGraphSvg(two)).toBe(svg);
  });

  test('text is escaped', () => {
    expect(benchGraphSvg(doc([{ id: 'function:a<b', native: { median: 1, low: 1, high: 1 }, wordpress: { median: 2, low: 2, high: 2 } }]))).toContain('a&lt;b');
  });
});

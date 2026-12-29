import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { buildSite, html } from './helpers.ts';

const fixtures = join(import.meta.dir, 'fixtures');
let dist = '';
beforeAll(() => {
  const build = buildSite({ GUIDE_DATA_DIR: join(fixtures, 'generated'), GUIDE_SOURCES: join(fixtures, 'sources.json'), GUIDE_SEAMS_DIR: join(fixtures, 'seams'), GUIDE_CONTENT_DIR: join(fixtures, 'content'), GUIDE_COMPONENT_TESTS: '1' });
  if (build.exitCode !== 0) throw new Error(build.output);
  dist = build.dist;
}, 180_000);

const page = (name: string) => html(dist, `/component-tests/${name}/`);

describe('components', () => {
  test('the static hosting fallback provides a useful not-found page', async () => {
    const raw = await Bun.file(join(dist, '404.html')).text();
    expect(raw).toMatch(/<h1[^>]*>Page not found<\/h1>/);
    expect(raw).toContain('href="/guides/"');
  });

  test('the head is the breadcrumb only (the page title is the name, the card has the rest)', async () => {
    const p = await page('head');
    expect(p.text('.head .crumbs')).toEqual(['Hooks › Register']);
    expect(p.count('.head .pill') + p.count('.head .provenance')).toBe(0);
  });

  test('the symbol card: two sides, then the definition; the slim card: a strip and the definition', async () => {
    const p = await page('symbol-card');
    expect(p.attr('.symbol-card.full .side', 'data-side')).toEqual(['wordpress', 'speedyspec']);
    expect(p.text('.symbol-card.full .side .label')).toEqual(['WordPress', 'SpeedySpec']);
    expect(p.text('.symbol-card.full .side[data-side=wordpress] .pill')).toEqual(['In WordPress']);
    expect(p.count('.symbol-card.slim .side')).toBe(0);
    expect(p.text('.symbol-card.slim .strip')).toEqual(['WordPress: Since 0.71 · SpeedySpec: Unreleased']);
  });

  test('a circular chip is red and says so', async () => {
    const p = await page('panel');
    expect(p.text('.chip.circular')).toEqual(['get_option circular']);
    expect(p.text('.panel dt')).toEqual(expect.arrayContaining(['writes', 'calls into Options']));
  });

  test('every verdict pill', async () => {
    expect((await page('pills')).text('.pill')).toEqual(['Works as WordPress', 'Works with differences', 'Breaks', 'New in SpeedySpec', 'Not in SpeedySpec yet', 'Not yet compared']);
  });

  test('examples: title, code without the title comment, both sides passed', async () => {
    const p = await page('examples');
    expect(p.text('.example h3')).toEqual(['Change a value WordPress passes through a filter.']);
    expect(p.text('.example code')[0]).not.toContain('// Change a value');
    expect(p.text('.ran-passed')).toEqual(['✓ WordPress', '✓ SpeedySpec']);
  });

  test('a diagram carries its Mermaid text and label for the browser to draw', async () => {
    const p = await page('diagram');
    expect(p.attr('figure.diagram', 'data-code')[0]).toStartWith('flowchart LR');
    expect(p.attr('figure.diagram .drawing', 'aria-label')).toEqual(['The Hooks seam']);
    expect(p.text('figure.diagram .status')).toEqual(['Drawing the diagram…']);
    expect(p.count('figure.diagram noscript')).toBe(1);
  });

  test('How SpeedySpec differs lists each difference with its break evidence', async () => {
    const p = await page('differences');
    expect(p.text('.differences h2')).toEqual(['How SpeedySpec differs']);
    expect(p.text('.differences li')).toEqual(['Replacing $wp_filter wholesale is not seen. break hooks/wp_filter_replace_wholesale']);
  });
});

import { beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cardView, definitionLines, slimView } from '../src/model/card.ts';
import { type GuideData, readGuideData } from '../src/model/data.ts';
import { symbolView } from '../src/model/views.ts';

const fixtures = join(import.meta.dir, 'fixtures');
let d: GuideData;
beforeAll(async () => {
  d = await readGuideData({ GUIDE_DATA_DIR: join(fixtures, 'generated'), GUIDE_SOURCES: join(fixtures, 'sources.json'), GUIDE_SEAMS_DIR: join(fixtures, 'seams'), GUIDE_CONTENT_DIR: join(fixtures, 'content') });
});
/** The fixtures with the runtime-only class listed by the hooks seam, as pages.test.ts lists it. */
async function withRuntimeListed(): Promise<GuideData> {
  const seams = mkdtempSync(join(tmpdir(), 'guide-seams-'));
  cpSync(join(fixtures, 'seams'), seams, { recursive: true });
  const file = join(seams, 'hooks', 'seam.yaml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('symbols: [global:wp_filter]', 'symbols: [global:wp_filter, "class:SpeedySpec\\\\Hooks\\\\Hook"]'));
  return readGuideData({ GUIDE_DATA_DIR: join(fixtures, 'generated'), GUIDE_SOURCES: join(fixtures, 'sources.json'), GUIDE_SEAMS_DIR: seams, GUIDE_CONTENT_DIR: join(fixtures, 'content') });
}
const card = (id: string, section: 'wordpress' | 'speedyspec' = 'wordpress') => cardView(symbolView(id, section, d), section, d);

describe('definitionLines', () => {
  test('one param per line, commas on all but the last', () => {
    expect(definitionLines('function add_filter', ['$hook_name', '$callback', '$priority = 10', '$accepted_args = 1'])).toEqual([
      'function add_filter(', '    $hook_name,', '    $callback,', '    $priority = 10,', '    $accepted_args = 1', ')',
    ]);
  });
  test('no params with a return type is one line', () => {
    expect(definitionLines('function f', [], 'bool')).toEqual(['function f(): bool']);
  });
  test('a return type closes the last line', () => {
    expect(definitionLines('function g', ['$a'], 'int').at(-1)).toBe('): int');
  });
  test('a hook shows its call', () => {
    expect(definitionLines('', [], undefined, { fn: 'apply_filters', args: ["'the_content'", '$content'] })).toEqual([
      'apply_filters(', "    'the_content',", '    $content', ')',
    ]);
  });
});

describe('the WordPress panel', () => {
  test('verified, in a release', () => {
    expect(card('function:add_filter').panels[0]).toEqual({
      side: 'wordpress', chip: { label: 'In WordPress', tone: 'ok' }, main: 'Since 0.71', small: 'Verified against WordPress 7.1.5', greyed: false, href: null,
    });
  });
  test('read from source carries the trunk commit', () => {
    expect(card('function:apply_filters').panels[0].small).toBe('Read from WordPress 7.2-RC1 (trunk ce78d2d)');
  });
  test('generated, since not known', () => {
    const c = cardView(symbolView('method:WP_Hook::apply_filters', 'wordpress', d), 'wordpress', d);
    expect(c.panels[0]).toMatchObject({ main: 'Not in a release yet', small: 'Generated from WordPress 7.2-RC1 (trunk ce78d2d)' });
  });
  test('a SpeedySpec-only symbol is not in WordPress', () => {
    const only = { ...symbolView('function:add_filter', 'speedyspec', d), inWordPress: false };
    const c = cardView(only, 'speedyspec', d);
    expect(c.panels[0]).toMatchObject({ chip: { label: 'Not in WordPress', tone: 'muted' }, main: 'Not in WordPress', small: null, greyed: true, href: null });
  });
});

describe('from real data', () => {
  test('a runtime-only symbol a seam lists is not in WordPress', async () => {
    const r = await withRuntimeListed();
    const c = cardView(symbolView('class:SpeedySpec\\Hooks\\Hook', 'speedyspec', r), 'speedyspec', r);
    expect(c.panels[0]).toMatchObject({ main: 'Not in WordPress', greyed: true, href: null });
    expect(c.definition).toEqual({ label: 'Definition', where: 'Native (Rust)', lines: ['final class SpeedySpec\\Hooks\\Hook'] });
  });
  test('a symbol SpeedySpec removed reads Removed, not Runs WordPress’s PHP', () => {
    const v = symbolView('function:get_option', 'wordpress', d);
    const removed = { ...v, provenance: { ...v.provenance, speedyspec: { added: '1.0.0', removed: '2.0.0', native: false } } };
    expect(cardView(removed, 'wordpress', d).panels[1]).toMatchObject({ main: 'Removed in 2.0.0', small: 'Since 1.0.0', greyed: false });
  });
  test('a symbol WordPress removed reads Removed', () => {
    const v = symbolView('function:get_option', 'wordpress', d);
    const removed = { ...v, provenance: { ...v.provenance, wordpress: { ...v.provenance.wordpress, removed: '6.0.0' } } };
    expect(cardView(removed, 'wordpress', d).panels[0]).toMatchObject({ chip: { label: 'Removed', tone: 'bad' }, main: 'Removed in 6.0.0', small: 'Since 0.71' });
  });
});

describe('the SpeedySpec panel', () => {
  test('native and unreleased, with the verdict and a link to the SpeedySpec page', () => {
    expect(card('function:add_filter').panels[1]).toEqual({
      side: 'speedyspec', chip: { verdict: 'works-with-differences' }, main: 'Unreleased', small: 'Native (Rust)', greyed: false, href: '/speedyspec/hooks/add_filter/',
    });
  });
  test('an unported symbol never reads Unreleased', () => {
    expect(card('function:get_option').panels[1]).toMatchObject({ chip: { verdict: 'not-in-speedyspec' }, main: "Runs WordPress's PHP", small: 'Not ported to Rust yet', greyed: true });
  });
  test('a hook fired from a ported seam is native (Reflection never lists hooks)', () => {
    expect(card('filter:the_content').panels[1]).toMatchObject({ main: 'Unreleased', small: 'Native (Rust)', greyed: false });
  });
  test('a hook whose home file is one of an unported seam’s ported files is native', () => {
    const seams = d.seams.map((s) => (s.id === 'options' ? { ...s, portedFiles: ['wp-includes/option.php'] } : s));
    const c = cardView(symbolView('filter:pre_option_{$option}', 'wordpress', d), 'wordpress', { ...d, seams });
    expect(c.panels[1]).toMatchObject({ main: 'Unreleased', small: 'Native (Rust)' });
  });
  test('a hook fired from a ported file is native even when its home file is not', () => {
    const seams = d.seams.map((s) => (s.id === 'options' ? { ...s, portedFiles: ['wp-includes/class-wp-option-cache.php'] } : s));
    const fire = { from: 'method:WP_Option_Cache::get', to: 'filter:pre_option_{$option}', kind: 'fires', at: { kind: 'source', base: 'wp', file: 'wp-includes/class-wp-option-cache.php', from: 40, to: 40 } };
    const r = { ...d, seams, graph: { ...d.graph, edges: [...d.graph.edges, fire] } } as GuideData;
    const c = cardView(symbolView('filter:pre_option_{$option}', 'wordpress', r), 'wordpress', r);
    expect(c.definition?.where).toContain('wp-includes/option.php');
    expect(c.panels[1]).toMatchObject({ main: 'Unreleased', small: 'Native (Rust)' });
  });
  test('a hook of an unported seam runs WordPress’s PHP', () => {
    expect(card('filter:pre_option_{$option}').panels[1]).toMatchObject({ main: "Runs WordPress's PHP", greyed: true });
  });
  test('on the SpeedySpec page the WordPress panel links back and the SpeedySpec one does not', () => {
    const c = card('function:add_filter', 'speedyspec');
    expect(c.panels[0].href).toBe('/wordpress/hooks/add_filter/');
    expect(c.panels[1].href).toBeNull();
  });
});

describe('the definition', () => {
  test('a function: its file and line, one param per line', () => {
    expect(card('function:add_filter').definition).toEqual({
      label: 'Definition', where: 'wp-includes/plugin.php:122',
      lines: ['function add_filter(', '    $hook_name,', '    $callback,', '    $priority = 10,', '    $accepted_args = 1', ')'],
    });
  });
  test('a method keeps its modifiers', () => {
    expect(cardView(symbolView('method:WP_Hook::apply_filters', 'wordpress', d), 'wordpress', d).definition.lines?.[0]).toBe('public apply_filters(');
  });
  test('a class is its one-line signature', () => {
    expect(card('class:WP_Hook').definition.lines).toEqual(['final class WP_Hook implements Iterator, ArrayAccess']);
  });
  test('a fired hook shows where and how it is fired', () => {
    expect(card('filter:the_content').definition).toEqual({ label: 'Fired at', where: 'wp-includes/post-template.php:256', lines: ['apply_filters(', "    'the_content',", '    $content', ')'] });
  });
  test('a registered-only hook: Registered at, no code', () => {
    expect(card('filter:pre_option_{$option}').definition).toEqual({ label: 'Registered at', where: 'wp-includes/option.php:120', lines: null });
  });
  test('a global: Defined in, no code', () => {
    expect(card('global:wp_filter').definition).toEqual({ label: 'Defined in', where: 'wp-includes/plugin.php:124', lines: null });
  });
  test('a native symbol has no file to cite', () => {
    expect(card('function:add_filter', 'speedyspec').definition.where).toBe('Native (Rust)');
    const cls = { ...symbolView('class:WP_Hook', 'speedyspec', d), signature: 'final class SpeedySpec\\Hooks\\Hook', file: 'native', line: 0 };
    expect(cardView(cls, 'speedyspec', d).definition).toEqual({ label: 'Definition', where: 'Native (Rust)', lines: ['final class SpeedySpec\\Hooks\\Hook'] });
  });
});

describe('the slim card for methods', () => {
  test('the strip reuses the panels’ main lines', () => {
    const s = slimView(symbolView('method:WP_Hook::apply_filters', 'wordpress', d), 'wordpress', d);
    expect(s.strip).toBe("WordPress: Not in a release yet · SpeedySpec: Runs WordPress's PHP");
    expect(s.definition.lines?.[0]).toBe('public apply_filters(');
  });
});

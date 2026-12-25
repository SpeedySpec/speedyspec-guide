import { beforeAll, describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fixtureSite } from './fixture-build.ts';
import { html } from './helpers.ts';

let dist = '';
beforeAll(() => {
  dist = fixtureSite();
}, 240_000);

describe('the WordPress API section', () => {
  test('the index lists each seam with its documented count', async () => {
    const p = await html(dist, '/wordpress/');
    expect(p.text('.seam-list a')).toEqual(['Hooks', 'Options']);
    expect(p.text('.seam-list .count')).toEqual(['2 of 5 documented', '0 of 2 documented']);
  });

  test('test_guides_seam_hidden_from_seam_lists', async () => {
    expect((await html(dist, '/wordpress/')).text('.seam-list a')).not.toContain('Guides');
    expect((await html(dist, '/speedyspec/')).raw).not.toContain('/speedyspec/guides/');
    expect((await html(dist, '/coverage/')).text('table.coverage a')).not.toContain('Guides');
    expect((await html(dist, '/')).raw).not.toContain('/speedyspec/porting/guides/');
  });

  test('a seam page has its introduction, diagram and members by role', async () => {
    const p = await html(dist, '/wordpress/hooks/');
    expect(p.text('h1')).toEqual(['Hooks']);
    expect(p.raw).toContain('Hooks are how WordPress code lets other code change what it does.');
    expect(p.count('figure.diagram[data-code]')).toBe(1);
    expect(p.text('.members h2')).toEqual(['Register', 'Run', 'Classes and state', 'Other']);
    expect(p.text('.members .member a')).toEqual(['add_filter', 'apply_filters', 'WP_Hook', 'wp_filter', 'the_content']);
  });

  test('a_seam_page_links_the_apis_documented_elsewhere', async () => {
    const p = await html(dist, '/wordpress/options/');
    expect(p.text('.elsewhere a')).toEqual(['The Sodium extension']);
    expect(p.raw).toContain('href="https://www.php.net/manual/en/book.sodium.php"');
    expect(p.raw).toContain('sodium_compat is a pure-PHP polyfill of the extension.');
    expect((await html(dist, '/wordpress/hooks/')).count('.elsewhere')).toBe(0);
  });

  test('a function page has every part, in order', async () => {
    const p = await html(dist, '/wordpress/hooks/add_filter/');
    expect(p.text('h1')).toEqual(['add_filter()']);
    expect(p.text('.content h2')).toEqual(['How SpeedySpec differs', 'Examples', 'Behaviour', 'Fires']);
    expect(p.count('.panel')).toBe(1);
    expect(p.count('.symbol-card')).toBe(1);
    expect(p.text('.symbol-card .side[data-side=wordpress] .main')).toEqual(['Since 0.71']);
    expect(p.text('.symbol-card .side[data-side=wordpress] .small')).toEqual(['Verified against WordPress 7.1.5']);
    expect(p.text('.symbol-card .side[data-side=speedyspec] .pill')).toEqual(['Works with differences']);
    expect(p.text('.symbol-card .side[data-side=speedyspec] .main')).toEqual(['Unreleased']);
    expect(p.attr('.symbol-card .side[data-side=speedyspec] a', 'href')).toEqual(['/speedyspec/hooks/add_filter/']);
    expect(p.text('.symbol-card .definition .where')).toEqual(['Definition · wp-includes/plugin.php:122']);
    // p.text() collapses whitespace, so the line breaks are checked on the raw markup
    expect(p.text('.symbol-card .definition pre')).toEqual(['function add_filter( $hook_name, $callback, $priority = 10, $accepted_args = 1 )']);
    expect(p.raw).toContain('add_filter(\n    $hook_name,\n    $callback,');
    expect(p.text('.differences li')).toEqual(['Replacing $wp_filter wholesale is not seen. break hooks/wp_filter_replace_wholesale']);
    expect(p.count('.history') + p.count('.on-speedyspec') + p.count('.head .pill') + p.count('pre.signature')).toBe(0);
    expect(p.text('.ev')).toEqual(['break hooks/wp_filter_replace_wholesale', 'scenario hooks/add_filter_returns_true']);
    expect(p.text('.change')).toEqual(['Changed in WordPress 2.0.0: The priority argument became optional.']);
    const order = ['class="head"', 'class="symbol-card', 'class="differences"', 'class="panel"', 'class="examples"', 'Always returns', 'class="fires"'].map((s) => p.raw.indexOf(s));
    expect(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1]!))).toBe(true);
  });

  test('a class page has a section per method, with its anchor', async () => {
    const p = await html(dist, '/wordpress/hooks/class/WP_Hook/');
    expect(p.text('#starlight__sidebar a').filter((t) => t.startsWith('::'))).toEqual(['::add_filter', '::apply_filters']);
    expect(p.attr('.method > h2', 'id')).toEqual(['add_filter', 'apply_filters']);
    expect(p.text('.not-documented')).toEqual(['Not yet documented. Signature and relationships are generated from the source.']);
    expect(p.count('.symbol-card.full')).toBe(1);
    expect(p.count('.method .symbol-card.slim')).toBe(2);
    expect(p.text('.method .symbol-card.slim .strip')[1]).toBe("WordPress: Not in a release yet · SpeedySpec: Runs WordPress's PHP");
  });

  test('a page whose verdict has no differences has no differences block', async () => {
    expect((await html(dist, '/wordpress/hooks/apply_filters/')).count('.differences')).toBe(0);
  });

  test('a fired hook shows where and how it is fired; an unported function is greyed on the SpeedySpec side', async () => {
    const hook = await html(dist, '/wordpress/hooks/filter/the_content/');
    expect(hook.text('.symbol-card .definition .where')).toEqual(['Fired at · wp-includes/post-template.php:256']);
    expect(hook.text('.symbol-card .definition pre')).toEqual(["apply_filters( 'the_content', $content )"]);
    const option = await html(dist, '/wordpress/options/get_option/');
    expect(option.count('.symbol-card .side[data-side=speedyspec].greyed')).toBe(1);
    expect(option.text('.symbol-card .side[data-side=speedyspec] .main')).toEqual(["Runs WordPress's PHP"]);
  });

  test('a hook page names who fires it', async () => {
    const p = await html(dist, '/wordpress/options/filter/pre_option_{option}/');
    expect(p.text('#starlight__sidebar a')).toContain('filter pre_option_{$option}');
    expect(p.text('h1')).toEqual(['pre_option_{$option}']);
    expect(p.text('.fired-by a')).toEqual(['get_option']);
  });

  test('a global has its own page', async () => {
    expect((await html(dist, '/wordpress/hooks/global/wp_filter/')).text('h1')).toEqual(['$wp_filter']);
  });

  test('no page for an unassigned symbol, and none for a method', () => {
    expect(existsSync(join(dist, 'wordpress', 'unassigned'))).toBe(false);
    expect(existsSync(join(dist, 'wordpress', 'hooks', 'class', 'WP_Hook#apply_filters'))).toBe(false);
  });

  test('a symbol page has its seam in the sidebar, its own role open', async () => {
    const p = await html(dist, '/wordpress/hooks/add_filter/');
    expect(p.attr('#starlight__sidebar a', 'href')[0]).toBe('/wordpress/hooks/');
    expect(p.text('#starlight__sidebar a[aria-current="page"]')).toEqual(['add_filter ↻']);
    expect(p.text('#starlight__sidebar a.circular')).toEqual(['add_filter ↻']);
    expect(p.attr('#starlight__sidebar a', 'href')).toEqual(expect.arrayContaining(['/wordpress/hooks/#role-run', '/wordpress/hooks/#role-classes-and-state', '/wordpress/hooks/#role-other']));
  });

  test('a symbol page lists its headings on the right', async () => {
    const p = await html(dist, '/wordpress/hooks/add_filter/');
    const ids = p.attr('.sl-markdown-content h2[id]', 'id');
    expect(ids.length).toBeGreaterThan(0);
    expect(p.attr('starlight-toc a', 'href')).toEqual(expect.arrayContaining(ids.map((id) => `#${id}`)));
    expect(p.count('[data-pagefind-body]')).toBe(1);
  });

  test('a seam page has the seam and its roles in the sidebar', async () => {
    const p = await html(dist, '/wordpress/hooks/');
    expect(p.text('h1')).toEqual(['Hooks']);
    expect(p.attr('#starlight__sidebar a', 'href')).toEqual(expect.arrayContaining(['/wordpress/hooks/', '/wordpress/hooks/#role-run']));
  });
});

import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { exampleFolder } from '@speedyspec-guide/domain';
import { SeamFiles } from '../../adapter-seam-files/src/index.ts';
import { ExampleFiles } from '../src/index.ts';

const dir = join(import.meta.dir, '..', '..', '..', 'tests', 'fixtures', 'examples-seams');

async function read() {
  return new ExampleFiles(dir, await new SeamFiles(dir).all()).all();
}

describe('ExampleFiles', () => {
  test('reads an example with its id, file, sides and expected outcome', async () => {
    const { examples } = await read();
    expect(examples).toEqual([{
      id: 'hooks/add_filter/a', seam: 'hooks', symbol: 'add_filter', name: 'a',
      file: join(dir, 'hooks/examples/add_filter/a.php'),
      sides: ['wordpress', 'runtime'],
      multisite: false,
      expect: { output: '', return: '20', error: null },
      code: readFileSync(join(dir, 'hooks/examples/add_filter/a.php'), 'utf8'),
    }, {
      id: 'options/get_option/ms', seam: 'options', symbol: 'get_option', name: 'ms',
      file: join(dir, 'options/examples/get_option/ms.php'),
      sides: ['wordpress'],
      multisite: true,
      expect: { output: '', return: '1', error: null },
      code: readFileSync(join(dir, 'options/examples/get_option/ms.php'), 'utf8'),
    }]);
  });

  test('reports every problem once, with the file it concerns', async () => {
    const { problems } = await read();
    const byFile = (f: string) => problems.filter((p) => p.where.endsWith(f)).map((p) => p.message);
    expect(byFile('orphan.php')).toEqual(['has no orphan.expect.json']);
    expect(byFile('lonely.expect.json')).toEqual(['has no lonely.php']);
    expect(byFile('incomplete.expect.json')).toEqual(['needs "error" (a string, or null)']);
    expect(byFile('elsewhere.expect.json')).toEqual(['side "moon" is not wordpress or runtime']);
    expect(byFile('get_option/b.expect.json')).toEqual(['runs on runtime, but the options seam is not ported']);
    expect(byFile('multi.expect.json')).toEqual(['"multisite" runs on wordpress only: its sides must be ["wordpress"]']);
    expect(problems).toHaveLength(6);
  });

  test('SeamFiles reads the WordPress files to load, defaulting to none', async () => {
    const seams = await new SeamFiles(dir).all();
    expect(seams.find((s) => s.id === 'hooks')?.wordpress).toEqual(['wp-includes/plugin.php']);
    expect(seams.find((s) => s.id === 'options')?.wordpress).toEqual([]);
  });

  test('an_example_of_a_symbol_in_a_ported_file_may_run_on_the_runtime', async () => {
    const portedDir = join(import.meta.dir, '..', '..', '..', 'tests', 'fixtures', 'examples-ported-files');
    const files: Record<string, string> = {
      [exampleFolder('method:WP_Query::have_posts')]: 'wp-includes/class-wp-query.php',
      [exampleFolder('function:get_posts')]: 'wp-includes/post.php',
    };
    const { examples, problems } = await new ExampleFiles(portedDir, await new SeamFiles(portedDir).all(), (folder) => files[folder]).all();
    expect(examples.map((e) => e.id)).toEqual(['query/class--WP_Query--have_posts/a']);
    // get_posts() is in post.php, which is not ported; the_title has no known file.
    expect(problems.map((p) => p.where.split('/examples/')[1] + ': ' + p.message)).toEqual([
      "get_posts/a.expect.json: runs on runtime, but the query seam is not ported and its symbol is in none of the seam's ported_files",
      "the_title/a.expect.json: runs on runtime, but the query seam is not ported and its symbol is in none of the seam's ported_files",
    ]);
    // Without the files of the symbols, an unported seam's examples never run on the runtime.
    expect((await new ExampleFiles(portedDir, await new SeamFiles(portedDir).all()).all()).examples).toEqual([]);
  });

  test('an_example_of_a_ported_symbol_or_its_class_methods_may_run_on_the_runtime', async () => {
    const dir = join(import.meta.dir, '..', '..', '..', 'tests', 'fixtures', 'examples-ported-symbols');
    const { examples, problems } = await new ExampleFiles(dir, await new SeamFiles(dir).all()).all();
    expect(examples.map((e) => e.id)).toEqual(['identity/class--Native_Class--run/a', 'identity/native_one/a']);
    // still_php() and Other_Class are in the seam's files but not listed: their examples run on WordPress only.
    expect(problems.map((p) => p.where.split('/examples/')[1] + ': ' + p.message)).toEqual([
      "class--Other_Class--run/a.expect.json: runs on runtime, but the identity seam is not ported and its symbol is in none of the seam's ported_files or ported_symbols",
      "still_php/a.expect.json: runs on runtime, but the identity seam is not ported and its symbol is in none of the seam's ported_files or ported_symbols",
    ]);
  });

  test('example_folders_match_the_site', async () => {
    // The examples gate and the site must name a symbol's folder alike, or a ported file's runtime example is refused
    // or shown under the wrong symbol. The site's function is called, over every symbol of the query seam's ported
    // files (generated/inventory-wp.json) and a few fixed ids.
    const { exampleFolder: siteFolder } = await import('../../../site/src/model/views.ts');
    expect(exampleFolder('function:get_posts')).toBe('get_posts');
    expect(exampleFolder('method:WP_Query::have_posts')).toBe('class--WP_Query--have_posts');
    expect(exampleFolder('class:SpeedySpec\\Secrets\\Secret')).toBe('class--SpeedySpec.Secrets.Secret');
    expect(exampleFolder('function:SpeedySpec\\Secrets\\get_secret')).toBe('SpeedySpec.Secrets.get_secret');
    expect(exampleFolder('filter:option_{$option}')).toBe('filter--option_{option}');
    const inventory = JSON.parse(readFileSync(join(import.meta.dir, '..', '..', '..', 'generated', 'inventory-wp.json'), 'utf8')) as { symbols: { id: string; file: string }[] };
    const ported = ['wp-includes/class-wp-query.php', 'wp-includes/query.php', 'wp-includes/class-wp-meta-query.php', 'wp-includes/class-wp-date-query.php'];
    const ids = inventory.symbols.filter((s) => ported.includes(s.file)).map((s) => s.id);
    expect(ids.length).toBeGreaterThan(200);
    expect(ids.filter((id) => siteFolder(id) !== exampleFolder(id))).toEqual([]);
  });
});

import { describe, expect, test } from 'bun:test';
import type { GuideSymbol } from '@speedyspec-guide/domain';
import { conversionStates, ENGINE_PROVIDED_POLYFILLS, engineProvided, nativeBodied } from '../src/conversion.ts';

const sym = (id: string): GuideSymbol => ({ id, kind: id.slice(0, id.indexOf(':')) as GuideSymbol['kind'], name: id.slice(id.indexOf(':') + 1), file: 'x.php', line: 1 });

describe('conversionStates', () => {
  const wordpress = ['function:add_filter', 'function:get_option', 'function:wp_insert_post', 'filter:option_{$option}', 'class:wpdb', 'method:wpdb::query', 'constant:OBJECT'].map(sym);
  const states = conversionStates(
    wordpress,
    new Set(['function:add_filter', 'function:get_option']),
    new Set(['function:get_option', 'filter:option_{$option}', 'class:wpdb', 'method:wpdb::query', 'constant:OBJECT', 'function:SpeedySpec\\WpOptions\\Native\\get']),
  );

  test('a_symbol_the_runtime_registers_is_rust_in_the_runtime', () => {
    expect(states['function:add_filter']).toBe('runtime');
    expect(states['function:get_option']).toBe('runtime');
  });
  test('a_symbol_only_a_port_declares_is_rust_not_in_the_runtime_yet', () => {
    expect(states['class:wpdb']).toBe('ported');
    expect(states['method:wpdb::query']).toBe('ported');
    expect(states['constant:OBJECT']).toBe('ported');
  });
  test('php_symbols_hooks_and_ids_outside_wordpress_get_no_state', () => {
    expect(states['function:wp_insert_post']).toBeUndefined();
    expect(states['filter:option_{$option}']).toBeUndefined();
    expect(states['function:SpeedySpec\\WpOptions\\Native\\get']).toBeUndefined();
    expect(Object.keys(states).sort()).toEqual(['class:wpdb', 'constant:OBJECT', 'function:add_filter', 'function:get_option', 'method:wpdb::query']);
  });
  test('a_private_method_whose_facade_body_calls_a_native_is_in_the_runtime', () => {
    // Reflection lists no private method. WP_Query::set_found_posts()'s facade body is one line over a native, so it
    // runs in Rust; WP_Token_Map::read_small_token()'s is WordPress's PHP, so it stays ported.
    const facade = [
      'class WP_Query {',
      '\tprivate function set_found_posts( $query_vars, $limits ) {',
      '\t\tN\\query_set_found_posts( $this, $query_vars, $limits );',
      '\t}',
      '}',
      'class WP_Token_Map {',
      '\tprivate function read_small_token( string $text ): ?string {',
      '\t\tif ( $text ) {',
      '\t\t\treturn substr( $text, 0, 1 );',
      '\t\t}',
      '\t\treturn null;',
      '\t}',
      '}',
    ].join('\n');
    const at = (id: string, line: number): GuideSymbol => ({ ...sym(id), file: 'f.php', line });
    const methods = [at('method:WP_Query::set_found_posts', 2), at('method:WP_Token_Map::read_small_token', 7)];
    const native = nativeBodied(methods, () => facade);
    expect([...native]).toEqual(['method:WP_Query::set_found_posts']);
    const wp = ['class:WP_Query', 'method:WP_Query::set_found_posts', 'class:WP_Token_Map', 'method:WP_Token_Map::read_small_token'].map(sym);
    const s = conversionStates(wp, new Set(['class:WP_Query', 'class:WP_Token_Map']), new Set(wp.map((x) => x.id)), native);
    expect(s).toEqual({ 'class:WP_Query': 'runtime', 'method:WP_Query::set_found_posts': 'runtime', 'class:WP_Token_Map': 'runtime', 'method:WP_Token_Map::read_small_token': 'ported' });
  });
});

describe('engineProvided', () => {
  const at = (id: string, file: string): GuideSymbol => ({ ...sym(id), file });
  const wordpress = [at('function:str_contains', 'wp-includes/compat.php'), at('constant:IMG_AVIF', 'wp-includes/compat.php'), at('function:map_meta_cap', 'wp-includes/capabilities.php'), at('function:array_last', 'wp-includes/compat.php')];
  const seams = [{ portedSymbols: ['function:str_contains', 'constant:IMG_AVIF', 'function:map_meta_cap'] }, {}];

  test('a_listed_polyfill_in_a_compat_file_is_engine_provided', () => {
    expect([...engineProvided(wordpress, seams)].sort()).toEqual(['constant:IMG_AVIF', 'function:str_contains']);
  });
  test('a_listed_symbol_outside_a_compat_file_and_an_unlisted_polyfill_are_not', () => {
    const provided = engineProvided(wordpress, seams);
    expect(provided.has('function:map_meta_cap')).toBe(false);
    expect(provided.has('function:array_last')).toBe(false);
  });
  test('an_engine_provided_polyfill_is_in_the_runtime_even_when_the_runtime_lists_nothing', () => {
    const states = conversionStates(wordpress, new Set(), new Set(), new Set(), engineProvided(wordpress, seams));
    expect(states['function:str_contains']).toBe('runtime');
    expect(states['constant:IMG_AVIF']).toBe('runtime');
    expect(states['function:array_last']).toBeUndefined();
  });
});

describe('the engine allowlist', () => {
  const at = (id: string): GuideSymbol => ({ ...sym(id), file: 'wp-includes/compat.php' });

  test('a_compat_polyfill_the_engine_lacks_stays_out_of_the_runtime_even_when_listed', () => {
    const wordpress = [at('function:_'), at('function:clamp'), at('function:str_contains')];
    const provided = engineProvided(wordpress, [{ portedSymbols: ['function:_', 'function:clamp', 'function:str_contains'] }]);
    expect([...provided]).toEqual(['function:str_contains']);
  });
  test('the_list_is_the_nineteen_and_has_neither_gettext_nor_clamp', () => {
    expect(ENGINE_PROVIDED_POLYFILLS).toHaveLength(19);
    expect(ENGINE_PROVIDED_POLYFILLS).not.toContain('function:_');
    expect(ENGINE_PROVIDED_POLYFILLS).not.toContain('function:clamp');
  });
});

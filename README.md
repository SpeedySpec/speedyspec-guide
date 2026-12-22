# SpeedySpec Guide

Documentation for the WordPress API and the SpeedySpec API, by seam. See the design in
`wordpress-develop/docs/superpowers/specs/2026-11-20-speedyspec-guide-design.md`.

This repository holds the build toolchain (`packages/`), the seam map (`seams/`) and, later, the site and its content.

```bash
bun install
bun test
bun run typecheck
```

## The build

`bun run guide <stage> [--offline]`, from this folder. Each stage reads the previous stages' files in `generated/`:

| Stage | Writes |
|-------|--------|
| `extract` | `inventory-wp.json`: WordPress at the pinned trunk commit (`sources.json`), exported with `git archive` |
| `assign` | `assignment.json`: each symbol's seam, from `seams/*/seam.yaml` |
| `graph` | `graph.json` (dependencies, cross-seam edges), `cycles.json` (circular dependencies) |
| `history` | `wordpress-history.json`: since and removed, from WordPress's release tags (committed; skipped with `--offline`) |
| `examples` | `examples.json`: every example run on the sides it declares, compared with its `.expect.json` |
| `reflect` | `inventory-runtime.json`: the runtime's own PHP API (Reflection with its native areas, minus plain PHP) |
| `runtime-history` | `speedyspec-history.json`: each runtime symbol's since and removed (committed) |
| `validate` | `validation.json`; exits 1 and prints every failure |
| `all` | every stage in order |

Inputs are pinned in `sources.json`. Checkouts go to `.cache/`. For local runs, point at folders instead:

- `GUIDE_WORDPRESS_GIT`: a local clone of `WordPress/wordpress-develop` (its root, or a bare repository) to export
  the pinned commit's `src/` from, e.g. `wordpress-develop-original`. It is only read (`git archive`; no checkout,
  branch or fetch), so it must already have the commit. Without it, the guide fetches the commit into its own bare
  repository, `.cache/wordpress-git/`;
- `GUIDE_WORDPRESS_DIR`: an already exported WordPress `src/` folder, used as is;
- `GUIDE_SERVER_DIR`: a speedyspec-server checkout;
- `GUIDE_PLATFORM_DIR`: a speedyspec-platform checkout. speedyspec-server takes its shared crates and some compat
  areas (hooks, the contracts crates) from speedyspec-platform through crates.io, so `ss:` citations, tests and compat
  areas are looked up in the server first, then in the platform at its pin. Evidence links on the site go to whichever
  repository holds the crate or area (`generated/compat.json`'s `platform`).

`guide.config.json`: `requireAllAssigned` (fail when a symbol is in no seam) and `stubFiles` (files whose declarations
never replace a real one, like `wp-admin/includes/noop.php`).

### WordPress 7.1.5 (2026-11-20)

16,943 symbols (2,108 namespaced), 63,254 edges, 555 unresolved calls, no parse errors; 1,237 hook registrations
(289 to class methods); 243 circular groups holding 1,330 symbols, one of them only possible (it closes through a
hook-name pattern); 49 symbols in the Hooks seam; no seam cycles yet, because Hooks is the only seam.

## The examples runner

`runner/` is a Rust crate, `speedyspec-guide-examples`, that runs example files in the embedded PHP: on WordPress
(the seam's `wordpress` files loaded first) or on the runtime's native port. It links speedyspec-server's crates and
static PHP through the symlink `runner/server`, and the speedyspec-platform crates from crates.io at the versions the
server's workspace names (its `[workspace.dependencies]`, copied into `runner/Cargo.toml`):

```bash
GUIDE_PHP_BUILDROOT=<an existing .php-build/buildroot> bun run runner:link   # or build PHP in the pinned checkout
bun run runner:test
bun run runner:build
```

The copied list must match the server's at the pin. `bun run runner:check` names every speedyspec crate that is
missing or at another version; CI and the nightly run it before building PHP. After a re-pin, copy what it names and
update `runner/Cargo.lock`.

`GUIDE_RUNNER` points the pipeline at another binary. With `--offline` and no binary, the runner stages are skipped.

The runtime side boots every native area the runtime worker boots (`runner/src/sides.rs`; `tests/areas.rs` fails
when they differ). As in the worker, the database areas (wpdb, object cache, options, cron) boot only when the
environment names a database with the worker's variables: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` and
`TABLE_PREFIX`. Run `bun run guide reflect` with them set, or `inventory-runtime.json` leaves that API out. CI's examples job sets them for its MySQL service. Booting
only connects (`SELECT 1`); it creates no tables. Media reads always fail in the runner: it has no media-probe
children.

On Linux, speedyspec-server builds its static PHP for musl, so build PHP and the runner in a musl container with
`scripts/linux-runner.sh`, as CI does. The PHP build goes to `<server>/.php-build-linux` (`-arm64` on arm64), and the
runner comes out fully static, ready to run on the host:

```bash
scripts/linux-runner.sh bash -c 'cd .cache/speedyspec-server && scripts/build-php.sh'
GUIDE_PHP_BUILDROOT=.cache/speedyspec-server/.php-build-linux/buildroot bun run runner:link
scripts/linux-runner.sh bash -c 'cd runner && cargo test && cargo build --release'
GUIDE_RUNNER=runner/target/x86_64-unknown-linux-musl/release/speedyspec-guide-examples bun run guide examples
```

Examples live in `seams/<seam>/examples/<symbol>/<name>.php`, each with `<name>.expect.json`:
`{ "sides": ["wordpress", "runtime"], "output": "", "return": "20", "error": null }`. `return` is PHP's
`var_export()` of what the file returns (`"1"` when it returns nothing); an `error` ending in `*` matches by prefix.
`runtime` is allowed only in a ported seam, or for a symbol in one of an unported seam's `ported_files` or `ported_symbols`.

A seam that is not ported may list `ported_files`: its files that are wholly native, such as the query seam's
`class-wp-query.php` and `query.php`. Each must be one of the seam's `files` (`PortedFileInSeam`), and every symbol of
the seam in it but a method needs a WordPress page and a SpeedySpec page, as a ported seam's members do
(`PortedFileCovered`). An example of a symbol in a ported file may run on `runtime`; the seam's SpeedySpec page lists
the files. A ported seam lists none, since all its files are native.

A seam that is not ported may also list `ported_symbols`: functions, classes and constants that are native although their
file is not wholly native, such as the identity seam's `map_meta_cap()` and `WP_Roles`, or that the runtime's own PHP
provides, such as the i18n seam's `str_contains()` and `IMG_AVIF`. Each must be a member of the seam
(`PortedSymbolInSeam`) and needs a WordPress page and a SpeedySpec page (`PortedSymbolCovered`); an example of one, or of
a method of a listed class, may run on `runtime`. Methods are not listed: they come with their class.

A seam's `seam.yaml` may name a `setup` file, run after its `wordpress` files and before each example on the WordPress
side; it sees `GUIDE_MULTISITE`, which an example sets with `"multisite": true` (WordPress side only). A seam whose
examples need the database says `mysql: true`.

An API WordPress bundles but another project documents, such as sodium_compat (a polyfill of PHP's Sodium
extension), goes in its seam's `elsewhere` list: a `name`, an https `docs` link, the `files` that hold it (globs
allowed) and a `note`. The extract stage leaves those files' symbols out of `inventory-wp.json`, so no page is asked
for, and the seam's page links to the documentation instead.

```yaml
elsewhere:
  - name: "PHP's Sodium extension"
    docs: "https://www.php.net/manual/en/book.sodium.php"
    files: ["wp-includes/sodium_compat/**"]
    note: "WordPress bundles sodium_compat, a polyfill of the extension for servers without it."
```

### Some examples need MySQL

The seams with `mysql: true` (Options, Navigation menus) store through `$wpdb`, so their examples need a MySQL
database, given as `GUIDE_MYSQL_URL`. Each example gets fresh `guide_` tables: Options' `setup.php` recreates the four
tables it uses, and `seams/database.php` recreates every WordPress table from `wp_get_db_schema()`. Give it a database
of its own, never one holding a site. Without the variable, `bun run guide examples` stops before running anything.

```bash
docker run -d --name guide-mysql -e MYSQL_ROOT_PASSWORD=password -e MYSQL_DATABASE=guide_examples -p 3307:3306 mysql:8.4
```

```bash
export GUIDE_MYSQL_URL=mysql://root:password@127.0.0.1:3307/guide_examples
```

Without Docker, a local `mysqld` (such as Homebrew's) works too: initialize a data directory with
`mysqld --initialize-insecure --datadir=<dir>`, start it on a free port, and create a database and user for the guide.

Seams that only read and write options, such as Cron and Recovery mode, need no database: `seams/cached-options.php`
keeps their options in the object cache.

CI runs a MySQL 8.4 service for the examples job and the nightly run.

First run (2026-11-20): `hooks/add_filter/change-a-value` passes on both sides; the runtime's own API is 181 symbols (including `SpeedySpec\Hooks\Hook`), all unreleased until the first `speedyspec-php-runtime-v*` tag.

## The site

`site/` is the Astro site. It reads `generated/`, `seams/` and `content/` (or `GUIDE_DATA_DIR`, `GUIDE_SEAMS_DIR`,
`GUIDE_CONTENT_DIR`) and builds static pages:

- `/wordpress/<seam>/…`: the WordPress API by seam;
- `/speedyspec/<seam>/…`: verdicts, differences, dependencies and cycles, porting and architecture pages, and
  `/speedyspec/runtime/` for runtime API not yet in a seam;
- `/coverage/`: how much of each seam is written, and what is in no seam yet.

```bash
bunx playwright install chromium   # once: Mermaid diagrams are rendered at build time
bun run site:dev
bun run site:build                 # astro build, then Pagefind for search
```

Hand-written pages are MDX: `content/<wordpress|speedyspec>/<seam>/<slug>.mdx` with `symbol:` in the front matter
(SpeedySpec pages add `verdict:` and `differences:`), and `_seam.mdx`, `_porting.mdx`, `_architecture.mdx` per seam.
In them, `<Ev …/>` cites evidence and `<Changed version="…">` records a change. Examples render from
`seams/<seam>/examples/`.

The installation guide is `content/install/<slug>.mdx`, apart from the seams, with `title:`, `order:` and
`summary:` in the front matter. It is served at `/install/` (the page `index.mdx`) and `/install/<slug>/`, in `order`.

`docker build -f site/Dockerfile .` builds an image serving the site.

First real build (2026-11-20): 61 pages in 4 seconds, 57 of them indexed for search.

## The Hooks seam (2026-11-20)

Fully documented and enforced (`requirePortedCoverage`): all 29 WordPress members have a WordPress page and a
SpeedySpec page, `WP_Hook`'s 20 methods are documented on its class page, and SpeedySpec's own 47 Hooks symbols
have SpeedySpec pages. 129 MDX pages; 76 examples, 148 runs (WordPress 7.1.5 and the runtime), all passing; every
documented break has a porting before/after pair. Findings (incompatibilities the guide found that speedyspec-server doesn't record yet): five, in [docs/hooks-findings.md](docs/hooks-findings.md).

## The seam map (2026-11-21)

Every WordPress 7.1.5 symbol is in exactly one seam: 16,943 symbols in 43 WordPress seams, none unassigned and no
conflicts (`requireAllAssigned` is on). Most seams are one per package of SpeedySpec's fork (`packages/wp-*`, via
`forkPackages`). On top of those are `plugins` (split from Hooks' package), `admin`, `bundled` (wp-content), `entry-points` (the root
PHP files) and `ai-client` (WordPress 7.1.5 code the fork doesn't have yet). A symbol the fork doesn't hold goes by
its file; a hook or global used by several seams goes to the first in WordPress's load order (`wp-settings.php`).

- **Largest seams:** admin (1,876), password (1,182), rest-api (1,106), theme (1,068), ai-client (1,042), block (908),
  feed (884), app-upgrader (865), query (840), media (786).
- **Ported seams:**
  - Hooks is fully documented (30 of 30 members on both sides).
  - Its one cross-seam dependency is `_deprecated_hook`, reached through the `DeprecatedHooks` port; its PHP adapter
    calls WordPress's function (`DependencyStateRecorded`).
  - `WP_Hook`'s ten runtime-only methods are listed and documented (`RuntimeMembersListed`).
- **SpeedySpec-only seams:**
  - **Container** (52 runtime symbols) and **Plugin registry** (8) exist only under `/speedyspec/`.
  - Their seam and architecture pages are written. Their symbols have generated pages (signature, added in), not
    written ones yet.
  - Every symbol the runtime registers is now in a seam.
- **Unported seams** have generated pages only. Their written coverage is 0, which is allowed.

Build at full size: 12,227 pages in about 5 minutes (peak memory 1.1 GB, 453 MB of HTML, 2.85 million internal links).
- **Page size:** the only pages over 400 KB are WordPress seam pages with an inline diagram.
- **Diagrams:**
  - A diagram over 150 nodes or 300 links, or one Mermaid can't lay out in 30 seconds, is shown as "too large to
    draw".
  - Past the link cap, each other seam's links collapse to one per direction.
- **Dependency and cycle lists:** a seam page shows each list's top rows; the full lists have their own pages.
- **`bun run guide all`:** about 70 minutes from an empty `generated/`, almost all of it the `history` stage walking
  WordPress's release tags.

## WordPress trunk, and no fork (2026-11-21)

The guide now documents upstream WordPress trunk, pinned in `sources.json`: `WordPress/wordpress-develop` at
`ce78d2d6eb` (7.2-RC1), `src/` exported with `git archive` into `.cache/wordpress-<commit>/`. It reads git objects
only, so no checkout's working tree or branch is touched. SpeedySpec's PHP `packages/` tree is no longer read: it
won't ship in SpeedySpec.

- **Inventory:** 17,693 symbols (7.1.5 had 16,943), 70,530 edges, no parse errors, in 43 WordPress seams.
  - The new seam is **Entity fields and actions** (7.2's entity API), and new trunk files joined their seams.
  - `web-public` (one TinyMCE loader function) joined `editor`.
  - Seams no longer name PHP packages (`packages:`); architecture diagrams show SpeedySpec's crates only.
- **Seams:** each seam that used a fork package now lists its WordPress files (505 files). The 47 symbols whose file
  went to another seam are listed by id, so no symbol changed seam. An exact file beats a glob, and a seam may not
  name a file WordPress doesn't have (`SeamFilesExist`).
- **Verdicts:**
  - A symbol in an unported seam is **Not in SpeedySpec yet**. It has no SpeedySpec page of its own; its seam's
    SpeedySpec page lists it.
  - The fork stage and its verdicts (same code, modified, removed) are gone.
- **Provenance:** claims verified by a compat scenario say *verified against WordPress 7.1.5* (the release
  speedyspec-server's compat is recorded on, `generated/compat.json`); claims read from source say *read from
  WordPress 7.2-RC1 (trunk ce78d2d)*. A symbol in no release tag yet says so.
- **Trunk against 7.1.5:**
  - All 167 example runs pass on trunk, so no Hooks behaviour the guide documents changed.
  - The 9 `wp:` citations moved with trunk's code and are re-hashed.
- **Build:** 11,553 pages in about 5 minutes, about 443 MB, 2.92 million internal links, 0 dead. The only pages over
  400 KB are WordPress seam pages with a diagram.

## Options, WordPress side (2026-11-21)

The Options seam is documented on its WordPress side; its SpeedySpec side stays *Not in SpeedySpec yet* until
speedyspec-server's worker boots its Options port.

- **Pages:** all 106 Options symbols have a WordPress page: 47 functions, 4 globals, 27 filters and 28 actions.
  `requireWordPressCoverage: ["options"]` in `guide.config.json` keeps it so (`DocumentedSeamCovered`).
- **Examples:** 104, every one run on WordPress trunk against MySQL (see "Options examples need MySQL"), 21 of them
  on a multisite install. `seams/options/setup.php` gives each one fresh tables.
- **Evidence:** pages cite 78 of the 113 scenarios in speedyspec-server's `compat/options`, and trunk source where no
  scenario covers a claim (the user settings, and what trunk changed). The evidence index and the compat release now
  cover every seam with a compat area, ported or not.
- **Trunk against 7.1.5:** `get_option()` also untrailingslashes `wp_random_base`, `wp_load_core_site_options()` no
  longer primes `can_compress_scripts`, and `register_initial_settings()` exposes settings to the Abilities API and
  registers `wp_page_for_privacy_policy`. Each page says what 7.1.5 did.
- **Rust or PHP:** `/speedyspec/conversion/` says, for each WordPress function, class, method and constant, whether
  it is Rust in the runtime, Rust in a server port the runtime doesn't load yet, or PHP (stage `conversion`, from the
  runtime's Reflection and the ports' PHP facades). At the pinned server: Hooks 42 in the runtime; Options 38,
  Object Cache 44 and wpdb 77 ported but not loaded.

## Compat on WordPress 7.2-RC2 (2026-11-25)

speedyspec-server `786dc5febc75` (#117) records every compat area from WordPress 7.2-RC2, the release the guide's
WordPress pin (`sources.json`, wordpress-develop `1ccce2133e92`) already is.

- **The compat pin is one table:** speedyspec-server's `compat/wordpress.json` names the pinned release and each
  release's tarball and SHA-256. An area's `compat/<area>/source.json` is `{}`, or overrides only the version. The
  evidence source reads the override, else the table's pin, so `generated/compat.json` lists every seam with a compat
  area of its name (cron, hooks, i18n, media, meta, object cache, options, password, shortcode, text diff), each at
  7.2-RC2. Claims verified by a scenario now say *verified against WordPress 7.2-RC2*.
- **Trunk against 7.1.5 is closed:** the three Options differences the guide found are ported, so those pages say
  works as WordPress.

## The meta seam, native (2026-11-26)

speedyspec-server `43bb14a3` (PR #131) wires WordPress's metadata API into the runtime, and the guide now pins
speedyspec-platform too (`fe3bb527`), where the shared crates and the hooks compat area moved.

- **Meta is a ported seam:** 23 of `meta.php`'s 24 functions and `WP_Metadata_Lazyloader` are native; `get_meta_sql()`
  stays WordPress's PHP until `WP_Meta_Query` is ported. Every function, hook and `$wp_meta_keys` has a SpeedySpec
  page citing the `compat/metadata` scenarios (101 single site, 5 multisite) and WordPress's meta PHPUnit tests (339
  and 343). The runtime's own meta API (the natives, the PHP helpers and the repository twins) is listed in the seam.
- **Differences:** `update_meta_cache()`'s query also selects the meta id; on a single site `site` meta maps to
  `wp_sitemeta`; objects in meta values reach hooks as copies; `default_{$meta_type}_metadata` gets an `absint()`ed
  id. Every recorded scenario replays exactly (101 single site, 5 multisite); no break is recorded.
- **The platform split:** citations into crates that moved resolve in the platform checkout, 15 tests that moved to
  other crates are re-cited, and the runner takes the platform crates from crates.io and boots `MetaArea` as the
  worker does.

## Post reading, native (2026-11-27)

speedyspec-server `05887e84` (the merge of PR #136, phase 4 of the posts and meta port) makes 55 of `post.php`'s
functions native: the post type and post status registries and post reading. The guide pins speedyspec-platform at
`bf2962ce`, the release of speedyspec-wp-posts-contracts 0.3.1 (the `Posts` read contract, with `server` time's
fraction) and speedyspec-php 0.8.1, and the runner boots `PostsArea` as the worker does.

- **Query stays an unported seam** (comments, `WP_Query` and the post writes are WordPress's PHP), but every ported
  function has a SpeedySpec page with its verdict, citing the `compat/posts-read` scenarios (191 single site, 5
  multisite, all replaying exactly) and WordPress's post PHPUnit tests (235 and 235). The runtime's own post API (55
  natives, `post_instance()` (the body the prepared release gives `WP_Post::get_instance()`), 21 PHP helpers, and the
  `SpeedySpec\WpPosts\PostRepository` and `SpeedySpec\WpPosts\Taxonomy` twins) is listed in the seam.
- **Differences:** the meta statement selects `meta_id` too (gone with meta-contracts 0.4.0); `_prime_post_caches()` and
  `_prime_post_parent_id_caches()` drop a negative id; the readers beside `get_post()` read an object argument as a
  copy; objects handed to a reading function's hook callbacks are
  copies. Open: row order on MySQL 8.4. The `server` time break is gone with posts-contracts 0.3.1.

## Post writing, native (2026-11-28)

speedyspec-server `3fbedbef` (the squash merge of PR #144, phase 5a of the posts and meta port) makes 8 more of
`post.php`'s functions native, 63 in all: `wp_insert_post()`, `wp_update_post()`, `wp_transition_post_status()`,
`set_post_type()` and the default callbacks `_transition_post_status()`, `_publish_post_hook()`, `_future_post_hook()`
and `wp_check_post_hierarchy_for_loops()`. The guide pins speedyspec-platform at `f9af57c4`, the release of
speedyspec-wp-posts-contracts 0.4.0 (the `PostWrites` surface), speedyspec-wp-meta-contracts 0.4.0 (WordPress's own
cache-priming statement) and speedyspec-compat 0.11.0, beside speedyspec-wp-options-contracts 0.1.0. The runner boots
`PostsArea` with the options API and the Rust cron core as the worker does (`runner/src/scheduling.rs`, a copy of the
runtime's private file; `runner/tests/copies.rs` fails when a re-pin changes it).

- **Query stays an unported seam**, but every 5a function has a SpeedySpec page with its verdict, citing the
  `compat/posts-write` scenarios (73 single site, 4 multisite, all replaying exactly) and WordPress's copied
  post-writing PHPUnit tests (at least 213 in each run). The architecture page documents the write surface
  (`PostWrites`, `PostRow` and `RowValue`, `WriteOutcome`, `PostObject`), the handler keys, `wp_insert_post()`'s
  composed steps (Composed Method), the default callbacks and the nine container ports. The natives, their PHP helpers
  and the port twins are listed in the seam.
- **Differences:** a non-integer `wp_insert_post_parent` answer is cast to int; an update whose filtered `$data` is
  not an array reports an empty `last_error`; a translation exception during `create_initial_post_types()` registers
  no type. The meta statement difference is gone with meta-contracts 0.4.0, so `compat/posts-read` records no break.

## Post deleting, trashing and publishing, native (2026-11-28)

speedyspec-server `057f3991` (the squash merge of PR #145, phase 5b of the posts and meta port) makes 11 more of
`post.php`'s functions native, 74 in all: `wp_delete_post()`, `wp_trash_post()`, `wp_untrash_post()`,
`wp_publish_post()`, `check_and_publish_future_post()`, `stick_post()`, `unstick_post()`, `add_ping()`,
`wp_delete_auto_drafts()` and the default callbacks `_reset_front_page_settings_for_post()` and
`_reset_privacy_policy_page_for_post()`. 5b changed no crate version, so speedyspec-platform stays at `f9af57c4`, and
the runner needs no new wiring: it builds and its tests pass at the new pin, `runner/tests/copies.rs` included.

- **Query stays an unported seam**, but every 5b function has a SpeedySpec page with its verdict, citing the
  `compat/posts-write` scenarios (73 single site, 4 multisite, all replaying exactly, none filtered now) and the copied
  `wpDeletePost.php`, `wpTrashPost.php`, `wpUntrashPost.php`, `wpPublishPost.php` and `post.php` sticky tests (at least
  213 in each run). The 11 natives and the `SpeedySpec\WpPosts\Revisions` twin have pages and are listed in the seam.
  The architecture page documents `PostWritesApi` implementing the whole `PostWrites` contract, `PostArg` and
  `PostReturn`, the 11 new messages, the 5b use cases (Transaction Script), the eight default callbacks, the Revisions
  port, the meta tables `wp_delete_post()` resolves, and `PhpValueOptions` (Decorator), with a `dyn PostWrites` example.
- **Differences:** with an object argument, `wp_trash_post()` writes the trash meta for its `ID`, where WordPress's
  `add_metadata()` refuses a non-numeric id and writes none, and with `EMPTY_TRASH_DAYS` 0 it deletes the object's own
  post, where WordPress casts the object to 1 and deletes post 1; an argument that isn't an int (`'6'`, `6.0`, `null`,
  `''`, `false`) reaches `wp_trash_post()`'s actions normalised (found by the guide, not recorded in the server, no
  test); `_reset_front_page_settings_for_post()` with no post raises no warnings.
- **Re-pin:** 191 citations moved with unchanged text and were re-pointed; 48 whose text changed were re-read and
  re-hashed against a clean export of `057f3991`.

## The text, content and transport ports in the runtime (2026-11-28)

speedyspec-server `5160bd66` (the squash merge of PR #146, after phase 5b's #145) makes every runtime worker declare
the 12 port areas that were built but not booted: UTF-8, `WP_Token_Map`, i18n, kses, the formatting text functions,
shortcodes, theme.json and rewrite, and the operation API with its Abilities, REST and XML-RPC transports. WordPress
never runs in the runtime, so each area is the only declaration of its names. The runner boots them as the worker does
(`runner/src/ports.rs`, a copy of the runtime's private file, checked by `runner/tests/copies.rs`); `areas_check`
now reads an inline `areas.extend(ports::f(…))` whose function returns its `vec![…]`, unit-struct areas, and list
entries bound to `Rc::new(…)`.

- **Runtime inventory:** 1,830 symbols (932 before). In `conversion.json`, 730 symbols are in the runtime and 5 are
  ported but not reachable from PHP (protected members of `WP_Token_Map`, `WP_Translation_File_PHP` and
  `WP_Translations`, and `DOING_CRON`).
- **The seams stay unported** (`ported: false`), like Query, but their pages now say what every worker declares:
  i18n, text, shortcode, theme, route, html (kses's syntax pieces), operation, ability, rest-api and xmlrpc. The 12
  members the native classes add (`WP_Rewrite`, `WP_Theme_JSON`, `WP_Ability`, `WP_REST_Server`) are listed in their
  seams.
- **Phase 5b is documented above;** this pin adds no post functions. The query pages that named the runtime's
  `database.rs` lines are re-pointed.
- **Citations:** 202 moved with unchanged text and were re-pointed; the rest were re-read against the new code and
  re-hashed, and the "not linked yet" claims they backed were rewritten.
- **A gap the wiring shows:** the i18n port's uncommon paths still call WordPress's `get_translations_for_domain()`,
  which no port declares, so `__()` with nothing loaded for a domain fails in a worker that doesn't supply it.

## The meta and date queries, native (2026-11-29)

speedyspec-server `573cbb13` brings in #148 (phase 1 of the WP_Query port: `WP_Meta_Query`, `WP_Date_Query` and
`get_meta_sql()` native), #147 (a faster `get_post_types()` and `get_post_stati()`), #149 (the `get_meta_sql()` replay
moved to `speedyspec-wp-query-php`, breaking a dev-dependency cycle) and #150 (the options compare-and-swap without
`MD5()`). The guide pins speedyspec-platform at `50e3b0d6`, with speedyspec-wp-query-contracts 0.1.0. The runner boots
`QueryArea` with the database areas and runs its container ports, as the worker does.

- **Query stays an unported seam**, but `WP_Meta_Query` and `WP_Date_Query` and each of their 28 methods have a
  SpeedySpec page with its verdict, citing the `compat/meta-query` (375 steps single site, 10 multisite) and
  `compat/date-query` (745 and 84) replays through the natives and WordPress's copied `Tests_Meta_Query`,
  `Tests_Query_MetaQuery`, `Tests_Query_DateQuery` and `Tests_Query_Date` (159 tests). The 26 natives, the 7 PHP helpers
  and #147's two list helpers are listed in the seam. The architecture page documents the contracts (the two states,
  `ClauseSql`, `MetaQueries` and `DateQueries`, the five ports, `QueryError`, the keys and the conformance suites), the
  rules (`MetaQueryApi`, `DateQueryApi`, `WpdbMetaTables`, `wp_timezone_string`, the `*_with`/`MetaQueryThis`/
  `DateQueryThis` override seam) and the PHP area, with the patterns as built (Query Object, Composite, Interpreter,
  Template Method, Adapter, Facade, Data Mapper, Decorator, Proxy, Observer).
- **Meta:** `get_meta_sql()` is native (WordPress's own statement over the native class), so all 24 of `meta.php`'s
  functions are SpeedySpec's, and `WP_Meta_Query` is a `rust` dependency. Two of its examples run on both sides.
- **Differences:** every documented break in `compat/meta-query/breaks.json` and `compat/date-query/breaks.json` is a
  recorded difference: no engine warnings, array keys must be UTF-8, `ArrayAccess` answers, three by-reference cases of
  `WP_Meta_Query`, the date query WordPress never finishes, and a `Stringable` date's `__toString()` calls.
- **Options:** the compare-and-swap compares the stored bytes (`CAST(… AS BINARY) = X'…'`) and refuses with
  `OptionsError::Db`, never 0 rows; the pages that said MySQL 8.4 was needed for `MD5()` no longer do.
- **Not yet in a seam:** empty again. The 478 runtime symbols #146's port areas declared are listed in the seams that
  own their crates (i18n, text, shortcode, theme, route, operation, ability, rest-api, xmlrpc).
- **Examples:** the query seam is unported, so its examples run on WordPress only; `get_meta_sql()`'s new examples run
  on both sides (the runtime side sets the table prefix, as `wp-settings.php` would).
- **Re-pin:** 84 citations moved with unchanged text and were re-pointed; the 19 whose text changed were re-read and
  re-cited, or rewritten where the claim changed (`get_meta_sql()` in the meta seam), against clean exports of both pins.

## The taxonomy registry, native (2026-11-29)

speedyspec-server `bd5d107c` brings in #156 (phase 1 of the taxonomy port: `WP_Taxonomy` and taxonomy.php's twelve
registry functions native), #157 (the wpdb statement filter kept away from `all` callbacks), #158 (a retired server
generation stops reading the shared QUIC socket), #155 (`cargo fmt`) and the #151 release. The guide pins speedyspec-platform at `d0ae09c8`, the release with
speedyspec-wp-taxonomy-contracts 0.1.0. The runner boots `TaxonomyArea` last among the database areas and runs its
container ports, as the worker does.

- **Taxonomy stays an unported seam**, but `WP_Taxonomy`, its nine methods and the twelve functions have SpeedySpec
  pages with verdicts, citing the `compat/taxonomy-registry` replay through the natives (246 steps single site, 7
  multisite), the Rust rules' replay of the same recording, and WordPress's copied `Tests_Taxonomy`, `Tests_WP_Taxonomy`,
  `Tests_Taxonomy_GetObjectTaxonomies` and `Tests_Taxonomy_IsTaxonomyViewable` (77 tests). Their WordPress pages cite
  the recorded scenarios. The 20 natives, the 25 PHP helpers and the ten port twins are listed in the seam and have
  pages. The architecture page documents the contracts, the rules, `TaxonomyReader`, `TaxonomyRegistry` and the PHP
  area, with the patterns as built (Registry, Strategy, Facade, Adapter, Proxy, Data Mapper, Observer).
- **Differences:** the one documented break, a `taxonomy_labels_{$taxonomy}` callback for some non-ASCII names not
  running (steps 4 and 5 of `names`), is a recorded difference of `register_taxonomy()`, `get_taxonomy_labels()` and
  `WP_Taxonomy`.
- **Not yet in a seam:** empty.
- **Examples:** the taxonomy seam is unported, so its examples, `register_taxonomy()`, `get_taxonomies()` and
  `get_object_taxonomies()` among them, run on WordPress only.
- **Re-pin:** 40 citations moved with unchanged text and were re-pointed; the 21 whose text changed (the runtime's
  manifest and database areas gaining taxonomy, the release's version bumps, and `cargo fmt`'s rewrapping) were re-read
  and re-cited, and the query contracts' version claim now says the server uses 0.1.0 while 0.1.1 adds the parse state.

## WP_Query's parse side, native (2026-11-29)

speedyspec-server `c63a7b41` brings in #160 (phase 2 of the WP_Query port: `parse_query()` and everything it calls,
`get()`, `set()` and `get_queried_object()` in Rust, behind natives), #161 and the #154 and #159 releases. The guide
pins speedyspec-platform at `a9e222c7`, the release with speedyspec-wp-query-contracts 0.2.0. The worker's boot did not
change, so the runner only takes the new contracts version.

- **`WP_Query` is still WordPress's:** no worker declares the class until phase 4, so its methods keep their WordPress
  verdicts. The 18 `SpeedySpec\WpQuery\Native\query_*` natives, the 28 `SpeedySpec\WpQuery\Php\query_*` helpers and the
  `TaxQuery`, `Terms` and `Users` twins (3 interfaces, 14 methods) are listed in the query seam and have pages, citing
  the `compat/query-parse` replay through the natives (1,488 steps) and `compat/query-parse-rest` (20).
- **Unrunnable natives:** the natives need a `WP_Query` no worker declares, so the query seam lists all 18 as
  `unrunnable`. `DocumentedSeamCovered` now accepts a runtime function the seam lists there, and asks it for a
  SpeedySpec page.
- **Differences:** `compat/query-parse/breaks.json`'s three (non-UTF-8 array keys, no engine warnings, `ArrayAccess`
  query vars) are on the natives' architecture section and the seam page.
- **Architecture:** a "WP_Query's parse side" section documents the contracts (`QueryState`, `QueryFlags`,
  `QueryParser`, the ports, the keys, `query_parser_suite`), the rules, the natives, the adapters and twins, and the
  patterns as built (Strategy with `QueryThis` as the override seam, Composed Method, Parameter Object, Null Object,
  Adapter, Facade, Data Mapper, Decorator, Proxy, Observer).
- **Not yet in a seam:** empty.
- **Re-pin:** 74 citations moved with unchanged text and were re-pointed; the 42 whose text changed were re-read and
  re-cited, and the claims that changed (the contracts version, `speedyspec-wp-query`'s two utility dependencies, and
  `QueryArea::ports` now adding twins) were rewritten.

## The admin API's foundation (2026-11-30)

speedyspec-server `d95d5d13` brings in #169 (phase 1 of the admin API: `ss-admin-api/v1` in the PHP runtime), #162 and
#165 (pinned build downloads), #163 (the cron fixture reads the clock once per scenario), #164 (`cargo fmt --check` in
CI) and the #166 release. The guide pins speedyspec-platform at `4fcf4092`, the release with
speedyspec-admin-contracts 0.1.0 and speedyspec-php-stubs 0.1.0 (and #41, speedyspec-wp-query-contracts 0.2.1, which the
server doesn't use yet). The runner builds `AdminArea` and passes its route registry and the app role to
`transport_areas()`, as the worker does (`runner/src/ports.rs` copied again).

- **Admin stays an unported seam**, but `plugin.php`'s 19 menu functions (`add_menu_page()` to
  `get_plugin_page_hookname()`) are native in every worker and have SpeedySpec pages. All 19 work with differences:
  they are declared in every app, front end included; each takes one variadic parameter; and a worker never runs
  `wp-admin/menu.php`, so `$menu`, `$submenu` and `$admin_page_hooks` hold only what plugins add (a page under a core
  menu gets `admin_page_<slug>`). Their evidence is `speedyspec-admin-php`'s PHP cases (26), its release and stub
  tests, and the runtime's `admin_api` tests (6); no compat area records them.
- **SpeedySpec's own admin functions:** the detached admin's seven page functions (`register_admin_page()` to
  `register_admin_help_sidebar()`), which WordPress 7.2-RC2 doesn't have, are listed in the admin seam and have
  pages (new in SpeedySpec).
- **Architecture:** a new admin architecture page documents the contracts, the registries, the menu builder and router,
  the PHP area, the REST adapter (native routes, the capability check, operation-route binding, `backend`, the
  `admin-api` role and the hidden namespace), the wiring, and the patterns as built (Ports and Adapters, Registry,
  Composite, Adapter, Strategy). It also lists what is not done: no route serves a screen or reads the menu, so
  `admin_menu` never fires; `wp_admin_redirect_target()` is not ported; a `data_callback` gets an array, not a
  `WP_REST_Request`; the operation-route path waits for the settings routes; `GET /wp-json/ss-admin-api/v1` answers
  `rest_no_route`. `speedyspec-admin-parity`'s inventory holds 88 reference routes, all pending. The REST architecture
  page gains native routes, binding preparers and hidden namespaces.
- **Runtime inventory:** 2,082 symbols (2,056 before): the 26 functions `AdminArea` declares. In `conversion.json`, 802
  symbols are in the runtime (783 before).
- **Not yet in a seam:** empty.
- **Examples:** the admin seam is unported, so its examples run on WordPress only, and the seven SpeedySpec functions
  have none.
- **Re-pin:** 29 citations moved with unchanged text and were re-pointed; the 12 whose text changed (`transport_areas()`
  and the worker's boot gaining the admin area, `RestServer`'s serve order gaining native routes, and the query
  contracts at 0.2.1) were re-read and re-cited, and the query contracts' version claims now say the server uses 0.2.0
  while 0.2.1 adds the run side. #164 only added the CI check, so it moved no citation.

## WP_Query's run side, native (2026-11-30)

speedyspec-server `f8a98355` brings in #168 (phase 3 of the WP_Query port: `get_posts()`, `query()`,
`set_found_posts()`, `generate_cache_key()` and the deprecated lazy-load methods in Rust, behind natives), with #162 to
#166 and #169 (whose guide work is #35). The guide pins speedyspec-platform at `4fcf4092`, the release with
speedyspec-wp-query-contracts 0.2.1. The runner takes the new contracts version.

- **`WP_Query` is still WordPress's:** no worker declares the class until phase 4. The 6 run natives, the 16 new
  `SpeedySpec\WpQuery\Php\query_*` helpers and the `Comments` twin are listed in the query seam and have pages, citing
  the `compat/query-run` replay through the natives (338 scenarios, 875 steps). The natives are `unrunnable`, as phase
  2's are.
- **Differences:** `compat/query-run/breaks.json`'s four (no engine warnings, the options statements' text,
  `ArrayAccess` posts, a null cache key) are on the run side's architecture section and the seam page.
- **Architecture:** a "WP_Query's run side" section documents the contracts (`QueryRunner`, `Clauses`, the `Comments`
  and `MenuItems` ports, the four ports `get_posts()` adds, the provided methods, the keys, `query_runner_suite`), the
  rules, the natives and decision 4's boundaries, the adapters and the twin, and the patterns as built (Composed
  Method, Strategy as the override seam, Parameter Object, Table Data Gateway, Gateway, Data Mapper, Null Object,
  Adapter, Decorator, Facade, Observer).
- **Not yet in a seam:** empty.
- **Re-pin:** citations that moved with unchanged text were re-pointed; those whose text changed were re-read and
  re-cited, and the claims that changed (the contracts version, `speedyspec-wp-query`'s contract dependencies, the
  twins reached by the run natives) were rewritten.

## Vault and OpenBao for the Secrets API (2026-12-01)

speedyspec-server `44a466ae` (PR #180, phase 3 of the Secrets API) adds `speedyspec-secrets-vault`: a KV v2
storage (`SPEEDYSPEC_SECRETS_STORAGE=vault`) and a Transit keyring (`SPEEDYSPEC_SECRETS_KEYRING=vault-transit`),
configured from `SPEEDYSPEC_SECRETS_VAULT_*` variables with the standard `VAULT_*` ones as fallbacks. It adds no PHP
symbols. The runner's copy of `secrets.rs` follows the runtime's, and the runner links the new crate. The secrets
architecture page gains the Vault variables, a "Vault and OpenBao" section (the KV layout and check-and-set, the
Transit keyring and its ids, lazy login, no redirects) and operator setup (a derived Transit key, an `update`-only
policy, rotation); the seam page no longer says Vault refuses the boot.

## The Secrets API (2026-12-01)

speedyspec-server `89d642d5` (the head of PR #178, phase 2 of the Secrets API) adds SpeedySpec's Secrets API, which
follows the [proposal for WordPress 7.2](https://make.wordpress.org/core/2026/08/25/proposal-a-secrets-api-for-wordpress-7-2/)
([Trac #66187](https://core.trac.wordpress.org/ticket/66187)) under SpeedySpec's names. The guide pins
speedyspec-platform at `2af4005a`, with speedyspec-secrets-contracts 0.1.0 and speedyspec-wp-options-contracts 0.2.0
(network options). The runner boots `SecretsArea` as the worker does (`runner/src/secrets.rs`, a copy of the runtime's
private file, checked by `runner/tests/copies.rs`), and `areas_check` now reads an area pushed as a struct's field
(`secrets.area.with_log(…)`).

- **A new SpeedySpec-only seam, `secrets`:** the nine functions in `SpeedySpec\Secrets` (`set_secret()`,
  `get_secret()`, `delete_secret()`, `import_option()`, the three network variants, `rotate_master_key()` and
  `retire_previous_secrets()`), `Secret`, `SecretVersion` and the `SecretStorage` and `Keyring` twins, each with a
  page citing speedyspec-server's tests. The seam page documents the `speedyspec_secret_changed` action, the
  `speedyspec_manage_secrets` and `speedyspec_manage_network_secrets` capabilities and the `WP_Error` codes (the
  guide has no symbol kind for a runtime hook or a capability). The architecture page covers the ports, envelope
  encryption, the master key's source order, the environment variables, the options storage, operating notes
  (shared keys for replicas, rotation, PHP keyrings, `alloptions`) and the patterns.
- **Examples:** five, on the runtime only. The runner has no master key and declares neither `current_user_can()` nor
  `WP_Error`, so the examples show the argument checks, the sensitive parameter, `SecretVersion` and `Secret`'s shape,
  and the seam lists all nine functions as `unrunnable`.
- **Runtime inventory:** 2,137 symbols (2,106 before): the 31 the Secrets area declares. Not yet in a seam: empty.
- **Re-pin:** the server pin is PR #178's head, to be moved to its merge commit once it is merged.

## WP_Query and query.php, native (2026-12-01)

speedyspec-server `84aa5817` brings in #179 (phase 4 of the WP_Query port: every worker with a database declares
`WP_Query`, query.php's 62 functions and post.php's `get_posts()` family, over natives), with #178 (whose guide work is
#37). The guide pins speedyspec-platform at `93f99ae0`, the release with speedyspec-wp-query-contracts 0.2.2. The runner
takes the new contracts version and binds the native `PostQuery` at posts-php's key, as the worker does.

- **Ported files:** seams gain `ported_files` (above), with `PortedFileInSeam` and `PortedFileCovered`. The query seam
  lists `class-wp-query.php`, `query.php`, `class-wp-meta-query.php` and `class-wp-date-query.php`, and stays unported
  until the comments, `WP` and the bookmark functions are native. Examples of those files' symbols may run on the
  runtime: `class--WP_Query--have_posts/loop-and-rewind` and `is_page/given-a-query` run on both sides.
- **Pages:** `WP_Query` (the class and its 70 methods), query.php's 62 functions, the `get_posts()` family, the 54 hooks
  and 6 globals of the ported files, the 94 new natives and the 18 new helpers under `SpeedySpec\WpQuery\Php\` have
  SpeedySpec pages, citing `compat/query-loop` (185 scenarios, 433 steps) and `compat/query-functions` (383 scenarios,
  1,728 steps). Phases 2 and 3's natives leave `unrunnable`, since a worker now declares `WP_Query`.
- **Differences:** the by-reference hook callbacks, the engine warnings of the loop and the functions, and the narrowed
  `ArrayAccess` parse body; `query-run`'s options statements and `ArrayAccess` posts breaks, and `query-parse`'s
  `ArrayAccess` query vars, are gone.
- **Architecture:** a phase-4 section documents the contracts, the rules, the natives and the declared class, the
  adapters and the Composition Root, the evidence, the benchmark, and the patterns as built.
- **Conversion:** Reflection lists no private method, so a private method whose facade body calls a native, on a class
  the runtime registers, is counted as in the runtime (`WP_Query::set_found_posts()` and `init_query_flags()`); one
  whose facade body is PHP stays `ported`.
- **Not yet in a seam:** empty.
- **Re-pin:** citations that moved with unchanged text were re-pointed; those whose text changed were re-read and
  re-cited.

## Roles and map_meta_cap, native (2026-12-02)

speedyspec-server `5aceed26` brings in #182 (phase 1 of the users port: `WP_Roles`, `WP_Role` and capabilities.php's
twelve roles, capability mapping and super-admin functions in Rust, behind natives), with #180 and #181. The guide pins
speedyspec-platform at `9efe9ce6`, the release with speedyspec-wp-users-contracts 0.1.0. The runner boots `UsersArea`
after `TaxonomyArea` with the database areas, and adds its port twins, as the worker does.

- **Ported symbols:** seams gain `ported_symbols`, the functions and classes of an unported seam that are native although
  their file is not wholly native (capabilities.php keeps `user_can()`, `current_user_can()` and `author_can()` in PHP).
  `PortedSymbolInSeam` checks each is a member of the seam, and `PortedSymbolCovered` asks each for a WordPress page and
  a SpeedySpec page. An example of a listed function, or of a method of a listed class, may run on the runtime, and the
  SpeedySpec seam page lists them. A ported seam lists none, and methods come with their class.
- **Identity stays an unported seam**, but the twelve functions, `WP_Roles` and `WP_Role` (and their 19 methods) are its
  `ported_symbols` and have SpeedySpec pages with verdicts, citing the `compat/users-capabilities` replay through the
  natives (26 scenarios and 1,955 steps on a single site, 18 and 1,296 on multisite), the Rust rules' replay and
  WordPress's copied `Tests_User_Capabilities`, `Tests_User_MapMetaCap`, `Tests_User_MapMetaCapDisallowUnfilteredHtml`
  and `Tests_User_wpRoles`. Their WordPress pages cite the recorded scenarios. All work as WordPress: the two entries in
  `compat/users-capabilities/breaks.json` are WordPress tests that are not run, not behaviour. The 29 natives, the 32 PHP
  helpers and the 13 port twins are listed in the seam and have pages.
- **Architecture:** a new identity architecture page documents the contracts, the rules, the PHP area and the patterns as
  built (Repository, Data Mapper, Strategy, Specification, Composed Method, Command, Facade, Adapter, Proxy, Decorator,
  Observer), and that `$wp_roles` is made on first use, not when a request starts.
- **Examples:** `add_role()`, `map_meta_cap()` and `get_super_admins()` gain one each that runs on both sides.
- **Not yet in a seam:** empty.


## The admin API's shell (2026-12-03)

The shell is speedyspec-server `a463543c` (`main` after SpeedySpec/speedyspec-server#205 and
SpeedySpec/speedyspec-server#208, which restored the shell's dependencies a stale release PR had dropped). The guide
pins speedyspec-server at `9d15a1a0`, the squash merge of phase 9 (SpeedySpec/speedyspec-server#215), which contains it, and speedyspec-platform at `0d648b6d` (`main`
after phase 9's contracts release: admin-contracts with the screen, scripts and sites contracts, and users-contracts
with the admin shell's sign-in, session, nonce and `UserProfiles` ports beside the users port's `Users` read surface).
Re-pinning re-pointed the server citations whose text moved unchanged, including the 176 phase 9's section below
waited on, and re-read the ones whose text changed. The runner's copies (`ports.rs`, `database.rs`, `secrets.rs`,
`scheduling.rs` and the new `admin_operations.rs`) match the pin, and its runtime side boots the admin area as the worker
does (CORS and hosting from the environment, the shell's ports behind `IdentityProxy`, the gate, the session tokens
area, the connected installations routes and phase 9's extension routes).

- **The admin seam:** `wp_admin_redirect_target()` and `WP_Admin_Page_Redirect` have pages (new in SpeedySpec), and the
  area's 16 private hook callbacks are listed in the seam; the rest-api seam lists the two CORS natives. `reflect` lists
  them in `inventory-runtime.json` (2,970 symbols).
- **Architecture:** the admin architecture page documents the shell's routes (`router`, `session`, `notices`,
  `screen-assets`, `screen-preferences`, `screens/{page}`, `translations`, `sites`), JWT sessions over
  `Authorization: Bearer` with the same-site carrier cookie, plugin screens (`GET` and `POST`, `options.php`,
  `admin-post.php`), plugin and theme translations, hosting anywhere (`SPEEDYSPEC_ADMIN_ORIGINS`, `X-SS-Admin-Base`,
  CORS, preflights before PHP, the endpoints that stay on the site), the gate and the public probes (`/healthz`,
  `/readyz`, `/versionz` and `speedyspec_versionz`), the admin API app's release manifest and fronting it
  (speedyspec-server by default; the sample Nginx and Apache configs and why they block `gate/changes`), and which areas
  are contracts only and answer `unavailable` or 501 (sign-in, nonces, the admin user, the screen, scripts, a user's
  sites).
- **New contract seams:** `screen`, `scripts` and `sites`, which the platform crates' READMEs link to, hold only their
  contracts crates; the identity architecture page gains the users contracts' `Authentication`, `SessionTokens`,
  `SessionChanges`, `Nonces` and `UserProfiles` (the display name comes from the users port's `Users`).
- **Phase 1's pages:** the menu functions lose their "no core menu" difference (`wp-admin/menu.php`'s items are ported,
  so hook names and positions are WordPress's), `register_admin_page()` keeps its screen callbacks and any component
  string, and a `data_callback` gets a `WP_REST_Request`.
- **Not yet in a seam:** empty.

## The extension routes (admin API phase 9, 2026-12-06)

speedyspec-server `9d15a1a0` (the squash merge of SpeedySpec/speedyspec-server#215; its tree is the same as the
branch head `939b92a5` the guide pinned before it landed) serves the admin API's plugin, theme, package, file editor
and filesystem credentials routes. The six contracts crates it adds at 0.1.0 (plugins, themes, filesystem, upgrader,
updates and extension directory) were released in speedyspec-platform `62cd1b3c`, which the platform pin `0d648b6d`
contains.

- **Admin stays an unported seam.** The 28 routes are Rust over contracts; the seam lists `speedyspec-admin-extensions`
  and the five internal PHP functions phase 9 declares (`_wp_admin_answer_guard_echo`, `_wp_admin_answer_guard_serve`,
  `_ss_admin_core_page_data_callback`, `_ss_admin_guard_after_switch_theme`, `_ss_admin_end_after_switch_theme_guard`),
  each with a page and on the `unrunnable:` list, since WordPress has none of them. Without a runner,
  `generated/inventory-runtime.json` and `generated/speedyspec-history.json` gain these five entries by hand, in the form
  `reflect` writes (`name(mixed ...$args): mixed`, `since: unreleased`).
- **Architecture:** the admin architecture page gains "The extension routes": the crates and wiring, the check order and
  what an unbound area answers, a table per family (route, what it does, arguments, permission, area, hooks), the
  filesystem credentials (the `credentials` body field, the form, redaction), the answer builders
  (`wp_admin_plugin_answer_builders`, `wp_admin_theme_answer_builders`) with a named `guide_` callback example, uploads
  (multipart, REST only), the guards around extension code, the page data of `themes.php` and `theme-install.php` with
  the amended R12 mechanism (`wp_admin_core_page_data_callback`), which classic hooks still fire, what works today and
  the patterns. The admin seam page points to it.
- **Contracts:** the plugins seam (with a new seam page), the theme seam and the app-upgrader seam list their contracts
  crate and document its ports, the hooks each method must fire, the value objects and keys, and what the routes answer
  while nothing is bound. Three new contracts-only seams, `filesystem`, `updates` and `extension-directory`, have no
  symbols.
- **No symbol pages for the Rust ports.** The guide's symbol kinds are PHP only, so the ports are documented on the
  seam and architecture pages.
- **Validation at this pin:** run with `--offline`, as for phase 8. Every citation phase 9 adds holds (95 source, 171
  test). The pin also takes in phase 2 (the shell), so the 176 citations it moved, which fail before this change too,
  wait for phase 2's guide work, which re-points them at this pin.

## Live transports (admin API phase 4, 2026-12-07)

The guide pins speedyspec-server at `8233f019`, the squash merge of SpeedySpec/speedyspec-server#218 (the admin API's
live transports), and speedyspec-platform at `732ad1c6`, the release of `speedyspec-runtime-contract` 0.7.0 and
`speedyspec-live-contracts` 0.1.0 (with admin-contracts 0.3.0 and rest-contracts 0.4.0). The server pin also takes in
the live mounts (#212) and users phase 6 (#214, #216, #217: the keys and nonces, native), whose own pages are the
users lane's to write.

- **Architecture:** the admin architecture page gains "Live transports": what a live session is (one WebSocket over
  HTTP/1.1 or HTTP/2 extended CONNECT, or one WebTransport session over HTTP/3, carrying JSON-RPC 2.0 to the same
  `ss-admin-api/v1` routes at `{rest root}/ss-admin-api/v1/live`), the server relaying each frame to PHP over FastCGI,
  `features` naming `live`, REST as the fallback, the crates and their patterns; then the protocol (method names,
  `params`, batches and notifications, the error codes, the limits and close codes, the handshake, the credentials
  and the per-call check), a named `guide_` `rest_pre_dispatch` example that reads `x_ss_live` (shown on the page,
  not run: the runner cannot open a live session), and the latency table from `speedyspec-admin-live-e2e`'s
  `latency.rs`. The site renders only symbol pages and each seam's `_seam`, `_porting` and `_architecture` pages, so
  the protocol is a section of the architecture page, not a page of its own. "The release manifest and fronting the
  app" gains `php.live`, `requires.server` and the server's `[live]` table; the install guide's server page gains
  `[live]`. The admin seam page and `seam.yaml` name the live crates.
- **Re-pin:** of the 249 citations the pin moved, 227 kept their text and were re-pointed (10 of them single lines),
  and 22 changed and were re-read. The 22: `ports.rs`'s `transport_areas` (now handing the REST service to the live dispatch), `worker.rs`'s
  admin wiring, `database.rs`'s `boot_database` (a log for the users area), the shell's router header (`features`),
  `speedyspec-wp-users`'s crate header and its PHP twins of `Constants`, `Sites` and `RequestValues` (each gained a
  method for phase 6), and the Secrets API's `bind_defaults` and `swap`. Their claims still hold, except the users
  crate's dependencies (it now depends on the secrets contracts and the hash crates) and the three twins' method
  lists, which were brought up to date.
- **Runner:** `ports.rs`, `secrets.rs` and `database.rs` are copied again; `live.rs` and `members_secrets.rs`, which the
  copied `ports.rs` now names, are new copies under the same five-line header, each with its check in
  `tests/copies.rs`. The runtime side registers the live routes and hands `transport_areas` the REST service slot as
  the worker does, and passes the users area and the Secrets API a log (stderr). `Cargo.toml` copies the server's
  workspace dependencies again and adds `speedyspec-transport-live`, `speedyspec-live-contracts`, `speedyspec-rest`,
  `speedyspec-rest-contracts` and `speedyspec-admin-members-contracts`. `bun run runner:test` passes.
- **Validation at this pin:** `bun run guide validate --offline` passes with no failures; the new sections add 42
  source and 51 test citations. `crates`, `coverage` and `evidence` were run again (`compat.json` lists
  `speedyspec-live-contracts` and `speedyspec-wp-privacy-contracts` among the platform's crates). `conversion` was not:
  it needs the PHP extractor's Composer dependencies, which this checkout does not have. Nor were `reflect` and
  `runtime-history`: the live routes add no PHP symbol, and phase 6's new PHP port twins (the keys, nonces and
  referer checks) are for the users lane to reflect and document.

## The people routes (admin API phase 8, 2026-12-06)

speedyspec-server's `feat/admin-people` branch (SpeedySpec/speedyspec-server#213) serves the admin API's users and
personal data request routes. It was written against `2ec697f9`, that branch after merging `main` up to `8233f019`
(live transports), and is now squash-merged as `9b6c9162`; the guide pins speedyspec-server at `5031f96b`, server main
after #213, #228 (live transports' phase 4 rulings) and #227 (the settings routes below). speedyspec-platform is pinned at
`2ec1037c`, which contains `732ad1c6`, the release of the people contracts (SpeedySpec/speedyspec-platform#75): the admin
contracts' write-side ports (admin-contracts 0.3.0), the users contracts' people ports (users-contracts 0.6.0), the sites
contracts' membership, signups and language packs (sites-contracts 0.2.0), and speedyspec-wp-privacy-contracts 0.1.0.

- **Admin stays an unported seam.** The 19 routes are Rust over contracts; the seam lists `speedyspec-admin-users` and
  `speedyspec-admin-privacy`, and the five internal PHP functions phase 8 declares (`_ss_admin_privacy_export_page`,
  `_ss_admin_privacy_erasure_page`, `_ss_admin_privacy_default_first_exporters`, `_ss_admin_privacy_default_exporters`,
  `_ss_admin_privacy_default_erasers`: core's exporters, erasers and page steps under SpeedySpec names), each with a
  page and on the `unrunnable:` list, since WordPress has none of them. Without a runner, `generated/inventory-runtime.json`
  and `generated/speedyspec-history.json` gain these five entries by hand, in the form `reflect` writes for the admin's
  other natives (`name(mixed ...$args): mixed`, `since: unreleased`); a `reflect` at a released pin replaces them.
- **Architecture:** the admin architecture page gains "The people routes": the crates, `WriteScope`, `BulkActions` and
  `PrivacyStep`, the area contracts the routes read (the sites ports in full), the check order with its two exceptions
  (a `check_user_edit()` route answers 501 `users` before the `edit_user` 403; Retry without a `type` answers 501
  `posts` after only the sign-in check), a table per area (method and path, what it does, permission, the area an
  unbound port names, the hooks), and which classic hooks still fire from the JavaScript admin, with the privacy
  callbacks' SpeedySpec names. The seam page points to it. The identity architecture page gains the users contracts'
  people ports (`UserSessions`, `ApplicationPasswords`, `PasswordReset`, `RoleWrites`).
- **No symbol pages for the Rust ports.** The guide's symbol kinds are PHP only, and the people, sites and privacy
  ports have no PHP twin at this pin, so they are documented in the architecture pages.
- **A new seam, `privacy`:** contracts only (`speedyspec-wp-privacy-contracts`: `UserRequests`, `PersonalDataPages`,
  `RequestType`, `PortError`), with no symbols.
- **Validation at this pin:** `bun run guide validate --offline` passes with no failures. Phase 8's merge of `main` moved
  lines that 88 citations named: 52 whose text only moved are re-pointed, and 36 whose text changed were re-read and
  re-hashed. The pages now say the people, sites and privacy contracts are released, `chunk_password()` keeps its groups
  `Redacted`, and Retry without a `type` runs the check that needs no type (either screen allowed) before it answers 501
  `posts`. The five hand-added `_ss_admin_privacy_*` entries stay in `generated/` until a `reflect` at a released pin
  replaces them.

## The settings routes (admin API phase 3, 2026-12-07)

speedyspec-server `5031f96b` (SpeedySpec/speedyspec-server#227, `feat/admin-settings` squash-merged on main after
#213 and #228) serves the admin API's Settings screens, and speedyspec-platform `2ec1037c` (main after #79, the settings
contracts, and the release PR #80) provides the contracts they read; the server's `Cargo.toml` takes them from the
released crates. Phase 3 was written at `e8b392ca`, the PR head; merging the guide's `main` (phase 8's people routes and
phase 4's live transports) and repinning to the squash merge re-derived every citation of both phases at `5031f96b`.

- **A new contracts-only seam, `settings`** (Settings API), lists `speedyspec-wp-settings-contracts` and documents its
  ports, keys and what is bound. Its implementation crates, `speedyspec-wp-settings` and `speedyspec-wp-settings-php`,
  are listed on the options seam, as their Cargo metadata names it.
- **The admin seam** lists `speedyspec-admin-settings` and `wp_get_allowed_options()` (the detached admin's, which
  WordPress 7.2-RC2 does not have). The ten WordPress settings functions now native (`template.php`'s seven,
  `plugin.php`'s three) and `wp_get_allowed_options()` have SpeedySpec pages. Without a runner,
  `generated/inventory-runtime.json` and `generated/speedyspec-history.json` gain these eleven entries by hand, in the
  form `reflect` writes (`name(mixed ...$args): mixed`, `since: unreleased`).
- **Architecture:** the admin architecture page gains "The settings routes": the crates and wiring, the routes table,
  the check order, the read bodies (`unshown`, `choices`, `legacySections`, `unavailable`, All Settings' rows, privacy),
  the save (`legacy`, `legacyNames`, `changed`) and its answer (`admin_settings_errors`, `notices`), `WritePipeline` and
  its fast path, the `$_POST` bridge (only settings saves fill it), a plugin example with named `guide_` callbacks, and
  what each unbound area answers today. The admin seam page points to it.
- **Contracts on other seams:** `PageChoices` and `PostFormats` (query), `TermChoices` (taxonomy), `SiteIcons` (media),
  `Avatars` (identity), `AvailableTranslations` (i18n) and `MySites::network_name()` (sites), all released with #79 (platform release #80) and unbound in the server.
- **Re-pinning** from phase 4's pins (`8233f019`, `732ad1c6`) to the PR head `e8b392ca` re-pointed the citations whose
  text moved unchanged, phase 3's changes to the worker and the shell among them; both are ancestors of the current pins.
- **The final review's fixes (`2258c08d`) are documented:** the `$_POST` bridge posts `option_page`, `action=update` and
  (with a referer) `_wp_http_referer`, `$_REQUEST` is `array_merge( $_GET, $_POST )`, values are strings, and a `legacy`
  pair named like a field is not posted; the fast path is left for any callback on the options' write hooks
  (`option_write_hooks()`); the allowed options are read once per save; a `wp_die()` in an option write is answered as
  the die (`GuardedOptions`); All Settings' rows that are not valid UTF-8 are not editable (`not_utf8`); the discussion
  avatar-list printer is hooked and removed by name.
- **Merging `main` and repinning to `5031f96b`:** the merge kept both phases (people and settings sections, seam lists,
  the hand-added `generated/` entries of both). The new pin moved 68 citations. 39 kept their text and were re-pointed.
  20 cite `speedyspec-admin-php`'s `FUNCTION_NAMES` (whole, or its internal functions) and its `request_start`, whose
  text at the pin is the text phase 8 cited, so they take phase 8's text at its new lines. 9 (six ranges) changed and were
  re-read: the posts writes in `database.rs`'s `boot_database` (now shared with the privacy routes), `speedyspec-admin`'s
  crate header (it names `text`), the shell's `sites.rs` header, the worker's admin and live wiring, and the live
  resolver. #228's rulings are documented: a live call's `params.site` may be absent, `null` or the hub's installation
  id (`SPEEDYSPEC_INSTALLATION_ID`), `sites` answers `{"sites", "unavailable"}` over live, and the admin API's release
  template declares `php.live` and requires server `>=0.5.0`; the renamed resolver test is cited by its new name.
- **Validation at this pin:** `bun run guide validate --offline` passes with no failures (`generated/validation.json` is
  `[]`).

## Keys and nonces, native (2026-12-08)

speedyspec-server `906e86a9` (SpeedySpec/speedyspec-server#229, the phase's final-review fixes, on main after #217)
is the pin; the pages were written at `4fbb97be` (main after #217, phase 6 of the users port, and #218, #213 and #228, which the guide
already documents) makes pluggable.php's `wp_salt()`, `wp_hash()`, `wp_nonce_tick()`, `wp_create_nonce()`,
`wp_verify_nonce()`, `check_admin_referer()` and `check_ajax_referer()` native. speedyspec-platform stays at `732ad1c6`,
the release of speedyspec-secrets-contracts 0.2.0 (`SecretsStore`) and speedyspec-wp-users-contracts 0.6.0 (the keys
and nonces ports).

- **Identity stays an unported seam.** The seven functions are its `ported_symbols`, claimed from the support seam with
  their six hooks (`salt`, `nonce_life`, `nonce_user_logged_out`, `wp_verify_nonce_failed`, `check_admin_referer`,
  `check_ajax_referer`), their WordPress pages and their examples. Each has a SpeedySpec page with its verdict, citing
  the `compat/users-keys` replay (11 scenarios and 426 steps on a single site, as many on multisite), the rules' and the
  PHP area's tests, WordPress's `Tests_Auth`, `Tests_Functions_wpHash` and `Tests_Pluggable_Signatures`, and the
  runtime's `users_keys_declared` and `users_keys_fail_closed`. The seven natives, `keys.php`'s `stop()` and `user-write.php`'s
  `request_value()` and `constant_value()`, the eleven port twins (`Die`'s PHP interface is `Stops`) and the new `Constants::value()`, `Sites::current_network_id()` and
  `RequestValues::request()` are listed in the seam and have pages.
- **Where the keys come from** (on `wp_salt()`'s page): the constants WordPress accepts, the secret
  `speedyspec.salt.{scheme}_{type}` (network scope on multisite, site scope otherwise), a one-time import of WordPress's
  option row (left alone), then a generated key, sealed through `get_or_create`; fail closed with per-request stand-ins
  (64 characters each half) and `users_keys_unavailable`; replicas share one master key through the environment.
- **Differences:** no option row and no `random_password` (documented breaks), the site option hooks that no longer
  fire for the key options and `wp_prime_site_option_caches()`, and the fail-closed verify.
- **The Secrets API's seam** documents `SecretsStore`, `SECRETS_STORE`, `get_or_create` and `ResolvedSecretsStore`
  (Rust only, no PHP twin, so no symbol).
- **Examples:** `wp_create_nonce()`/`wp_verify_nonce()` under a named `guide_nonce_life` callback, and `wp_hash()` with
  SHA-256; the moved examples print no salt, key or full HMAC.
- **The runner** follows the pin: `speedyspec-wp-privacy-contracts` in its workspace list, `database.rs` and `live.rs`
  copied again, and the People routes (`users_ports`, `privacy_ports`) and the live routes' hub wired as the worker
  wires them.
- **The final review's fixes (#229) are documented:** `Keys::available()` computes the uncached schemes without the
  `salt` filter (`ensure`) and answers true when PHP has rebound `SaltSource`; `SpeedySpec\WpUsers\Native\engine_error()`
  is private to the area (any other call throws `Error`); `request_value()` and `constant_value()` moved to
  `user-write.php`, leaving `keys.php` only `stop()`; the replay's breaks are scoped to `options` and `option_hooks`,
  with `random_password` normalised in the log instead of broken.
- **Merging `main` and repinning to `906e86a9`** (platform `2ec1037c`, from `main`): the admin-lane conflicts took
  `main`'s side, `generated/`'s hand-added entries of both branches were kept, 190 citations whose text only moved were
  re-pointed, and the 9 whose text changed (all in the users crates, from #229) were re-read.

## Connected installations (admin API phase 6A–6C, 2026-12-10)

speedyspec-server `261da045` (main after #211 and #214, members, grants and My Sites at the hub, and #235, the FastCGI
front and a worker pool per connected installation) and speedyspec-platform `2169659c` (main, with
`speedyspec-admin-members-contracts` 0.1.1). Phase 6D (API tokens) is not merged and is not documented: token members
are described only as far as the merged code goes (they register, and admitting one answers 501 area `tokens`).

- **A new operator page, [Connected installations](content/install/connected-installations.mdx)**: the runtime's
  `front` subcommand and its spec, every `SPEEDYSPEC_FRONT_*` setting and `SPEEDYSPEC_INSTALLATIONS_ROOT`, the
  `/usr/speedyspec/{uuid}/wp-content` layout, Nginx and Apache samples pointed at the front's socket with the body
  limit at or below the front's cap, who may connect to the 0600 socket, registering a member, read-only database
  users (the session guard can be lifted by SQL a plugin runs), the Secrets API names (`member.{uuid}.db-password`,
  `member.{uuid}.token`), what the member hop strips (client credentials; `Set-Cookie`/`Set-Cookie2` on the way back)
  and the errors. It said then that speedyspec-server did not run the front yet (R8); phase 6E changed that (below).
- **A new contracts-only seam, `admin-members`** (Connected installations), lists `speedyspec-admin-members-contracts`
  and documents its types, ports, keys and the assertion's claims. Its implementations, `speedyspec-admin-members` and
  `speedyspec-admin-members-sql`, are listed on the admin seam, as their Cargo metadata names it. The front's crates
  (`speedyspec-php-front`, `speedyspec-front-wire`) and `speedyspec-jws` are the runtime's and in no seam, like
  `speedyspec-php-runtime`; the tokens contracts (`speedyspec-wp-tokens-contracts`) wait for 6D.
- **The admin seam** lists the six internal PHP functions phase 6 declares (`_ss_admin_member_determine_current_user`,
  `_ss_admin_member_authentication_errors`, `_ss_admin_member_route_guard`, `_ss_admin_member_request_guard`,
  `_ss_admin_blog_guard`, `_ss_admin_restore_blog`), each with a page and on the `unrunnable:` list. With no database
  for `reflect`, `generated/inventory-runtime.json` and `generated/speedyspec-history.json` gain these six entries by
  hand, in the form `reflect` writes (`name(mixed ...$args): mixed`, `since: unreleased`).
- **Architecture:** the admin architecture page gains "Connected installations": the crates, the members and grants
  routes, the front's routes and its proof, the admit rules, the front (routing, hops, what a client cannot set or see,
  bodies, keys, its errors), a member's worker (read-only enforced twice), `sites` with `adminRoot`, the bench table
  (Criterion with `echo_worker`, one run under load, never a gate) and the patterns. The secrets architecture page
  documents `SPEEDYSPEC_SECRETS_KEY_GENERATE` (`if-missing` or `never`; a member's worker always runs with `never`).
- **The runner** follows the pin: `speedyspec-php` 0.9.1 and the server's `ureq` range in its workspace list, path
  dependencies on `speedyspec-admin-members` and `speedyspec-front-wire`, `Cargo.lock` raised to the server's versions
  of `speedyspec-compat`, `speedyspec-container-php`, `speedyspec-php-ext` and `speedyspec-wp-hooks-php`,
  `ports.rs`, `database.rs` and `secrets.rs` copied again, and `sides.rs` passing the read-only flag and
  `read_only_when()` as the worker does.
- **Re-pinning** from `906e86a9`/`2ec1037c` re-pointed the citations whose text only moved and re-read the 18 whose
  text changed.

## API tokens (admin API phase 6D, 2026-12-10)

speedyspec-server `39e2865a` (main after #258, API tokens, which also brings phase 5's offline journal, #219, not
documented here) and speedyspec-platform `2169659c` (unchanged: it already holds `speedyspec-wp-tokens-contracts` 0.1.2 and
`speedyspec-admin-journal-contracts` 0.1.0).

- **A new contracts-only seam, `tokens`** (`seams/tokens/seam.yaml`, `content/speedyspec/tokens/_seam.mdx`): the
  `speedyspec-wp-tokens-contracts` crate's Cargo metadata names seam `tokens`, so it gets its own seam rather than
  joining `admin-members`. No WordPress files or symbols; no implementation is bound in the server yet.
- **The admin architecture page** gains "API tokens" (the `tokens` routes), "Signing in with a token" (R10), "What a
  token may reach" (the scope check before permissions, the namespace refusal, P53's `_embed` strip, `sites`, R11's
  admin base), "Token members" and "The token gateway" (`TokenGateway` over `RemoteAdminApi`, the `ureq` adapter in
  `speedyspec-admin-members-http`). Admit step 7 and "Not done yet" no longer say token members answer 501.
- **The operator page** gains "Token members" (issue a token on the member, register it on the hub) and the token
  error rows.
- **The Admin seam** lists `speedyspec-admin-members-http`. 6D adds no PHP functions: the bearer callbacks handle
  `sst_` tokens too, so there are no new symbol pages.
- **The runner** follows the pin: `speedyspec-admin-journal-contracts` in its workspace dependencies, and `ports.rs`
  and `database.rs` copied again.

## The offline journal (admin API phase 5, 2026-12-10)

speedyspec-server `d9e21541` (the squash merge of SpeedySpec/speedyspec-server#219) adds the admin API's offline
journal, and the guide's pin `39e2865a` (phase 6D) contains it; its contracts, speedyspec-admin-journal-contracts 0.1.0, are on crates.io, released from speedyspec-platform
SpeedySpec/speedyspec-platform#67, which the platform pin `2ec1037c` contains.

- **Admin stays an unported seam.** The journal is Rust routes over Rust contracts and adds no PHP symbol, so the
  inventory and the symbol pages are unchanged; the seam lists the three new crates (`speedyspec-admin-journal-contracts`,
  `speedyspec-admin-journal`, `speedyspec-admin-journal-sql`).
- **Architecture:** the admin architecture page gains "The offline journal": the four routes, the entry, result and
  diff JSON, the statuses and error codes, the review flag, the replay's steps, clock skew and the as-of clock, the
  field and diff3 merges with loose equality, the `FieldSource` contract with a named-type example, storage and
  retention, the migrate path (`/ss-admin-api/v1/migrate`) and fronting it, the container keys, and the patterns as
  built (Command, Template Method, Unit of Work, Repository and Data Mapper, Strategy, Registry, Memento, Context
  Object, Factory, Chain of Responsibility). The seam page points to it.
- **Re-pinning from `906e86a9`** re-pointed the 112 citations whose text only moved and re-read the 69
  whose text changed. Six sentences changed to match the code: the router's `features` now include `journal`; a
  connected installation's worker (`admin-api-member`) also serves `ss-admin-api/v1` and the journal; the release
  manifest's `switch` and the internal migrate path; purging covers `refused` and stale `applying` rows; and
  `SPEEDYSPEC_SECRETS_KEY_GENERATE=never`. Four renamed tests are cited by their new names. `guide validate --offline`
  passes.

## The admin API's content routes (admin API phase 7, 2026-12-10)

speedyspec-server `dbc837a7` (the squash merge of SpeedySpec/speedyspec-server#261, phase 7's content routes) and
speedyspec-platform `82b730f6` (the release, SpeedySpec/speedyspec-platform#87, of the content contracts from
SpeedySpec/speedyspec-platform#86).

- **Admin stays an unported seam.** It lists the eight new crates (`speedyspec-admin-content`, its fakes in
  `speedyspec-admin-content-testing`, and `speedyspec-admin-posts`, `-media`, `-terms`, `-comments`, `-links` and
  `-dashboard`), as their Cargo metadata names it, and the one internal PHP function phase 7 declares,
  `_wp_admin_upload_prefilters_ran`, with a page and on the `unrunnable:` list (it is hooked only while the media
  upload route runs). With no database for `reflect`, `generated/inventory-runtime.json` and
  `generated/speedyspec-history.json` gain its entry by hand, in the form `reflect` writes.
- **Architecture:** the admin architecture page gains "The content routes": the crates, the check order, one table
  per area (routes, kind, contracts, what answers while the area is unbound), the upload's die bracket, the Dashboard's
  time zones (chrono-tz and ICU4X, with the `GMT` and POSIX US zone rules), the content helpers and the WordPress
  functions they call in PHP, the answer builders with a `guide_acme_post_answer` example, plugin bulk actions with a
  `guide_acme_bulk_handler` example, the list-tables contract, what answers today, the benches table with its five
  footnotes, the patterns and what is not done. The admin seam page gains a short section pointing there.
- **New contracts-only seams:** `list-tables` (`speedyspec-wp-list-tables-contracts`), `comments`
  (`speedyspec-wp-comments-contracts`), `links` (`speedyspec-wp-links-contracts`) and `dashboard`
  (`speedyspec-wp-dashboard-contracts`), each named by its crate's Cargo metadata, with `files: []` and
  `wordpress: []`. The new ports on existing contracts crates are documented on their seams' architecture pages: post
  editing and locks (`PostEditing`, `PostLocks`) on the query seam, `Terms` and `TermWrites` on the taxonomy seam,
  `AttachmentWrites` and `Uploads` on the media seam.
- **The runner** follows the pin: `database.rs` copied again (phase 7 binds `Posts` at `POSTS`), and the new and
  moved contracts versions in its workspace dependencies (`speedyspec-admin-contracts` 0.4.0, posts 0.6.0, media 0.7.0,
  taxonomy 0.3.0, the list tables, comments, links and Dashboard contracts 0.1.0, journal and live 0.1.1). The content
  registration in `worker.rs` is not mirrored, so examples do not reach the content routes. `bun run runner:test`
  passes.
- **Root-relative URLs** (2026-12-10, superseding phase 2's Ruling R5): the admin page's hosting list says the classic
  captures' asset URLs, `ajaxurl` and the router's import map are root-relative on the site's origin with no admin
  base, a refused one or a same-origin one, and stay absolute with a base on another origin or when `site_url()` has no
  origin; `admin_url()` is unchanged (server commit `72a4e328`, in #261).
- **Re-pinning** from `39e2865a`/`2169659c` (main) and `5c15be91`/`fb958b3f` (this branch's first pins) re-pointed 146
  source citations: 106 kept their text and only moved, and the 40 whose text changed were re-read and re-hashed. Three
  sentences changed to match the code: a plugin's bulk handler `WP_Error` is a fatal on the posts, media, comments and
  links lists but its own error on the term lists; `speedyspec-admin-contracts` is 0.4.0; and the list-tables
  contract's named `Extra` parts include the Comments list's. The content-routes tests moved to
  `speedyspec-admin-content-testing` and are cited there. `guide validate --offline` passes.

## Plugin headers and paths, native (2026-12-11)

speedyspec-server `0b6b482f` (branch `feat/wp-plugins-headers`, first slice of the admin plugins port, not merged yet)
makes eight functions native, declared by `speedyspec-wp-plugins-php` over the Rust path rules in
`speedyspec-wp-plugins` and the byte-exact header scan in `speedyspec-wp-file-header`: plugin.php's
`plugin_basename()`, `wp_register_plugin_realpath()`, `plugin_dir_path()`, `register_activation_hook()`,
`register_deactivation_hook()` and `register_uninstall_hook()`, and functions.php's `get_file_data()` and
`_cleanup_header_comment()`. The guide pins the server at that commit because the code is not on `main` yet; re-pin to
the squash merge when the server PR lands (the citations then move, as they did for #217).

- **Seams:** the plugins seam lists the three new crates, the six functions as `ported_symbols`, and the area's own
  symbols (the five `SpeedySpec\WpPlugins\Native\paths_*` natives, `install_paths_global()` and the `PathsGlobal` class
  with its six methods). The support seam lists `get_file_data()` and `_cleanup_header_comment()` as `ported_symbols`,
  so its "natively" count is 18. Both seams stay unported.
- **Pages:** SpeedySpec pages for the eight functions, the six natives and the class. Verdicts: `get_file_data()` works
  with differences (the one break recorded in `compat/plugin-headers/breaks.json`: a `$default_headers` key that is not
  valid UTF-8); `plugin_basename()` and `wp_register_plugin_realpath()` work with differences read from the code
  (non-UTF-8 paths are read lossily; the map is sorted by bytes where `arsort()` compares numeric strings as numbers; a
  non-empty scalar `$wp_plugin_paths` is a generic `Error`), not recorded in the server and not tested; the others work
  as WordPress. They cite the `compat/plugin-headers` replay (113 steps single site, 10 multisite) and WordPress's six
  copied tests (21 tests, single site and multisite).
- **Examples:** the basename, dir path, activation and deactivation hooks, `get_file_data()` and
  `_cleanup_header_comment()` examples now run on both sides. The activation and basename examples define
  `WP_PLUGIN_DIR` and `WPMU_PLUGIN_DIR` when nothing has, since a worker has no plugin setup. `wp_register_plugin_realpath()`
  and `register_uninstall_hook()` stay WordPress-only (they need plugin files on disk and the options table).
- **The runner** boots `PluginsArea` after the taxonomy area, as `database.rs` and `worker.rs` do, takes
  `speedyspec-wp-plugins-php` and adds `regex` to its workspace dependencies: `speedyspec-wp-file-header` inherits it from
  the server's workspace, which `runner:check` (speedyspec crates only) does not compare.
- **Re-pinning** from `dbc837a7` re-pointed 66 citations that only moved and re-read 7 whose text changed
  (`worker.rs`'s port chain, `database.rs`'s `boot_database`), all about the runtime's wiring.

## Plugin reads, native (2026-12-12)

speedyspec-server `ebd545d1` (branch `feat/wp-plugins-reads`, PR #268, second slice of the admin plugins port, based on the
headers slice and not merged yet) makes 18 more functions native in `speedyspec-wp-plugins-php`: the 17 reads of
`wp-admin/includes/plugin.php` (`get_plugin_data()`, `_get_plugin_data_markup_translate()`, `get_plugin_files()`,
`get_plugins()`, `get_mu_plugins()`, `_sort_uname_callback()`, `get_dropins()`, `_get_dropins()`, `is_plugin_active()`,
`is_plugin_inactive()`, `is_plugin_active_for_network()`, `is_network_only_plugin()`, `validate_plugin()`,
`validate_plugin_requirements()`, `is_plugin_paused()`, `wp_get_plugin_error()` and `wp_clean_plugins_cache()`) and
`wp-admin/includes/file.php`'s `wp_get_plugin_file_editable_extensions()`. The server is pinned at that commit. It needs
speedyspec-platform's unpublished `speedyspec-wp-plugins-contracts` 0.2 (platform PR #89), so the runner builds only with
the server's `platform.local.toml` patch (a `--config` of it) until that is published, and the guide's CI cannot build it
before then; re-pin to the squash merge when the PR lands.

- **Seams:** the plugins seam lists the 18 functions in `symbols` (their files belong to the Admin and App upgrader seams)
  and in `ported_symbols`, and says so in its comment. The WordPress pages and examples moved with them from
  `content/wordpress/admin` and `app-upgrader` (and `seams/admin/examples`, `seams/app-upgrader/examples`) to the plugins
  seam. The guide topic on the admin embeds the plugins seam's `is_plugin_active` example.
- **Pages:** 18 SpeedySpec pages in `content/speedyspec/plugins`, and the seam page's section "The native reads". Verdicts:
  `get_dropins()`, `_get_dropins()` and `wp_clean_plugins_cache()` work as WordPress; the others work with differences. The
  one break then recorded in `compat/plugins/breaks.json` (`gettext-throws` step 1: a throw from a `gettext` callback
  rethrown when the call ends, with the hooks WordPress never reaches still firing; gone since activation's `KeptGate`) was on the pages of the functions that
  translate, escape or texturize; the other differences are read from the code and not tested (non-UTF-8 names read lossily,
  a live PHP object in an option, a cache entry or the paused list, the message formatter's specifiers, a non-array
  argument to `_sort_uname_callback()`).
- **Examples:** 21, in the plugins seam. Fourteen run on both sides; the seven that translate run on WordPress only, since
  the runner's runtime side loads none of WordPress's files and the native `__()` has none to call. They name
  `WP_PLUGIN_DIR`, `WPMU_PLUGIN_DIR` and `WP_CONTENT_DIR` when nothing has, define `is_multisite()` when nothing has,
  answer `active_plugins` through `pre_option_active_plugins` (a worker's examples have no options table), and remove every
  file they write. The plugins seam's setup now also loads `wp-admin/includes/file.php`, supplies the translation stubs
  `translate()`, `translate_with_gettext_context()`, `is_textdomain_loaded()` and `load_plugin_textdomain()`, and `$shortcode_tags`
  (for `wptexturize()`), all after `basic-setup.php`.
- **Re-pinning** from `0b6b482f` re-pointed the 11 `lib.rs` citations of the headers pages (the natives table grew from 8
  entries to 26 and `request_start` gained a reset).

## Plugin activation, native (2026-12-12)

speedyspec-server `7781ef54` (main after #272, third slice of the admin plugins port; the reads slice is #268, merged as
`f7e0abd2`) makes six more functions of `wp-admin/includes/plugin.php` native in
`speedyspec-wp-plugins-php`: `activate_plugin()`, `activate_plugins()`, `deactivate_plugins()`,
`validate_active_plugins()`, `resume_plugin()` and `plugin_sandbox_scrape()`. It also binds the plugin API for Rust
callers: `PLUGINS`, `PLUGIN_CATALOG` and `PLUGIN_STATE` to one `NativePlugins`, with the driven ports (`PLUGIN_CODE`,
`PLUGIN_ENVIRONMENT`, `PAUSED_PLUGINS`, `PLUGIN_DEPENDENCIES`, `PLUGIN_TEXT_DOMAINS`, `LEGACY_PLUGIN_DELETION`) bound at
their own keys with the PHP adapter as the default, and a `#[php_port]` twin for each of the nine ports. Deletion is still
WordPress's: `Plugins::delete()` calls `delete_plugins()` through `LegacyPluginDeletion` until the filesystem phase. The
server is pinned at that commit, which builds on `speedyspec-wp-plugins-contracts` 0.2 from crates.io; the pin is to be
re-pointed at the squash merge when the PR lands.

- **Seams:** the plugins seam lists the six functions in `symbols` and `ported_symbols`, the nine twin classes with their
  52 methods and the `credentials_answer` native (the filter behind the deletion's credentials) in `symbols`, and says so
  in its comment. Their WordPress pages and examples moved from `content/wordpress/admin` and `seams/admin/examples` to
  the plugins seam.
- **Pages:** six SpeedySpec pages for the functions, nine class pages for the twins (new in SpeedySpec) and one for
  `credentials_answer`; the seam page gains "Native activation" and "The implementation" (it replaces "While nothing
  implements it", which now says what an unbound port does). All six functions work with differences. There is no new
  recorded break: the differences are read from the code and not tested (a non-UTF-8 path read lossily, a live PHP object in
  `active_plugins`, a `$network_wide` that is truthy but not a boolean for `deactivate_plugins()`, and the reads'
  `gettext-throws` case reaching the validation inside activation). The 18 reads' pages now say 281 steps on a single site
  and 62 on multisite, and 21 tests of WordPress's `Tests_Admin_IncludesPlugin` (the four activation tests included).
  `plugin_sandbox_scrape()`'s three WordPress tests need a process of their own and are listed as documented breaks; the
  `sandbox-scrape` scenarios replay their cases.
- **Examples:** eight, in the plugins seam. `deactivate_plugins` and `plugin_sandbox_scrape` run on both sides (the runtime
  side's worker has no options table, so `deactivate_plugins` keeps the list in a global behind
  `pre_option_active_plugins` and `pre_update_option_active_plugins`, and defines `is_multisite()` and
  `wp_is_recovery_mode()` when nothing has). The others run on WordPress only: building a `WP_Error` or reading a plugin's
  headers translates, which the runtime side cannot do. Every example removes the files it writes.
- **Re-pinning** from `ebd545d1` re-pointed the citations whose text only moved (the natives table of `lib.rs`, which grew
  by the six functions, and `release.rs`'s list) and re-read the ones whose text changed in ways that leave their claims
  true (the front crates' module docs, `adapters.rs`'s module doc, `state.rs`'s module doc and `is_active()`).

- **Re-pinning to `f0c7511c`** (2026-12-13: activation with reads merged in, after main's #266 and #270 and contracts 0.2 on
  crates.io; it contains main's pin `af9e139d`) moved 219 citations whose text only moved. The `gettext-throws` break is
  gone: `KeptGate` (`kept_gate.rs`) gates the Hook API, options, network options, `WP_Error`, diagnostics and kses ports
  while a throw is kept, so nothing WordPress would not reach runs, and `gettext-throws`, `validate-active-throws`,
  `ms-validate-active-throws` and `act-many-throws` replay equal. The eight pages that cited the break now cite those
  scenarios and say what still differs: an option read's own filters and an object-cache drop-in can still run after the
  throw (read from the code, not tested). The reads' pages now say 299 steps on a single site and 71 on multisite.
  `container_port.rs`'s module doc and three `Cargo.toml` versions were re-read and re-hashed. Not done here: the identity
  pages' 12 citations into `speedyspec-wp-users`/`speedyspec-wp-users-php` that #266 (users phase 7) changed; their twins
  gained methods and the shims list grew, which is the users lane's guide update.
- **Re-pinning to `3d9e0544`** (the option-read gate, R35): while a throw is kept, `KeptGate` answers option reads with
  their default without the options API, so no `pre_option_*` or `option_*` filter runs; `act-many-active-throws`
  records the case that used to reach one (fails at `f0c7511c`, equal now). The pages now name only a PHP object-cache
  drop-in as what can still run after the throw, `kept_gate.rs`'s module doc is cited as lines 1-33, and the reads'
  pages say 317 steps on a single site and 75 on multisite.
- **Re-pinning to `7781ef54`** (2026-12-13: main after #268 and #272 were squash-merged, with #276 and #277) moved 6
  citations in three admin pages whose text only moved; every other citation's text is unchanged. The identity pages'
  12 citations into the users crates (14 with their repeats) are fixed here too: re-read at the new pin and re-hashed.
  The module doc, the salt-cache reset, the shims list (now 8, with the session tokens and sign-in) and the
  new-user hooks only moved. The seven twins gained users contracts 0.8.0 methods (users phase 7), which their pages
  now name: `Constants::define`, `ErrorObjects::error_code`, `Passwords::check` and `needs_rehash`, the four
  `Redirects` additions, `RequestValues::server` and its three request facts, `Sites::is_user_spammy`, `network` and
  `is_subdomain_install`, and `Urls::lostpassword_url` and `login_url_for`. The new phase 7 twins themselves (sessions,
  auth cookies, file mods and the rest) have no pages yet; that's the users lane's guide work.

- **Re-pinning to `796fa2f7`** (2026-12-13: main after #284, the worker strips the release's native declarations as it
  compiles, with #283, #285 and release #279) moved 274 citations whose text only moved, 23 of them single lines. Five
  were re-read and re-hashed: the users area's module doc on who owns the current user (now lines 28-33; it names the
  two cookie callbacks on `determine_current_user`, which the identity pages' claims don't contradict) and three query
  `Cargo.toml` files whose versions moved. The admin and plugins seam pages and the admin architecture page now cite
  `speedyspec-php-runtime`'s `native_strip` tests and `strip_roots()`'s doc in `worker.rs`; they still say "from the next
  server release", because the php-runtime 2.1.1 release that carries #284 hasn't shipped. The text seam's
  East Asian multibyte charsets difference is gone: #285 validates those sequences as PHP does, and #283 removed the
  break. The runner moves to the server's platform crates (`speedyspec-php` 0.10.1, `speedyspec-php-ext` and
  `speedyspec-wp-hooks-php` 0.3.1, `speedyspec-container-php` 0.3.0, `speedyspec-compat` 0.14.1), and its
  `BootOptions` gains `strip_native_under: Vec::new()`, so the examples' worker strips nothing.

## The runtime's front under speedyspec-server (admin API phase 6E, 2026-12-11)

speedyspec-server `a48168e0` (main after #265, the server runs the runtime's front for admin-api apps) and
speedyspec-platform `82b730f6` (unchanged; the server needs nothing newer).

- **The operator page, [Connected installations](content/install/connected-installations.mdx)**, no longer says the
  server does not run the front (R8):
  - a new "Under speedyspec-server" section covers `php.front` (on by default for `SPEEDYSPEC_APP_ROLE=admin-api` only)
    and the new `members` table;
  - it maps each `app.<id>.php` key to the `SPEEDYSPEC_FRONT_*` setting the server writes;
  - it explains that `idle_timeout` has no front equivalent and that `memory_limit = 0` is refused;
  - it describes the internal socket and its lanes, the worker reports that pass through (members' stay in the front),
    and the drain on retire.

  The standalone section becomes "Run the front yourself". Its settings table gains:
  - `SPEEDYSPEC_FRONT_MAX_REQUESTS` and `SPEEDYSPEC_FRONT_MEMORY_LIMIT`;
  - `SPEEDYSPEC_FRONT_INTERNAL_LISTEN` (the server's alone; left unset under Nginx or Apache);
  - `SPEEDYSPEC_FRONT_INTERNAL_TIMEOUT_SECS`.

  It also gains the SIGTERM drain and `SPEEDYSPEC_PARENT_PID`.
- **The server install page** names `front` and `members` under the PHP runtime and links to the mapping.
- **Architecture:**
  - a new "The front under speedyspec-server" section covers:
    - `Upstream` (Strategy), the sockets, `front_env`;
    - the lanes (N2), the internal timeout, the reports, the drain;
    - hidden `SPEEDYSPEC_FRONT_*` settings and `SPEEDYSPEC_PARENT_PID`;
  - the `speedyspec-front-wire` bullet names its new `server` and `process` modules;
  - the R8 lines and "Not done yet" are updated;
  - the Patterns list adds Strategy and Adapter.

  `speedyspec-front-wire` and the front belong to the PHP runtime and to no seam, so there are no seam or symbol pages
  for them; 6E adds no PHP functions.
- **The runner** needs no change: its copied files are unchanged at the new pin, and its workspace list already
  matches.

## Members are untrusted, and token scopes cross the boundary (admin API phase 6 final review, 2026-12-12)

speedyspec-server `01dd1b06` (main after #271, the phase 6 final-review fixes) and speedyspec-platform `82b730f6`
(unchanged; the server needs nothing newer).

- **The operator page, [Connected installations](content/install/connected-installations.mdx)**, gains a "Trust
  model" section:
  - members are untrusted code that runs as the front's OS user, so run the front under a dedicated user;
  - what a member can do today (read other members' files and `secrets/master.key`, signal the front), and that
    per-member users are not done yet;
  - the per-front internal key, the tagged internal calls (`SPEEDYSPEC_FRONT_CALL`), the tagged hub requests and the
    `0.0.0.0` `REMOTE_ADDR` on the main socket.

  The error table gains 403 `ss_front_internal_refused` and 403 `ss_front_hop_refused` with their events, the
  expired-token 400 and the token member's form-body 404. The token section adds that `expires` must be in the future
  and how a hub token's scopes hold on member routes.
- **Architecture:**
  - a new "Members are untrusted" section covers the internal tag (`"ss-front internal v1"`), the hop tag
    (`"ss-front hop v1"`) and the public socket's address, with the tests that prove them;
  - a new "A token across the member boundary" section covers `admit_allows`, the `scp` claim, the fail-closed scope
    lookup on a member, and the 16 KiB assertion limit;
  - `AdmitDecision::Token { site }`, token answers in the front-wide body budget, the expired-token 400 and the
    form-body 404 are added where those behaviours are described;
  - "Not done yet" gains per-member OS users, held connections, the parity replay's token scenarios, zeroizing the
    front's spec, and the contracts' next releases.
- **The members seam** names the `scp` claim and the 16 KiB assertion limit, and
  `_ss_admin_member_determine_current_user()` says what the claim does on a member.
- **Re-pinning** re-points the citations that moved, and re-reads by hand those whose text changed. The pin also
  brings speedyspec-server #267 (native plugin headers and paths), which this change does not document.

## No WordPress login cookies for the detached admin (2026-12-12)

speedyspec-server `af9e139d` (main after #269, the detached admin never gets WordPress login cookies).

- **The admin architecture page's Sessions** say the JWT is the session: `POST session` asks `Authentication` for no
  WordPress cookies and sends none (a same-site sign-in's only cookie is the carrier cookie); a bearer request that
  also carries WordPress's login cookie is the bearer's user (or nobody, when the bearer is refused), never user 0;
  and a password change on the admin API sends no WordPress cookie (`AdminArea` decorates `AUTH_COOKIE_REFRESH` for
  each request). No new PHP functions, so no new symbol pages.
- **Citations**: `sign_on.rs`, `auth.rs`, `cookie_refresh.rs` and `lib.rs`'s module docs and `request_start` were
  re-read and re-hashed; every other citation of `auth.rs` and `lib.rs` kept its text and only moved. The renamed
  test `same_site_gets_token_and_only_the_carrier_cookie` is cited by its new name.

## Sessions and sign-in, native (2026-12-12)

speedyspec-server `796fa2f7` (main after #284 and #285; it contains #272 and #266, phase 7 of the users port, merged as `93fbdd23`) is the pin; speedyspec-platform
stays at `82b730f6`, which carries speedyspec-wp-users-contracts 0.8.0 (the sign-in and session ports), and the runner
asks for 0.8.0.

- **Identity stays an unported seam.** Its `ported_symbols` gain `WP_Session_Tokens`, `WP_User_Meta_Session_Tokens`
  and 21 functions: pluggable.php's `wp_authenticate()`, `wp_logout()`, `wp_validate_auth_cookie()`,
  `wp_generate_auth_cookie()`, `wp_parse_auth_cookie()`, `wp_set_auth_cookie()`, `wp_clear_auth_cookie()` and
  `auth_redirect()`, user.php's `wp_signon()`, the four `authenticate` callbacks, `wp_validate_logged_in_cookie()` and
  the five session functions, and `wp_cookie_constants()` and `ms_cookie_constants()`. The eight pluggables, their 19
  hooks and `wp_cookie_constants()` are claimed from the support seam and `ms_cookie_constants()` from the multisite
  seam, with their WordPress pages and examples. Each function, both classes and their 27 methods have SpeedySpec pages
  with verdicts citing `compat/users-auth` (52 scenarios and 331 steps on a single site, 56 and 339 on multisite), the
  rules', the PHP area's and the runtime's tests, and WordPress's `Tests_Auth`, `Tests_User_Session` and
  `Tests_User_wpAuthenticateSpamCheck` (1,331 and 1,388 tests). The WordPress pages gain "Recorded on" lines and the
  pluggables "It is pluggable.".
- **Runtime symbols:** the 40 natives, `auth.php`'s and `sessions.php`'s 11 helpers, the 11 sign-in port twins and the
  new `Constants`, `Sites`, `Passwords`, `Urls`, `ErrorObjects`, `RequestValues` and `Redirects` methods are listed in
  the seam and have pages. The REST seam lists `SpeedySpec\Rest\Internal\Adapter::empty_objects()` and
  `empty_object()`, which #261 added and the runtime symbols now report.
- **Differences:** a phpass or raw MD5 hash never signs anyone in and a rehash is argon2id, which locks a user out on a site still on the pre-4.4 users table (64-byte `user_pass`), where a reset is stored the same way and only widening the column fixes it (documented breaks); on a
  REST request a cookie signs nobody in unless rest-api.php's REST cookie lines are wired, so the `wp_rest` nonce is
  always demanded; a stand-in key refuses every cookie; `auth_redirect()` raises no warning for an unset
  `REQUEST_URI` or `HTTP_HOST`; and the cookie constants are defined on `muplugins_loaded` at `PHP_INT_MAX`, or as the
  request starts in the admin API's roles.
- **Corrections:** there is no session header: a front-end request is signed in by its cookies only, and the detached
  admin's cross-origin credential is the admin API's JWT bearer, on `determine_current_user` at 20 for API requests
  only. `wp_update_user()` destroys no sessions (already on its page). The admin's sign-on calls `Authentication` with
  cookies off and sends only its carrier cookie; the pages link to the admin architecture's Sessions rather than repeat
  it. The seam and architecture pages, `_wp_get_current_user()`, `SessionTokenSource` and `AuthCookieRefresh` no
  longer say authentication waits for phase 7.
- **Examples:** the ten moved examples run on the WordPress side as before and print no cookie value, token, full HMAC
  or `Set-Cookie` line.
- **The runner** follows the pin: it asks for speedyspec-wp-users-contracts 0.8.0, and since the runtime side runs no
  wp-settings.php, its `prepare()` makes the users area's `muplugins_loaded` call, `wp_cookie_constants()` (the single-site branch of `SpeedySpec\WpUsers\Php\cookie_constants()`, which asks load.php's `is_multisite()`, never loaded there), before each example, whenever the users area is booted (it comes with the database), and then unguarded. Without
  it, `get_current_user_id()` and `is_user_logged_in()` threw "Undefined constant AUTH_COOKIE" on the runtime side,
  as `wp_validate_auth_cookie()` now runs on `determine_current_user`.
- **Repinning to `93fbdd23`:** the citations whose text only moved were re-pointed with `repoint.ts`; the users area's
  `lib.rs` and `adapters.rs` citations whose text changed were re-read and re-hashed.
- **Merged with main at speedyspec-server `7781ef54`** (SpeedySpec/speedyspec-server#272, which contains `93fbdd23`):
  main's pin is taken, and every citation still matched its text there, so `repoint.ts` moved none. The conflicting
  identity pages keep both the phase 7 text and main's plugins changes. `generated/` was regenerated, not merged. The
  runner asks for speedyspec-wp-plugins-contracts 0.2.0, as the server at that pin does, and boots `PluginsArea` as
  main's runner does.

## The polyfills PHP provides (2026-12-12)

The i18n seam's compat.php declares 19 polyfills that the runtime's own PHP (8.5.12, built with mbstring and gd)
already has: `mb_chr()`, `mb_ord()`, `mb_substr()`, `mb_strlen()`, `utf8_encode()`, `utf8_decode()`, `array_is_list()`,
`str_contains()`, `str_starts_with()`, `str_ends_with()`, `array_find()`, `array_find_key()`, `array_any()`,
`array_all()`, `array_first()`, `array_last()` and the constants `IMAGETYPE_AVIF`, `IMG_AVIF` and `IMAGETYPE_HEIF`.
WordPress declares each only behind `function_exists()` or `defined()`, so in the runtime the engine's own answers.
Benchmark gates that counted them as unported i18n symbols can read them as `runtime`.

- **Seam:** the i18n seam lists the 19 as `ported_symbols`; the seam page gains a "Provided by PHP" section, and its
  "still WordPress's PHP" count drops from 63 functions to 47. `_()` and `clamp()` stay WordPress's: the runtime's PHP has
  no gettext extension and no `clamp()`.
- **Constants:** `ported_symbols` accepts `constant:` ids, as well as functions and classes (the loader's error and its
  test say so).
- **Pages:** 19 SpeedySpec pages, all "works as WordPress", citing the pinned `php-version` (8.5.12) and the platform's
  `extensions.rs` (the extension list, and its check that gd has AVIF support) and `speedyspec-php::extensions::main`.
  The WordPress pages already existed. `scripts/build-php.sh` is not cited with `<Ev>`: `ss:` citations resolve only
  under `crates/` and `compat/`, so the pages name it in prose where they mention libavif.
- **Conversion:** a `compat*.php` symbol that a seam lists in `ported_symbols` is `runtime` in `generated/conversion.json`
  (`engineProvided()`), so the 19 are no longer PHP. The stage reads the seam files and not the runner's Reflection,
  which leaves out plain PHP (the reflect stage subtracts it), so the claim is the seam's and is backed by the pages.
  Only the 19 entries were added to `conversion.json`: regenerating the rest at the pinned server also picks up the
  session-token and auth-cookie ports, which are not part of this change.
- **Citations:** the platform citations were hashed against the guide's platform pin (`82b730f6`), not a newer checkout.

## wpdb's private methods, and the query seam's benchmarks (2026-12-14)

speedyspec-server e54cd973 (in the pinned 796fa2f7) makes `wpdb::_escape_identifier_value()` and `wpdb::_do_query()`
native, over `SpeedySpec\WpDb\Native\escape_identifier_value` and `do_query`, so `class-wpdb.php` is in the query
seam's `ported_files`, with SpeedySpec pages for its constants, filters and `$EZSQL_ERROR`.

This also creates `content/benchmarks/<seam>/`: per bench, the raw numbers (`<bench>.json`: server and WordPress
commits, machine, and each symbol's median and interval on both sides) and the graph drawn from them
(`<bench>.svg`, `bun run bench:graph`). The site serves them at `/benchmarks/<seam>/<file>`, and the seam page links
them. The `bench-eligible` stage writes `generated/bench-eligible.json`: a symbol is eligible when it is `runtime` and
so is everything it reaches through calls (literal callbacks included), hooks it fires, and listeners
default-filters.php adds. An engine-provided polyfill is a native leaf: its WordPress body never runs, so what it
calls doesn't block (2026-12-21). `BenchmarkEligible` fails for a benchmarked symbol that isn't. A benchmark is a
measurement, never a gate. The query seam has 118 benchmarked symbols in six benches; at this pin 120 are eligible. `wpdb::close()` is
left out because it closes the connection the bench runs on, and `WP_Meta_Query::get_sql()` gets its case with the
next re-run. `wpdb::_do_query()` is not eligible, because it reaches `wp_debug_backtrace_summary()`.


## Formatting and kses, listed native (2026-12-18)

speedyspec-server `796fa2f7` is the pin. It contains #281 (the text bench reports), #282 (`esc_url()`) and #285 (East Asian charsets). WordPress stays at 7.2-RC2 (`1ccce213`).

- **The text seam stays unported.** Its `ported_symbols` list the 125 functions every runtime worker declares natively: 80 of `formatting.php`'s 121 and 45 of `kses.php`'s 48. `wp_sanitize_html_kses()` (the HTML API path `wp_kses()` takes by default in 7.2), `_wp_kses_sanitize_note_mention_classes()`, `wp_filter_global_styles_post()` and 41 formatting functions are still WordPress's PHP, so `ported` stays false.
- **Pages:** each of the 125 has a SpeedySpec page whose verdict cites `compat/formatting` or `compat/kses` scenarios and the crates' tests; 123 are new. Since #285, the escapers validate Shift_JIS, BIG5, BIG5-HKSCS, GB2312 and EUC-JP as PHP does, and #283 removed the three breaks. So the 21 pages that cited them drop that difference, and 19 of them now work as WordPress. Since #282, `esc_url()` returns `''` before `clean_url` for a URL the characters filter empties or whose protocol is refused, as WordPress does.
- **Examples:** each of the 125 has at least one; 142 in all. 89 run on both sides and pass. 53 stay WordPress-only, because the runtime side loads none of WordPress's files:
  - 40 call a function that lives elsewhere in WordPress: `get_option()`, `get_locale()`, `wp_is_internal_link()`, `_deprecated_function()`, `smilies_init()`, `map_deep()`, `wp_upload_dir()` and others.
  - 3 depend on filters `default-filters.php` adds, such as `capital_P_dangit()` on `the_title` and `sanitize_title_with_dashes()` on `sanitize_title`.
  - 9 read the allowlist and entity globals `kses.php` sets. The natives read those globals live, so with them unset the output is wrong. The native should own its defaults when the PHP file is retired.
  - `wp_kses/allowed` takes the HTML API path on WordPress (7.2's default) and the legacy parser on the runtime.
- **Benchmarks:** `content/benchmarks/text/` holds five benches: formatting on short inputs (32 symbols), on whole posts (5) and on a page (5); kses on fixed arguments and snippets (26) and on a page (6). They come from the two harnesses' `SPEEDYSPEC_BENCH_REPORT` JSON, run at the pin on an idle Apple M4 Max and converted to one row per symbol per input size.
  - 58 of the 59 symbols the harnesses time are eligible. `antispambot()` is dropped because `bench-eligible` sees it reach `_mb_ord()`, WordPress's fallback behind `mb_ord()`.
  - The natives win on large inputs (all five formatting symbols on a page, up to 74 times faster) and mostly lose on calls of a few bytes, where crossing into Rust costs more than the work.
  - `wp_kses_post()`'s own 5x gate in the kses harness measured 4.8x on snippets and 5.3x on a page in this run. That gate is the harness's, not the guide's.
- **Citations:** the 42 cited ranges that moved at the new pin point at the same lines again, and the `esc_url()` range whose text changed was re-read and re-hashed.

## WP_Post, WP_Post_Type and post.php's simple remainder (2026-12-18)

speedyspec-server e0a003f0 (#286, pinned here) declares `WP_Post` and `WP_Post_Type` from speedyspec-wp-posts-php
and makes 34 more of `post.php`'s functions native: the meta wrappers, `register_post_meta()`, the author SQL, the
MIME and text readers, and the default callbacks. `class-wp-post.php` and `class-wp-post-type.php` join the query
seam's `ported_files`; the seam lists 66 more natives and helpers and drops `SpeedySpec\WpPosts\Php\post_type_object`,
which the server removed.

- **Re-pin:** moving from 796fa2f7 shifted the lines behind 462 citations. 418 were re-anchored by finding the cited
  block, unchanged, at its new place (hash kept); the other 44, where the code itself changed, were re-read and
  rewritten with the pages they back.
- **`ported_symbols`:** `post.php` isn't wholly native (its attachment, post term and comment-trash functions are
  still WordPress's), so the seam lists its 112 native functions one by one; an example of one may then declare the
  runtime side.
- **Examples:** `register_post_type/rewrite-and-rest` shows a type's rewrite slug, query var and REST route, with a
  named `register_post_type_args` callback it removes. It and the `get_post_meta`, `register_post_meta`,
  `get_posts_by_author_sql` and `register_post_type` examples run on WordPress only: the runtime side loads no
  WordPress PHP, and each calls functions that aren't native yet (`wp_parse_args()`, `current_time()`, the post type
  init). The pages back their runtime claims with the server's tests instead.
- **Benchmarks:** re-run in full at e0a003f0, with nothing else running, and re-exported: 140 benchmarked symbols in
  six benches (22 new, in `post_registry`), 142 eligible at this pin. `wpdb::close()` is still left out, and
  `WP_Meta_Query::get_sql()` still has no case in the server's bench. A first re-run, made while other work loaded the
  machine, timed the native side up to 2.7 times slower on the same code and was thrown away; the published run is
  within 25% of phase 2's own run at 7099ee3 for every symbol.

## Text domain loading and WP_Textdomain_Registry, native (2026-12-19)

speedyspec-server 8f56cc5d (#293, pinned here) makes `l10n.php`'s fifteen text domain loading functions natives under
WordPress's names, from `load_textdomain()` through `wp_get_l10n_php_file_data()`. It also declares
`WP_Textdomain_Registry` with every method over a native. Each native declares WordPress 7.2-RC2's parameters, so named
arguments work. The guide pins speedyspec-platform at e2cf51e7 (the #99 release): speedyspec-wp-i18n-contracts 0.5.0
with the loading ports, and speedyspec-php 0.11.0, whose natives may declare their parameters.

- **The i18n seam stays unported,** but its `ported_symbols` list the fifteen functions and `WP_Textdomain_Registry`.
  Each has a SpeedySpec page, as do the class's nine methods, citing the `compat/i18n-loading` replay (30 scenarios
  recorded from stock 7.2-RC2) and WordPress's own l10n tests. The seam page, the architecture page (the five loading
  ports and their keys, the Rust rules, the PHP adapters) and the seam's runtime symbols (the nine `registry_*` natives
  in, `SpeedySpec\WpI18n\registry_get` out) follow the server. 32 of the seam's functions are still WordPress's PHP.
- **Examples:** `load_textdomain/php-file`, `get_available_languages/folder` and
  `WP_Textdomain_Registry::get/custom-path` run on both sides. They do what `wp-settings.php` does, when it hasn't
  run: create the registry, start the object cache, and define `WP_LANG_DIR`. Each removes the files it writes.
- **Admin pages:** speedyspec-php 0.11.0 moved the native function builder. The 19 admin functions' pages and the
  seam page cite it again, and now say that a named argument to an admin native throws an `Error`, because those
  natives declare no parameter names.
- **html and plugins pages:** at the new platform pin, `speedyspec-wp-html-syntax` 0.7.0 adds
  `attribute_starts_with()`, but the server still uses 0.6.0, so the html seam page says the runtime doesn't have it
  yet. The plugins seam page describes the 0.2 contracts the server uses: `PluginCatalog`, `PluginState` and the
  driven ports.
- **Benchmarks:** none yet. `bench-eligible` lists eight of the loading functions and eight registry methods. The
  server has no bench for them yet, so they wait for one.
- **Re-pin:** every other citation kept its text at the new pins.

## Rewrite core, native (route phase 1, 2026-12-19)

speedyspec-server `8d502a3f` (#295, pinned here) makes the rest of the rewrite core native, and speedyspec-platform
`3a3cff7e` (#98) adds `speedyspec-wp-rewrite-contracts` 0.1.0, which holds the route seam's ports and values; the guide
pins the platform at `e2cf51e7`, which contains it. WordPress stays at 7.2-RC2 (`1ccce213`).

- **Seam:** `class-wp-matchesmapregex.php`, `class-wp-rewrite.php` and `rewrite.php` are wholly native, so they are the
  route seam's `ported_files`. Phase 1 made the last PHP bodies native (`WP_Rewrite`'s `using_*_permalinks()`,
  `preg_index()`, `page_uri_index()` and `refresh_rewrite_rules()`, and `WP_MatchesMapRegex`'s `callback()` and
  `_map()`) and added `url_to_postid()` and `wp_resolve_numeric_slug_conflicts()`. The seam stays unported:
  `canonical.php` and speculative loading are still WordPress's PHP. `speedyspec_rewrite_match_php()`, which the
  server removed, leaves the seam's runtime symbols.
- **Pages:** a SpeedySpec page for each of the three files' symbols but methods: the 12 functions, the two classes,
  the 16 `EP_*` constants, and the 14 filters and 2 actions `class-wp-rewrite.php` and `rewrite.php` fire. The seam
  and architecture pages say what is native, that request matching through `speedyspec_rewrite_match()` only runs in
  the test harnesses (WordPress's `WP::parse_request()` belongs to the Query seam and still matches in PHP), and how the
  contracts crate splits from the implementation.
- **Differences:** the twelve functions are declared `(mixed ...$args)` (route's natives declare no parameter names),
  so a named argument throws; `WP_Rewrite` has four `@internal` methods; a hard flush writes no `.htaccess` or
  `web.config`.
- **Re-pin:** the 18 citations whose lines moved were re-anchored by finding the cited block, unchanged, at its new
  place; the route citations whose code changed were re-read and rewritten with their pages.
- **Examples:** 11 route examples now run on the runtime side too, and `WP_Rewrite::using_index_permalinks()`
  has a new one, run on both. The runner's runtime side creates `$wp_rewrite` as a worker's `wp-settings.php` does
  (only when the rewrite area declares `WP_Rewrite` and `get_option()` is declared). The examples that switch the
  permalink structure through the seam's setup (`guide_permalinks()`), read `home_url()`, or reach `$wp` (the Query
  seam's `WP`) stay WordPress-only.
- **Benchmarks:** none yet. The server's seam benches have no rewrite cases.

## Attachments, post terms, comments and post formats (2026-12-21)

speedyspec-server baa1e797 (#305, pinned here) makes the rest of `post.php` native. That is the attachment functions, the post term wrappers, the comment, trackback and admin menu functions, and all twelve of `post-formats.php`'s functions. The server builds on speedyspec-wp-posts-contracts 0.7.0 (platform 0c10d4ce). `wp-includes/post.php` and `wp-includes/post-formats.php` join the query seam's `ported_files`.

- **`ported_symbols`:** with `post.php` wholly native, the seam drops its function-by-function list.
- **Seam entries:** the seam lists 47 new natives and three new port twins:
  - `SiteUrls`, with 11 methods;
  - `AdminMenu`, with 1;
  - `PostCommentStatuses`, with 3.

  The reshaped `Taxonomy`, `Comments`, `Rewrite` and `Uploads` twins lose 9 methods and gain 22.
- **Hook pages:** `PortedFileCovered` asks for a SpeedySpec page for every hook and global a ported file declares. `post.php`'s 102 hooks and `$wp_post_types` now have one each, under `query/action`, `query/filter` and `query/global`. Nine of those hooks (`edit_post`, `edit_post_{$post->post_type}`, `save_post`, `save_post_{$post->post_type}`, `wp_insert_post`, `pre_trash_post`, `wp_trash_post`, `trashed_post` and `icon_dir`) first counted as `post.php`'s when main's newer WordPress inventory came in.
- **Re-pin:**
  - 484 citations were re-anchored by finding the cited block, unchanged, at its new place.
  - The `HtmlArea` line in the runtime's area list changed the block behind 134 citations, and each claim still holds, so they were re-hashed.
  - The query pages were re-read and rewritten where the code changed.
  - At #305's merge commit, 17 i18n citations moved unchanged and were re-anchored. Four cite code that #304 and #306 changed, and each claim was re-read and still holds, so they were re-hashed. Two say `get_translations_for_domain()` and `is_textdomain_loaded()` are declared under WordPress's names; since #306 that is `loading_fast.rs`, so they cite its declarations, with their sentences unchanged.
  - Other lanes' citations whose claims changed were left to those lanes. The admin pages' named-arguments citations come in through #84, which is merged into this branch. The route and i18n claims came in from main (#81, #82); the html and plugins claims are fixed by the html phase 1 PR.
- **Benchmarks:** none. None of the 47 new symbols has all of its dependencies native: each calls a port to code that isn't ported yet (uploads, taxonomy, comments, the site URLs).

# Benchmarks

Each seam's benchmarks live in `content/benchmarks/<seam>/`, two files per bench:

- `<bench>.json`: the raw numbers. Written by speedyspec-server's `scripts/bench-export.sh` from Criterion's results:
  the server and WordPress commits, the machine, and for each symbol its median time per call on each side
  (`native`, `wordpress`) with Criterion's 95% confidence interval, in nanoseconds.
- `<bench>.svg`: the graph, drawn from the JSON by `bun run bench:graph`. Never edit it by hand: redraw it.

The site serves both at `/benchmarks/<seam>/<bench>.{svg,json}`, and the seam's SpeedySpec page shows the graphs.

## Which symbols

Only symbols whose dependencies are all native are measured. `bun run guide bench-eligible` writes
`generated/bench-eligible.json`: per seam, the native functions and methods that reach nothing but runtime symbols
through WordPress's call graph, and for the rest what blocks them. A polyfill the runtime's own PHP provides (`mb_chr()`
and the rest of `ENGINE_PROVIDED_POLYFILLS`) is native and ends the walk: the engine's function answers, so
WordPress's fallback behind `function_exists()`, such as `_mb_chr()`, never runs. `validate`'s `BenchmarkEligible` rule fails a
benchmark that measures any other symbol. A partly ported symbol is expected to be about as fast as WordPress or
slower, so measuring it would say nothing.

## Rerunning

In speedyspec-server, at the commit `sources.json` pins, with MySQL (`SPEEDYSPEC_TEST_MYSQL_URL`):

```bash
cargo bench -p speedyspec-wp-query-php --bench seam_symbols
scripts/bench-export.sh <bench> <guide>/content/benchmarks/<seam>/<bench>.json
```

Then, in the guide, `bun run bench:graph` and `bun run guide validate`. Rerun when a re-pin makes more symbols
eligible. A benchmark is a measurement, never a gate: a native symbol slower than WordPress is reported, not blocked.

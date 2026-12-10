/**
 * Checks that `runner/Cargo.toml`'s `[workspace.dependencies]` names every speedyspec-platform crate that
 * speedyspec-server's own workspace names, at the same version. The runner's list is a hand copy, and the server
 * crates it links through `runner/server` inherit from it: a missing or older entry fails the runner's build only
 * after the static PHP is built. This answers in seconds, and names what to copy.
 *
 * The server checkout is GUIDE_SERVER_DIR, or else the one `runner/server` links to.
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

type Dependency = string | { version?: string; path?: string };

const root = resolve(import.meta.dir, '..');
const server = process.env.GUIDE_SERVER_DIR ? resolve(process.env.GUIDE_SERVER_DIR) : join(root, 'runner', 'server');
if (!existsSync(join(server, 'Cargo.toml'))) {
  console.error(`No speedyspec-server checkout at ${server}: set GUIDE_SERVER_DIR, or run bun run runner:link.`);
  process.exit(1);
}

/** A workspace's crates.io dependencies by name, with their version; path dependencies are left out. */
async function registryDependencies(manifest: string): Promise<Map<string, string>> {
  const toml = Bun.TOML.parse(await Bun.file(manifest).text()) as {
    workspace?: { dependencies?: Record<string, Dependency> };
  };
  const found = new Map<string, string>();
  for (const [name, dependency] of Object.entries(toml.workspace?.dependencies ?? {})) {
    if (typeof dependency === 'string') found.set(name, dependency);
    else if (dependency.version !== undefined && dependency.path === undefined) found.set(name, dependency.version);
  }
  return found;
}

const wanted = await registryDependencies(join(server, 'Cargo.toml'));
const runner = await registryDependencies(join(root, 'runner', 'Cargo.toml'));

const platform = [...wanted].filter(([name]) => name.startsWith('speedyspec-'));
const problems: string[] = [];
for (const [name, version] of platform) {
  const have = runner.get(name);
  if (have === undefined) problems.push(`missing: ${name} = "${version}"`);
  else if (have !== version) problems.push(`differs: ${name} = "${have}", the server has "${version}"`);
}

if (problems.length > 0) {
  console.error(`runner/Cargo.toml's [workspace.dependencies] does not match ${join(server, 'Cargo.toml')}:`);
  for (const problem of problems) console.error(`  ${problem}`);
  console.error('Copy these from the server, then update runner/Cargo.lock.');
  process.exit(1);
}
console.log(`runner/Cargo.toml names the server's ${platform.length} speedyspec crates at the server's versions.`);

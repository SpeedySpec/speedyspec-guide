import type { SeamRepository } from '@speedyspec-guide/contracts';
import { type Citation, type DependencyState, type Edge, type EdgeKind, type Elsewhere, parseCitation, type Seam, type Unrunnable } from '@speedyspec-guide/domain';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

/** Fixed routes under /speedyspec/, so never seam ids. */
const RESERVED = ['porting', 'architecture', 'runtime', 'conversion'];
const STATES = ['php', 'port', 'rust'];

const EDGE_KINDS: EdgeKind[] = ['calls', 'reads', 'writes', 'fires', 'runs', 'matches', 'alias', 'undone-by'];

/** The seam map: one `<id>/seam.yaml` per seam. Repository. */
export class SeamFiles implements SeamRepository {
  constructor(private readonly dir: string) {}

  async all(): Promise<Seam[]> {
    const ids = readdirSync(this.dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(join(this.dir, d.name, 'seam.yaml')))
      .map((d) => d.name)
      .sort();
    const reserved = ids.find((id) => RESERVED.includes(id));
    if (reserved) throw new Error(`seams/${reserved}: ${reserved} is reserved for a route; name the seam otherwise`);
    return Promise.all(ids.map((id) => this.read(id)));
  }

  private async read(id: string): Promise<Seam> {
    const file = join(this.dir, id, 'seam.yaml');
    const where = `${id}/seam.yaml`;
    const data = parse(await Bun.file(file).text()) as Record<string, unknown> | null;
    if (data === null || typeof data !== 'object') throw new Error(`${where}: not a mapping`);
    const text = (field: string): string => {
      const v = data[field];
      if (typeof v !== 'string' || v.trim() === '') throw new Error(`${where}: missing or empty field "${field}"`);
      return v;
    };
    const list = (field: string): string[] => {
      const v = data[field] ?? [];
      if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw new Error(`${where}: "${field}" must be a list of strings`);
      return v as string[];
    };
    for (const gone of ['forkPackages', 'inFork']) {
      if (gone in data) throw new Error(`${where}: ${gone} is no longer supported; list the seam's WordPress files`);
    }
    if ('packages' in data) throw new Error(`${where}: packages is no longer supported; SpeedySpec doesn't ship the PHP packages/ tree`);
    const roles = (data.roles ?? {}) as Record<string, unknown>;
    for (const [role, members] of Object.entries(roles)) {
      if (!Array.isArray(members) || members.some((x) => typeof x !== 'string')) throw new Error(`${where}: role "${role}" must be a list of ids`);
    }
    const edges = ((data.edges ?? []) as Record<string, unknown>[]).map((e, i): Edge => {
      if (typeof e.from !== 'string' || typeof e.to !== 'string' || !EDGE_KINDS.includes(e.kind as EdgeKind)) {
        throw new Error(`${where}: edge ${i} needs from, to and a kind of ${EDGE_KINDS.join(', ')}`);
      }
      const edge: Edge = { from: e.from, to: e.to, kind: e.kind as EdgeKind };
      if (e.at !== undefined) edge.at = parseCitation(Object.fromEntries(Object.entries(e.at as object).map(([k, v]) => [k, String(v)])));
      return edge;
    });
    function dependencies(): Record<string, { state: DependencyState; cite: Citation }> {
      const v = (data!.dependencies ?? {}) as Record<string, unknown>;
      const out: Record<string, { state: DependencyState; cite: Citation }> = {};
      for (const [target, entry] of Object.entries(v)) {
        const e = (entry ?? {}) as { state?: unknown; cite?: unknown };
        if (!STATES.includes(String(e.state))) throw new Error(`${where}: dependency ${target} needs a state of php, port or rust`);
        if (typeof e.cite !== 'object' || e.cite === null) throw new Error(`${where}: dependency ${target} needs a cite (source, test, scenario, break or example)`);
        const cite = parseCitation(Object.fromEntries(Object.entries(e.cite as object).map(([k, x]) => [k, String(x)])));
        out[target] = { state: e.state as DependencyState, cite };
      }
      return out;
    }
    const elsewhere = (): Elsewhere[] => {
      const v = data.elsewhere;
      if (v === undefined) return [];
      if (!Array.isArray(v)) throw new Error(`${where}: "elsewhere" must be a list`);
      return v.map((entry, i) => {
        const e = (entry ?? {}) as { name?: unknown; docs?: unknown; files?: unknown; note?: unknown };
        const files = Array.isArray(e.files) ? e.files.map(String) : [];
        if (typeof e.name !== 'string' || typeof e.docs !== 'string' || !e.docs.startsWith('https://') || files.length === 0) {
          throw new Error(`${where}: elsewhere entry ${i + 1} needs a name, an https docs link and files`);
        }
        return { name: e.name, docs: e.docs, files, note: typeof e.note === 'string' ? e.note : '' };
      });
    };
    const unrunnable = (): Unrunnable[] => {
      const v = data.unrunnable;
      if (v === undefined) return [];
      if (!Array.isArray(v)) throw new Error(`${where}: "unrunnable" must be a list`);
      return v.map((entry, i) => {
        const e = (entry ?? {}) as { symbol?: unknown; reason?: unknown };
        if (typeof e.symbol !== 'string' || e.symbol === '' || typeof e.reason !== 'string' || e.reason.trim() === '') {
          throw new Error(`${where}: unrunnable entry ${i + 1} needs a symbol and a reason`);
        }
        return { symbol: e.symbol, reason: e.reason };
      });
    };
    // Files of an unported seam that are wholly native; a ported seam's files all are, so it lists none.
    const portedFiles = list('ported_files');
    if (data.ported === true && portedFiles.length > 0) throw new Error(`${where}: "ported_files" is for a seam that is not ported; every file of a ported seam is native`);
    // Functions, classes and constants of an unported seam that are native, or that the runtime's PHP provides itself,
    // in a file that is not wholly native.
    const portedSymbols = list('ported_symbols');
    if (data.ported === true && portedSymbols.length > 0) throw new Error(`${where}: "ported_symbols" is for a seam that is not ported; every symbol of a ported seam is native`);
    const notListable = portedSymbols.find((id) => !id.startsWith('function:') && !id.startsWith('class:') && !id.startsWith('constant:'));
    if (notListable !== undefined) throw new Error(`${where}: "ported_symbols" lists ${notListable}; list functions, classes and constants (a class's methods come with it)`);
    let setup: string | undefined;
    if (data.setup !== undefined) {
      if (typeof data.setup !== 'string' || data.setup.trim() === '') throw new Error(`${where}: "setup" must be a file name`);
      setup = join(this.dir, id, data.setup);
      if (!existsSync(setup)) throw new Error(`${where}: setup file ${data.setup} does not exist`);
    }
    return {
      id,
      name: text('name'),
      job: text('job'),
      ported: data.ported === true,
      files: list('files'),
      symbols: list('symbols'),
      exclude: list('exclude'),
      elsewhere: elsewhere(),
      unrunnable: unrunnable(),
      ...(portedFiles.length > 0 ? { portedFiles } : {}),
      ...(portedSymbols.length > 0 ? { portedSymbols } : {}),
      roles: roles as Record<string, string[]>,
      wordpress: list('wordpress'),
      crates: list('crates'),
      dependencies: dependencies(),
      edges,
      ...(setup === undefined ? {} : { setup }),
      ...(data.mysql === true ? { mysql: true } : {}),
    };
  }
}

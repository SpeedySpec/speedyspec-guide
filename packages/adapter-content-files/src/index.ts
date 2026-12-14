import type { BenchmarkFile, BenchmarkSource, ContentPages, GuideSource } from '@speedyspec-guide/contracts';
import { type ContentPage, type Guide, type PageCitation, type PageVersion, parseCitation } from '@speedyspec-guide/domain';
import { existsSync } from 'node:fs';
import { join, sep } from 'node:path';
import { parse } from 'yaml';

const TAG = (name: string) => new RegExp(`<${name}\\s+([^>]*?)\\/?>`, 'g');
const ATTR = /(\w+)="([^"]*)"/g;

function attrs(text: string): Record<string, string> {
  return Object.fromEntries([...text.matchAll(ATTR)].map((m) => [m[1]!, m[2]!]));
}

/**
 * The text with its fenced code blocks and inline code spans removed, so a tag shown as code (`<Ev …/>` written out in
 *  a guide that explains it) is never read as a real one.
 *
 *  A fence is three or more backticks or tildes at any indent (list items indent theirs), and only a line holding just
 *  a fence of the same character, at least as long, closes it. An inline span starts at a backtick that isn't escaped
 *  and ends at the next run of as many, within its paragraph.
 */
export function withoutCode(text: string): string {
  const kept: string[] = [];
  let fence: { char: string; length: number } | null = null;
  for (const line of text.split('\n')) {
    if (fence) {
      const close = /^\s*([`~]+)\s*$/.exec(line);
      if (close && close[1]![0] === fence.char && close[1]!.length >= fence.length && !close[1]!.includes(fence.char === '`' ? '~' : '`')) fence = null;
      continue;
    }
    const open = /^\s*(`{3,}|~{3,})/.exec(line);
    if (open) {
      fence = { char: open[1]![0]!, length: open[1]!.length };
      continue;
    }
    kept.push(line);
  }
  return kept.join('\n').replace(/(?<!\\)(`+)(?!`)(?:(?!\n\s*\n)[\s\S])*?[^`]\1(?!`)/g, '');
}

/** Pages under `content/wordpress/<seam>/` and `content/speedyspec/<seam>/`, read from MDX files. */
export class ContentFiles implements ContentPages {
  private cache: (ContentPage & { text: string })[] | null = null;

  constructor(private readonly dir: string) {}

  async pages(): Promise<ContentPage[]> {
    return (await this.read()).map(({ page, section, seam, text }) => {
      const front = /^---\r?\n([\s\S]*?)\r?\n?---/.exec(text)?.[1];
      const data = front ? (parse(front) as Record<string, unknown> | null) : null;
      const symbol = typeof data?.symbol === 'string' ? data.symbol : undefined;
      return symbol ? { page, section, seam, symbol } : { page, section, seam };
    });
  }

  /** Every `<Ev …/>`. */
  async citations(): Promise<PageCitation[]> {
    const out: PageCitation[] = [];
    for (const p of await this.read()) {
      for (const m of withoutCode(p.text).matchAll(TAG('Ev'))) {
        out.push({ page: p.page, section: p.section, seam: p.seam, citation: parseCitation(attrs(m[1]!)) });
      }
    }
    return out;
  }

  /** Every version named in `<Changed>`, `<Deprecated>` or `<Removed>` (`base` defaults to `ss`). */
  async versions(): Promise<PageVersion[]> {
    const out: PageVersion[] = [];
    for (const p of await this.read()) {
      for (const tag of ['Changed', 'Deprecated', 'Removed']) {
        for (const m of withoutCode(p.text).matchAll(TAG(tag))) {
          const a = attrs(m[1]!);
          if (a.version !== undefined) out.push({ page: p.page, version: a.version, base: a.base === 'wp' ? 'wp' : 'ss' });
        }
      }
    }
    return out;
  }

  private async read(): Promise<(ContentPage & { text: string })[]> {
    if (this.cache) return this.cache;
    const out: (ContentPage & { text: string })[] = [];
    if (existsSync(this.dir)) {
      for (const section of ['wordpress', 'speedyspec'] as const) {
        for await (const file of new Bun.Glob(`${section}/*/**/*.mdx`).scan({ cwd: this.dir })) {
          const page = file.split(sep).join('/');
          out.push({ page, section, seam: page.split('/')[1]!, text: await Bun.file(join(this.dir, file)).text() });
        }
      }
    }
    this.cache = out.sort((a, b) => (a.page < b.page ? -1 : 1));
    return this.cache;
  }
}

/** A file of a numbered track: `<nn>-<slug>.mdx`. */
const NUMBERED = /^(\d{2})-(.+)\.mdx$/;

/**
 * The developer guides under `content/guides/`: the learning path (`path/`), topic guides (`topics/<seam>.mdx`) and the
 *  contributing track (`contributing/{wordpress,speedyspec}/`). Repository, with a Data Mapper from each file's front
 *  matter and its `<Example>`, `<Sym>`, `<OnSpeedySpecNote>` and `<Ev>` tags to a `Guide`.
 */
export class GuideFiles implements GuideSource {
  constructor(private readonly dir: string) {}

  async guides(): Promise<Guide[]> {
    const root = join(this.dir, 'guides');
    if (!existsSync(root)) return [];
    const out: Guide[] = [];
    for (const folder of ['path', 'themes', 'topics', 'contributing/wordpress', 'contributing/speedyspec']) {
      if (!existsSync(join(root, folder))) continue;
      for await (const found of new Bun.Glob('*.mdx').scan({ cwd: join(root, folder) })) {
        out.push(this.map(`guides/${folder}/${found}`, await Bun.file(join(root, folder, found)).text()));
      }
    }
    return out.sort((a, b) => (a.file < b.file ? -1 : 1));
  }

  /** Data Mapper: one guide file to its `Guide`. */
  private map(file: string, text: string): Guide {
    const front = /^---\r?\n([\s\S]*?)\r?\n?---/.exec(text)?.[1];
    const data = front ? ((parse(front) as Record<string, unknown> | null) ?? {}) : {};
    const str = (v: unknown) => (typeof v === 'string' ? v : '');
    const body = withoutCode(text);
    const tagged = (name: string) => [...body.matchAll(TAG(name))].map((m) => attrs(m[1]!).id).filter((id): id is string => typeof id === 'string');
    const parts = file.split('/');
    const name = parts[parts.length - 1]!;
    const base = { file, title: str(data.title), summary: str(data.summary), examples: tagged('Example'), symbols: [...tagged('Sym'), ...tagged('OnSpeedySpecNote')], citations: [...body.matchAll(TAG('Ev'))].map((m) => parseCitation(attrs(m[1]!))) };
    if (parts[1] === 'topics') {
      const seam = name.slice(0, -'.mdx'.length);
      return { ...base, kind: 'topic', slug: seam, seam };
    }
    const numbered = NUMBERED.exec(name);
    const slug = numbered ? numbered[2]! : name.slice(0, -'.mdx'.length);
    const order = numbered ? Number(numbered[1]) : undefined;
    const placed = order === undefined ? {} : { order };
    if (parts[1] === 'contributing') return { ...base, kind: 'contributing', part: parts[2] as 'wordpress' | 'speedyspec', slug, ...placed };
    if (parts[1] === 'themes') return { ...base, kind: 'theme', slug, ...placed };
    return { ...base, kind: 'path', slug, ...placed };
  }
}

/** The benchmarks under `content/benchmarks/<seam>/<bench>.json`. Repository; each file is mapped to a `BenchmarkFile`. */
export class BenchmarkFiles implements BenchmarkSource {
  constructor(private readonly dir: string) {}

  async benchmarks(): Promise<BenchmarkFile[]> {
    const root = join(this.dir, 'benchmarks');
    if (!existsSync(root)) return [];
    const out: BenchmarkFile[] = [];
    for await (const found of new Bun.Glob('*/*.json').scan({ cwd: root })) {
      const [seam, name] = found.split('/') as [string, string];
      const data = (await Bun.file(join(root, found)).json()) as { bench?: string; symbols?: { id: string }[] };
      out.push({ file: `benchmarks/${found}`, seam, bench: data.bench ?? name.slice(0, -'.json'.length), symbols: (data.symbols ?? []).map((s) => s.id) });
    }
    return out.sort((a, b) => (a.file < b.file ? -1 : 1));
  }
}

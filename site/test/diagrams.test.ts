/** Diagrams are drawn in the reader's browser, so a broken one no longer fails the build: these tests catch it. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { drawDiagram, type Renderer, type Theme } from '../src/scripts/draw-diagram.ts';
import { loadGuideData } from '../src/model/data.ts';
import { architectureDiagram, seamDiagram } from '../src/model/mermaid.ts';
import { seamView } from '../src/model/views.ts';

// Mermaid sanitizes labels through the DOM, even to parse. Only this file gets one.
beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

const figure = (code = 'flowchart LR\n  a --> b'): HTMLElement => {
  const el = document.createElement('figure');
  el.dataset.code = code;
  el.innerHTML = '<div class="drawing"></div><p class="status">Drawing the diagram…</p>';
  return el;
};

describe('drawing a diagram', () => {
  test('puts the drawing in the figure and hides the status', async () => {
    const calls: [string, Theme][] = [];
    const render: Renderer = async (_id, code, theme) => (calls.push([code, theme]), '<svg></svg>');
    const el = figure();
    await drawDiagram(el, render, 'dark');
    expect(calls).toEqual([['flowchart LR\n  a --> b', 'dark']]);
    expect(el.querySelectorAll('.drawing svg').length).toBe(1);
    expect(el.querySelector<HTMLElement>('.status')!.hidden).toBe(true);
  });

  test('a new theme replaces the drawing', async () => {
    const render: Renderer = async (_id, _code, theme) => `<svg data-theme="${theme}"></svg>`;
    const el = figure();
    await drawDiagram(el, render, 'default');
    await drawDiagram(el, render, 'dark');
    expect([...el.querySelectorAll('.drawing svg')].map((s) => s.getAttribute('data-theme'))).toEqual(['dark']);
  });

  test('an older drawing that finishes late does not replace a newer one', async () => {
    let finishOld = (_svg: string) => {};
    const render: Renderer = (_id, _code, theme) => (theme === 'default' ? new Promise((r) => (finishOld = r)) : Promise.resolve('<svg data-theme="dark"></svg>'));
    const el = figure();
    const old = drawDiagram(el, render, 'default');
    await drawDiagram(el, render, 'dark');
    finishOld('<svg data-theme="default"></svg>');
    await old;
    expect(el.querySelector('.drawing svg')!.getAttribute('data-theme')).toBe('dark');
  });

  test('a diagram that fails says so', async () => {
    const el = figure();
    await drawDiagram(el, () => Promise.reject(new Error('no')), 'default');
    expect(el.querySelector('.status')!.textContent).toBe("This diagram couldn't be drawn.");
    expect(el.querySelector<HTMLElement>('.status')!.hidden).toBe(false);
  });
});

describe('every diagram on the site is valid Mermaid', () => {
  const invalid = async (diagrams: [string, string][]) => {
    const { default: mermaid } = await import('mermaid');
    const bad: string[] = [];
    for (const [name, code] of diagrams) await mermaid.parse(code).catch((e) => bad.push(`${name}: ${e}`));
    return bad;
  };

  test('the check refuses a broken diagram', async () => {
    expect(await invalid([['broken', 'flowchart LR\n  a --> [']])).toHaveLength(1);
  });

  test('the seam and architecture diagrams generated from the data', async () => {
    const d = await loadGuideData();
    const all = d.seams.flatMap((s): [string, string][] => {
      const seam = seamDiagram(seamView(s.id, 'wordpress', d), d);
      return [...(seam ? [[`seam ${s.id}`, seam] as [string, string]] : []), [`architecture ${s.id}`, architectureDiagram(s, d.crates)]];
    });
    expect(all.length).toBeGreaterThan(50);
    expect(await invalid(all)).toEqual([]);
  });

  test('the diagrams written in the content pages', async () => {
    const content = join(import.meta.dir, '..', '..', 'content');
    const written: [string, string][] = [];
    let tags = 0;
    for await (const file of new Bun.Glob('**/*.mdx').scan(content)) {
      const text = await Bun.file(join(content, file)).text();
      tags += text.match(/<Diagram\b/g)?.length ?? 0;
      for (const m of text.matchAll(/<Diagram\b[^>]*?code=\{`([^`]*)`\}/g)) written.push([file, m[1]!]);
    }
    expect(tags).toBeGreaterThan(0);
    expect(written).toHaveLength(tags);
    expect(await invalid(written)).toEqual([]);
  });
});

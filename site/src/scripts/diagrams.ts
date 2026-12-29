/**
 * Draws the page's diagrams with Mermaid, each when it is about to scroll into view, and again when the reader
 * changes the theme. Mermaid is only downloaded for the first one drawn.
 */
import { drawDiagram, type Renderer, type Theme } from './draw-diagram.ts';

const theme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'default');

const render: Renderer = async (id, code, theme) => {
  const { default: mermaid } = await import('mermaid');
  mermaid.initialize({ startOnLoad: false, theme, securityLevel: 'strict', suppressErrorRendering: true });
  return (await mermaid.render(id, code)).svg;
};

const shown = new Set<HTMLElement>();
const nearby = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      nearby.unobserve(target);
      shown.add(target as HTMLElement);
      void drawDiagram(target as HTMLElement, render, theme());
    }
  },
  { rootMargin: '400px' },
);
for (const figure of document.querySelectorAll('figure.diagram')) nearby.observe(figure);

let drawnIn = theme();
new MutationObserver(() => {
  if (theme() === drawnIn) return;
  drawnIn = theme();
  for (const figure of shown) void drawDiagram(figure, render, drawnIn);
}).observe(document.documentElement, { attributeFilter: ['data-theme'] });

/** Draws one diagram into its `<figure>` (Diagram.astro). The renderer is passed in, so tests need no Mermaid. */
export type Theme = 'default' | 'dark';
/** Mermaid text to SVG. `id` must be unique on the page. */
export type Renderer = (id: string, code: string, theme: Theme) => Promise<string>;

let drawings = 0;
/** Each figure's newest drawing, so one started earlier can't replace it. */
const newest = new WeakMap<HTMLElement, number>();

export async function drawDiagram(figure: HTMLElement, render: Renderer, theme: Theme): Promise<void> {
  const drawing = figure.querySelector<HTMLElement>('.drawing')!;
  const status = figure.querySelector<HTMLElement>('.status')!;
  const n = ++drawings;
  newest.set(figure, n);
  try {
    const svg = await render(`diagram-${n}`, figure.dataset.code ?? '', theme);
    if (newest.get(figure) !== n) return;
    drawing.innerHTML = svg;
    status.hidden = true;
  } catch (e) {
    if (newest.get(figure) !== n) return;
    console.error(e);
    drawing.replaceChildren();
    status.textContent = "This diagram couldn't be drawn.";
    status.hidden = false;
  }
}

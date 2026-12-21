import common from './preview.css?raw';
import { loadDesign } from './design.js';
import { textStyle } from './web.js';

function baseStyles({ web }) {
  return `@font-face {
  font-family: ${JSON.stringify(web.font)};
  src: url("./fonts/${web.fontFile}");
  font-weight: ${web.fontWeightRange.join(' ')};
  font-display: swap;
}
html:has(.guide) { background-color: ${web.guide['guide-background']}; }
.guide {
  --edge: ${web.borderPx}px;
  --emphasis: var(--ds-sys-typescale-title-small-weight);
  --data-size: var(--ds-sys-typescale-body-medium-size);
  --font: ${JSON.stringify(web.font)}, system-ui, sans-serif;
${Object.entries(web.guide).map(([key, value]) => `  --${key}: ${value};`).join('\n')}
  ${textStyle('body-large')}
}
.guide .scale { ${textStyle('body-medium')} }
.guide h3 { ${textStyle('title-small')} }`;
}

export function preview(className, createPage) {
  return {
    parameters: {
      layout: 'fullscreen',
      controls: { disable: true },
      actions: { disable: true },
      interactions: { disable: true },
      docs: { source: { type: 'dynamic', language: 'html' } },
    },
    loaders: [async () => ({ design: await loadDesign() })],
    render: (_, { name, loaded: { design } }) => {
      const { html, css } = createPage(design);
      return `<style>\n${common}\n${baseStyles(design)}\n${css}</style>
        <main class="guide ${className}" lang="ru">
          <h1>${name}</h1>
          <section>${html}</section>
        </main>`;
    },
  };
}

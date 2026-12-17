import common from './preview.css?raw';
import { loadDesign } from './design.js';
import { rem, scaledSize, textStyle, variables } from './web.js';

function dimensions(values, scale) {
  return Object.fromEntries(Object.entries(values)
    .filter(([, value]) => value !== null)
    .map(([name, value]) => [name.replaceAll('.', '-'), scaledSize(value, scale)]));
}

function baseStyles({ web, themes, type, spacing, radii }) {
  const data = type['ds.sys.typescale.body-medium'];
  const heading = type['ds.sys.typescale.title-small'];
  return `.guide {
  --edge: ${web.borderPx}px;
  --emphasis: ${heading.weight};
  --data-size: ${rem(data.size)};
  --font: ${JSON.stringify(web.font)}, system-ui, sans-serif;
${variables(web.guide)}
${variables(themes[0].colors)}
${variables(dimensions(spacing, 'spacing'))}
${variables(dimensions(radii, 'radius'), 'radius-')}
  ${textStyle(type['ds.sys.typescale.body-large'])}
}
.guide .scale { ${textStyle(data)} }
.guide h3 { ${textStyle(heading)} }`;
}

export function preview(className, createPage, options) {
  return {
    parameters: {
      layout: 'fullscreen',
      controls: { disable: true },
      actions: { disable: true },
      interactions: { disable: true },
      docs: { source: { type: 'dynamic', language: 'html' } },
    },
    loaders: [async () => ({ design: await loadDesign(options) })],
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

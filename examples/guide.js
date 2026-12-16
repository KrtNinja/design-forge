import common from './guide.css?raw';
import { loadDocuments } from './documents.js';
import { textStyle, variables } from './web.js';

function dimensions(values, unit) {
  return Object.fromEntries(Object.entries(values)
    .filter(([, value]) => value !== null)
    .map(([name, value]) => [name, `calc(${value} * var(--${unit}))`]));
}

function baseStyles({ web, themes, type, distances, radii }) {
  const data = type['md.sys.typescale.body-medium'];
  const heading = type['md.sys.typescale.title-small'];
  return `.guide {
  --u: calc(${web.unitRem}rem * var(--scale, 1));
  --edge: ${web.borderPx}px;
  --emphasis: ${heading.weight};
  --data-size: ${data.size / 16}rem;
  --data-line: calc(${data['line-height']} / ${data.size});
  --font: ${JSON.stringify(web.font)}, system-ui, sans-serif;
${variables(web.guide)}
${variables(themes[0].colors)}
${variables(dimensions(distances, 'space'), 'space-')}
${variables(dimensions(radii, 'radius-unit'), 'radius-')}
  ${textStyle(type['md.sys.typescale.body-large'])}
}
.guide .scale { ${textStyle(data)} }
.guide h3 { ${textStyle(heading)} }`;
}

export function documented(createPage, options) {
  return {
    parameters: {
      layout: 'fullscreen',
      controls: { disable: true },
      actions: { disable: true },
      interactions: { disable: true },
      docs: { source: { type: 'dynamic', language: 'html' } },
    },
    loaders: [async () => ({ docs: await loadDocuments(options) })],
    render: (_, { loaded: { docs } }) => {
      const { html, css } = createPage(docs);
      const content = html.replace(/<!-- rule:([\w-]+) -->/g, (_, key) => {
        if (!docs.rules[key]) throw new Error(`В docs отсутствует правило «${key}»`);
        return docs.rules[key];
      });
      return `<style>\n${common}\n${baseStyles(docs)}\n${css}</style>\n${content}`;
    },
  };
}

export function diagram({ background, drawing }) {
  return `<svg class="diagram" aria-hidden="true" viewBox="0 0 480 212" style="background:${background}">${drawing}</svg>`;
}

export function header(topic) {
  return `<header>
    <div><h1>${topic.title}</h1><!-- rule:${topic.rule} --></div>
    ${diagram(topic)}
  </header>`;
}

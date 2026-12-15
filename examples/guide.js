import common from './guide.css?raw';
import { loadDocuments } from './documents.js';
import { textStyle, variables } from './web.js';

function dimensions(values, unit) {
  return Object.fromEntries(Object.entries(values)
    .filter(([, value]) => value !== null)
    .map(([name, value]) => [name, `calc(${value} * var(--${unit}))`]));
}

function baseStyles({ web, themes, type, distances, radii }) {
  return `.guide {
  --u: calc(${web.unitRem}rem * var(--scale, 1));
  --edge: ${web.borderPx}px;
  --emphasis: ${type.group.weight};
  --data-size: ${type.data.size / 16}rem;
  --data-line: calc(${type.data.line} / ${type.data.size});
  --font: ${JSON.stringify(web.font)}, system-ui, sans-serif;
${variables(web.guide)}
${variables(themes[0].colors)}
${variables(dimensions(distances, 'space'), 'space-')}
${variables(dimensions(radii, 'radius-unit'), 'radius-')}
  ${textStyle(type.body)}
}
.guide .scale { ${textStyle(type.data)} }
.guide h3 { ${textStyle(type.group)} }`;
}

export function documented(createPage, pagePath) {
  return {
    parameters: {
      layout: 'fullscreen',
      controls: { disable: true },
      actions: { disable: true },
      interactions: { disable: true },
      docs: { source: { type: 'dynamic', language: 'html' } },
    },
    loaders: [async () => ({ docs: await loadDocuments(pagePath) })],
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

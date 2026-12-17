import common from './guide.css?raw';
import { loadDocuments } from './documents.js';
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
  --data-line: calc(${data['line-height']} / ${data.size});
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
        if (!docs.rules[key]) throw new Error(`В design-system-foundations.md отсутствует правило «${key}»`);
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

import common from './guide.css?raw';
import web from '../docs/web.json';
import { exampleU } from './web.js';

const units = `.guide {
  --u: calc(${web.unitRem}rem * var(--scale, 1));
  --edge: ${web.borderPx}px;
}`;

export function guide(html, css) {
  const page = html.replaceAll('<!-- example-u -->', exampleU.toLocaleString('ru-RU'))
    .replaceAll('<!-- border -->', web.borderPx);
  const code = `<style>\n${units}\n${common}\n${css}</style>\n${page}`;
  return {
    parameters: {
      layout: 'fullscreen',
      controls: { disable: true },
      actions: { disable: true },
      interactions: { disable: true },
      docs: { source: { code, language: 'html' } },
    },
    render: () => code,
  };
}

export function diagram({ background, drawing }) {
  return `<svg class="diagram" aria-hidden="true" viewBox="0 0 480 212" style="background:${background}">${drawing}</svg>`;
}

export function header(topic) {
  return `<header>
    <div><h1>${topic.title}</h1><p>${topic.description}</p></div>
    ${diagram(topic)}
  </header>`;
}

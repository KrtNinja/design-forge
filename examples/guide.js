import common from './guide.css?raw';

export function guide(html, css) {
  const code = `<style>\n${common}\n${css}</style>\n${html}`;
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

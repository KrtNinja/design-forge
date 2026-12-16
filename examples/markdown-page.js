import { Marked } from 'marked';
import { diagram } from './guide.js';

export function markdownPage(docs, { topic, className, demos, stories = {}, navigation, navLabel }) {
  const { pagePath, content } = docs;
  const folder = pagePath.slice(0, pagePath.lastIndexOf('/') + 1);
  const markdown = new Marked({
    renderer: {
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        if (Object.hasOwn(stories, href)) {
          const selected = folder + href === pagePath ? ' aria-current="page"' : '';
          return `<a target="_top" href="./?path=/story/${stories[href]}"${selected}>${label}</a>`;
        }
        const url = href.startsWith('https://') ? href : `./docs/${folder}${href}`;
        return `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
      },
    },
  });
  const tokens = markdown.lexer(content);
  const start = tokens.findIndex(token => token.type === 'heading' && token.depth === 2);
  const intro = tokens.splice(0, start < 0 ? tokens.length : start);
  const nav = navigation
    ? `<nav class="sections" aria-label="${navLabel}">${markdown.parser(navigation)}</nav>` : '';
  const html = `<article class="guide ${className}" lang="ru">
    <header><div>${markdown.parser(intro)}</div>${diagram(topic)}</header>
    ${nav}
    <section>${markdown.parser(tokens)}</section>
  </article>`;

  return html.replace(/<!-- demo:([\w-]+)(?: ([\p{L}\d -]+))? -->/gu, (_, name, argument) => {
    if (!Object.hasOwn(demos, name)) throw new Error(`Нет примера «${name}» для ${pagePath}`);
    return demos[name](docs, argument);
  });
}

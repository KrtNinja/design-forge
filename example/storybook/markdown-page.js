import { Marked } from 'marked';
import { designFiles } from './documents.js';
import { diagram } from './guide.js';

export function markdownPage(docs, { topic, className, demos, stories = {}, navigation, navLabel }) {
  const { pagePath, content } = docs;
  const folder = pagePath.slice(0, pagePath.lastIndexOf('/') + 1);
  const anchors = new Set();
  const markdown = new Marked({
    renderer: {
      heading({ text, tokens, depth }) {
        const id = text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replaceAll(' ', '-');
        if (!anchors.delete(id)) return false;
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        // У Storybook по умолчанию target="_parent". Переход по странице должен остаться внутри примера.
        if (href.startsWith('#')) return `<a href="${encodeURI(href)}" target="_self">${label}</a>`;
        if (Object.hasOwn(stories, href)) {
          const selected = folder + href === pagePath ? ' aria-current="page"' : '';
          return `<a target="_top" href="./?path=/story/${stories[href]}"${selected}>${label}</a>`;
        }
        const url = href.startsWith('https://') ? href : `./${folder}${href}`;
        return `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
      },
    },
  });
  const tokens = markdown.lexer(content);
  markdown.walkTokens(tokens, token => {
    if (token.type === 'link' && token.href.startsWith('#')) anchors.add(token.href.slice(1));
  });
  const start = tokens.findIndex(token => token.type === 'heading' && token.depth === 2);
  const intro = tokens.splice(0, start < 0 ? tokens.length : start);
  const nav = navigation
    ? `<nav class="sections" aria-label="${navLabel}">${markdown.parser(navigation)}</nav>` : '';
  const file = designFiles[topic.rule];
  const data = file
    ? `<p>Данные примера — <a href="./${file}" target="_blank" rel="noopener">${file.split('/').at(-1)}</a></p>` : '';
  const html = `<article class="guide ${className}" lang="ru">
    <header><div>${markdown.parser(intro)}</div>${diagram(topic)}</header>
    ${nav}
    <section>${markdown.parser(tokens)}${data}</section>
  </article>`;

  return html.replace(/<!-- demo:([\w-]+)(?: ([\p{L}\d -]+))? -->/gu, (_, name, argument) => {
    if (!Object.hasOwn(demos, name)) throw new Error(`Нет примера «${name}» для ${pagePath}`);
    return demos[name](docs, argument);
  });
}

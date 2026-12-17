import { Marked } from 'marked';
import { designFiles } from './documents.js';
import { diagram } from './guide.js';
import { topics } from './styles.js';

// Справочные документы открываются в той же сборке, без отдельного пункта меню.
const references = { 'README.md': 'core/README.md', 'tokens.md': 'core/tokens.md' };

export function referencePage(search) {
  const name = new URLSearchParams(search).get('reference');
  return Object.hasOwn(references, name) ? references[name] : null;
}

function currentAnchor() {
  const hash = globalThis.location?.hash ?? '';
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return '';
  }
}

export function markdownPage(docs, { topic, className, demos, stories = {}, navigation, navLabel }) {
  const { pagePath, content } = docs;
  const folder = pagePath.slice(0, pagePath.lastIndexOf('/') + 1);
  const anchors = new Set();
  const reference = !topic;
  const target = currentAnchor();
  if (target) {
    anchors.add(target);
    requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView());
  }
  const markdown = new Marked({
    renderer: {
      heading({ text, tokens, depth }) {
        const id = text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replaceAll(' ', '-');
        if (!reference && !anchors.delete(id)) return false;
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        // У Storybook по умолчанию target="_parent". Переход по странице должен остаться внутри примера.
        if (href.startsWith('#')) return `<a href="${encodeURI(href)}" target="_self">${label}</a>`;
        const [path, section] = href.split('#');
        const name = path.replace(/^\.\.\//, '');
        const anchor = section ? '#' + encodeURIComponent(section) : '';
        if (Object.hasOwn(references, name)) {
          return `<a href="./iframe.html?id=стили-обзор--overview&viewMode=story&reference=${name}${anchor}" target="_blank" rel="noopener">${label}</a>`;
        }
        const story = stories[path] ?? (reference && Object.values(topics).find(item => item.page === folder + path)?.id);
        if (story && anchor) {
          return `<a href="./iframe.html?id=${story}&viewMode=story${anchor}" target="_blank" rel="noopener">${label}</a>`;
        }
        if (story) {
          const selected = folder + path === pagePath ? ' aria-current="page"' : '';
          return `<a target="_top" href="./?path=/story/${story}"${selected}>${label}</a>`;
        }
        const url = href.startsWith('https://') ? href : `./${folder}${href}`;
        return `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
      },
    },
  });
  const tokens = markdown.lexer(content);
  if (reference) return `<article class="guide reference" lang="ru"><section>${markdown.parser(tokens)}</section></article>`;
  markdown.walkTokens(tokens, token => {
    if (token.type === 'link' && token.href.startsWith('#')) anchors.add(token.href.slice(1));
  });
  const start = tokens.findIndex(token => token.type === 'heading' && token.depth === 2);
  const intro = tokens.splice(0, start < 0 ? tokens.length : start);
  const nav = navigation
    ? `<nav class="sections" aria-label="${navLabel}">${markdown.parser(navigation)}</nav>` : '';
  const file = designFiles[topic.data];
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

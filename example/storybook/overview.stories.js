import css from './overview.css?raw';
import { documented, diagram } from './guide.js';
import { markdownPage, referencePage } from './markdown-page.js';
import { topics } from './styles.js';

export default { title: 'Стили/Обзор' };

const illustration = diagram({
  background: 'var(--overview-background)',
  drawing: `<path fill="var(--primary)" d="M0 0h160v52a80 80 0 0 1-160 0Z"/>
    <path fill="var(--art-right)" d="M0 212a80 80 0 0 1 160 0Z"/>
    <path fill="color-mix(in srgb, var(--primary) 28%, var(--guide-background))" d="M160 0h160a160 160 0 0 1-160 160Z"/>
    <circle cx="240" cy="212" r="76" fill="var(--art-highlight)"/>
    <rect x="320" y="-50" width="160" height="156" rx="78" fill="var(--art-highlight)"/>
    <path fill="var(--primary)" d="M320 212a106 106 0 0 1 106-106h54v106Z"/>`,
});

function overview({ cards }) {
  const names = cards.map(({ title }, i) => i ? title[0].toLowerCase() + title.slice(1) : title);
  const list = new Intl.ListFormat('ru').format(names);
  const links = cards.map(card => `<a target="_top" href="./?path=/story/${card.id}">
    ${diagram(card)}
    <h2>${card.title}</h2>
    ${card.intro}
  </a>`).join('\n');

  return { html: `<main class="guide" lang="ru">
    <header>
      <div><h1>Стили</h1><p>${list} задают внешний вид интерфейса.</p></div>
      ${illustration}
    </header>
    <nav class="topics" aria-label="Стили интерфейса">${links}</nav>
  </main>`, css };
}

const reference = referencePage(globalThis.location?.search);

function showReference(docs) {
  const html = markdownPage(docs, {
    stories: { 'colors/custom-brand.md': 'стили-цвет-цветовая-схема--custom-brand', 'colors/color-roles.md': topics.color.id },
  });
  return { html, css };
}

export const Overview = {
  name: 'Обзор',
  ...(reference ? documented(showReference, { pagePath: reference }) : documented(overview, { overview: true })),
};

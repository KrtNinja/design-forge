import css from './overview.css?raw';
import { documented, diagram, header } from './guide.js';
import { topics } from './styles.js';

export default { title: 'Стили/Обзор' };

const intro = header({
  title: 'Стили',
  rule: 'overview',
  background: 'var(--overview-background)',
  drawing: `<path fill="var(--primary)" d="M0 0h160v52a80 80 0 0 1-160 0Z"/>
    <path fill="var(--art-right)" d="M0 212a80 80 0 0 1 160 0Z"/>
    <path fill="color-mix(in srgb, var(--primary) 28%, var(--guide-background))" d="M160 0h160a160 160 0 0 1-160 160Z"/>
    <circle cx="240" cy="212" r="76" fill="var(--art-highlight)"/>
    <rect x="320" y="-50" width="160" height="156" rx="78" fill="var(--art-highlight)"/>
    <path fill="var(--primary)" d="M320 212a106 106 0 0 1 106-106h54v106Z"/>`,
});

const cards = colorTitle => Object.values(topics).map(topic => `<a target="_top" href="./?path=/story/${topic.id}">
  ${diagram(topic)}
  <h2>${topic === topics.color ? colorTitle : topic.title}</h2>
  <!-- rule:${topic.rule} -->
</a>`).join('\n');

export const Overview = {
  name: 'Обзор',
  ...documented(({ colorTitle }) => ({ html: `<main class="guide" lang="ru">${intro}
  <nav class="topics" aria-label="Стили интерфейса">${cards(colorTitle)}</nav>
</main>`, css })),
};

import css from './overview.css?raw';
import { guide, diagram, header } from './guide.js';
import { topics } from './styles.js';

export default { title: 'Styles/Обзор' };

const intro = header({
  title: 'Styles',
  description: 'Цвет, глубина, иконки, скругления и типографика задают внешний вид интерфейса Strict.',
  background: '#123d40',
  drawing: `<path fill="#10bf6a" d="M0 0h160v52a80 80 0 0 1-160 0Z"/>
    <path fill="#8ad2ff" d="M0 212a80 80 0 0 1 160 0Z"/>
    <path fill="#b9f1d8" d="M160 0h160a160 160 0 0 1-160 160Z"/>
    <circle cx="240" cy="212" r="76" fill="#ffcb83"/>
    <rect x="320" y="-50" width="160" height="156" rx="78" fill="#ffcb83"/>
    <path fill="#10bf6a" d="M320 212a106 106 0 0 1 106-106h54v106Z"/>`,
});

const cards = Object.values(topics).map(topic => `<a target="_top" href="./?path=/story/${topic.id}">
  ${diagram(topic)}
  <h2>${topic.title}</h2>
  <p>${topic.description}</p>
</a>`).join('\n');

export const Overview = {
  name: 'Обзор',
  ...guide(`<main class="guide" lang="ru">${intro}
  <nav class="topics" aria-label="Стили интерфейса">${cards}</nav>
</main>`, css),
};

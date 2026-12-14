import scale from '../docs/typography-scale.json';
import { guide, header } from './guide.js';
import { topics } from './styles.js';
import css from './typography.css?raw';
import html from './typography.html?raw';

const rows = Object.entries(scale).map(([role, { name, size, line, weight }]) =>
  `<tr><th scope="row" class="type-${role}">${name}</th><td>${size}/${line}</td><td>${weight}</td></tr>`);

const styles = Object.entries(scale).map(([role, { size, line, weight }]) =>
  `.typography .type-${role} {
  font-size: calc(${size / 4} * var(--t));
  line-height: calc(${line} / ${size});
  font-weight: ${weight};
}`);

const page = html.replace('<!-- header -->', header(topics.typography))
  .replace('<!-- scale -->', rows.join('\n'));

export default { title: 'Styles/Типографика' };

export const Screen = {
  name: 'Типографика',
  ...guide(page, css + styles.join('\n')),
};

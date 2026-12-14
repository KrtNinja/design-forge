import scale from '../docs/typography-scale.json';
import { guide, header } from './guide.js';
import { topics } from './styles.js';
import { textStyle } from './web.js';
import css from './typography.css?raw';
import html from './typography.html?raw';

function pair({ sizeT, lineT }) {
  return [sizeT, lineT].map(n => n.toLocaleString('ru-RU') + 'T').join(' / ');
}

const rows = Object.entries(scale).map(([role, style]) =>
  `<tr><th scope="row" class="type-${role}">${style.name}</th>
    <td>${pair(style)}</td><td>${style.weight}</td></tr>`);

const styles = Object.entries(scale).map(([role, style]) =>
  `.typography .type-${role} {
  ${textStyle(style)}
}`);

const page = html.replace('<!-- header -->', header(topics.typography))
  .replace('<!-- scale -->', rows.join('\n'));

export default { title: 'Стили/Типографика' };

export const Screen = {
  name: 'Типографика',
  ...guide(page, css + styles.join('\n')),
};

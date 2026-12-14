import scale from '../docs/typography-scale.json';
import { guide, header } from './guide.js';
import { topics } from './styles.js';
import { exampleU, textStyle } from './web.js';
import css from './typography.css?raw';
import html from './typography.html?raw';

function pair({ sizeT, lineT }, unit) {
  return [sizeT, lineT].map(n => (n * unit).toLocaleString('ru-RU')).join(' / ');
}

const rows = Object.entries(scale).map(([role, style]) =>
  `<tr><th scope="row" class="type-${role}">${style.name}</th>
    <td>${pair(style, 1)}</td><td>${pair(style, exampleU)}</td><td>${style.weight}</td></tr>`);

const styles = Object.entries(scale).map(([role, style]) =>
  `.typography .type-${role} {
  ${textStyle(style)}
}`);

const page = html.replace('<!-- header -->', header(topics.typography))
  .replace('<!-- scale -->', rows.join('\n'))
  .replace('<!-- enlarged -->', pair(scale.data, exampleU * 1.25));

export default { title: 'Стили/Типографика' };

export const Screen = {
  name: 'Типографика',
  ...guide(page, css + styles.join('\n')),
};

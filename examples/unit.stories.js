import { guide } from './guide.js';
import { unitPx } from './web.js';
import web from '../docs/web.json';
import css from './unit.css?raw';
import html from './unit.html?raw';

const roots = [16, 18, 20];
const choices = roots.map(root =>
  `<label><input type="radio" name="size" value="${root}"${root === 16 ? ' checked' : ''}>${root} px</label>`);
const measures = roots.map(root => {
  const u = unitPx(root);
  return `<div class="measures" data-root="${root}" style="--u: ${u}px">
    <span>U</span><i class="unit"></i><span>${u.toLocaleString('ru-RU')} px</span>
    <span>6U</span><i class="six-units"></i><span>${(6 * u).toLocaleString('ru-RU')} px</span>
  </div>`;
});
const styles = roots.map(root =>
  `.unit-example:has([value="${root}"]:checked) [data-root="${root}"] { display: grid; }`);
const page = html.replace('<!-- factor -->', web.unitRem.toLocaleString('ru-RU'))
  .replace('<!-- choices -->', choices.join('\n'))
  .replace('<!-- measures -->', measures.join('\n'));

export default { title: 'Основы/Единицы и масштаб' };

export const Unit = {
  name: 'Единицы и масштаб',
  ...guide(page, css + styles.join('\n')),
};

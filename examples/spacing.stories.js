import { guide } from './guide.js';
import css from './spacing.css?raw';
import html from './spacing.html?raw';
import scale from '../docs/spacing-scale.json';

function rows(steps) {
  return steps.map(({ units, use }) => `
    <tr>
      <th scope="row">${units.toLocaleString('ru-RU')}U</th>
      <td><span class="spacing-value">${units * 4} px</span><i aria-hidden="true" style="--steps: ${units}"></i></td>
      <td>${use}</td>
    </tr>`).join('');
}

const page = html.replace('<!-- layout -->', rows(scale.layout))
  .replace('<!-- detail -->', rows(scale.detail));

export default { title: 'Основы/Отступы' };

export const Overview = {
  name: 'Отступы',
  ...guide(page, css),
};

import type from '../docs/typography-scale.json';
import { textStyle } from './web.js';
import { guide, header } from './guide.js';
import { topics } from './styles.js';
import css from './spacing.css?raw';
import html from './spacing.html?raw';
import scale from '../docs/spacing-scale.json';

function rows(steps) {
  return steps.map(({ units, use }) => `
    <tr>
      <th scope="row"><span class="spacing-value">${units.toLocaleString('ru-RU')}U</span><i aria-hidden="true" style="--steps: ${units}"></i></th>
      <td>${use}</td>
    </tr>`).join('');
}

const page = html.replace('<!-- header -->', header(topics.spacing))
  .replace('<!-- layout -->', rows(scale.layout))
  .replace('<!-- detail -->', rows(scale.detail));

const styles = `.spacing-guide .spacing-program h3 { ${textStyle(type.group)} }
.spacing-guide .spacing-program p { ${textStyle(type.data)} }`;

export default { title: 'Стили/Отступы' };

export const Spacing = {
  name: 'Отступы',
  ...guide(page, css + styles),
};

import type from '../docs/typography-scale.json';
import { exampleU, textStyle } from './web.js';
import { guide, header } from './guide.js';
import { topics } from './styles.js';
import scale from '../docs/icon-scale.json';
import css from './icons.css?raw';
import html from './icons.html?raw';

function iconSize(step) {
  return `calc(${step.units} * var(--${step.base.toLowerCase()}))`;
}

const steps = Object.values(scale).map(step => `<li>
  <div class="scale-sample" style="--size: ${iconSize(step)}">
    <svg aria-hidden="true" viewBox="0 0 24 24"><use href="#strict-clock"/></svg>
    <strong>${step.units}${step.base} · ${(step.units * exampleU).toLocaleString('ru-RU')} px</strong>
  </div>
  <h3>${step.name}</h3>
  <p>${step.use}</p>
</li>`).join('\n');

const page = html.replace('<!-- scale -->', steps)
  .replace('class="icon-line"', `class="icon-line" style="--inline-icon: ${iconSize(scale.body)}"`);

export default { title: 'Стили/Иконки' };

export const Icons = {
  name: 'Иконки',
  ...guide(page.replace('<!-- header -->', header(topics.icons)), css + `.icon-guide .icon-line { ${textStyle(type.body)} }`),
};

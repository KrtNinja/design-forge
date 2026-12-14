import { exampleU } from './web.js';
import { guide, header } from './guide.js';
import { topics } from './styles.js';
import scale from '../docs/geometry-scale.json';
import css from './geometry.css?raw';
import html from './geometry.html?raw';

const steps = scale.map(({ name, units, use }) => {
  const full = units === null;
  const radius = full ? '9999px' : `calc(${units} * var(--radius-unit))`;
  const size = full ? '½ меньшей стороны' : `${units}U · ${(units * exampleU).toLocaleString('ru-RU')} px`;
  return `<li>
    <div class="sample-stage" aria-hidden="true"><span style="border-radius: ${radius}"></span></div>
    <h3>${name}</h3>
    <p class="sample-size">${size}</p>
    <p>${use}</p>
  </li>`;
}).join('\n');

const page = html.replace('<!-- steps -->', steps);

export default { title: 'Стили/Скругления' };

export const Geometry = {
  name: 'Скругления',
  ...guide(page.replace('<!-- header -->', header(topics.geometry)), css),
};

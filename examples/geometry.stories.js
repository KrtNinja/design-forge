import { documented, header } from './guide.js';
import { topics } from './styles.js';
import css from './geometry.css?raw';
import html from './geometry.html?raw';

export default { title: 'Стили/Скругления' };

export const Geometry = {
  name: 'Скругления',
  ...documented(({ geometry: scale, radii }) => {
    const steps = scale.map(({ name, units, use }) => {
      const full = units === null;
      const radius = full ? '9999px' : `calc(${units} * var(--radius-unit))`;
      const size = full ? '½ меньшей стороны' : `${units.toLocaleString('ru-RU')}U`;
      return `<li>
        <div class="sample-stage" aria-hidden="true"><span style="border-radius: ${radius}"></span></div>
        <h3>${name}</h3>
        <p class="sample-size">${size}</p>
        <p>${use}</p>
      </li>`;
    }).join('\n');

    const page = html.replace('<!-- steps -->', steps)
      .replace('<!-- outer -->', radii.medium.toLocaleString('ru-RU') + 'U')
      .replace('<!-- joint -->', radii.joint.toLocaleString('ru-RU') + 'U');

    return { html: page.replace('<!-- header -->', header(topics.geometry)), css };
  }),
};

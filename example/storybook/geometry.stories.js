import { documented, header } from './guide.js';
import { topics } from './styles.js';
import css from './geometry.css?raw';
import html from './geometry.html?raw';

export default { title: 'Стили/Скругления' };

export const Geometry = {
  name: 'Скругления',
  ...documented(({ geometry: scale, radii }) => {
    const steps = scale.map(({ id, name, size, use }) => {
      const full = size === null;
      const radius = full ? '9999px' : `var(--radius-${id})`;
      const label = full ? '½ меньшей стороны' : size.toLocaleString('ru-RU');
      return `<li>
        <div class="sample-stage" aria-hidden="true"><span style="border-radius: ${radius}"></span></div>
        <h3>${name}</h3>
        <p class="sample-size">${label}</p>
        <p>${use}</p>
      </li>`;
    }).join('\n');

    const page = html.replace('<!-- steps -->', steps)
      .replace('<!-- outer -->', radii.medium.toLocaleString('ru-RU'))
      .replace('<!-- joint -->', radii.joint.toLocaleString('ru-RU'));

    return { html: page.replace('<!-- header -->', header(topics.geometry)), css };
  }),
};

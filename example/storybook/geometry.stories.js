import { innerRadius, radiusForBox } from '../../core/shape/shape.js';
import { shapePage } from './documents.js';
import { documented } from './guide.js';
import { markdownPage } from './markdown-page.js';
import { topics } from './styles.js';
import { rem } from './web.js';
import css from './geometry.css?raw';

const number = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 15, useGrouping: false }).format;

function radiusLabel(value, actual) {
  return value !== null && actual < value ? `${number(value)} → ${number(actual)}` : number(actual);
}

function choices(name, legend, options) {
  return `<fieldset>
    <legend>${legend}</legend>
    <div class="shape-options">${options.map(({ label, sample }, index) => `
      <label><input type="radio" name="${name}" value="${index}"${index === 0 ? ' checked' : ''}>${label}</label>
      ${sample}`).join('')}
    </div>
  </fieldset>`;
}

function scale({ radii }) {
  const boxes = [['Прямоугольник', 88, 44], ['Квадрат', 44, 44], ['Метка', 64, 24]];
  return choices('shape', 'Форма и размер образца', boxes.map(([name, width, height]) => {
    const steps = Object.entries(radii).map(([id, value]) => {
      const actual = radiusForBox(value, width, height);
      const radius = value === null ? rem(actual) : `var(--radius-${id})`;
      return `<li>
        <div class="sample-stage" aria-hidden="true"><i style="border-radius: ${radius}"></i></div>
        <code>${id}</code> <strong>${radiusLabel(value, actual)}</strong>
      </li>`;
    });
    return {
      label: `${name} · ${width} × ${height}`,
      sample: `<ul class="radius-scale" style="--width: ${rem(width)}; --height: ${rem(height)}">${steps.join('')}</ul>`,
    };
  }));
}

function group({ radii, spacing }) {
  const width = 48;
  const height = 32;
  const radius = radiusLabel(radii.medium, radiusForBox(radii.medium, width, height));
  const parts = `<div class="parts" aria-hidden="true" style="--width: ${rem(width)}; --height: ${rem(height)}"><i></i><i></i><i></i></div>`;
  return `<div class="shape-groups">
    <figure class="joined">${parts}
      <figcaption>Снаружи <code>medium</code> · ${radius}, на стыках <code>none</code> · ${number(radii.none)}</figcaption>
    </figure>
    <figure class="separate">${parts}
      <figcaption>У каждой части <code>medium</code> · ${radius}, промежуток <code>space50</code> · ${number(spacing['ds.sys.measurement.space50'])}</figcaption>
    </figure>
  </div>`;
}

function nested({ radii, spacing }) {
  const width = 160;
  const height = 96;
  const outer = radiusForBox(radii.large, width, height);
  return choices('inset', 'Расстояние между контурами', ['space50', 'space100', 'space200'].map(id => {
    const distance = spacing['ds.sys.measurement.' + id];
    const inner = innerRadius(outer, distance);
    const label = `<code>${id}</code> · ${number(distance)}`;
    if (2 * distance >= height) {
      return { label, sample: `<p>При высоте ${height} для внутреннего контура нет места. Уменьшите расстояние.</p>` };
    }
    return {
      label,
      sample: `<figure class="nested">
        <div aria-hidden="true" style="width: ${rem(width)}; height: ${rem(height)}; padding: ${rem(distance)}; border-radius: ${rem(outer)}">
          <i style="border-radius: ${rem(inner)}"></i>
        </div>
        <figcaption>Внешний радиус <code>large</code> · ${radiusLabel(radii.large, outer)}<br>
          Расстояние · ${number(distance)}<br>
          <strong>Внутренний радиус · ${number(inner)}</strong>
        </figcaption>
      </figure>`,
    };
  }));
}

export default { title: 'Стили/Скругления' };

export const Geometry = {
  name: 'Скругления',
  ...documented(docs => ({
    html: markdownPage(docs, {
      topic: topics.geometry, className: 'geometry-guide', demos: { scale, group, nested },
    }),
    css,
  }), { pagePath: shapePage }),
};

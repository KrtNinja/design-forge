import { guide } from './guide.js';
import { exampleU, textStyle } from './web.js';
import type from '../docs/typography-scale.json';
import web from '../docs/web.json';
import css from './sizing.css?raw';
import html from './sizing.html?raw';

const minimumU = 8;
const minimum = minimumU * exampleU;
const line = type.data.lineT * exampleU;
const padding = (minimum - line) / 2 - web.borderPx;
const styles = `.sizing-guide .sizing-sample {
  --minimum: calc(${minimumU} * var(--u));
  --line: calc(${type.data.lineT} * var(--u));
  ${textStyle(type.data)}
}`;
const page = html.replace('<!-- minimum -->', minimumU)
  .replace('<!-- line -->', type.data.lineT.toLocaleString('ru-RU'))
  .replace('<!-- formula -->', `(${minimum} − ${line} − 2 × ${web.borderPx}) / 2 = ${padding} px`)
  .replace('<!-- height -->', minimum + line);

export default { title: 'Основы/Размеры и границы' };

export const Size = {
  name: 'Размеры и границы',
  ...guide(page, css + styles),
};

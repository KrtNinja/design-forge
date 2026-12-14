import { guide } from './guide.js';
import { textStyle } from './web.js';
import type from '../docs/typography-scale.json';
import css from './sizing.css?raw';
import html from './sizing.html?raw';

const minimumU = 8;
const { lineT } = type.data;
const styles = `.sizing-guide .sizing-sample {
  --minimum: calc(${minimumU} * var(--u));
  --line: calc(${lineT} * var(--u));
  ${textStyle(type.data)}
}`;
const page = html.replace('<!-- minimum -->', minimumU)
  .replace('<!-- line -->', lineT.toLocaleString('ru-RU'))
  .replace('<!-- free -->', (minimumU - lineT).toLocaleString('ru-RU'))
  .replace('<!-- height -->', (minimumU + lineT).toLocaleString('ru-RU'));

export default { title: 'Основы/Размеры и границы' };

export const Size = {
  name: 'Размеры и границы',
  ...guide(page, css + styles),
};

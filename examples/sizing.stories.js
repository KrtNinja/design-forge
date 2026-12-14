import { guide } from './guide.js';
import { textRem, textStyle } from './web.js';
import web from './web.json';
import type from '../docs/typography-scale.json';
import css from './sizing.css?raw';
import html from './sizing.html?raw';

const minimumU = 8;
const lineU = textRem(type.data.line) / web.unitRem;
const styles = `.sizing-guide .sizing-sample {
  --minimum: calc(${minimumU} * var(--u));
  --line: calc(${lineU} * var(--u));
  ${textStyle(type.data)}
}`;
const page = html.replace('<!-- minimum -->', minimumU)
  .replace('<!-- line -->', lineU.toLocaleString('ru-RU'))
  .replace('<!-- free -->', (minimumU - lineU).toLocaleString('ru-RU'))
  .replace('<!-- height -->', (minimumU + lineU).toLocaleString('ru-RU'));

export default { title: 'Основы/Размеры и границы' };

export const Size = {
  name: 'Размеры и границы',
  ...guide(page, css + styles),
};

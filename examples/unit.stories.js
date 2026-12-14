import type from '../docs/typography-scale.json';
import icons from '../docs/icon-scale.json';
import { guide } from './guide.js';
import { iconSize, textStyle } from './web.js';
import css from './unit.css?raw';
import html from './unit.html?raw';

const page = html.replace('<!-- icon -->', `${icons.body.units}${icons.body.base}`);
const styles = `.unit-example .unit-row {
  --icon: ${iconSize(icons.body)};
  ${textStyle(type.body)}
}`;

export default { title: 'Основы/Единицы и масштаб' };

export const Unit = {
  name: 'Единицы и масштаб',
  ...guide(page, css + styles),
};

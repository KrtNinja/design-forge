import { guide } from './guide.js';
import css from './unit.css?raw';
import html from './unit.html?raw';

export default { title: 'Основы/Единицы и масштаб' };

export const Unit = {
  name: 'Единицы и масштаб',
  ...guide(html, css),
};

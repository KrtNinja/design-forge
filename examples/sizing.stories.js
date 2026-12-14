import { guide } from './guide.js';
import css from './sizing.css?raw';
import html from './sizing.html?raw';

export default { title: 'Основы/Размеры и границы' };

export const Size = {
  name: 'Размеры и границы',
  ...guide(html, css),
};

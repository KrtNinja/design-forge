import { colorPage } from './color-page.js';

export default { title: 'Стили/Цвет' };

export const Color = {
  name: 'Цветовые роли',
  ...colorPage('color-roles.md'),
};

import { colorPage, roles } from './color-page.js';

export default { title: 'Стили/Цвет' };

export const Color = { name: 'Цветовые роли', ...colorPage(roles, { elevation: true }) };

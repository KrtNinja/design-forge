import { colorPage, palette, match } from './color-page.js';

export default { title: 'Стили/Цвет/Цветовая схема' };

export const Baseline = { name: 'Палитра', ...colorPage(palette) };
export const CustomBrand = { name: 'Подбор цвета', ...colorPage(match) };

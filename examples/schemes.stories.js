import { colorPage } from './color-page.js';

export default { title: 'Стили/Цвет/Цветовая схема' };

export const Baseline = {
  name: 'Основа',
  ...colorPage('baseline.md'),
};

export const CustomBrand = {
  name: 'Своя схема',
  ...colorPage('custom-brand.md'),
};

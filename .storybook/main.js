import { globSync } from 'node:fs';

export default {
  framework: '@storybook/html-vite',
  // Вкладка Code показывает HTML и CSS текущего примера.
  addons: ['@storybook/addon-docs'],
  staticDirs: ['example-design', 'storybook/config', ...globSync('core/*/*.json')]
    .map(path => ({ from: `../${path}`, to: `/${path.replaceAll('\\', '/')}` })),
  stories: ['../storybook/*.stories.js'],
  storySorts: [{
    order: [
      'Стили', ['Обзор', 'Цвет', 'Тени и глубина', 'Иконки', 'Скругления', 'Типографика', 'Отступы'],
    ],
  }],
};

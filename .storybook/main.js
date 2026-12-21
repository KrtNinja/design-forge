import { watchTokens } from './tokens.js';

export default {
  framework: '@storybook/html-vite',
  // Вкладка Code показывает HTML и CSS текущего примера.
  addons: ['@storybook/addon-docs'],
  staticDirs: [
    { from: '../web/tokens.css', to: '/tokens.css' },
    { from: '../example-design/tokens.json', to: '/tokens.json' },
    { from: '../example-design/resources/icons', to: '/icons' },
    { from: '../example-design/resources/fonts', to: '/fonts' },
  ],
  viteFinal(config) {
    config.plugins.push({ name: 'example-tokens', configureServer: watchTokens });
    return config;
  },
  stories: ['../storybook/*.stories.js'],
  storySorts: [{
    order: [
      'Стили', ['Обзор', 'Цвет', 'Тени и глубина', 'Иконки', 'Скругления', 'Типографика', 'Отступы'],
    ],
  }],
};

export default {
  framework: '@storybook/html-vite',
  addons: ['@storybook/addon-docs'],
  staticDirs: [
    { from: '../core', to: '/core' },
    { from: '../example/design', to: '/example/design' },
    { from: '../docs', to: '/docs' },
  ],
  stories: ['../example/storybook/*.stories.js'],
  storySorts: [{
    order: [
      'Стили', ['Обзор', 'Цвет', 'Тени и глубина', 'Иконки', 'Скругления', 'Типографика', 'Отступы'],
    ],
  }],
};

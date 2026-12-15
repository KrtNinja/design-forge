export default {
  framework: '@storybook/html-vite',
  addons: ['@storybook/addon-docs'],
  staticDirs: [{ from: '../docs', to: '/docs' }],
  stories: ['../examples/*.stories.js'],
  storySorts: [{
    order: [
      'Стили', ['Обзор', 'Цвет', 'Тени и глубина', 'Иконки', 'Скругления', 'Типографика', 'Отступы'],
    ],
  }],
};

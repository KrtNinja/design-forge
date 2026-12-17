export default {
  framework: '@storybook/html-vite',
  addons: ['@storybook/addon-docs'],
  staticDirs: ['core', 'example/design', 'docs'].map(dir => ({ from: `../${dir}`, to: `/${dir}` })),
  stories: ['../example/storybook/*.stories.js'],
  storySorts: [{
    order: [
      'Стили', ['Обзор', 'Цвет', 'Тени и глубина', 'Иконки', 'Скругления', 'Типографика', 'Отступы'],
    ],
  }],
};

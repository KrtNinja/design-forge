export default {
  framework: '@storybook/html-vite',
  addons: ['@storybook/addon-docs'],
  // Сохраняем пути к документам и данным в статической сборке.
  staticDirs: ['core', 'example/design', 'example/config'].map(dir => ({ from: `../${dir}`, to: `/${dir}` })),
  stories: ['../example/storybook/*.stories.js'],
  storySorts: [{
    order: [
      'Стили', ['Обзор', 'Цвет', 'Тени и глубина', 'Иконки', 'Скругления', 'Типографика', 'Отступы'],
    ],
  }],
};

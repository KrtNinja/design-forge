export default {
  framework: '@storybook/html-vite',
  addons: ['@storybook/addon-docs'],
  stories: ['../examples/*.stories.js'],
  storySorts: [{
    order: [
      'Стили', ['Обзор', 'Цвет', 'Тени и глубина', 'Иконки', 'Скругления', 'Типографика'],
      'Основы', ['Единицы и масштаб', 'Отступы', 'Размеры и границы'],
      'Компоненты', ['Кнопка'],
    ],
  }],
};

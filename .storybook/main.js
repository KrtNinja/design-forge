import { resolve } from 'node:path';
import { mergeConfig, normalizePath } from 'vite';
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
    const watch = config.server?.watch;
    if (watch === null || watch?.ignored != null) return config;
    const tokens = normalizePath(resolve(config.root ?? '.', 'example-design/tokens')).replace(/[(){}*?\[\]]/g, '[$&]');
    // Vite исключает test-results. Вернём авторские папки, сохранив исключения для служебных.
    const ignored = [`${tokens}/generated/**`, `!${tokens}/**/test-results/**/!(.git|node_modules)`];
    return mergeConfig(config, { server: { watch: { ignored } } });
  },
  stories: ['../storybook/*.stories.js'],
  storySorts: [{
    order: [
      'Стили', ['Обзор', 'Цвет', 'Тени и глубина', 'Иконки', 'Скругления', 'Типографика', 'Отступы'],
    ],
  }],
};

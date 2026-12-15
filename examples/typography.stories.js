import { documented, header } from './guide.js';
import { topics } from './styles.js';
import { textStyle } from './web.js';
import css from './typography.css?raw';
import html from './typography.html?raw';

export default { title: 'Стили/Типографика' };

export const Screen = {
  name: 'Типографика',
  ...documented(({ type: scale, web }) => {
    const rows = Object.entries(scale).map(([role, { name, size, line, weight }]) =>
      `<tr><th scope="row" class="type-${role}">${name}</th>
        <td>${size.toLocaleString('ru-RU')} / ${line.toLocaleString('ru-RU')}</td><td>${weight}</td></tr>`);

    const styles = Object.entries(scale).map(([role, style]) =>
      `.typography .type-${role} {
      ${textStyle(style)}
    }`);

    const page = html.replace('<!-- header -->', header(topics.typography))
      .replace('<!-- font -->', web.font)
      .replace('<!-- scale -->', rows.join('\n'));

    return { html: page, css: css + styles.join('\n') };
  }),
};

import { textStyle } from './web.js';
import { documented, header } from './guide.js';
import { topics } from './styles.js';
import css from './spacing.css?raw';
import html from './spacing.html?raw';

function rows(steps) {
  return steps.map(({ units, use }) => `
    <tr>
      <th scope="row"><span class="spacing-value">${units.toLocaleString('ru-RU')}U</span><i aria-hidden="true" style="--steps: ${units}"></i></th>
      <td>${use}</td>
    </tr>`).join('');
}

export default { title: 'Стили/Отступы' };

export const Spacing = {
  name: 'Отступы',
  ...documented(({ spacing: scale, type, distances }) => {
    const page = html.replace('<!-- header -->', header(topics.spacing))
      .replace(/<!-- space:(\w+) -->/g, (_, key) => distances[key].toLocaleString('ru-RU') + 'U')
      .replace('<!-- layout -->', rows(scale.layout))
      .replace('<!-- detail -->', rows(scale.detail));

    const styles = `.spacing-guide .spacing-program h3 { ${textStyle(type['ds.sys.typescale.title-small'])} }
    .spacing-guide .spacing-program p { ${textStyle(type['ds.sys.typescale.body-medium'])} }`;

    return { html: page, css: css + styles };
  }),
};

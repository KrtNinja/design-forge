import { markdownPage } from './markdown-page.js';
import { spacingPage } from './documents.js';
import { scaledSize, textStyle } from './web.js';
import { documented } from './guide.js';
import { topics } from './styles.js';
import css from './spacing.css?raw';
import inspector from './spacing.html?raw';

const shortName = id => id.split('.').at(-1);
const distance = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 15, useGrouping: false }).format;

function measure({ spacing }) {
  return inspector.replace(/<!-- (token|value):([\w.]+) -->/g, (_, part, id) => {
    if (!Object.hasOwn(spacing, id)) throw new Error(`В шкале нет токена ${id} для схемы отступов`);
    const value = distance(spacing[id]);
    return part === 'value' ? value : `<code>${shortName(id)}</code> · ${value}`;
  });
}

function scale({ spacing }) {
  const rows = Object.entries(spacing).map(([id, size]) => `<tr>
      <th scope="row"><code>${shortName(id)}</code><small>${id}</small></th>
      <td><span class="spacing-value">${distance(size)}</span><i aria-hidden="true" style="--distance: ${scaledSize(size, 'spacing')}"></i></td>
    </tr>`);
  return `<table class="spacing-table scale">
    <thead><tr><th scope="col">Токен</th><th scope="col">Размер</th></tr></thead>
    <tbody>${rows.join('\n')}</tbody>
  </table>`;
}

export default { title: 'Стили/Отступы' };

export const Spacing = {
  name: 'Отступы',
  ...documented(docs => {
    const html = markdownPage(docs, {
      topic: topics.spacing, className: 'spacing-guide', demos: { measure, scale },
    });
    const styles = `.spacing-guide .spacing-program p { ${textStyle(docs.type['ds.sys.typescale.body-medium'])} }`;
    return { html, css: css + styles };
  }, { pagePath: spacingPage }),
};

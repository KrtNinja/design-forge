import { markdownPage } from './markdown-page.js';
import { spacingPage } from './documents.js';
import { textStyle } from './web.js';
import { documented } from './guide.js';
import { topics } from './styles.js';
import css from './spacing.css?raw';
import inspector from './spacing.html?raw';

const materialName = id => id.replace('ds.space.', 'space');
const distance = units => units.toLocaleString('ru-RU') + 'U';

function measure({ spacingRoles, distances }) {
  return inspector.replace(/<!-- (token|value):(\w+) -->/g, (_, part, role) => {
    const { token } = spacingRoles.find(entry => entry.id === role);
    const value = distance(distances[role]);
    return part === 'value' ? value : `<code>${materialName(token)}</code> · ${value}`;
  });
}

function scale({ spacing, spacingRoles }) {
  const rows = spacing.map(({ id, units }) => {
    const uses = spacingRoles.filter(role => role.token === id)
      .map(role => `<div><code>${role.id}</code> ${role.use}</div>`);
    return `<tr>
      <th scope="row"><code>${materialName(id)}</code><small>${id}</small></th>
      <td><span class="spacing-value">${distance(units)}</span><i aria-hidden="true" style="--steps: ${units}"></i></td>
      <td>${uses.join('') || '—'}</td>
    </tr>`;
  });
  return `<table class="spacing-table scale">
    <thead><tr><th scope="col">Токен</th><th scope="col">Размер</th><th scope="col">Назначение в Strict</th></tr></thead>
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
    const styles = `.spacing-guide .spacing-program p { ${textStyle(docs.type['ds.typescale.body-medium'])} }`;
    return { html, css: css + styles };
  }, { pagePath: spacingPage }),
};

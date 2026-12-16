import { markdownPage } from './markdown-page.js';
import { spacingPage } from './documents.js';
import { scaledSize, textStyle } from './web.js';
import { documented } from './guide.js';
import { topics } from './styles.js';
import css from './spacing.css?raw';
import inspector from './spacing.html?raw';

const shortName = id => id.split('.').at(-1);
const distance = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 21, useGrouping: false }).format;

function measure({ spacingRoles, distances }) {
  return inspector.replace(/<!-- (token|value):(\w+) -->/g, (_, part, role) => {
    const entry = spacingRoles.find(entry => entry.id === role);
    if (!entry) throw new Error(`Для схемы нужна роль ${role} в spacing-roles.json`);
    const value = distance(distances[role]);
    return part === 'value' ? value : `<code>${shortName(entry.token)}</code> · ${value}`;
  });
}

function scale({ spacing, spacingRoles }) {
  const steps = Object.entries(spacing).sort(([, a], [, b]) => a - b);
  const rows = steps.map(([id, size]) => {
    const uses = spacingRoles.filter(role => role.token === id)
      .map(role => `<div><code>${role.id}</code> ${role.use}</div>`);
    return `<tr>
      <th scope="row"><code>${shortName(id)}</code><small>${id}</small></th>
      <td><span class="spacing-value">${distance(size)}</span><i aria-hidden="true" style="--distance: ${scaledSize(size, 'spacing')}"></i></td>
      <td>${uses.join('') || '—'}</td>
    </tr>`;
  });
  return `<table class="spacing-table scale">
    <thead><tr><th scope="col">Токен</th><th scope="col">Размер</th><th scope="col">Назначение</th></tr></thead>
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

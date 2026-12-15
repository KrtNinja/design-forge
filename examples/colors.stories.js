import { textStyle } from './web.js';
import { documented, header } from './guide.js';
import { topics } from './styles.js';
import { contrast, contrastIssues, formatContrast } from './color-contrast.js';
import { primaryTextRoles, themePicker, themeStyles } from './color-palette.js';
import css from './colors.css?raw';
import html from './colors.html?raw';
import schemes from './color-schemes.html?raw';

const samples = {
  accents: { primary: 'Сохранить', link: 'Условия выдачи' },
  surfaces: {
    surface: 'Расписание', 'surface-container': 'Ближайшие занятия',
    'on-surface-variant': 'Время местное', caption: 'Начало в 10:00',
  },
  outlines: { outline: null, focus: null, 'outline-variant': null },
  states: { success: 'Сохранено', warning: 'Срок завтра', error: 'Сбой отправки', info: 'В очереди' },
};

function pairCard({ themes, scheme }, role, sample) {
  const { foreground, backgrounds: [background] } = scheme.pairs[role];
  const values = themes.map(({ name, colors }) => {
    const contentColor = colors[foreground];
    const fill = colors[background];
    const ratio = contrast(contentColor, fill);
    return `<div class="pair-values pair-${name}">
      <div><span>Фон <code>${background}</code></span> <code>${fill}</code></div>
      <div><span>${sample ? 'Текст' : 'Линия'} <code>${foreground}</code></span> <code>${contentColor}</code></div>
      <div>Контраст <span>${formatContrast(ratio, scheme.contrast)}</span></div>
    </div>`;
  }).join('\n');

  return `<li>
    <div class="color-swatch" style="--swatch-bg: var(--${background}); --swatch-fg: var(--${foreground})">
      <span class="sample-${foreground}">${sample ?? ''}</span>
    </div>
    <div class="pair-caption"><h3>${scheme.roleNames[role]}</h3>${values}</div>
  </li>`;
}

function primaryComparison({ colors, name }, caption, thresholds) {
  const fill = colors.primary;
  const samples = primaryTextRoles(colors).map(role => {
    const contentColor = colors[role];
    const ratio = contrast(contentColor, fill);
    const verdict = ratio >= thresholds.text ? 'Подходит для обычного текста' : 'Недостаточно для обычного текста';
    return `<li>
      <div class="color-swatch" data-scheme="${name}" style="--swatch-bg: var(--primary); --swatch-fg: var(--${role})" aria-hidden="true">Сохранить</div>
      <div class="pair-caption">${role === 'on-primary' ? 'Текст <code>on-primary</code>' : 'Для сравнения'} · <code>${contentColor}</code><br><strong>${formatContrast(ratio, thresholds)}</strong> · ${verdict}</div>
    </li>`;
  });
  return `<p>${caption} <code>primary</code> · <code>${fill}</code></p>
    <ul class="color-pairs scheme-samples">${samples.join('\n')}</ul>`;
}

function schemePreview({ name, label }) {
  return `<figure>
    <figcaption>${label}</figcaption>
    <div class="scheme-screen" data-scheme="${name}">
      <h3>Расписание</h3>
      <p class="scheme-date">Четверг, 18 июня</p>
      <div class="scheme-panel">
        <strong>Основы рисунка</strong>
        <p class="scheme-caption">18:30–19:30 · Мастерская 4</p>
        <span class="scheme-status">Осталось 2 места</span>
        <details>
          <summary>Программа занятия</summary>
          <p>Наброски с натуры карандашом и углём.</p>
        </details>
      </div>
    </div>
  </figure>`;
}

function schemeRow(themes, [role, label]) {
  const values = themes.map(({ colors, name }) => {
    const hex = colors[role];
    return `<td><i aria-hidden="true" data-scheme="${name}" style="background-color: var(--${role})"></i><code>${hex}</code></td>`;
  }).join('');
  return `<tr><th scope="row">${label}<code>${role}</code></th>${values}</tr>`;
}

function colorPage({ themes, type }, markup, showSchemes) {
  const typography = `
.color-guide .scheme-screen { ${textStyle(type.body)} }
.color-guide .scheme-panel strong { ${textStyle(type.section)} }
.color-guide :is(.scheme-screen p, .color-swatch, .scheme-values table, .scheme-samples) { ${textStyle(type.data)} }
.color-guide :is(.scheme-screen h3, .scheme-panel summary, .pair-caption h3, .sample-on-primary, .state-samples .color-swatch) { ${textStyle(type.group)} }
.color-guide :is(.scheme-status, .pair-values) { ${textStyle(type.caption)} }`;

  const topic = showSchemes ? {
    ...topics.color,
    rule: 'schemes',
  } : topics.color;
  const tabs = `<nav class="sections" aria-label="Цвет">
    <a target="_top" href="./?path=/story/${topic.id}"${showSchemes ? '' : ' aria-current="page"'}>Цветовые роли</a>
    <a target="_top" href="./?path=/story/стили-цвет--schemes"${showSchemes ? ' aria-current="page"' : ''}>Цветовые схемы</a>
  </nav>`;
  return {
    html: markup.replace('<!-- header -->', header(topic) + tabs),
    css: themeStyles(themes, '.color-guide') + css + typography,
  };
}

export default { title: 'Стили/Цвет' };

export const Color = {
  name: 'Цветовые роли',
  ...documented(docs => {
    const { themes, scheme } = docs;
    let page = html.replace('<!-- theme picker -->', themePicker(themes));
    for (const [name, group] of Object.entries(samples)) {
      const cards = Object.entries(group).map(([role, sample]) => pairCard(docs, role, sample));
      page = page.replace(`<!-- ${name} -->`, cards.join('\n'));
    }
    return colorPage(docs, page, false);
  }),
};

export const Schemes = {
  name: 'Цветовые схемы',
  ...documented(docs => {
    const { themes, scheme } = docs;
    const [first] = themes;
    const samePrimary = themes.every(({ colors }) =>
      colors.primary === first.colors.primary && colors['on-primary'] === first.colors['on-primary']);
    const comparison = samePrimary
      ? primaryComparison(first, 'Два варианта надписи на заливке', scheme.contrast)
      : themes.map(theme => primaryComparison(theme, `${theme.label}, заливка`, scheme.contrast)).join('\n');
    const issues = themes.flatMap(theme => contrastIssues(theme, scheme));
    const report = issues.length
      ? `<p><strong>Недостаточный контраст</strong></p><ul>${issues.map(issue => `<li>${issue}</li>`).join('')}</ul>`
      : '<p>Все проверенные пары соответствуют порогам контраста.</p>';
    const page = schemes
      .replace('<!-- contrast report -->', report)
      .replace('<!-- description -->', () => scheme.palette.description)
      .replace('<!-- primary comparison -->', comparison)
      .replace('<!-- previews -->', themes.map(schemePreview).join('\n'))
      .replace('<!-- theme headers -->', themes.map(({ label }) => `<th scope="col">${label}</th>`).join(''))
      .replace('<!-- scheme rows -->', Object.entries(scheme.roleNames).map(row => schemeRow(themes, row)).join('\n'));
    return colorPage(docs, page, true);
  }),
};

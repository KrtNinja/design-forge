import { textStyle } from './web.js';
import { documented, header } from './guide.js';
import { topics } from './styles.js';
import { contrast, formatContrast } from './color-contrast.js';
import { actionInks, themePicker, themeStyles } from './color-palette.js';
import css from './colors.css?raw';
import html from './colors.html?raw';
import schemes from './color-schemes.html?raw';

function pairCard({ themes, palette }, { role, sample, foreground, background }) {
  const values = themes.map(({ name, colors }) => {
    const ink = colors[foreground];
    const fill = colors[background];
    const ratio = contrast(ink, fill);
    return `<div class="pair-values pair-${name}">
      <span>${sample ? 'Текст' : 'Линия'} <code>${ink}</code></span>
      <span>Фон <code>${fill}</code></span>
      <span>Контраст ${formatContrast(ratio, palette.contrast)}</span>
    </div>`;
  }).join('\n');

  return `<li>
    <div class="color-swatch" style="--swatch-bg: var(--${background}); --swatch-fg: var(--${foreground})">
      <span class="sample-${foreground}">${sample ?? ''}</span>
    </div>
    <div class="pair-caption"><h3>${palette.roleNames[role]}</h3>${values}</div>
  </li>`;
}

function actionComparison({ colors, name }, caption, thresholds) {
  const fill = colors.action;
  const samples = actionInks(colors).map(ink => {
    const ratio = contrast(ink, fill);
    const verdict = ratio >= thresholds.text ? 'Подходит для обычного текста' : 'Недостаточно для обычного текста';
    return `<li>
      <div class="color-swatch" data-scheme="${name}" style="--swatch-bg: var(--action); --swatch-fg: ${ink}" aria-hidden="true">Сохранить</div>
      <div class="pair-caption">Текст <code>${ink}</code> · <strong>${formatContrast(ratio, thresholds)}</strong><br>${verdict}</div>
    </li>`;
  });
  return `<p>${caption} <code>${fill}</code></p>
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
  return `<tr><th scope="row">${label}</th>${values}</tr>`;
}

function colorPage({ themes, type }, markup, showSchemes) {
  const typography = `
.color-guide .scheme-screen { ${textStyle(type.body)} }
.color-guide .scheme-panel strong { ${textStyle(type.section)} }
.color-guide :is(.scheme-screen p, .color-swatch, .scheme-values table, .scheme-samples) { ${textStyle(type.data)} }
.color-guide :is(.scheme-screen h3, .scheme-panel summary, .pair-caption h3, .sample-on-action, .sample-on-status) { ${textStyle(type.group)} }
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
    const { themes, palette } = docs;
    let page = html.replace('<!-- theme picker -->', themePicker(themes));
    for (const [name, pairs] of Object.entries(palette.groups)) {
      const cards = pairs.map(pair => pairCard(docs, pair));
      page = page.replace(`<!-- ${name} -->`, cards.join('\n'));
    }
    return colorPage(docs, page, false);
  }),
};

export const Schemes = {
  name: 'Цветовые схемы',
  ...documented(docs => {
    const { themes, palette } = docs;
    const [first] = themes;
    const sameAction = themes.every(({ colors }) =>
      colors.action === first.colors.action && colors['on-action'] === first.colors['on-action']);
    const comparison = sameAction
      ? actionComparison(first, 'Два варианта надписи на заливке', palette.contrast)
      : themes.map(theme => actionComparison(theme, `${theme.label}, заливка`, palette.contrast)).join('\n');
    const page = schemes
      .replace('<!-- action comparison -->', comparison)
      .replace('<!-- previews -->', themes.map(schemePreview).join('\n'))
      .replace('<!-- theme headers -->', themes.map(({ label }) => `<th scope="col">${label}</th>`).join(''))
      .replace('<!-- scheme rows -->', Object.entries(palette.roleNames).map(row => schemeRow(themes, row)).join('\n'));
    return colorPage(docs, page, true);
  }),
};

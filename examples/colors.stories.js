import type from '../docs/typography-scale.json';
import { textStyle } from './web.js';
import { guide, header } from './guide.js';
import { topics } from './styles.js';
import palette from '../docs/color-pairs.json';
import { aaContrast, contrast, formatContrast } from './color-contrast.js';
import { actionInks, colorThemes, themePicker, themeStyles } from './color-palette.js';
import css from './colors.css?raw';
import html from './colors.html?raw';
import schemes from './color-schemes.html?raw';

const themes = colorThemes(palette);
const firstTheme = themes[0];

const typography = `
.color-guide .scheme-screen { ${textStyle(type.body)} }
.color-guide .scheme-panel strong { ${textStyle(type.section)} }
.color-guide :is(.scheme-screen p, .color-swatch, .scheme-values table, .scheme-samples) { ${textStyle(type.data)} }
.color-guide :is(.scheme-screen h3, .scheme-panel summary, .pair-caption h3, .sample-on-action, .sample-on-status) { ${textStyle(type.group)} }
.color-guide :is(.scheme-status, .pair-values) { ${textStyle(type.caption)} }`;

function pairCard({ label, sample, foreground, background }) {
  const values = themes.map(({ name, colors }) => {
    const ink = colors[foreground];
    const fill = colors[background];
    const ratio = contrast(ink, fill);
    return `<div class="pair-values pair-${name}">
      <span>${sample ? 'Текст' : 'Линия'} <code>${ink}</code></span>
      <span>Фон <code>${fill}</code></span>
      <span>Контраст ${formatContrast(ratio)}</span>
    </div>`;
  }).join('\n');

  return `<li>
    <div class="color-swatch" style="--swatch-bg: var(--${background}); --swatch-fg: var(--${foreground})">
      <span class="sample-${foreground}">${sample ?? ''}</span>
    </div>
    <div class="pair-caption"><h3>${label}</h3>${values}</div>
  </li>`;
}

function actionComparison({ colors }, caption) {
  const fill = colors.action;
  const samples = actionInks(colors).map(ink => {
    const ratio = contrast(ink, fill);
    const verdict = ratio >= aaContrast.text ? 'Подходит для обычного текста' : 'Недостаточно для обычного текста';
    return `<li>
      <div class="color-swatch" style="--swatch-bg: ${fill}; --swatch-fg: ${ink}" aria-hidden="true">Сохранить</div>
      <div class="pair-caption">Текст <code>${ink}</code> · <strong>${formatContrast(ratio)}</strong><br>${verdict}</div>
    </li>`;
  });
  return `<p>${caption} <code>${fill}</code></p>
    <ul class="color-pairs scheme-samples">${samples.join('\n')}</ul>`;
}

let page = html.replace('<!-- theme picker -->', themePicker(themes));
for (const [name, pairs] of Object.entries(palette.groups)) {
  page = page.replace(`<!-- ${name} -->`, pairs.map(pairCard).join('\n'));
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

function schemeRow([role, label]) {
  const values = themes.map(({ colors }) => {
    const hex = colors[role];
    return `<td><i aria-hidden="true" style="background-color: ${hex}"></i><code>${hex}</code></td>`;
  }).join('');
  return `<tr><th scope="row">${label}</th>${values}</tr>`;
}

function colorPage(markup, showSchemes) {
  const topic = showSchemes ? {
    ...topics.color,
    description: 'Цветовая схема задаёт цвета всех ролей для одной темы. Начните с палитры продукта или используйте схему из примера.',
  } : topics.color;
  const tabs = `<nav class="sections" aria-label="Цвет">
    <a target="_top" href="./?path=/story/${topic.id}"${showSchemes ? '' : ' aria-current="page"'}>Цветовые роли</a>
    <a target="_top" href="./?path=/story/стили-цвет--schemes"${showSchemes ? ' aria-current="page"' : ''}>Цветовые схемы</a>
  </nav>`;
  return guide(markup.replace('<!-- header -->', header(topic) + tabs), themeStyles(themes, '.color-guide') + css + typography);
}

export default { title: 'Стили/Цвет' };

const sameAction = themes.every(({ colors }) =>
  colors.action === firstTheme.colors.action && colors['on-action'] === firstTheme.colors['on-action']);
const comparison = sameAction
  ? actionComparison(firstTheme, 'Два варианта надписи на заливке')
  : themes.map(theme => actionComparison(theme, `${theme.label}, заливка`)).join('\n');

const schemePage = schemes
  .replace('<!-- action comparison -->', comparison)
  .replace('<!-- previews -->', themes.map(schemePreview).join('\n'))
  .replace('<!-- theme headers -->', themes.map(({ label }) => `<th scope="col">${label}</th>`).join(''))
  .replace('<!-- scheme rows -->', Object.entries(palette.roleNames).map(schemeRow).join('\n'));

export const Color = {
  name: 'Цветовые роли',
  ...colorPage(page, false),
};

export const Schemes = {
  name: 'Цветовые схемы',
  ...colorPage(schemePage, true),
};

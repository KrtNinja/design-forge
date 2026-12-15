import { Marked } from 'marked';
import { textStyle } from './web.js';
import { documented, diagram } from './guide.js';
import { topics } from './styles.js';
import { contrast, contrastIssues, formatContrast } from './color-contrast.js';
import { primaryTextRoles, themePicker, themeStyles } from './color-palette.js';
import { colorPicker } from './color-picker.js';
import css from './colors.css?raw';

const stories = {
  'color-roles.md': topics.color.id,
  'baseline.md': 'стили-цвет-цветовая-схема--baseline',
  'custom-brand.md': 'стили-цвет-цветовая-схема--custom-brand',
};

const samples = {
  primary: 'Сохранить', link: 'Условия выдачи', surface: 'Расписание',
  'surface-container': 'Ближайшие занятия', 'on-surface-variant': 'Время местное',
  caption: 'Начало в 10:00', success: 'Сохранено', warning: 'Срок завтра',
  error: 'Сбой отправки', info: 'В очереди',
};

function pairCard({ themes, scheme }, role) {
  const { foreground, backgrounds: [background], contrast: kind } = scheme.pairs[role];
  const isText = kind === 'text' || kind === 'largeText';
  const sample = isText ? samples[role] ?? 'Начало занятия' : '';
  const values = themes.map(({ name, colors }) => {
    const contentColor = colors[foreground];
    const fill = colors[background];
    const ratio = contrast(contentColor, fill);
    return `<div class="pair-values pair-${name}">
      <div><span>Фон <code>${background}</code></span> <code>${fill}</code></div>
      <div><span>${isText ? 'Текст' : 'Линия'} <code>${foreground}</code></span> <code>${contentColor}</code></div>
      <div>Контраст <span>${formatContrast(ratio, scheme.contrast)}</span></div>
    </div>`;
  }).join('\n');

  return `<li>
    <div class="color-swatch" style="background: var(--${background}); color: var(--${foreground})">
      <span class="sample-${foreground}${kind === 'largeText' ? ' sample-large' : ''}">${sample}</span>
    </div>
    <div class="pair-caption"><h3>${scheme.roleNames[role]}</h3>${values}</div>
  </li>`;
}

function primaryComparison({ colors, name }, caption, thresholds) {
  const fill = colors.primary;
  const variants = primaryTextRoles(colors).map(role => {
    const contentColor = colors[role];
    const ratio = contrast(contentColor, fill);
    const verdict = ratio >= thresholds.text ? 'Подходит для обычного текста' : 'Недостаточно для обычного текста';
    return `<li>
      <div class="color-swatch" data-scheme="${name}" style="background: var(--primary); color: var(--${role})" aria-hidden="true">${samples.primary}</div>
      <div class="pair-caption">${role === 'on-primary' ? 'Текст <code>on-primary</code>' : 'Для сравнения'} · <code>${contentColor}</code><br><strong>${formatContrast(ratio, thresholds)}</strong> · ${verdict}</div>
    </li>`;
  });
  return `<p>${caption} <code>primary</code> · <code>${fill}</code></p>
    <ul class="color-pairs scheme-samples">${variants.join('\n')}</ul>`;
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

function roleGroup(docs, group) {
  const { roles, pairs, roleNames } = docs.scheme;
  if (!roles[group]) throw new Error(`Нет группы ${group} в color-roles.json`);
  const keys = Object.keys(roles[group]);
  const cards = keys.filter(key => pairs[key]).map(key => pairCard(docs, key));
  const pending = keys.filter(key => !roleNames[key]).map(key =>
    `<div><dt><code>${key}</code></dt><dd>${roles[group][key]}</dd></div>`);
  return [
    cards.length ? `<ul class="color-pairs">${cards.join('\n')}</ul>` : '',
    pending.length ? `<div class="pending"><p>Значения ещё не согласованы</p><dl>${pending.join('\n')}</dl></div>` : '',
  ].join('\n');
}

function paletteTable({ scheme, themes }) {
  const headers = themes.map(({ label }) => `<th scope="col">${label}</th>`);
  const rows = Object.entries(scheme.roleNames).map(row => schemeRow(themes, row));
  return `<div class="scheme-values"><table>
    <caption>${scheme.palette.description}</caption>
    <thead><tr><th scope="col">Роль</th>${headers.join('')}</tr></thead>
    <tbody>${rows.join('\n')}</tbody>
  </table></div>`;
}

function comparison({ themes, scheme }) {
  const [first] = themes;
  const same = themes.every(({ colors }) =>
    colors.primary === first.colors.primary && colors['on-primary'] === first.colors['on-primary']);
  return same
    ? primaryComparison(first, 'Два варианта надписи на заливке', scheme.contrast)
    : themes.map(theme => primaryComparison(theme, `${theme.label}, заливка`, scheme.contrast)).join('\n');
}

function report({ themes, scheme }) {
  const issues = themes.flatMap(theme => contrastIssues(theme, scheme));
  return issues.length
    ? `<p><strong>Недостаточный контраст</strong></p><ul>${issues.map(issue => `<li>${issue}</li>`).join('')}</ul>`
    : '<p>Все проверенные пары соответствуют порогам контраста.</p>';
}

const demos = {
  picker: ({ themes }) => themePicker(themes),
  roles: roleGroup,
  palette: paletteTable,
  preview: ({ themes }) => `<div class="scheme-comparison">${themes.map(schemePreview).join('\n')}</div>`,
  match: docs => colorPicker(docs, samples.primary),
  comparison,
  report,
};

function renderPage(file, docs) {
  const { type, themes, navigation, content, colorTitle } = docs;
  const markdown = new Marked({
    renderer: {
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        if (stories[href]) {
          const selected = href === file ? ' aria-current="page"' : '';
          return `<a target="_top" href="./?path=/story/${stories[href]}"${selected}>${label}</a>`;
        }
        const url = href.startsWith('https://') ? href : `./docs/colors/${href}`;
        return `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
      },
    },
  });
  const tokens = markdown.lexer(content);
  const start = tokens.findIndex(token => token.type === 'heading' && token.depth === 2);
  const intro = tokens.splice(0, start < 0 ? tokens.length : start);
  const html = `<article class="guide color-guide" lang="ru">
    <header><div>${markdown.parser(intro)}</div>${diagram(topics.color)}</header>
    <nav class="sections" aria-label="${colorTitle}">${markdown.parser(navigation)}</nav>
    <section>${markdown.parser(tokens)}</section>
  </article>`;

  const typography = `
.color-guide .scheme-screen { ${textStyle(type.body)} }
.color-guide .scheme-panel strong { ${textStyle(type.section)} }
.color-guide :is(.scheme-screen p, .color-swatch, .scheme-values table, .scheme-samples, strict-color-match) { ${textStyle(type.data)} }
.color-guide :is(.scheme-screen h3, .scheme-panel summary, .pair-caption h3, .sample-on-primary, .sample-on-error, .sample-on-success, .sample-on-warning, .sample-on-info) { ${textStyle(type.group)} }
.color-guide .color-swatch .sample-large { ${textStyle(type.number)} }
.color-guide :is(.scheme-status, .pair-values) { ${textStyle(type.caption)} }`;

  return {
    html: html.replace(/<!-- demo:([\w-]+)(?: ([\w-]+))? -->/g, (_, name, group) => {
      if (!Object.hasOwn(demos, name)) throw new Error(`Нет примера «${name}» для ${file}`);
      return demos[name](docs, group);
    }),
    css: themeStyles(themes, '.color-guide') + css + typography,
  };
}

export function colorPage(file) {
  return documented(docs => renderPage(file, docs), 'colors/' + file);
}

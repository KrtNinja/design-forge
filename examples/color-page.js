import { Marked } from 'marked';
import { shadowCSS, textStyle } from './web.js';
import { documented, diagram } from './guide.js';
import { topics } from './styles.js';
import { contrast, contrastIssues, formatContrast } from './color-contrast.js';
import { primaryTextRoles, themeDifferences, themePicker, themeStyles } from './color-palette.js';
import { colorPicker } from './color-picker.js';
import css from './colors.css?raw';

const stories = {
  'color-roles.md': topics.color.id,
  'baseline.md': 'стили-цвет-цветовая-схема--baseline',
  'custom-brand.md': 'стили-цвет-цветовая-схема--custom-brand',
};

const samples = {
  primary: 'Записаться', 'primary-container': 'Выбрано · 18:30–19:30',
  secondary: 'Все даты', 'secondary-container': 'Выбрано · Вечером',
  tertiary: 'Новинка', 'tertiary-container': 'Бонус · Набор карандашей',
  link: 'Условия выдачи', 'on-surface': 'Основы рисунка', 'on-surface-variant': '18 июня · 18:30–19:30',
  caption: 'Начало в 10:00', success: 'Сохранено', warning: 'Срок истекает завтра',
  error: 'Ошибка записи', 'error-container': 'На занятии больше нет мест. Выберите другое время.',
  info: 'В очереди',
};

function colorField(label, role, value) {
  return `<label><span>${label} <code>${role}</code></span> <code>${value}</code>
    <input type="color" name="${role}" value="${value}" aria-label="${label} ${role}"></label>`;
}

function contrastOutput(background, pair, thresholds, label) {
  const minimum = pair.contrast === null ? '' : thresholds[pair.contrast];
  return `<output data-background="${background}" data-foreground="${pair.foreground}" data-minimum="${minimum}" aria-label="Контраст ${label} на ${background}"></output>`;
}

function pairCard({ themes, scheme }, role, background = scheme.pairs[role].backgrounds[0]) {
  const { foreground, contrast: kind } = scheme.pairs[role];
  const isText = kind === 'text' || kind === 'largeText';
  const sample = isText ? samples[role] ?? samples[foreground] ?? 'Начало занятия' : '';
  const cards = themes.map(({ name, colors }) => {
    return `<color-pair class="pair-${name}">
      <div class="color-swatch" style="background: var(--${background}); color: var(--${foreground})">
        <span class="sample-${foreground}${kind === 'largeText' ? ' sample-large' : ''}">${sample}</span>
      </div>
      <div class="pair-caption">
        <h3>${scheme.roleNames[role]}</h3>
        <div class="pair-values">
          ${colorField('Фон', background, colors[background])}
          ${colorField(isText ? 'Текст' : 'Линия', foreground, colors[foreground])}
          <div>${contrastOutput(background, scheme.pairs[role], scheme.contrast, isText ? 'текста' : 'линии')}
            <button type="button" hidden>Сбросить</button></div>
        </div>
      </div>
    </color-pair>`;
  });
  return `<li>${cards.join('\n')}</li>`;
}

function roleOption(group, background, foreground, index, cards) {
  return `<label style="background: var(--${background}); color: var(--${foreground})">
    <input type="radio" name="${group}-role" value="${background}"${index === 0 ? ' checked' : ''}>
    <code>${background}</code>
  </label>
  <ul class="color-pairs">${cards}</ul>`;
}

function surfacePicker(docs, backgrounds) {
  const { pairs } = docs.scheme;
  const options = backgrounds.map((background, index) => {
    const { foreground } = pairs[background];
    return roleOption('surface', background, foreground, index,
      pairCard(docs, background) + pairCard(docs, 'on-surface-variant', background));
  });
  return `<fieldset class="role-picker surface-picker"><legend>Фон примера</legend>${options.join('\n')}</fieldset>`;
}

function fixedPicker({ themes, scheme }) {
  const { pairs, contrast } = scheme;
  const differences = themeDifferences(themes, scheme);
  const options = Object.keys(scheme.roles.fixed).filter(key => pairs[key] && key.endsWith('-fixed'));
  const items = options.map((key, index) => {
    const text = pairs[key];
    const note = pairs[key + '-variant'];
    const [base, dim] = text.backgrounds;
    const roles = [base, dim, text.foreground, note.foreground];
    // У одинаковых цветов один редактор. При расхождении покажем фактические значения каждой темы.
    const shared = !roles.some(role => differences.includes(role));
    const samples = text.backgrounds.map(background => `
      <div class="color-swatch" style="background: var(--${background}); color: var(--${text.foreground})">
        <div><span class="sample-${text.foreground}">Открытый урок</span>
          ${contrastOutput(background, text, contrast, 'названия')}</div>
        <div style="color: var(--${note.foreground})"><span class="sample-${note.foreground}">Вход свободный</span>
          ${contrastOutput(background, note, contrast, 'пояснения')}</div>
      </div>`).join('');
    const cards = (shared ? themes.slice(0, 1) : themes).map(({ name, colors }) => `
      <color-pair class="pair-${shared ? 'fixed' : name}">
        <div class="fixed-samples">${samples}</div>
        <div class="pair-caption">
          <div class="pair-values">
            ${colorField('Фон', base, colors[base])}
            ${colorField('Фон', dim, colors[dim])}
            ${colorField('Название', text.foreground, colors[text.foreground])}
            ${colorField('Пояснение', note.foreground, colors[note.foreground])}
          </div>
          <button type="button" hidden>Сбросить</button>
        </div>
      </color-pair>`);
    return roleOption('fixed', base, text.foreground, index, `<li>${cards.join('')}</li>`);
  });
  return `<fieldset class="role-picker fixed-picker"><legend>Акцент</legend>${items.join('\n')}</fieldset>`;
}

function notice({ themes, scheme }) {
  const { pairs, contrast } = scheme;
  const message = pairs['inverse-on-surface'];
  const action = pairs['inverse-primary'];
  const [background] = message.backgrounds;
  const cards = themes.map(({ name, colors }) => `
    <color-pair class="pair-${name}">
      <div class="color-swatch" style="background: var(--${background}); color: var(--${message.foreground})">
        <span class="sample-${message.foreground}">Запись удалена</span>
        <span class="sample-${action.foreground}" style="color: var(--${action.foreground})">Отменить</span>
      </div>
      <div class="pair-caption">
        <div class="pair-values">
          ${colorField('Фон', background, colors[background])}
          ${colorField('Текст', message.foreground, colors[message.foreground])}
          ${contrastOutput(background, message, contrast, 'текста')}
          ${colorField('Действие', action.foreground, colors[action.foreground])}
          <div>${contrastOutput(background, action, contrast, 'действия')}
            <button type="button" hidden>Сбросить</button></div>
        </div>
      </div>
    </color-pair>`);
  return `<ul class="color-pairs notice"><li>${cards.join('')}</li></ul>`;
}

function effects({ themes, web, depth }) {
  const cards = themes.map(({ name, colors }) => `
    <color-pair class="pair-${name}">
      <div class="effect-editor">
        <div class="effect-preview">
          <div class="effect-schedule" aria-hidden="true">
            <strong>Расписание</strong>
            <span>Керамика · 10:00</span>
            <span>Акварель · 16:00</span>
            <span>Основы рисунка · 18:30</span>
          </div>
          <div class="effect-window">
            <strong>Основы рисунка</strong>
            <span>18 июня · 18:30–19:30</span>
            <span>Мастерская 4</span>
          </div>
        </div>
        <div class="pair-caption">
          <fieldset>
            <legend>Диалог · уровень +${depth.dialog}</legend>
            <label><input type="checkbox" name="show-shadow" checked>Тень</label>
            <label><input type="checkbox" name="show-scrim" checked>Затемнение ${web.scrimOpacity} %</label>
          </fieldset>
          <div class="pair-values">
            ${colorField('Тень', 'shadow', colors.shadow)}
            ${colorField('Затемнение', 'scrim', colors.scrim)}
            <button type="button" hidden>Сбросить</button>
          </div>
        </div>
      </div>
    </color-pair>`);
  return `<ul class="color-pairs"><li>${cards.join('')}</li></ul>`;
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

function roleEntries({ roles }, groups) {
  return groups.split(' ').flatMap(group => {
    if (!Object.hasOwn(roles, group)) throw new Error(`Нет группы ${group} в color-roles.json`);
    return Object.entries(roles[group]);
  });
}

function roleGroup(docs, groups) {
  const { pairs } = docs.scheme;
  const roles = roleEntries(docs.scheme, groups).map(([key]) => key).filter(key => pairs[key]);
  // Основной текст и пояснение показываем рядом на одном выбранном фоне.
  const variant = 'on-surface-variant';
  const surfaces = roles.includes(variant) ? pairs[variant].backgrounds : [];
  const picker = surfaces.length ? surfacePicker(docs, surfaces) : '';
  const cards = roles.filter(key => key !== variant && !surfaces.includes(key)).map(key => pairCard(docs, key));
  return picker + (cards.length ? `<ul class="color-pairs">${cards.join('\n')}</ul>` : '');
}

function pendingRoles({ scheme }, title) {
  const entries = Object.values(scheme.roles).flatMap(group => Object.entries(group))
    .filter(([key]) => !scheme.roleNames[key])
    .map(([key, label]) => `<div><dt><code>${key}</code></dt><dd>${label}</dd></div>`);
  return entries.length ? `<details><summary>${title}</summary><dl class="pending">${entries.join('\n')}</dl></details>` : '';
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
  const issues = themeDifferences(themes, scheme).map(role => {
    const values = themes.map(({ name, colors }) => `${name} ${colors[role]}`);
    return `${role} — укажите один цвет во всех темах (${values.join(', ')})`;
  });
  issues.push(...themes.flatMap(theme => contrastIssues(theme, scheme)));
  const confirmation = themes.length > 1 ? ' Фиксированные цвета в обеих темах совпадают.' : '';
  return issues.length
    ? `<p><strong>Проверьте цветовую схему</strong></p><ul>${issues.map(issue => `<li>${issue}</li>`).join('')}</ul>`
    : `<p>Все проверенные пары соответствуют порогам контраста.${confirmation}</p>`;
}

const demos = {
  picker: ({ themes }) => themePicker(themes),
  roles: roleGroup,
  fixed: fixedPicker,
  notice,
  effects,
  pending: pendingRoles,
  palette: paletteTable,
  preview: ({ themes }) => `<div class="scheme-comparison">${themes.map(schemePreview).join('\n')}</div>`,
  match: docs => colorPicker(docs, samples.primary),
  comparison,
  report,
};

function renderPage(file, docs) {
  const { type, themes, navigation, content, colorTitle, web, depth } = docs;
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

  const styles = `
.color-guide .effect-preview {
  --dialog-shadow: ${shadowCSS(web.shadows[depth.dialog])};
  --scrim-opacity: ${web.scrimOpacity}%;
}
.color-guide .scheme-screen { ${textStyle(type.body)} }
.color-guide .scheme-panel strong { ${textStyle(type.section)} }
.color-guide :is(.scheme-screen p, .color-swatch, .effect-editor, .scheme-values table, .scheme-samples, strict-color-match) { ${textStyle(type.data)} }
.color-guide :is(.scheme-screen h3, .scheme-panel summary, .pair-caption h3, .sample-on-primary, .sample-on-secondary, .sample-on-tertiary, .sample-on-error, .sample-on-success, .sample-on-warning, .sample-on-info) { ${textStyle(type.group)} }
.color-guide .color-swatch .sample-large { ${textStyle(type.number)} }
.color-guide .fixed-samples .color-swatch { ${textStyle(type.body)} }
.color-guide .fixed-samples .color-swatch > div:first-child span { ${textStyle(type.section)} }
.color-guide .fixed-samples output { ${textStyle(type.data)} }
.color-guide :is(.scheme-status, .pair-values) { ${textStyle(type.caption)} }`;

  return {
    html: html.replace(/<!-- demo:([\w-]+)(?: ([\p{L}\d -]+))? -->/gu, (_, name, argument) => {
      if (!Object.hasOwn(demos, name)) throw new Error(`Нет примера «${name}» для ${file}`);
      return demos[name](docs, argument);
    }),
    css: themeStyles(themes, '.color-guide') + css + styles,
  };
}

export function colorPage(file) {
  return documented(docs => renderPage(file, docs), 'colors/' + file);
}

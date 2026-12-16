import { Marked } from 'marked';
import { shadowCSS, textStyle } from './web.js';
import { documented, diagram } from './guide.js';
import { topics } from './styles.js';
import { contrast, contrastingLabel, contrastIssues, formatContrast } from './color-contrast.js';
import { primaryTextRoles, themeDifferences, themePicker, themeStyles } from './color-palette.js';
import { colorPicker } from './color-picker.js';
import css from './colors.css?raw';

const stories = {
  'color-roles.md': topics.color.id,
  'baseline.md': 'стили-цвет-цветовая-схема--baseline',
  'custom-brand.md': 'стили-цвет-цветовая-схема--custom-brand',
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
  const label = scheme.roleNames[role];
  const cards = themes.map(({ name, colors }) => {
    return `<color-pair class="pair-${name}">
      <div class="color-swatch" style="background: var(--${background}); color: var(--${foreground})">
        <span class="sample-${foreground}${kind === 'largeText' ? ' sample-large' : ''}">${isText ? label : ''}</span>
      </div>
      <div class="pair-caption">
        ${isText ? '' : `<h3>${label}</h3>`}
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

function roleOption(label, group, background, foreground, index, cards) {
  return `<label style="background: var(--${background}); color: var(--${foreground})">
    <input type="radio" name="${group}-role" value="${background}"${index === 0 ? ' checked' : ''}>
    ${label}
  </label>
  <ul class="color-pairs">${cards}</ul>`;
}

function surfacePicker(docs, backgrounds) {
  const { pairs } = docs.scheme;
  const options = backgrounds.map((background, index) => {
    const { foreground } = pairs[background];
    return roleOption(docs.scheme.roleNames[background], 'surface', background, foreground, index,
      pairCard(docs, background) + pairCard(docs, 'on-surface-variant', background));
  });
  return `<fieldset class="role-picker surface-picker"><legend>Фон примера</legend>${options.join('\n')}</fieldset>`;
}

function fixedPairs({ roles, pairs }) {
  return Object.keys(roles.fixed).filter(key => pairs[key] && key.endsWith('-fixed'));
}

function fixedPicker({ themes, scheme }) {
  const { pairs, contrast } = scheme;
  const differences = themeDifferences(themes, scheme);
  const options = fixedPairs(scheme);
  const items = options.map((key, index) => {
    const text = pairs[key];
    const note = pairs[key + '-variant'];
    const [base, dim] = text.backgrounds;
    const roles = [base, dim, text.foreground, note.foreground];
    // У одинаковых цветов один редактор. При расхождении покажем фактические значения каждой темы.
    const shared = !roles.some(role => differences.includes(role));
    const samples = text.backgrounds.map(background => `
      <div class="color-swatch" style="background: var(--${background}); color: var(--${text.foreground})">
        <div><span class="sample-${text.foreground}">${scheme.roleNames[background]}</span>
          ${contrastOutput(background, text, contrast, 'названия')}</div>
        <div style="color: var(--${note.foreground})"><span class="sample-${note.foreground}">${scheme.roleNames[note.foreground]}</span>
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
    const label = scheme.roleNames[base.replace(/-fixed$/, '')];
    return roleOption(label, 'fixed', base, text.foreground, index, `<li>${cards.join('')}</li>`);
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
        <span class="sample-${message.foreground}">${scheme.roleNames[message.foreground]}</span>
        <span class="sample-${action.foreground}" style="color: var(--${action.foreground})">${scheme.roleNames[action.foreground]}</span>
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

function effects({ themes, web, depth, scheme }) {
  const cards = themes.map(({ name, colors }) => `
    <color-pair class="pair-${name}">
      <div class="effect-editor">
        <div class="effect-preview">
          <div class="effect-window">${scheme.roleNames['surface-container']}</div>
        </div>
        <div class="pair-caption">
          <fieldset>
            <legend>Диалог · уровень +${depth.dialog}</legend>
            <label><input type="checkbox" name="show-shadow" checked>${scheme.roleNames.shadow}</label>
            <label><input type="checkbox" name="show-scrim" checked>${scheme.roleNames.scrim} ${web.scrimOpacity} %</label>
          </fieldset>
          <div class="pair-values">
            ${colorField(scheme.roleNames.shadow, 'shadow', colors.shadow)}
            ${colorField(scheme.roleNames.scrim, 'scrim', colors.scrim)}
            <button type="button" hidden>Сбросить</button>
          </div>
        </div>
      </div>
    </color-pair>`);
  return `<ul class="color-pairs"><li>${cards.join('')}</li></ul>`;
}

function primaryComparison({ colors, name }, caption, { contrast: thresholds, roleNames }) {
  const fill = colors.primary;
  const variants = primaryTextRoles(colors).map(role => {
    const contentColor = colors[role];
    const ratio = contrast(contentColor, fill);
    const verdict = ratio >= thresholds.text ? 'Подходит для обычного текста' : 'Недостаточно для обычного текста';
    return `<li>
      <div class="color-swatch" data-scheme="${name}" style="background: var(--primary); color: var(--${role})" aria-hidden="true">${roleNames.primary}</div>
      <div class="pair-caption">${role === 'on-primary' ? 'Текст <code>on-primary</code>' : 'Для сравнения'} · <code>${contentColor}</code><br><strong>${formatContrast(ratio, thresholds)}</strong> · ${verdict}</div>
    </li>`;
  });
  return `<p>${caption} <code>primary</code> · <code>${fill}</code></p>
    <ul class="color-pairs scheme-samples">${variants.join('\n')}</ul>`;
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
  const roles = activeRoles(docs, groups).filter(key => pairs[key]);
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

function swatch({ pairs, roleNames, contrast: thresholds }, colors, role) {
  // У линий и эффектов нет обязательного цвета надписи. Подпись должна читаться и при ошибке в паре.
  const pair = pairs[role] ?? Object.values(pairs).find(p => p.contrast === 'text' && p.backgrounds.includes(role));
  const ink = pair?.foreground;
  const color = ink && ink !== role && contrast(colors[role], colors[ink]) >= thresholds.text
    ? `var(--${ink})` : contrastingLabel(colors[role]);
  return `<div data-role="${role}" style="background: var(--${role}); color: ${color}">
    <span>${roleNames[role]}</span><code>${colors[role]}</code>
  </div>`;
}

function paletteRow({ themes, scheme }, columns) {
  if (!columns.length) return '';
  return themes.map(({ name, colors }) => {
    const cells = columns.map(roles => `<li>${roles.map(role => swatch(scheme, colors, role)).join('')}</li>`);
    return `<ul class="palette-row pair-${name}">${cells.join('')}</ul>`;
  }).join('');
}

function activeRoles({ scheme }, groups) {
  return roleEntries(scheme, groups).map(([role]) => role).filter(role => scheme.roleNames[role]);
}

function pairedPalette(docs, groups) {
  const { pairs } = docs.scheme;
  const columns = activeRoles(docs, groups).filter(role => pairs[role]).map(role => [role, pairs[role].foreground]);
  const accents = columns.filter(([role]) => !role.endsWith('-container'));
  const containers = columns.filter(([role]) => role.endsWith('-container'));
  return paletteRow(docs, accents) + paletteRow(docs, containers);
}

function fixedPalette(docs) {
  const { pairs } = docs.scheme;
  return paletteRow(docs, fixedPairs(docs.scheme).map(key =>
    [...pairs[key].backgrounds, pairs[key].foreground, pairs[key + '-variant'].foreground]));
}

function singleSwatches(docs, roles) {
  return paletteRow(docs, roles.map(role => [role]));
}

function surfacePalette(docs, groups) {
  const roles = activeRoles(docs, groups);
  const surfaces = roles.filter(role => role.startsWith('surface'));
  return singleSwatches(docs, surfaces.filter(role => !role.startsWith('surface-container')))
    + singleSwatches(docs, surfaces.filter(role => role.startsWith('surface-container')))
    + singleSwatches(docs, roles.filter(role => !role.startsWith('surface')));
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
    ? primaryComparison(first, 'Два варианта надписи на заливке', scheme)
    : themes.map(theme => primaryComparison(theme, `${theme.label}, заливка`, scheme)).join('\n');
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
  paired: pairedPalette,
  'fixed-palette': fixedPalette,
  surfaces: surfacePalette,
  swatches: (docs, groups) => singleSwatches(docs, activeRoles(docs, groups)),
  match: docs => colorPicker(docs, docs.scheme.roleNames.primary),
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
.color-guide .role-palette h3 { ${textStyle(type.section)} }
.color-guide .palette-row li > div:first-child span { ${textStyle(type.group)} }
@container (min-width: 12rem) {
  .color-guide .palette-row li > div:first-child span { ${textStyle(type.section)} }
}
.color-guide :is(.palette-row, .color-swatch, .effect-editor, .scheme-values table, .scheme-samples, strict-color-match) { ${textStyle(type.data)} }
.color-guide .color-swatch > span { ${textStyle(type.group)} }
.color-guide .color-swatch .sample-large { ${textStyle(type.number)} }
.color-guide .fixed-samples .color-swatch { ${textStyle(type.body)} }
.color-guide .fixed-samples .color-swatch > div:first-child span { ${textStyle(type.section)} }
.color-guide .fixed-samples output { ${textStyle(type.data)} }
.color-guide .pair-values { ${textStyle(type.caption)} }`;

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

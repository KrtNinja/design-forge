import { preview } from './preview.js';
import { textStyle } from './web.js';
import { contrast, contrastingLabel, formatContrast, isOpaqueHex } from '../core/foundations/colors/scripts/color-contrast.js';
import { paletteIssues, themeDifferences } from '../core/foundations/colors/scripts/color-palette.js';
import { primaryTextRoles, themePicker } from './color-palette.js';
import { colorPicker } from './color-picker.js';
import css from './colors.css?raw';
import effectsCSS from './color-effects.css?raw';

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
    return `<color-pair class="pair-${name}" data-scheme="${name}">
      <div class="color-swatch" style="background: var(--ds-sys-color-${background}); color: var(--ds-sys-color-${foreground})">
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
  return `<label style="background: var(--ds-sys-color-${background}); color: var(--ds-sys-color-${foreground})">
    <input type="radio" name="${group}-role" value="${background}"${index === 0 ? ' checked' : ''}>
    ${label}
  </label>
  <ul class="color-pairs">${cards}</ul>`;
}

function surfacePicker(design, backgrounds) {
  const { pairs } = design.scheme;
  const options = backgrounds.map((background, index) => {
    const { foreground } = pairs[background];
    return roleOption(design.scheme.roleNames[background], 'surface', background, foreground, index,
      pairCard(design, background) + pairCard(design, 'on-surface-variant', background));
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
      <div class="color-swatch" style="background: var(--ds-sys-color-${background}); color: var(--ds-sys-color-${text.foreground})">
        <div><span class="sample-${text.foreground}">${scheme.roleNames[background]}</span>
          ${contrastOutput(background, text, contrast, 'названия')}</div>
        <div style="color: var(--ds-sys-color-${note.foreground})"><span class="sample-${note.foreground}">${scheme.roleNames[note.foreground]}</span>
          ${contrastOutput(background, note, contrast, 'пояснения')}</div>
      </div>`).join('');
    const cards = (shared ? themes.slice(0, 1) : themes).map(({ name, colors }) => `
      <color-pair class="pair-${shared ? 'fixed' : name}">
        <div class="fixed-samples" data-scheme="${name}">${samples}</div>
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
    <color-pair class="pair-${name}" data-scheme="${name}">
      <div class="color-swatch" style="background: var(--ds-sys-color-${background}); color: var(--ds-sys-color-${message.foreground})">
        <span class="sample-${message.foreground}">${scheme.roleNames[message.foreground]}</span>
        <span class="sample-${action.foreground}" style="color: var(--ds-sys-color-${action.foreground})">${scheme.roleNames[action.foreground]}</span>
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

function effects({ themes, depth, scheme }) {
  const cards = themes.map(({ name, colors }) => `
    <color-pair class="pair-${name}">
      <div class="effect-editor">
        <div class="effect-preview" data-scheme="${name}">
          <dl class="effect-summary" aria-hidden="true">
            <dt>Выдано книг</dt><dd>128</dd>
            <dt>Возвращено</dt><dd>96</dd>
            <dt>Продлено</dt><dd>24</dd>
            <dt>Новых читателей</dt><dd>12</dd>
          </dl>
          <div class="effect-window">${scheme.roleNames['surface-container']}</div>
        </div>
        <div class="pair-caption">
          <fieldset>
            <legend>Модальный диалог · уровень +3</legend>
            <label><input type="checkbox" name="show-shadow" checked>${scheme.roleNames.shadow}</label>
            <label><input type="checkbox" name="show-scrim" checked>${scheme.roleNames.scrim} ${depth.opacity.scrim.toLocaleString('ru-RU', { maximumSignificantDigits: 15 })} %</label>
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
      <div class="color-swatch" data-scheme="${name}" style="background: var(--ds-sys-color-primary); color: var(--ds-sys-color-${role})" aria-hidden="true">${roleNames.primary}</div>
      <div class="pair-caption">${role === 'on-primary' ? 'Текст <code>on-primary</code>' : 'Для сравнения'} · <code>${contentColor}</code><br><strong>${formatContrast(ratio, thresholds)}</strong> · ${verdict}</div>
    </li>`;
  });
  return `<p>${caption} <code>primary</code> · <code>${fill}</code></p>
    <ul class="color-pairs scheme-samples">${variants.join('\n')}</ul>`;
}

function originalColor(sourceColors, role, name) {
  const hex = sourceColors?.[role]?.[name];
  return isOpaqueHex(hex) ? hex : '—';
}

function schemeRow({ themes, sourceColors }, [role, label]) {
  const values = themes.map(({ name }) => {
    const hex = originalColor(sourceColors, role, name);
    return `<td><i aria-hidden="true" data-scheme="${name}" style="background-color: var(--ds-sys-color-${role})"></i><code>${hex}</code></td>`;
  }).join('');
  return `<tr><th scope="row">${label}<code>${role}</code></th>${values}</tr>`;
}

function roleEntries({ roles }, groups) {
  return groups.split(' ').flatMap(group => {
    if (!Object.hasOwn(roles, group)) throw new Error(`Нет группы ${group} в color-roles.json`);
    return Object.entries(roles[group]);
  });
}

function roleGroup(design, groups) {
  const { pairs } = design.scheme;
  const roles = activeRoles(design, groups).filter(key => pairs[key]);
  // Основной текст и пояснение показываем рядом на одном выбранном фоне.
  const variant = 'on-surface-variant';
  const surfaces = roles.includes(variant) ? pairs[variant].backgrounds : [];
  const picker = surfaces.length ? surfacePicker(design, surfaces) : '';
  const cards = roles.filter(key => key !== variant && !surfaces.includes(key)).map(key => pairCard(design, key));
  return picker + (cards.length ? `<ul class="color-pairs">${cards.join('\n')}</ul>` : '');
}

function swatch({ scheme, sourceColors }, { name, colors }, role) {
  const { pairs, roleNames, contrast: thresholds } = scheme;
  // У линий и эффектов нет обязательного цвета надписи. Подпись должна читаться и при ошибке в паре.
  const pair = pairs[role] ?? Object.values(pairs).find(p => p.contrast === 'text' && p.backgrounds.includes(role));
  const ink = pair?.foreground;
  const color = ink && ink !== role && contrast(colors[role], colors[ink]) >= thresholds.text
    ? `var(--ds-sys-color-${ink})` : contrastingLabel(colors[role]);
  return `<div data-role="${role}" style="background: var(--ds-sys-color-${role}); color: ${color}">
    <span>${roleNames[role]}</span><code>${originalColor(sourceColors, role, name)}</code>
  </div>`;
}

function paletteRow(design, columns) {
  if (!columns.length) return '';
  return design.themes.map(theme => {
    const cells = columns.map(roles => `<li>${roles.map(role => swatch(design, theme, role)).join('')}</li>`);
    return `<ul class="palette-row pair-${theme.name}">${cells.join('')}</ul>`;
  }).join('');
}

function activeRoles({ scheme }, groups) {
  return roleEntries(scheme, groups).map(([role]) => role).filter(role => scheme.roleNames[role]);
}

function pairedPalette(design, groups) {
  const { pairs } = design.scheme;
  const columns = activeRoles(design, groups).filter(role => pairs[role]).map(role => [role, pairs[role].foreground]);
  const accents = columns.filter(([role]) => !role.endsWith('-container'));
  const containers = columns.filter(([role]) => role.endsWith('-container'));
  return paletteRow(design, accents) + paletteRow(design, containers);
}

function fixedPalette(design) {
  const { pairs } = design.scheme;
  return paletteRow(design, fixedPairs(design.scheme).map(key =>
    [...pairs[key].backgrounds, pairs[key].foreground, pairs[key + '-variant'].foreground]));
}

function singleSwatches(design, roles) {
  return paletteRow(design, roles.map(role => [role]));
}

function surfacePalette(design, groups) {
  const roles = activeRoles(design, groups);
  const surfaces = roles.filter(role => role.startsWith('surface'));
  return singleSwatches(design, surfaces.filter(role => !role.startsWith('surface-container')))
    + singleSwatches(design, surfaces.filter(role => role.startsWith('surface-container')))
    + singleSwatches(design, roles.filter(role => !role.startsWith('surface')));
}

function paletteTable(design, title) {
  const { scheme, themes } = design;
  const headers = themes.map(({ label }) => `<th scope="col">${label}</th>`);
  const rows = Object.entries(scheme.roleNames).map(row => schemeRow(design, row));
  return `<details><summary>${title}</summary><div class="scheme-values"><table>
    <thead><tr><th scope="col">Роль</th>${headers.join('')}</tr></thead>
    <tbody>${rows.join('\n')}</tbody>
  </table></div></details>`;
}

function comparison({ themes, scheme }, title) {
  const [first] = themes;
  const same = themes.every(({ colors }) =>
    colors.primary === first.colors.primary && colors['on-primary'] === first.colors['on-primary']);
  const samples = same
    ? primaryComparison(first, 'Два варианта надписи на заливке', scheme)
    : themes.map(theme => primaryComparison(theme, `${theme.label}, заливка`, scheme)).join('\n');
  return `<details><summary>${title}</summary>${samples}</details>`;
}

function report({ themes, scheme }) {
  const issues = paletteIssues(themes, scheme);
  const confirmation = themes.length > 1 ? ' Фиксированные цвета в обеих темах совпадают.' : '';
  return issues.length
    ? `<p><strong>Проверьте цветовую схему</strong></p><ul>${issues.map(issue => `<li>${issue}</li>`).join('')}</ul>`
    : `<p>Все проверенные пары соответствуют порогам контраста.${confirmation}</p>`;
}

export function roles(design) {
  return `${themePicker(design.themes)}
    <h2>Акценты</h2>${roleGroup(design, 'primary secondary tertiary')}
    <h2>Состояния</h2>${roleGroup(design, 'states error')}
    <h2>Фиксированные акценты</h2>${fixedPicker(design)}
    <h2>Поверхности и текст</h2>${roleGroup(design, 'surface text')}
    <h2>Контуры и фокус</h2>${roleGroup(design, 'outline focus')}
    <h2>Инверсные цвета</h2>${notice(design)}
    <h2>Тень и затемнение</h2>${effects(design)}`;
}

export function palette(design) {
  return `${themePicker(design.themes)}
    <div class="role-palette">
      <h2>Акценты</h2>${pairedPalette(design, 'primary secondary tertiary')}
      <h2>Состояния</h2>${pairedPalette(design, 'states error')}
      <h2>Фиксированные акценты</h2>${fixedPalette(design)}
      <h2>Поверхности и текст</h2>${surfacePalette(design, 'surface text')}
      <h2>Контуры и фокус</h2>${singleSwatches(design, activeRoles(design, 'outline focus'))}
      <h2>Инверсные цвета</h2>${singleSwatches(design, activeRoles(design, 'inverse'))}
      <h2>Тень и затемнение</h2>${singleSwatches(design, activeRoles(design, 'effects'))}
    </div>
    ${paletteTable(design, 'Исходные значения по темам')}${report(design)}`;
}

export function match(design) {
  return `${colorPicker(design, design.scheme.roleNames.primary)}
    <h2>Палитра примера</h2>${comparison(design, 'Сравнить надписи на основной заливке')}${report(design)}`;
}

function colorStyles() {
  const styles = `
.color-guide .role-palette h2 { ${textStyle('title-medium')} }
.color-guide .palette-row li > div:first-child span { ${textStyle('title-small')} }
@container (min-width: 12rem) {
  .color-guide .palette-row li > div:first-child span { ${textStyle('title-medium')} }
}
.color-guide :is(.palette-row, .color-swatch, .effect-editor, .scheme-values table, .scheme-samples, color-match) { ${textStyle('body-medium')} }
.color-guide .color-swatch > span { ${textStyle('title-small')} }
.color-guide .color-swatch .sample-large { ${textStyle('headline-small')} }
.color-guide .fixed-samples .color-swatch { ${textStyle('body-large')} }
.color-guide .fixed-samples .color-swatch > div:first-child span { ${textStyle('title-medium')} }
.color-guide .fixed-samples output { ${textStyle('body-medium')} }
.color-guide .pair-values { ${textStyle('body-small')} }`;

  return css + styles;
}

export function colorPage(render) {
  return preview('color-guide', design => ({
    html: render(design),
    css: colorStyles() + (render === roles ? effectsCSS : ''),
  }));
}

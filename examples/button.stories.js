import spec from '../docs/button.json';
import palette from '../docs/color-pairs.json';
import typography from '../docs/typography-scale.json';
import icons from '../docs/icon-scale.json';
import web from './web.json';
import { iconSize, shadowCSS, textStyle } from './web.js';
import { colorThemes, themePicker, themeStyles } from './color-palette.js';
import { appearance, buttonColors, looks, states } from './button.js';
import { guide, header } from './guide.js';
import html from './button.html?raw';
import examples from './button-demo.html?raw';
import css from './button.css?raw';
import './button-toggle.js';
import toggle from './button-toggle.js?raw';

export default { title: 'Компоненты/Кнопки/Кнопка' };

const themes = colorThemes(palette).map(theme => ({ ...theme, colors: buttonColors(theme.colors) }));
const label = typography[spec.label];
const icon = icons[spec.icon];
const height = label.line / (web.unitRem * 16) + 2 * spec.paddingBlock;
const unit = value => value.toLocaleString('ru-RU') + 'U';
const entries = Object.entries(looks);

const intro = header({
  title: 'Кнопка',
  description: 'Обычная кнопка запускает действие. Кнопка-переключатель сохраняет выбор до повторного нажатия.',
  background: '#173e43',
  drawing: `<g transform="translate(30 0)"><rect x="96" y="66" width="256" height="80" rx="${spec.radius * 8}" fill="${themes[0].colors.action}"/>
    <g fill="${themes[0].colors['on-action']}">
      <path d="M142 94h4v10h10v4h-10v10h-4v-10h-10v-4h10z"/>
      <text x="176" y="116" font-size="${label.size * 2}" font-weight="${label.weight}" textLength="144" lengthAdjust="spacingAndGlyphs">Добавить</text>
    </g>
    <g fill="none" stroke="#b9f1d8" stroke-width="1.5">
      <path d="M84 66H64v80h20M96 156v18h32v-18M320 156v18h32v-18M160 56V38h16v18"/>
    </g>
    <g fill="#fff" text-anchor="middle" font-size="16" font-weight="600">
      <text x="38" y="112">${unit(height)}</text>
      <text x="112" y="196">${unit(spec.paddingInline)}</text>
      <text x="336" y="196">${unit(spec.paddingInline)}</text>
      <text x="168" y="28">${unit(spec.gap)}</text>
    </g></g>`,
});

const measures = [
  ['Высота', unit(height), 'Одна строка, от верхнего края кнопки до нижнего. Рамка входит в размер.'],
  ['Ширина', 'По содержимому', 'К ширине надписи добавьте боковые отступы. Для кнопки с иконкой учтите также иконку и промежуток.'],
  ['Отступы по бокам', unit(spec.paddingInline), 'От внешнего края до иконки или надписи с каждой стороны.'],
  ['Сверху и снизу', unit(spec.paddingBlock), 'От края кнопки до первой и последней строки.'],
  ['Надпись', `${label.size} / ${label.line} · ${label.weight}`, 'Кегль / высота строки · насыщенность.'],
  ['Иконка', `${icon.size} × ${icon.size}`, 'Квадрат с внутренними полями. Совместите центр с серединой первой строки.'],
  ['Промежуток', unit(spec.gap), 'От квадрата иконки до надписи. Без иконки уберите промежуток.'],
  ['Радиус', unit(spec.radius), 'На всех четырёх углах во всех состояниях.'],
  ['Рамка', unit(spec.outlineWidth), 'Внутри кнопки с контуром. При выборе её заменяет акцентная обводка.'],
  ['Выбор', unit(spec.selectionWidth), `Толщина обводки включённого переключателя. Отступ от края внутрь — ${unit(spec.selectionWidth)}.`],
  ['Фокус', unit(spec.focusWidth), `Толщина внешнего контура. Зазор до кнопки — ${unit(spec.focusOffset)}.`],
].map(([key, value, note]) => `<tr><th scope="row">${key}</th><td>${value}</td><td>${note}</td></tr>`).join('\n');

const drawings = {
  calendar: '<rect x="2" y="3" width="12" height="11" rx="2"/><path d="M5 1.5V5m6-3.5V5M2 7h12"/>',
  star: '<path d="m8 1.2 2 4.3 4.7.6-3.4 3.3.8 4.7L8 12l-4.1 2.1.8-4.7-3.4-3.3L6 5.5Z"/>',
};

function symbol(name) {
  return `<svg class="${name}" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${drawings[name]}</svg>`;
}

const action = `<span class="sign">${symbol('calendar')}</span><span>Показать даты</span>`;
const choice = `<span class="sign">${symbol('star')}</span><span>Избранное</span>`;

const trials = entries.map(([look, { name, off }]) => `
  <div class="trial" role="group" aria-labelledby="look-${look}">
    <h3 id="look-${look}">${name}</h3>
    <button type="button" class="example ${look}" popovertarget="dates">${action}</button>
    ${off ? `<strict-toggle><button type="button" class="example ${look}" aria-pressed="false">${choice}</button></strict-toggle>`
      : '<span>Без переключателя</span>'}
  </div>`).join('\n');

const styles = `.button-guide {
  --side: calc(${spec.paddingInline} * var(--space));
  --vertical: calc(${spec.paddingBlock} * var(--space));
  --gap: calc(${spec.gap} * var(--space));
  --corner: calc(${spec.radius} * var(--radius-unit));
  --outline-width: calc(${spec.outlineWidth} * var(--u));
  --selection-width: calc(${spec.selectionWidth} * var(--u));
  --selection-ink: ${spec.selectionInkPercent}%;
  --focus-width: calc(${spec.focusWidth} * var(--u));
  --focus-offset: calc(${spec.focusOffset} * var(--u));
  --raised: ${shadowCSS(web.shadows[1])};
  --higher: ${shadowCSS(web.shadows[2])};
  --hover: ${spec.hoverPercent}%;
  --pressed: ${spec.pressedPercent}%;
}
.button-guide .example {
  ${textStyle(label)}
  --icon: ${iconSize(icon)};
}`;

const rules = [];
const selectors = { action: ':not([aria-pressed])', off: '[aria-pressed="false"]', on: '[aria-pressed="true"]' };
for (const [look, variant] of entries) {
  for (const [mode, selector] of Object.entries(selectors)) {
    if (!variant[mode]) continue;
    const [fill, ink] = variant[mode];
    rules.push(`.button-trials .${look}${selector} { --fill: ${fill ? `var(--${fill})` : 'transparent'}; --ink-color: var(--${ink}); }`);
  }
}

const links = entries.map(([look, { name }]) => `<a target="_self" href="#states-${look}">${name}</a>`);
const columns = Object.entries(states);
const positions = { off: ['A', 'Не выбрана'], on: ['B', 'Выбрана'] };

function sample(colors, look, mode, state, name) {
  const { foreground, background, border, level } = appearance(colors, look, mode, state);
  const values = [
    ['Фон', background ?? 'Нет'], ['Текст', foreground],
    [mode === 'on' ? 'Выбор' : 'Рамка', border],
    ['Фокус', state === 'focus' && colors.focus], ['Глубина', level ? '+' + level : '0'],
  ].filter(([, value]) => value).map(([key, value]) =>
    `<div><dt>${key}</dt><dd>${value}</dd></div>`).join('');
  return `<td>
    <span class="example ${look} ${state} ${mode}"
      style="--fill:${background ?? 'transparent'}; --ink-color:${foreground}; --stroke:${border ?? 'transparent'}">${name}</span>
    <dl>${values}</dl>
  </td>`;
}

function comparison(look, toggle) {
  const title = toggle ? 'Кнопка-переключатель' : 'Обычная кнопка';
  const modes = toggle ? ['off', 'on'] : ['action'];
  const legend = toggle ? Object.values(positions).map(([letter, text]) =>
    `<span><b>${letter}</b> — ${text.toLowerCase()}</span>`).join('') : '';
  const headers = columns.map(([, name], i) =>
    `<th scope="col" aria-label="${name}"><b>${i + 1}</b></th>`).join('');
  const tables = themes.map(({ label, colors }) => {
    const rows = modes.map(mode => {
      const row = positions[mode];
      const heading = row ? `<th scope="row" aria-label="${row[1]}"><b>${row[0]}</b></th>` : '';
      return `<tr>${heading}${columns.map(([state, name]) =>
        sample(colors, look, mode, state, name)).join('')}</tr>`;
    });
    return `<table aria-label="${looks[look].name} · ${title} · ${label}"
      style="--page:${colors.page}; --text:${colors.text}; --focus:${colors.focus}">
      <thead><tr>${toggle ? '<td></td>' : ''}${headers}</tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table>`;
  });
  return `<div class="comparison${toggle ? ' toggle' : ''}">
    <div class="comparison-title"><h4>${title}</h4>${legend}</div>
    <div class="state-pair">${tables.join('')}</div>
  </div>`;
}

const comparisons = entries.map(([look, { name, use, off }]) => `
  <section class="button-look" aria-labelledby="states-${look}">
    <h3 id="states-${look}">${name} <span lang="en">${look[0].toUpperCase() + look.slice(1)}</span></h3>
    <p>${use}${off ? '' : ' У текстовой кнопки нет режима переключателя.'}</p>
    <label><input type="checkbox" name="values-${look}">Показать цвета и глубину</label>
    ${comparison(look, false)}
    ${off ? comparison(look, true) : ''}
  </section>`);

const notes = `<p>При наведении наложите на фон цвет надписи с непрозрачностью ${spec.hoverPercent} %, при нажатии — ${spec.pressedPercent} %. Слои не складываются. Иконка повторяет цвет надписи.</p>`;

const demo = examples.replace('<!-- themes -->', themePicker(themes)).replace('<!-- trials -->', trials);
const page = html.replace('<!-- header -->', intro)
  .replace('<!-- demo -->', demo)
  .replace('<!-- measures -->', measures)
  .replace('<!-- links -->', links.join('\n'))
  .replace('<!-- comparisons -->', comparisons.join('\n'))
  .replace('<!-- rules -->', notes);

const sheet = [themeStyles(themes, '.button-demo'), styles, ...rules, css].join('\n');
const story = guide(page, sheet);

// В Code оставляем работающие примеры кнопок без справочных таблиц.
const code = guide(`<article class="guide button-guide" lang="ru">\n${demo}</article>
<script>\n${toggle}</script>`, sheet);

export const Button = {
  name: 'Кнопка',
  parameters: code.parameters,
  render: story.render,
};

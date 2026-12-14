import palette from '../docs/color-pairs.json';
import { colorThemes } from './color-palette.js';
import css from './elevation.css?raw';
import html from './elevation.html?raw';

const themes = colorThemes(palette);
// Material Web 2.5.0, elevation/internal/_elevation.scss.
// Геометрия теней в CSS-пикселях. Значение dp служит только для справки.
const levels = [
  { dp: 0, use: 'Панель без тени', shadow: 'none' },
  { dp: 1, use: 'Приподнятая карточка', shadow: '0 1px 2px rgb(0 0 0 / 30%), 0 1px 3px 1px rgb(0 0 0 / 15%)' },
  { dp: 3, use: 'Меню', shadow: '0 1px 2px rgb(0 0 0 / 30%), 0 2px 6px 2px rgb(0 0 0 / 15%)' },
  { dp: 6, use: 'Диалог', shadow: '0 1px 3px rgb(0 0 0 / 30%), 0 4px 8px 3px rgb(0 0 0 / 15%)' },
  { dp: 8, use: 'Перетаскивание карточки', shadow: '0 2px 3px rgb(0 0 0 / 30%), 0 6px 10px 4px rgb(0 0 0 / 15%)' },
  { dp: 12, use: 'Максимальный подъём при взаимодействии', shadow: '0 4px 4px rgb(0 0 0 / 30%), 0 8px 12px 6px rgb(0 0 0 / 15%)' },
];

const variants = [
  { id: 'theme', label: 'По теме', light: '0 8px 28px rgb(20 24 28 / 12%)', dark: '0 10px 32px rgb(0 0 0 / 55%)' },
  { id: 'short', label: 'Короткая', shadow: '0 4px 6px rgb(0 0 0 / 10%)' },
  { id: 'layered', label: 'Составная', shadow: '0 3px 3px -2px rgb(0 0 0 / 20%), 0 3px 4px rgb(0 0 0 / 14%), 0 1px 8px rgb(0 0 0 / 12%)' },
];

function radio(group, value, label, checked) {
  return `<label><input type="radio" name="${group}" value="${value}"${checked ? ' checked' : ''}>${label}</label>`;
}

const themePicker = themes.length === 1 ? '' : `<fieldset>
  <legend>Оформление</legend>
  ${themes.map(({ name, label }, i) => radio('depth-theme', name, label, i === 0)).join('\n')}
</fieldset>`;

const styles = [];
const values = [];
function shadowRule(id, shadow, scope = '.depth-example', key = id) {
  const selected = `${scope}:has([value="${id}"]:checked)`;
  styles.push(`${selected} { --shadow: ${shadow}; }`,
    `${selected} .${key} { display: block; }`);
  values.push(`<code class="${key}">${shadow}</code>`);
}

for (const { name, colors } of themes) {
  const selector = themes.length === 1 ? '.depth-example' : `.depth-example:has([value="${name}"]:checked)`;
  styles.push(`${selector} {
  --page: ${colors.page};
  --surface: ${colors.surface};
  --text: ${colors.text};
  --link: ${colors.link};
  --secondary: ${colors.secondary};
  --divider: ${colors.divider};
}`);
  for (const variant of variants) {
    shadowRule(variant.id, variant.shadow ?? variant[name], selector, `${name}-${variant.id}`);
  }
}

const scale = levels.map(({ dp, use, shadow }, i) => {
  shadowRule(`level-${i}`, shadow);
  return `<label>
    <span class="depth-sample" aria-hidden="true" style="box-shadow: ${shadow}"></span>
    <span><input type="radio" name="depth-shadow" value="level-${i}"${i === 2 ? ' checked' : ''}>
      <strong>${i ? '+' + i : '0'}</strong> · ${dp} dp</span>
    <span>${use}</span>
  </label>`;
});

const page = html.replace('<!-- themes -->', themePicker)
  .replace('<!-- scale -->', scale.join('\n'))
  .replace('<!-- diagram shadow -->', levels[2].shadow)
  .replace('<!-- variants -->', variants.map(({ id, label }) => radio('depth-shadow', id, label, false)).join('\n'))
  .replace('<!-- values -->', values.join('\n'));
const code = `<style>\n${css}\n${styles.join('\n')}</style>\n${page}`;

export default {
  title: 'Основы/Тени и глубина',
  parameters: {
    controls: { disable: true },
    actions: { disable: true },
    interactions: { disable: true },
    docs: { source: { code, language: 'html' } },
  },
};

export const Elevation = {
  name: 'Фон, разделитель и тень',
  render: () => code,
};

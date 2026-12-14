import palette from '../docs/color-pairs.json';
import { colorThemes } from './color-palette.js';
import css from './elevation.css?raw';
import html from './elevation.html?raw';

const themes = colorThemes(palette);
const shadows = {
  light: '0 8px 28px rgb(20 24 28 / 12%)',
  dark: '0 10px 32px rgb(0 0 0 / 55%)',
};
const variants = [
  { id: 'theme', label: 'По теме' },
  { id: 'short', label: 'Короткая', value: '0 4px 6px rgb(0 0 0 / 10%)' },
  { id: 'layered', label: 'Составная', value: '0 3px 3px -2px rgb(0 0 0 / 20%), 0 3px 4px rgb(0 0 0 / 14%), 0 1px 8px rgb(0 0 0 / 12%)' },
  { id: 'none', label: 'Без тени', value: 'none' },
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
for (const { name, colors } of themes) {
  const selector = themes.length === 1 ? '.depth-example' : `.depth-example:has([value="${name}"]:checked)`;
  styles.push(`${selector} {
  --page: ${colors.page};
  --surface: ${colors.surface};
  --text: ${colors.text};
  --secondary: ${colors.secondary};
  --divider: ${colors.divider};
}`);
  for (const { id, value } of variants) {
    const shadow = value ?? shadows[name];
    const selected = `${selector}:has([value="${id}"]:checked)`;
    styles.push(`${selected} { --shadow: ${shadow}; }`,
      `${selected} .${name}-${id} { display: block; }`);
    values.push(`<code class="${name}-${id}">${shadow}</code>`);
  }
}

const page = html.replace('<!-- themes -->', themePicker)
  .replace('<!-- variants -->', variants.map(({ id, label }, i) => radio('depth-shadow', id, label, i === 0)).join('\n'))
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

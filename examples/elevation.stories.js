import levels from '../docs/elevation-scale.json';
import palette from '../docs/color-pairs.json';
import { colorThemes } from './color-palette.js';
import css from './elevation.css?raw';
import html from './elevation.html?raw';

const themes = colorThemes(palette);
const panelLevel = 2;
const panelShadow = levels.find(item => item.level === panelLevel).shadow;

const themePicker = themes.length === 1 ? '' : `<fieldset>
  <legend>Оформление</legend>
  ${themes.map(({ name, label }, i) =>
    `<label><input type="radio" name="depth-theme" value="${name}"${i === 0 ? ' checked' : ''}>${label}</label>`
  ).join('\n')}
</fieldset>`;

const styles = [`.depth-guide { --panel-shadow: ${panelShadow}; }`];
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
}

const scale = levels.map(({ level, use, shadow }) => `<label>
  <span class="depth-sample" aria-hidden="true" style="box-shadow: ${shadow}"></span>
  <span><input type="radio" name="depth-shadow" value="level-${level}"${level === panelLevel ? ' checked' : ''}>
    <strong>${level ? '+' + level : '0'}</strong></span>
  <span>${use}</span>
</label>`);

const values = levels.map(({ level, shadow }) => {
  styles.push(`.depth-options:has([value="level-${level}"]:checked) .level-${level} { display: block; }`);
  return `<code class="level-${level}">box-shadow: ${shadow};</code>`;
});

const page = html.replace('<!-- themes -->', themePicker)
  .replace('<!-- scale -->', scale.join('\n'))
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

import { guide, header } from './guide.js';
import { topics } from './styles.js';
import levels from '../docs/elevation-scale.json';
import palette from '../docs/color-pairs.json';
import { colorThemes, themePicker, themeStyles } from './color-palette.js';
import css from './elevation.css?raw';
import html from './elevation.html?raw';

const themes = colorThemes(palette);
const panelLevel = 2;
const panelShadow = levels.find(item => item.level === panelLevel).shadow;

const styles = [
  `.depth-guide { --panel-shadow: ${panelShadow}; }`,
  themeStyles(themes, '.depth-example'),
];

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

const page = html.replace('<!-- themes -->', themePicker(themes))
  .replace('<!-- scale -->', scale.join('\n'))
  .replace('<!-- values -->', values.join('\n'));

export default { title: 'Styles/Тени и глубина' };

export const Elevation = {
  name: 'Тени и глубина',
  ...guide(page.replace('<!-- header -->', header(topics.elevation)), css + styles.join('\n')),
};

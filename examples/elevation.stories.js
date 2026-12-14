import { guide, header } from './guide.js';
import { topics } from './styles.js';
import levels from '../docs/elevation-scale.json';
import palette from '../docs/color-pairs.json';
import { colorThemes, themePicker, themeStyles } from './color-palette.js';
import css from './elevation.css?raw';
import html from './elevation.html?raw';

const themes = colorThemes(palette);
const panelLevel = 2;
function shadowCSS(shadows) {
  return shadows.map(({ offsetY, blur, spread, opacity }) =>
    `0 ${offsetY}px ${blur}px ${spread}px rgb(0 0 0 / ${opacity}%)`
  ).join(', ') || 'none';
}

const panelShadow = shadowCSS(levels.find(item => item.level === panelLevel).shadows);

const styles = [
  `.depth-guide { --panel-shadow: ${panelShadow}; }`,
  themeStyles(themes, '.depth-example'),
];

const scale = levels.map(({ level, use, shadows }) => `<label>
  <span class="depth-sample" aria-hidden="true" style="box-shadow: ${shadowCSS(shadows)}"></span>
  <span><input type="radio" name="depth-shadow" value="level-${level}"${level === panelLevel ? ' checked' : ''}>
    <strong>${level ? '+' + level : '0'}</strong></span>
  <span>${use}</span>
</label>`);

const values = levels.map(({ level, shadows }) => {
  styles.push(`.depth-options:has([value="level-${level}"]:checked) .level-${level} { display: block; }`);
  const parameters = shadows.map(({ offsetY, blur, spread, opacity }, index) =>
    `<p><strong>${index === 0 ? 'Край' : 'Глубина'}</strong> · сдвиг вниз ${offsetY} px · размытие ${blur} px · расширение ${spread} px · непрозрачность ${opacity} %</p>`
  );
  return `<div class="level-${level}">${parameters.join('\n') || 'На уровне 0 тени нет.'}</div>`;
});

const page = html.replace('<!-- themes -->', themePicker(themes))
  .replace('<!-- scale -->', scale.join('\n'))
  .replace('<!-- values -->', values.join('\n'));

export default { title: 'Стили/Тени и глубина' };

export const Elevation = {
  name: 'Тени и глубина',
  ...guide(page.replace('<!-- header -->', header(topics.elevation)), css + styles.join('\n')),
};

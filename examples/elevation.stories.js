import type from '../docs/typography-scale.json';
import { textStyle } from './web.js';
import { guide, header } from './guide.js';
import { topics } from './styles.js';
import levels from '../docs/elevation-scale.json';
import web from './web.json';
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

const panelShadow = shadowCSS(web.shadows[panelLevel]);

const styles = [
  `.depth-guide .depth-screen { ${textStyle(type.data)} }`,
  `.depth-guide { --panel-shadow: ${panelShadow}; }`,
  themeStyles(themes, '.depth-example'),
];

const scale = levels.map(({ level, use }) => `<li>
  <span class="depth-sample" aria-hidden="true" style="box-shadow: ${shadowCSS(web.shadows[level])}"></span>
  <strong>${level ? '+' + level : '0'}</strong>
  <span>${use}</span>
</li>`);

const page = html.replace('<!-- themes -->', themePicker(themes))
  .replace('<!-- scale -->', scale.join('\n'));

export default { title: 'Стили/Тени и глубина' };

export const Elevation = {
  name: 'Тени и глубина',
  ...guide(page.replace('<!-- header -->', header(topics.elevation)), css + styles.join('\n')),
};

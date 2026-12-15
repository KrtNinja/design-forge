import { textStyle } from './web.js';
import { documented, header } from './guide.js';
import { topics } from './styles.js';
import { themePicker, themeStyles } from './color-palette.js';
import css from './elevation.css?raw';
import html from './elevation.html?raw';

function shadowCSS(shadows) {
  return shadows.map(({ offsetY, blur, spread, opacity }) =>
    `0 ${offsetY}px ${blur}px ${spread}px color-mix(in srgb, var(--shadow) ${opacity}%, transparent)`
  ).join(', ') || 'none';
}

export default { title: 'Стили/Тени и глубина' };

export const Elevation = {
  name: 'Тени и глубина',
  ...documented(({ levels, depth, web, themes, type }) => {
    const panelShadow = shadowCSS(web.shadows[depth.overlay]);

    const styles = [
      `.depth-guide .depth-screen { ${textStyle(type.data)} }`,
      `.depth-guide .depth-screen thead th { ${textStyle(type.group)} }`,
      `.depth-guide { --panel-shadow: ${panelShadow}; }`,
      themeStyles(themes, '.depth-example'),
    ];

    const scale = levels.map(({ level, use }) => `<li>
      <span class="depth-sample" aria-hidden="true" style="box-shadow: ${shadowCSS(web.shadows[level])}"></span>
      <strong>${level ? '+' + level : '0'}</strong>
      <span>${use}</span>
    </li>`);

    const page = html.replace('<!-- themes -->', themePicker(themes))
      .replace('<!-- panel -->', depth.panel)
      .replace('<!-- overlay -->', '+' + depth.overlay)
      .replace('<!-- scale -->', scale.join('\n'));

    return { html: page.replace('<!-- header -->', header(topics.elevation)), css: css + styles.join('\n') };
  }),
};

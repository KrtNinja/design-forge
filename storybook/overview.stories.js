import { preview } from './preview.js';
import { themePicker, themeStyles } from './color-palette.js';
import { drawings, sign, shadowCSS, textStyle } from './web.js';
import css from './overview.css?raw';

export default { title: 'Стили/Обзор' };

function card(id, title, sample) {
  return `<a target="_top" href="./?path=/story/стили-${id}">
    <div aria-hidden="true">${sample}</div><h2>${title}</h2>
  </a>`;
}

export const Overview = {
  name: 'Обзор',
  ...preview('overview', ({ themes, depth, type }) => {
    const colors = ['primary', 'secondary', 'tertiary'].map(role =>
      `<i class="swatch" style="background: var(--${role})"></i>`);
    const shadows = ['level1', 'level2', 'level3'].map(level =>
      `<i class="sheet" style="box-shadow: ${shadowCSS(depth.shadow[level])}"></i>`);
    const corners = ['small', 'medium', 'large'].map(size =>
      `<i class="corner" style="border-radius: var(--radius-${size})"></i>`);
    const letters = ['display-medium', 'headline-medium', 'title-medium'].map(style =>
      `<span style="${textStyle(type['ds.sys.typescale.' + style])}">Аа</span>`);
    const gaps = ['space50', 'space100', 'space200'].map(size =>
      `<span class="gap" style="gap: var(--ds-sys-measurement-${size})"><i></i><i></i></span>`);

    const html = `${themePicker(themes)}
      <nav class="topics" aria-label="Стили интерфейса">
        ${card('цвет-цветовая-схема--baseline', 'Цвет', colors.join(''))}
        ${card('тени-и-глубина--elevation', 'Тени и глубина', shadows.join(''))}
        ${card('иконки--icons', 'Иконки', drawings.map(sign).join(''))}
        ${card('скругления--geometry', 'Скругления', corners.join(''))}
        ${card('типографика--screen', 'Типографика', letters.join(''))}
        ${card('отступы--spacing', 'Отступы', gaps.join(''))}
      </nav>`;
    return { html, css: css + themeStyles(themes, '.overview > section') };
  }, { elevation: true }),
};

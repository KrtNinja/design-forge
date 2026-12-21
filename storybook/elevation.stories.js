import { levels } from '../core/foundations/elevation/rules/elevation.rules.json';
import { preview } from './preview.js';
import { textStyle } from './web.js';
import { themePicker } from './color-palette.js';
import css from './elevation.css?raw';
import panel from './elevation.html?raw';

const number = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 15, useGrouping: false }).format;

function scale({ themes }) {
  const samples = levels.map(({ use }, i) => `<li>
    <span class="depth-sample" aria-hidden="true" style="box-shadow: var(--ds-sys-shadow-level${i})"></span>
    <strong>${i ? '+' + i : '0'}</strong>
    <span>${use}</span>
  </li>`);
  return themePicker(themes) + `<div class="depth-options"><ul class="depth-scale">${samples.join('\n')}</ul></div>`;
}

function layer(item) {
  return item ? `${[item.offsetY, item.blur, item.spread].map(number).join(' / ')} · ${number(item.opacity)} %` : '—';
}

function values({ depth }) {
  const rows = Object.entries(depth.elevation).map(([id, height]) => {
    const [key, ambient] = depth.shadow[id];
    return `<tr><th scope="row"><code>${id}</code></th><td>${number(height)}</td>
      <td>${layer(key)}</td><td>${layer(ambient)}</td></tr>`;
  });
  return `<table class="scale">
    <caption>Затемнение — ${number(depth.opacity.scrim)} %.
      Слои тени — смещение вниз / размытие / расширение · непрозрачность.</caption>
    <thead><tr><th scope="col">Уровень</th><th scope="col">Высота</th>
      <th scope="col">Ближний слой</th>
      <th scope="col">Рассеянный слой</th></tr></thead>
    <tbody>${rows.join('\n')}</tbody>
  </table>`;
}

export default { title: 'Стили/Тени и глубина' };

export const Elevation = {
  name: 'Тени и глубина',
  ...preview('depth-guide', design => {
    const html = `${scale(design)}${panel}<h2>Параметры теней</h2>${values(design)}`;
    const styles = `
.depth-guide .depth-screen {
  ${textStyle('body-medium')}
}
.depth-guide .depth-screen thead th { ${textStyle('title-small')} }`;
    return { html, css: css + styles };
  }),
};

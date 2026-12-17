import { shadowCSS, textStyle } from './web.js';
import { documented } from './guide.js';
import { markdownPage } from './markdown-page.js';
import { elevationPage } from './documents.js';
import { topics } from './styles.js';
import { themePicker, themeStyles } from './color-palette.js';
import css from './elevation.css?raw';
import panel from './elevation.html?raw';

const number = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 15, useGrouping: false }).format;

function scale({ levels, depth, themes }) {
  const samples = levels.map(({ use }, i) => `<li>
    <span class="depth-sample" aria-hidden="true" style="box-shadow: ${shadowCSS(depth.shadow['level' + i])}"></span>
    <strong>${i ? '+' + i : '0'}</strong>
    <span>${use}</span>
  </li>`);
  return themePicker(themes) + `<div class="depth-options"><ul class="depth-scale">${samples.join('\n')}</ul></div>`;
}

function layer(item) {
  return item ? [item.offsetY, item.blur, item.spread].map(number).join(' / ') : '—';
}

function values({ depth, elevation }) {
  const rows = Object.entries(depth.elevation).map(([id, height]) => {
    const [key, ambient] = depth.shadow[id];
    return `<tr><th scope="row"><code>${id}</code></th><td>${number(height)}</td>
      <td>${layer(key)}</td><td>${layer(ambient)}</td></tr>`;
  });
  return `<table class="scale">
    <caption>Масштаб тени — ${number(elevation.shadowScale)}. Затемнение — ${number(depth.opacity.scrim)} %.
      В слоях указаны смещение вниз, размытие и расширение.</caption>
    <thead><tr><th scope="col">Уровень</th><th scope="col">Высота</th>
      <th scope="col">Ближний слой · ${number(elevation.keyOpacity)} %</th>
      <th scope="col">Рассеянный слой · ${number(elevation.ambientOpacity)} %</th></tr></thead>
    <tbody>${rows.join('\n')}</tbody>
  </table>`;
}

export default { title: 'Стили/Тени и глубина' };

export const Elevation = {
  name: 'Тени и глубина',
  ...documented(docs => {
    const html = markdownPage(docs, {
      topic: topics.elevation, className: 'depth-guide', demos: { scale, panel: () => panel, values },
      stories: { '../colors/color-roles.md': topics.color.id },
    });
    const { type, depth, themes } = docs;
    const styles = `
.depth-guide .depth-screen {
  ${textStyle(type['ds.sys.typescale.body-medium'])}
  --panel-shadow: ${shadowCSS(depth.shadow.level2)};
}
.depth-guide .depth-screen thead th { ${textStyle(type['ds.sys.typescale.title-small'])} }`;
    return { html, css: css + styles + themeStyles(themes, '.depth-guide > section') };
  }, { pagePath: elevationPage }),
};

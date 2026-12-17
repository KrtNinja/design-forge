import { iconsPage } from './documents.js';
import { documented } from './guide.js';
import { markdownPage } from './markdown-page.js';
import { topics } from './styles.js';
import { iconSize, textStyle } from './web.js';
import css from './icons.css?raw';
import alignment from './icons.html?raw';

export default { title: 'Стили/Иконки' };

const drawings = ['clock', 'add', 'mail', 'document'];
const sign = name => `<i aria-hidden="true" style="mask-image: url('./example/design/icons/${name}.svg')"></i>`;

function scale({ icons, themes }) {
  const signs = drawings.map(sign).join('');
  const steps = Object.values(icons).map(step => `<li style="--size: ${iconSize(step)}">
    <h3>${step.name}</h3>
    <strong>${step.size.toLocaleString('ru-RU', { maximumSignificantDigits: 21 })}</strong>
    <code>${step.id}</code>
    ${themes.map(({ colors }) => `<div class="icon-row" style="color: ${colors['on-surface']}; background: ${colors.surface}">${signs}</div>`).join('')}
  </li>`);
  return `<ul class="icon-scale">${steps.join('')}</ul>`;
}

function grid() {
  const items = drawings.map(name => `<div class="icon-grid">${sign(name)}</div>`);
  return `<figure><div class="icon-diagrams">${items.join('')}</div>
    <figcaption>Сетка 24 × 24. Пунктир показывает направляющие для внешнего края штриха.</figcaption></figure>`;
}

export const Icons = {
  name: 'Иконки',
  ...documented(docs => {
    const html = markdownPage(docs, {
      topic: topics.icons, className: 'icon-guide',
      demos: { scale, grid, alignment: () => alignment.replaceAll('<!-- clock -->', sign('clock')) },
    });
    const styles = `.icon-guide .icon-line {
      --size: ${iconSize(docs.icons.body)};
      ${textStyle(docs.type['ds.sys.typescale.body-large'])}
    }
    .icon-guide .icon-data {
      --size: ${iconSize(docs.icons.compact)};
      ${textStyle(docs.type['ds.sys.typescale.body-medium'])}
    }
    .icon-guide .icon-alone { --size: ${iconSize(docs.icons.standalone)}; }`;
    return { html, css: css + styles };
  }, { pagePath: iconsPage }),
};

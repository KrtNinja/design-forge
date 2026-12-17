import { iconsPage } from './documents.js';
import { documented } from './guide.js';
import { markdownPage } from './markdown-page.js';
import { topics } from './styles.js';
import { scaledSize, textStyle } from './web.js';
import css from './icons.css?raw';
import comparison from './icons.html?raw';

export default { title: 'Стили/Иконки' };

const drawings = ['clock', 'add', 'mail', 'document'];
const sign = name => `<i aria-hidden="true" style="mask-image: url('./example/design/icons/${name}.svg')"></i>`;
const number = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 21 }).format;

function samples({ themes }, sizes, line) {
  const signs = drawings.map(sign).join('');
  const rows = themes.map(({ colors }) => `<span class="icon-row" style="color: ${colors['on-surface']}; background: ${colors.surface}">${signs}</span>`);
  const options = sizes.map((size, index) => `<label style="--size: ${scaledSize(size)}">
    <span><input type="radio" name="icon-size" value="${index}"${index === 0 ? ' checked' : ''}> ${number(size)}</span>
    ${rows.join('')}
    ${size > line ? `<small>Иконка выше строки (${number(line)}). Рядом с текстом выберите меньший размер.</small>` : ''}
  </label>`);
  return comparison.replace('<!-- sizes -->', options.join('\n'))
    .replace('<!-- line -->', number(line)).replaceAll('<!-- clock -->', sign('clock'));
}

function grid() {
  const items = drawings.map(name => `<div class="icon-grid">${sign(name)}</div>`);
  return `<figure><div class="icon-diagrams">${items.join('')}</div>
    <figcaption>Сетка 24 × 24. Пунктир показывает направляющие для внешнего края штриха.</figcaption></figure>`;
}

export const Icons = {
  name: 'Иконки',
  ...documented(docs => {
    const sizes = docs.web.iconPreviewSizes;
    if (!Array.isArray(sizes) || !sizes.length || sizes.some(size => !Number.isFinite(size) || size <= 0)) {
      throw new Error('В iconPreviewSizes укажите размеры для сравнения числами больше нуля');
    }
    const style = docs.type['ds.sys.typescale.body-large'];
    const html = markdownPage(docs, {
      topic: topics.icons, className: 'icon-guide',
      demos: { grid, comparison: () => samples(docs, sizes, style['line-height']) },
    });
    const selection = sizes.map((size, index) =>
      `.icon-comparison:has([name="icon-size"][value="${index}"]:checked) .icon-line-stage {
        --size: ${scaledSize(size)};
        --inline-size: ${scaledSize(size, 'text')};
      }`);
    return { html, css: css + `.icon-guide .icon-line { ${textStyle(style)} }` + selection.join('\n') };
  }, { pagePath: iconsPage }),
};

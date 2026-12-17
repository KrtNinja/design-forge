import { typographyPage } from './documents.js';
import { documented } from './guide.js';
import { markdownPage } from './markdown-page.js';
import { topics } from './styles.js';
import { textStyle } from './web.js';
import css from './typography.css?raw';
import screen from './typography.html?raw';

export default { title: 'Стили/Типографика' };

const number = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 21, useGrouping: false }).format;

function showScale({ scale, web }) {
  const variants = scale.map(({ prefix, label, styles }, index) => {
    const rows = styles.map(({ id, name, style }) => `
      <tr>
        <th scope="row"><span data-type="${id}">${name}</span><code>${id}</code></th>
        <td>${number(style.size)} / ${number(style['line-height'])}</td>
        <td>${number(style.weight)}</td>
        <td>${number(style.tracking)}</td>
      </tr>`);
    return `<label><input type="radio" name="variant" value="${prefix}"${index === 0 ? ' checked' : ''}>${label}</label>
      <table class="scale" aria-label="${label} вариант">
        <thead><tr><th scope="col">Назначение и токен</th><th scope="col">Кегль / высота строки</th>
          <th scope="col">Насыщен&shy;ность</th><th scope="col">Интервал</th></tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>`;
  });
  return `<fieldset class="type-variants"><legend>${web.font} · Масштаб текста 100 %</legend>
    ${variants.join('\n')}</fieldset>`;
}

export const Screen = {
  name: 'Типографика',
  ...documented(docs => {
    const html = markdownPage(docs, {
      topic: topics.typography, className: 'typography', demos: { scale: showScale, screen: () => screen },
    });
    const styles = Object.entries(docs.type).map(([id, style]) =>
      `.typography [data-type="${id}"] { ${textStyle(style)} }`);
    return { html, css: css + styles.join('\n') };
  }, { pagePath: typographyPage }),
};

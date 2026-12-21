import roles from '../core/foundations/typography/rules/typography-roles.json' with { type: 'json' };
import { variants as typeVariants } from '../core/foundations/typography/rules/typography.rules.json';
import { preview } from './preview.js';
import { textStyle } from './web.js';
import css from './typography.css?raw';
import screen from './typography.html?raw';

export default { title: 'Стили/Типографика' };

const number = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 21, useGrouping: false }).format;

function showScale({ type, web, prefix }) {
  const variants = Object.values(typeVariants).map(({ prefix: path, label }, index) => {
    const group = path.replace(/^ds\./, prefix + '.');
    const rows = Object.entries(roles).flatMap(([role, sizes]) => Object.entries(sizes).map(([size, name]) => {
      const id = `${group}.${role}-${size}`;
      const style = type[id];
      return `
      <tr>
        <th scope="row"><span data-type="${id}">${name}</span><code>${id}</code></th>
        <td>${number(style.size)} / ${number(style['line-height'])}</td>
        <td>${number(style.weight)}</td>
        <td>${number(style.tracking)}</td>
      </tr>`;
    }));
    return `<label><input type="radio" name="variant" value="${group}"${index === 0 ? ' checked' : ''}>${label}</label>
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
  ...preview('typography', design => {
    const sample = screen.replaceAll('ds.sys.', `${design.prefix}.sys.`);
    const html = `<h2>Текст на экране</h2>${sample}<h2>Шкала типографики</h2>${showScale(design)}`;
    const styles = Object.keys(design.type).map(id => {
      const name = id.slice(`${design.prefix}.sys.typescale.`.length).replaceAll('.', '-');
      return `.typography [data-type="${id}"] { ${textStyle(name)} }`;
    });
    return { html, css: css + styles.join('\n') };
  }),
};

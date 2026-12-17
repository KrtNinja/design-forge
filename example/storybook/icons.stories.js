import { iconSize, textStyle } from './web.js';
import { documented, header } from './guide.js';
import { topics } from './styles.js';
import css from './icons.css?raw';
import html from './icons.html?raw';

export default { title: 'Стили/Иконки' };

export const Icons = {
  name: 'Иконки',
  ...documented(({ icons: scale, type }) => {
    const steps = Object.values(scale).map(step => `<li>
      <div class="scale-sample" style="--size: ${iconSize(step)}">
        <svg aria-hidden="true" viewBox="0 0 24 24"><use href="#strict-clock"/></svg>
        <strong>${step.size.toLocaleString('ru-RU')}</strong>
      </div>
      <h3>${step.name}</h3>
      <p>${step.use}</p>
    </li>`).join('\n');

    const page = html.replace('<!-- scale -->', steps)
      .replace('class="icon-line"', `class="icon-line" style="--inline-icon: ${iconSize(scale.body)}"`);

    return { html: page.replace('<!-- header -->', header(topics.icons)), css: css + `.icon-guide .icon-line { ${textStyle(type['ds.sys.typescale.body-large'])} }` };
  }),
};

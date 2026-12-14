import { guide, diagram } from './guide.js';
import { colorThemes, themePicker, themeStyles } from './color-palette.js';
import palette from '../docs/color-pairs.json';
import icons from '../docs/icon-scale.json';
import button from '../docs/button.json';
import css from './button.css?raw';
import html from './button.html?raw';

const themes = colorThemes(palette);
const { minimumHeightU, sideU, gapU, radiusU, label, iconRole, overlayPercent } = button;
const iconT = icons[iconRole].units;
const decimal = value => value.toLocaleString('ru-RU');
const drawing = diagram({
  background: '#173e43',
  drawing: `<rect x="94" y="58" width="292" height="96" rx="20" fill="#76efb0"/>
    <path d="M136 106h38m-19-19v38m54-19h122" stroke="#173e43" stroke-width="10" stroke-linecap="round"/>
    <path d="m306 125 64 27-27 6-7 28z" fill="#fff" stroke="#173e43" stroke-linejoin="round" stroke-width="5"/>`,
});

const styles = `${themeStyles(themes, '.button-guide')}
.button-guide {
  --label-size: ${label.sizeT};
  --label-line: ${label.lineT};
  --label-weight: ${label.weight};
  --icon-size: ${iconT};
  --icon-gap: ${gapU};
  --corner: ${radiusU};
  --hover: ${overlayPercent.hover}%;
  --pressed: ${overlayPercent.pressed}%;
  --minimum: ${minimumHeightU};
  --side: ${sideU};
}`;

function measurement(withIcon) {
  const icon = withIcon ? `<span class="icon-box" data-size="${iconT}T">
    <svg viewBox="0 0 16 16"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
  </span><span class="distance gap" data-size="${gapU}U"></span>` : '';
  const edge = `<span class="distance" data-size="${sideU}U"></span>`;
  return `<div class="drawing">
    <div class="measured-button">
      <span class="height-mark">${minimumHeightU}U</span>
      ${edge}${icon}<span class="sample-label">Создать</span>${edge}
    </div>
  </div>`;
}

const vertical = decimal((minimumHeightU - label.lineT) / 2);
const dimensions = [
  ['Кнопка', `Минимальная высота ${minimumHeightU}U с рамкой, радиус ${radiusU}U`],
  ['Боковые отступы', `По ${sideU}U от внутреннего края рамки до содержимого`],
  ['Сверху и снизу', `По ${vertical}U от внешнего края до строки, включая рамку`],
  ['Надпись', `Кегль ${decimal(label.sizeT)}T, высота строки ${label.lineT}T, насыщенность ${label.weight}`],
  ['Иконка', `Квадрат ${iconT}T × ${iconT}T, промежуток до надписи ${gapU}U`],
].map(([part, value]) => `<tr><th scope="row">${part}</th><td>${value}</td></tr>`).join('\n');

const page = html.replace('<!-- drawing -->', drawing)
  .replace('<!-- themes -->', themePicker(themes))
  .replace('<!-- diagrams -->', measurement(false) + measurement(true))
  .replace('<!-- dimensions -->', dimensions)
  .replace('<!-- hover -->', overlayPercent.hover)
  .replace('<!-- pressed -->', overlayPercent.pressed);

export default { title: 'Компоненты/Кнопка' };

export const Button = {
  name: 'Кнопка',
  ...guide(page, css + styles),
};

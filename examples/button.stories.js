import { guide, diagram } from './guide.js';
import { colorThemes, themePicker, themeStyles } from './color-palette.js';
import palette from '../docs/color-pairs.json';
import icons from '../docs/icon-scale.json';
import button from '../docs/button.json';
import css from './button.css?raw';
import html from './button.html?raw';

const themes = colorThemes(palette);
const { label, icon, gap, radius, overlayPercent, densities } = button;
const drawing = diagram({
  background: '#173e43',
  drawing: `<rect x="94" y="58" width="292" height="96" rx="20" fill="#76efb0"/>
    <path d="M136 106h38m-19-19v38m54-19h122" stroke="#173e43" stroke-width="10" stroke-linecap="round"/>
    <path d="m306 125 64 27-27 6-7 28z" fill="#fff" stroke="#173e43" stroke-linejoin="round" stroke-width="5"/>`,
});

const { regular, compact } = densities;
const styles = `${themeStyles(themes, '.button-guide')}
.button-guide {
  --label-size: ${label.size / 4};
  --label-line: ${label.line / 4};
  --label-weight: ${label.weight};
  --icon-size: ${icons[icon].units};
  --icon-gap: ${gap};
  --corner: ${radius};
  --hover: ${overlayPercent.hover}%;
  --pressed: ${overlayPercent.pressed}%;
  --minimum: ${regular.minimum};
  --side: ${regular.side};
}
.button-guide:has([name="compact"]:checked) {
  --minimum: ${compact.minimum};
  --side: ${compact.side};
}`;

const measure = units => `${units}U · ${units * 4} px`;
const vertical = ({ minimum }) => `${(minimum * 4 - label.line) / 2 - 1} px`;
const sizes = `<thead><tr><th scope="col">Плотность</th><th scope="col">${regular.name}</th><th scope="col">${compact.name}</th></tr></thead>
  <tbody>
    <tr><th scope="row">Мини&shy;мальная высота</th><td>${measure(regular.minimum)}</td><td>${measure(compact.minimum)}</td></tr>
    <tr><th scope="row">Отступ по бокам</th><td>${measure(regular.side)}</td><td>${measure(compact.side)}</td></tr>
    <tr><th scope="row">Отступ сверху и снизу</th><td>${vertical(regular)}</td><td>${vertical(compact)}</td></tr>
  </tbody>`;

const page = html.replace('<!-- drawing -->', drawing)
  .replace('<!-- themes -->', themePicker(themes))
  .replace('<!-- sizes -->', sizes)
  .replace('<!-- hover -->', overlayPercent.hover)
  .replace('<!-- pressed -->', overlayPercent.pressed);

export default { title: 'Компоненты/Кнопка' };

export const Button = {
  name: 'Кнопка',
  ...guide(page, css + styles),
};

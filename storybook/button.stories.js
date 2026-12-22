import { preview } from './preview.js';
import { themePicker } from './color-palette.js';
import { sign, textStyle } from './web.js';
import css from './button.css?raw';

export default { title: 'Компоненты/Кнопка' };

function states() {
  const names = { rest: 'Покой', hover: 'Наведение', focus: 'Фокус', pressed: 'Нажатие', disabled: 'Недоступна' };
  return Object.entries(names).map(([state, name]) => `<li>
    <span class="action" data-state="${state}" aria-hidden="true">Сохранить</span>
    <span>${name}</span>
  </li>`).join('');
}

function examples() {
  const action = content => `<button class="action" type="button"><span class="content">${content}</span></button>`;
  const label = '<span>Внести в список для чтения</span>';
  return `<div class="action-stage">
    ${action('Сохранить')}
    ${action(sign('add') + '<span>Добавить</span>')}
    ${action('<span>Отправить</span>' + sign('mail'))}
    <button class="action" type="button" disabled>Недоступно</button>
  </div>
  <h2>Состояния</h2>
  <ul class="action-stage snapshots">${states()}</ul>
  <h2>Перенос подписи</h2>
  <div class="action-stage narrow">
    ${action(label)}
    ${action(sign('add') + label)}
    ${action(label + sign('add'))}
  </div>`;
}

export const Button = {
  name: 'Кнопка',
  ...preview('button-guide', ({ themes, radii, spacing }) => {
    const html = `<div class="button-settings">
      ${themePicker(themes)}
      <fieldset><legend>Масштаб текста</legend>
        <label><input type="radio" name="text" value="1" checked>100 %</label>
        <label><input type="radio" name="text" value="1.25">125 %</label>
        <label><input type="radio" name="text" value="2">200 %</label>
      </fieldset>
      <label><input type="checkbox" name="icon-bounds">Показать границы иконок</label>
    </div>
    <div class="action-info">
      <span>Размер S · Радиус при нажатии ${radii.medium}&nbsp;→&nbsp;${radii.small} · Отступ по бокам ${spacing.space200}</span>
      <output>Нажатий: 0</output>
    </div>
    ${examples()}`;
    return { html, css: css + `.button-guide .action { ${textStyle('label-large')} }` };
  }),
  play({ canvasElement }) {
    const output = canvasElement.querySelector('output');
    let count = 0;
    for (const button of canvasElement.querySelectorAll('button.action:enabled')) {
      // На сенсорном экране :active может появиться только после отпускания.
      // Меняем только оформление. Действие по-прежнему запускает сам браузер.
      // На устройстве с мышью браузер может оставить :hover после касания.
      button.onpointermove = event => {
        if (event.pointerType !== 'touch') button.removeAttribute('data-touch');
      };
      button.onpointerdown = event => {
        button.toggleAttribute('data-touch', event.pointerType === 'touch');
        if (event.isPrimary && event.pointerType === 'touch') button.dataset.state = 'pressed';
      };
      const release = event => {
        if (event.isPrimary && event.pointerType === 'touch') delete button.dataset.state;
      };
      button.onpointerup = button.onpointercancel = button.onlostpointercapture = release;
      button.onclick = () => { output.value = `Нажатий: ${++count}`; };
    }
  },
};

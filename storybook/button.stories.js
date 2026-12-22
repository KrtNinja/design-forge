import { preview } from './preview.js';
import { themePicker } from './color-palette.js';
import { sign, textStyle } from './web.js';
import css from './button.css?raw';

export default { title: 'Компоненты/Кнопка' };

const variants = ['Filled', 'Tonal', 'Elevated', 'Outlined', 'Text'];
const tones = ['primary', 'secondary', 'tertiary', 'success', 'warning', 'error', 'info'];
const sizes = {
  XS: ['medium', 'small', 'space150'],
  S: ['medium', 'small', 'space200'],
  M: ['large', 'medium', 'space300'],
};
const palette = { default: 'По умолчанию', ...Object.fromEntries(tones.map(role => [role, role])) };
const options = choices => Object.fromEntries(choices.map(name => [name, name]));

function picker(name, label, choices, selected) {
  const values = Object.entries(choices).map(([key, title]) =>
    `<option value="${key}"${selected === key ? ' selected' : ''}>${title}</option>`).join('');
  return `<label>${label}<select name="${name}">${values}</select></label>`;
}

function settings(themes) {
  return `<div class="button-settings">
    <div class="button-selects">
      ${picker('variant', 'Оформление', options(variants))}
      ${picker('size', 'Размер', options(Object.keys(sizes)), 'S')}
      ${picker('tone', 'Цвет', palette)}
      ${picker('width', 'Ширина', { content: 'По содержимому', wide: 'На всю ширину' })}
    </div>
    ${themePicker(themes)}
    <fieldset><legend>Масштаб текста</legend>
      <label><input type="radio" name="text" value="1" checked>100 %</label>
      <label><input type="radio" name="text" value="1.25">125 %</label>
      <label><input type="radio" name="text" value="2">200 %</label>
    </fieldset>
    <label><input type="checkbox" name="icon-bounds">Показать границы иконок</label>
  </div>`;
}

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
  return `<div class="action-stage live">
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

// В сравнении цветов общий размер, в сравнении размеров общий цвет.
function comparison(bySize) {
  const columns = bySize ? Object.keys(sizes) : variants;
  const rows = bySize ? options(variants) : palette;
  return `<div class="comparison ${bySize ? 'sizes' : 'colors'}">
    <div class="sample-row headings"><span>${bySize ? 'Оформление' : 'Цвет'}</span>
      ${columns.map(name => `<span>${name}</span>`).join('')}
    </div>
    ${Object.entries(rows).map(([key, title]) => `<div class="sample-row">
      <strong>${title}</strong>
      ${columns.map(column => {
        const attrs = bySize ? `data-variant="${key}" data-size="${column}"` : `data-variant="${column}" data-tone="${key}"`;
        return `<div class="sample-cell"><span class="cell-title">${column}</span>
          <span class="action" ${attrs}><span class="content">${sign('add')}<span>Ещё</span></span></span>
        </div>`;
      }).join('')}
    </div>`).join('')}
  </div>`;
}

function wireButton(button, count) {
  // При касании :active может запаздывать, а :hover оставаться после отпускания.
  const outside = event => !button.contains(document.elementFromPoint(event.clientX, event.clientY));
  let cancelClick = false;
  button.onpointermove = event => {
    if (event.pointerType !== 'touch') button.removeAttribute('data-touch');
  };
  button.onpointerdown = event => {
    if (!event.isPrimary) return;
    const touch = event.pointerType === 'touch';
    // Браузер может выбрать ближайшую кнопку при касании её внешнего контура.
    cancelClick = touch && outside(event);
    button.toggleAttribute('data-touch', touch);
    if (touch && !cancelClick) button.dataset.state = 'pressed';
  };
  const release = event => {
    if (event.isPrimary && event.pointerType === 'touch') delete button.dataset.state;
  };
  button.onpointerup = event => {
    // При коротком сдвиге браузер может отправить click в точку начала касания.
    if (event.isPrimary && event.pointerType === 'touch') {
      cancelClick ||= outside(event);
    }
    release(event);
  };
  button.onpointercancel = button.onlostpointercapture = release;
  button.addEventListener('click', event => {
    const cancel = cancelClick && event.detail !== 0;
    cancelClick = false;
    if (cancel) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, { capture: true });
  button.onclick = count;
}

function details(size, { radii, spacing }) {
  const [normal, pressed, side] = sizes[size];
  return `Размер ${size} · Радиус при нажатии ${radii[normal]} → ${radii[pressed]} · Отступ по бокам ${spacing[side]}`;
}

// Имена токенов задаёт роль, сами значения и темы берёт браузер из CSS.
const toneStyles = tones.map(role => `.button-guide .action[data-tone="${role}"] {
  --fill: var(--ds-sys-color-${role});
  --on-fill: var(--ds-sys-color-on-${role});
  --container: var(--ds-sys-color-${role}-container);
  --emphasis-ink: var(--ds-sys-color-on-${role}-container);
}`).join('\n');

export const Button = {
  name: 'Кнопка',
  ...preview('button-guide', design => {
    const html = `${settings(design.themes)}
    <div class="action-info">
      <span>${details('S', design)}</span>
      <output>Нажатий: 0</output>
    </div>
    ${examples()}
    <h2>Все цвета</h2>${comparison(false)}
    <h2>Все размеры</h2>${comparison(true)}`;
    const styles = `${css}
      .button-guide .action { ${textStyle('label-large')} }
      .button-guide .action[data-size="M"] { ${textStyle('title-medium')} }
      ${toneStyles}`;
    return { html, css: styles };
  }),
  play({ canvasElement, loaded: { design } }) {
    const guide = canvasElement.querySelector('.button-guide');
    const output = guide.querySelector('output');
    const value = name => guide.querySelector(`select[name="${name}"]`).value;
    function update() {
      const size = value('size');
      const tone = value('tone');
      const variant = value('variant');
      guide.dataset.width = value('width');
      guide.querySelector('.action-info span').textContent = details(size, design);
      for (const sample of guide.querySelectorAll('.action-stage .action')) {
        Object.assign(sample.dataset, { variant, size, tone });
      }
      for (const sample of guide.querySelectorAll('.colors .action')) sample.dataset.size = size;
      for (const sample of guide.querySelectorAll('.sizes .action')) sample.dataset.tone = tone;
    }
    for (const select of guide.querySelectorAll('select')) select.onchange = update;
    update();
    let count = 0;
    for (const button of guide.querySelectorAll('button.action:enabled')) {
      wireButton(button, () => { output.value = `Нажатий: ${++count}`; });
    }
  },
};

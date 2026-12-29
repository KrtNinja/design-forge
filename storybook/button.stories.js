import { preview } from './preview.js';
import { themePicker } from './color-palette.js';
import { sign } from './web.js';
import css from './button.css?raw';

export default { title: 'Компоненты/Кнопка' };

const variants = ['Filled', 'Tonal', 'Elevated', 'Outlined', 'Text'];
const tones = ['primary', 'secondary', 'tertiary', 'success', 'warning', 'error', 'info'];
const sizes = { XS: 'xsmall', S: 'small', M: 'medium' };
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
    <fieldset class="loading-picker"><legend>Загрузка</legend>
      <label><input type="radio" name="loading" value="off" checked>Выключена</label>
      <label><input type="radio" name="loading" value="click">По нажатию (2 с)</label>
      <label><input type="radio" name="loading" value="always">Постоянно</label>
    </fieldset>
    <label><input type="checkbox" name="icon-bounds">Показать границы иконок</label>
  </div>`;
}

function states() {
  const names = {
    rest: 'Покой', hover: 'Наведение', focus: 'Фокус', pressed: 'Нажатие', loading: 'Загрузка', disabled: 'Недоступна',
  };
  return Object.entries(names).map(([state, name]) => `<li>
    <span class="action" data-comp-button="Filled" data-size="S" data-state="${state}" aria-hidden="true"><span class="content">Сохранить</span></span>
    <span>${name}</span>
  </li>`).join('');
}

function examples() {
  const action = content => `<button class="action" data-comp-button="Filled" data-size="S" type="button"><span class="content">${content}</span></button>`;
  const label = '<span>Внести в список для чтения</span>';
  return `<div class="action-stage live">
    ${action('Сохранить')}
    ${action(sign('add') + '<span>Добавить</span>')}
    ${action('<span>Отправить</span>' + sign('mail'))}
    <button class="action" data-comp-button="Filled" data-size="S" type="button" disabled>Недоступно</button>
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
        const attrs = bySize ? `data-comp-button="${key}" data-size="${column}"` : `data-comp-button="${column}" data-tone="${key}"`;
        return `<div class="sample-cell"><span class="cell-title">${column}</span>
          <span class="action" ${attrs}><span class="content">${sign('add')}<span>Ещё</span></span></span>
        </div>`;
      }).join('')}
    </div>`).join('')}
  </div>`;
}

function wireButton(button, activate) {
  // При касании :active может запаздывать, а :hover оставаться после отпускания.
  const outside = event => !button.contains(document.elementFromPoint(event.clientX, event.clientY));
  let cancelClick = false;
  button.onpointermove = event => {
    if (event.pointerType !== 'touch') button.removeAttribute('data-touch');
  };
  button.onpointerdown = event => {
    if (!event.isPrimary || button.disabled) return;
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
  button.onclick = activate;
}

function setLoading(button, active) {
  button.disabled = active;
  button.ariaBusy = String(active);
}

function details(size, { button, read }) {
  const data = button[sizes[size]];
  const normal = read(data.container.shape);
  const pressed = read(data.pressed.container.shape);
  const start = read(data['leading-space']);
  const end = read(data['trailing-space']);
  return `Размер ${size} · Радиус при нажатии ${normal} → ${pressed} · Отступ по бокам ${start === end ? start : start + ' / ' + end}`;
}

// Одинаковые свойства оформления и размера связываем с переменными выбранной ветви CSS.
function bind(selector, group, keys) {
  const values = keys.map(key => `  --${key}: var(--ds-comp-button-${group}-${key});`);
  return `.button-guide .action${selector} {\n${values.join('\n')}\n}`;
}

const variantStyles = variants.map(variant => bind(`[data-comp-button="${variant}"]`, variant.toLowerCase(), [
  'container-color', 'container-shadow', 'label-text-color',
  'focused-focus-indicator-color', 'focused-focus-indicator-thickness', 'focused-focus-indicator-outer-offset',
  'hovered-state-layer-opacity', 'hovered-container-shadow',
  'pressed-state-layer-opacity', 'pressed-container-shadow',
  'disabled-container-shadow', 'disabled-container-color', 'disabled-label-text-color', 'disabled-label-text-opacity',
  'disabled-icon-color', 'disabled-icon-opacity',
  ...(variant === 'Filled' ? ['hovered-state-layer-color', 'pressed-state-layer-color'] : []),
  ...(['Filled', 'Elevated', 'Tonal'].includes(variant) ? ['disabled-container-opacity'] : []),
  ...(variant === 'Outlined' ? ['outline-color', 'disabled-outline-color', 'disabled-outline-opacity'] : []),
])).join('\n');

const roleStyles = variants.flatMap(variant => tones.map(tone => bind(
  `[data-comp-button="${variant}"][data-tone="${tone}"]`, `${variant.toLowerCase()}-role-${tone}`,
  ['Filled', 'Tonal'].includes(variant) ? ['label-text-color', 'container-color'] : ['label-text-color'],
))).join('\n');

const sizeStyles = Object.entries(sizes).map(([size, group]) => bind(`[data-size="${size}"]`, group, [
  'container-min-height', 'container-shape', 'pressed-container-shape', 'icon-size',
  'leading-space', 'trailing-space', 'vertical-space', 'icon-label-space', 'outlined-outline-width',
  'label-text-size', 'label-text-line-height', 'label-text-weight', 'label-text-tracking',
])).join('\n');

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
    const styles = `${css}\n${variantStyles}\n${roleStyles}\n${sizeStyles}`;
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
        Object.assign(sample.dataset, { compButton: variant, size, tone });
      }
      for (const sample of guide.querySelectorAll('.colors .action')) sample.dataset.size = size;
      for (const sample of guide.querySelectorAll('.sizes .action')) sample.dataset.tone = tone;
    }
    for (const select of guide.querySelectorAll('select')) select.onchange = update;
    update();
    const buttons = guide.querySelectorAll('button.action:enabled');
    const timers = new Map();
    let mode = 'off';
    let count = 0;
    function report(status = '') {
      output.value = `Нажатий: ${count}` + (status ? ' · ' + status : '');
    }
    guide.querySelector('.loading-picker').onchange = event => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      mode = event.target.value;
      const active = mode === 'always';
      for (const button of buttons) setLoading(button, active);
      for (const sample of guide.querySelectorAll('.comparison .action')) sample.ariaBusy = String(active);
      report(active ? 'Загрузка' : '');
    };
    for (const button of buttons) {
      wireButton(button, () => {
        count++;
        if (mode !== 'click') return report();
        const keyboard = button.matches(':focus-visible');
        setLoading(button, true);
        report('Загрузка');
        timers.set(button, setTimeout(() => {
          timers.delete(button);
          setLoading(button, false);
          report(timers.size ? 'Загрузка' : 'Готово');
          if (keyboard && document.activeElement === document.body) button.focus({ preventScroll: true });
        }, 2000));
      });
    }
  },
};

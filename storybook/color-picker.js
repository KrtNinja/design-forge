import { contrast, formatContrast, isOpaqueHex } from '../core/foundations/colors/scripts/color-contrast.js';
import { preferredTheme } from './color-palette.js';

function field(id, label, value) {
  return `<div class="match-field">
    <label for="${id}">${label}</label>
    <div>
      <input type="color" aria-label="${label}, палитра" value="${value}">
      <input type="text" id="${id}" value="${value}" autocomplete="off" spellcheck="false">
    </div>
  </div>`;
}

function preview(title, themes, sample) {
  const surfaces = themes.map(({ name, label }) => `<div data-scheme="${name}">
    <span>${label}</span>
    <span class="match-sample" aria-hidden="true">${sample}</span>
  </div>`);
  return `<div class="match-preview" hidden>
    <div class="match-caption"><strong>${title}</strong><code></code></div>
    <div class="match-surfaces">${surfaces.join('')}</div>
    <div class="match-caption">Контраст текста <strong class="match-ratio"></strong></div>
  </div>`;
}

export function colorPicker({ themes, scheme }, sample) {
  const { colors } = preferredTheme(themes);
  const pair = scheme.pairs.primary;
  const minimum = scheme.contrast[pair.contrast];
  return `<color-match data-minimum="${minimum}">
    <div class="match-grid">
      ${field('match-fill', 'Фирменный цвет', colors.primary)}
      ${field('match-text', 'Цвет надписи', colors[pair.foreground])}
    </div>
    <div class="match-grid">
      ${preview('Исходная заливка', themes, sample)}
      ${preview('Предложение Oklab', themes, sample)}
    </div>
    <output aria-live="polite"></output>
  </color-match>`;
}

function readHex(input) {
  const hex = input.value.trim().replace(/^#?/, '#').toUpperCase();
  const valid = isOpaqueHex(hex);
  input.setAttribute('aria-invalid', String(!valid));
  if (valid) input.previousElementSibling.value = hex;
  return valid ? hex : null;
}

function show(card, fill, text, minimum) {
  const ratio = contrast(text, fill);
  card.hidden = false;
  // Сравниваем одну выбранную пару на поверхностях обеих тем.
  card.style.setProperty('--match-fill', fill);
  card.style.setProperty('--match-text', text);
  card.querySelector('code').textContent = fill;
  card.querySelector('.match-ratio').textContent = formatContrast(ratio, { minimum }, 4);
  return ratio;
}

if (globalThis.customElements && !customElements.get('color-match')) {
  customElements.define('color-match', class extends HTMLElement {
    connectedCallback() {
      this.oninput = ({ target }) => {
        if (target.type === 'color') target.nextElementSibling.value = target.value.toUpperCase();
        this.update();
      };
      this.update();
    }

    disconnectedCallback() {
      this.cancel();
    }

    cancel() {
      clearTimeout(this.timer);
      this.worker?.terminate();
      this.worker = null;
    }

    update() {
      this.cancel();
      const output = this.querySelector('output');
      const [original, suggestion] = this.querySelectorAll('.match-preview');
      suggestion.hidden = true;
      const [fill, text] = Array.from(this.querySelectorAll('input[type=text]'), readHex);
      if (!fill || !text) {
        original.hidden = true;
        output.textContent = 'Введите цвет в формате #RRGGBB. Допустимы цифры от 0 до 9 и буквы от A до F.';
        return;
      }

      const minimum = Number(this.dataset.minimum);
      if (show(original, fill, text, minimum) >= minimum) {
        output.textContent = 'Контраст достаточен. Оставьте исходную заливку.';
        return;
      }

      output.textContent = 'Контраст ниже порога. Подбираем ближайшую заливку…';
      this.timer = setTimeout(() => this.search({ fill, text, minimum }, suggestion, output), 150);
    }

    search(pair, suggestion, output) {
      const failed = 'Не удалось подобрать заливку. Обновите страницу и повторите попытку.';
      try {
        this.worker = new Worker(new URL('./color-match.worker.js', import.meta.url), { type: 'module' });
      } catch {
        output.textContent = failed;
        return;
      }
      const worker = this.worker;
      worker.onerror = () => {
        if (worker !== this.worker) return;
        this.cancel();
        output.textContent = failed;
      };
      worker.onmessage = ({ data }) => {
        if (worker !== this.worker) return;
        this.cancel();
        if (!data) {
          output.textContent = 'Подходящей заливки нет. Измените цвет надписи.';
          return;
        }
        show(suggestion, data.fill, pair.text, pair.minimum);
        const delta = data.distance.toLocaleString('ru-RU', { maximumFractionDigits: 5 });
        output.textContent = `Исходный контраст ниже порога. Заливка ${data.fill} подходит. ΔEOK = ${delta}.`;
      };
      worker.postMessage(pair);
    }
  });
}

if (globalThis.customElements && !customElements.get('color-pair')) {
  customElements.define('color-pair', class extends HTMLElement {
    connectedCallback() {
      const { prefix } = this.closest('.guide').dataset;
      const fields = [...this.querySelectorAll('input[type=color]')];
      const labels = new Map(fields.map(field => [field, field.previousElementSibling.textContent]));
      const sample = this.querySelector('.fixed-samples, .color-swatch, .effect-preview');
      // Переносим исходную формулу тени из CSS на образец, где меняется её цвет.
      // Унаследованная переменная уже содержит цвет, подставленный на корне.
      if (fields.some(field => field.name === 'shadow')) {
        const shadow = `--${prefix}-sys-shadow-level3`;
        const root = document.querySelector('link[href="./tokens.css"]').sheet.cssRules[0];
        sample.style.setProperty(shadow, root.style.getPropertyValue(shadow));
      }
      const reset = this.querySelector('button');
      const outputs = this.querySelectorAll('output');

      const update = () => {
        for (const field of fields) {
          const key = `--${prefix}-sys-color-${field.name}`;
          // До правки и после сброса подписываем образец исходным значением из JSON.
          const original = field.value === field.defaultValue.toLowerCase();
          field.previousElementSibling.textContent = original ? labels.get(field) : field.value.toUpperCase();
          if (original) sample.style.removeProperty(key);
          else sample.style.setProperty(key, field.value);
        }
        const colors = Object.fromEntries(fields.map(field => [field.name, field.value]));
        for (const output of outputs) {
          const minimum = Number(output.dataset.minimum);
          const { background, foreground } = output.dataset;
          const ratio = contrast(colors[background], colors[foreground]);
          const warning = ratio < minimum ? ` · минимум ${formatContrast(minimum, {})}` : '';
          output.textContent = `Контраст ${formatContrast(ratio, { minimum })}${warning}`;
        }
        reset.hidden = fields.every(field => field.value === field.defaultValue.toLowerCase());
      };
      this.oninput = update;
      reset.onclick = () => {
        for (const field of fields) field.value = field.defaultValue;
        update();
        fields[0].focus();
      };
      update();
    }
  });
}

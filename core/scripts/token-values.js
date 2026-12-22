import { isObject } from './project.js';
import { isPrefix } from './parse-tokens.js';

const number = Number.isFinite;
const nonnegative = n => number(n) && n >= 0;
const positive = n => number(n) && n > 0;
const opacity = n => nonnegative(n) && n <= 100;

const simple = {
  dimension: [number, 'укажите длину числом'],
  number: [number, 'укажите число'],
  duration: [nonnegative, 'укажите длительность от 0 в миллисекундах'],
  opacity: [opacity, 'укажите процент от 0 до 100'],
  radius: [n => n === 'full' || nonnegative(n), 'укажите радиус от 0 или "full"'],
  keyword: [s => typeof s === 'string' && /^[a-z][a-z0-9-]*$/i.test(s), 'начните слово с латинской буквы, используйте буквы, цифры и дефисы'],
};

export const types = new Set([...Object.keys(simple), 'color', 'typography', 'shadow']);

const style = {
  size: [positive, 'укажите кегль больше нуля'],
  'line-height': [positive, 'укажите высоту строки больше нуля'],
  weight: [n => number(n) && n >= 1 && n <= 1000, 'укажите насыщенность от 1 до 1000'],
  tracking: [number, 'укажите межбуквенный интервал числом'],
};

const layer = {
  offsetX: simple.dimension, offsetY: simple.dimension,
  blur: [nonnegative, 'укажите размытие от 0'], spread: simple.dimension,
  opacity: simple.opacity,
};

function fields(value, rules, path, error, repeated) {
  if (!isObject(value)) return error(path, 'укажите объект');
  for (const [key, [valid, hint]] of Object.entries(rules)) {
    if (!repeated(key) && !valid(value[key])) error(path + '.' + key, hint);
  }
  for (const key of Object.keys(value)) {
    if (!Object.hasOwn(rules, key)) error(path + '.' + key, 'уберите лишнее поле');
  }
}

export function checkValues(tokens, errors, incomplete) {
  let themes;
  for (const token of tokens.values()) {
    const { name, file, value, type } = token;
    const error = (path, message) => errors.add(`${file} — ${path}: ${message}`);
    const repeated = key => token.duplicates.has(name + '.$value.' + key);
    function reference(raw, path, expected, constant = false) {
      if (typeof raw !== 'string' || !raw.startsWith('{')) return false;
      const target = raw.slice(1, -1);
      if (!raw.endsWith('}') || !target.split('.').every(isPrefix)) {
        error(path, `проверьте ссылку ${raw}, нужно имя токена в фигурных скобках`);
      } else {
        token.links.push({ target, path, expected, constant });
      }
      return true;
    }
    function color(raw, path, constant) {
      if (reference(raw, path, 'color', constant)) return true;
      return typeof raw === 'string' && (raw === 'transparent' || /^#[0-9a-f]{6}$/i.test(raw));
    }

    if (reference(value, name, type)) {
      token.alias = true;
    } else if (!type) {
      if (type === undefined && !incomplete) error(name, 'задайте $type токена или группы');
    } else if (type === 'typography') {
      fields(value, style, name, error, repeated);
    } else if (type === 'shadow') {
      if (!Array.isArray(value) || !isObject(token.raw)) {
        error(name, 'поместите массив слоёв в $value');
        continue;
      }
      value.forEach((item, index) => {
        const path = `${name}[${index}]`;
        const rules = { ...layer, color: [raw => color(raw, path + '.color'), 'нужен цвет или ссылка на цвет'] };
        fields(item, rules, path, error, key => repeated(index + '.' + key));
      });
    } else if (type === 'color' && isObject(value)) {
      const keys = Object.keys(value).sort();
      if (!keys.length) error(name, 'укажите light, dark или обе темы');
      for (const key of keys) {
        const path = name + '.' + key;
        if (key !== 'light' && key !== 'dark') error(path, 'допустимы только темы light и dark');
        else if (!repeated(key) && !color(value[key], path, true)) error(path, 'нужен постоянный цвет или ссылка на него');
      }
      if (!keys.length || keys.some(key => key !== 'light' && key !== 'dark')) continue;
      token.themed = true;
      themes ??= { keys: keys.join(', '), file, name };
      if (themes.keys !== keys.join(', ')) {
        error(name, `набор тем (${keys.join(', ')}) отличается от ${themes.file} — ${themes.name} (${themes.keys})`);
      }
    } else if (type === 'color') {
      if (!color(value, name)) error(name, 'укажите #RRGGBB, transparent или объект тем в $value');
    } else {
      const [valid, hint] = simple[type];
      if (!valid(value)) error(name, hint);
    }
  }
}

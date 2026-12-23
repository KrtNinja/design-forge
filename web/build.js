import { existsSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const types = new Set(['dimension', 'duration', 'number', 'opacity', 'radius', 'keyword', 'typography', 'color', 'shadow']);
const fields = ['size', 'line-height', 'line-height-length', 'weight', 'tracking'];
const key = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const variable = path => '--' + path.replaceAll('.', '-');
const link = path => `var(${variable(path)})`;
const alias = value => typeof value === 'string' && value.startsWith('{');

function read(tokens) {
  const roots = object(tokens) ? Object.keys(tokens) : [];
  const [prefix] = roots;
  if (roots.length !== 1 || !key.test(prefix) || !object(tokens[prefix])) {
    throw new Error('В корне tokens.json нужен один префикс, например ds или alpha');
  }
  const values = new Map();
  function visit(path, data, inherited) {
    const type = object(data) && Object.hasOwn(data, '$type') ? data.$type : inherited;
    if (type !== undefined && !types.has(type)) throw new Error(`${path} — неизвестный тип ${type}`);
    if (object(data) && !Object.hasOwn(data, '$value')) {
      for (const [part, child] of Object.entries(data)) {
        if (part === '$type') continue;
        if (!key.test(part)) throw new Error(`Проверьте имя ${path}.${part}`);
        visit(path + '.' + part, child, type);
      }
    } else {
      const value = object(data) ? data.$value : data;
      if (!type && !alias(value)) throw new Error(`${path} — укажите $type`);
      values.set(path, { type, value });
    }
  }
  visit(prefix, tokens[prefix]);
  if (!values.size) throw new Error(`${prefix} — нет токенов`);
  return values;
}

// Определяем тип с конца цепочки, но запоминаем только ближайшую цель.
// Сначала ищем отдельный токен, затем поле прямого или ссылочного стиля.
function resolve(values) {
  for (const [path, token] of values) {
    const chain = [];
    let current = token;
    while (alias(current.value) && !current.target) {
      if (current.pending) throw new Error(`${path} — цикл ссылок через ${current.value}`);
      const name = current.value.slice(1, -1);
      const split = name.lastIndexOf('.');
      const field = values.has(name) ? '' : name.slice(split + 1);
      const target = values.get(field ? name.slice(0, split) : name);
      if (!current.value.endsWith('}') || !target) throw new Error(`${path} — проверьте ссылку ${current.value}`);
      current.pending = true;
      chain.push({ current, name, field });
      current = target;
    }
    let type = current.type;
    for (const step of chain.reverse()) {
      const { current, field, name } = step;
      if (field) {
        if (type !== 'typography' || !['size', 'line-height', 'weight', 'tracking'].includes(field)) {
          throw new Error(`${path} — в ссылке ${name} можно указать только поле стиля текста`);
        }
        type = field === 'weight' ? 'number' : 'dimension';
      }
      if (current.type && current.type !== type) throw new Error(`${path} — у ${name} тип ${type}, нужен ${current.type}`);
      current.type = type;
      current.target = field === 'line-height' ? name + '-length' : name;
    }
  }
}

function number(value, path, min = -Infinity, max = Infinity) {
  if (!Number.isFinite(value) || value < min || value > max) {
    const range = (Number.isFinite(min) ? ' от ' + min : '') + (Number.isFinite(max) ? ' до ' + max : '');
    throw new Error(`${path} — нужно число${range}`);
  }
  return value;
}

function typography(style, path) {
  const get = (name, ...range) => number(style?.[name], path + '.' + name, ...range);
  const size = get('size');
  const height = get('line-height');
  if (size <= 0) throw new Error(`${path}.size — нужен кегль больше нуля`);
  if (height <= 0) throw new Error(`${path}.line-height — нужна высота строки больше нуля`);
  return {
    size: size / 16 + 'rem',
    'line-height': `calc(${height} / ${size})`,
    'line-height-length': height / 16 + 'rem',
    weight: String(get('weight', 1, 1000)),
    tracking: `calc(${get('tracking')}em / ${size})`,
  };
}

function color(value, path, values) {
  if (typeof value === 'string') {
    if (value === 'transparent' || /^#[0-9a-f]{6}$/i.test(value)) return value;
    const target = value.slice(1, -1);
    if (alias(value) && value.endsWith('}') && values.get(target)?.type === 'color') return link(target);
  }
  throw new Error(`${path} — нужен цвет или ссылка на цвет, получено ${value}`);
}

function shadow(layers, path, values) {
  if (!Array.isArray(layers)) throw new Error(`${path} — нужен массив слоёв`);
  return layers.map((layer, i) => {
    const get = (key, ...range) => number(layer?.[key], `${path}[${i}].${key}`, ...range);
    const sizes = [get('offsetX'), get('offsetY'), get('blur', 0), get('spread')].map(n => n + 'px');
    const ink = color(layer.color, `${path}[${i}].color`, values);
    return `${sizes.join(' ')} color-mix(in srgb, ${ink} ${get('opacity', 0, 100)}%, transparent)`;
  }).join(',\n    ') || 'none';
}

function scalar({ type, value, target }, path, values) {
  if (target) return link(target);
  switch (type) {
    case 'dimension': return number(value, path) + 'px';
    case 'number': return String(number(value, path));
    case 'duration': return number(value, path, 0) + 'ms';
    case 'opacity': return number(value, path, 0, 100) + '%';
    case 'radius': return value === 'full' ? 'calc(infinity * 1px)' : number(value, path, 0) + 'px';
    case 'keyword':
      if (typeof value !== 'string' || !/^[a-z][a-z0-9-]*$/i.test(value) ||
          /^(initial|inherit|unset|revert|revert-layer|revert-rule)$/i.test(value)) {
        throw new Error(`${path} — недопустимое ключевое слово CSS «${value}»`);
      }
      return value;
    case 'shadow': return shadow(value, path, values);
    case 'color': return color(value, path, values);
  }
}

function css(tokens) {
  const values = read(tokens);
  resolve(values);
  const names = new Map();
  const lines = [];
  let schemes;
  function emit(path, value, source = path) {
    const id = variable(path);
    if (names.has(id)) throw new Error(`Совпали имена CSS ${id} у ${names.get(id)} и ${source}`);
    names.set(id, source);
    lines.push(`  ${id}: ${value};`);
  }

  for (const [path, token] of values) {
    const { type, value, target } = token;
    if (type === 'typography') {
      const style = target ? null : typography(value, path);
      for (const field of fields) emit(path + '.' + field, target ? link(target + '.' + field) : style[field], path);
    } else if (type === 'color' && object(value)) {
      const keys = ['light', 'dark'].filter(name => Object.hasOwn(value, name));
      if (!keys.length || keys.length !== Object.keys(value).length) throw new Error(`${path} — укажите light, dark или обе темы`);
      schemes ??= keys;
      if (String(schemes) !== String(keys)) throw new Error(`${path} — проверьте набор тем`);
      const [a, b] = keys.map(key => color(value[key], path + '.' + key, values));
      emit(path, b && a.toLowerCase() !== b.toLowerCase() ? `light-dark(${a}, ${b})` : a);
    } else {
      emit(path, scalar(token, path, values));
    }
  }

  if (schemes) lines.unshift(`  color-scheme: ${schemes.join(' ')};`);
  return `:root {\n${lines.join('\n')}\n}\n`;
}

function header(date) {
  return `/*
Не менять файл вручную. Сгенерирован на основе tokens.json дизайн-системы.
updatedAt:${date.toISOString()}
*/
`;
}

function build(input, output) {
  const exists = existsSync(output);
  if (exists && realpathSync.native(input) === realpathSync.native(output)) {
    throw new Error('Выберите для CSS путь, отличный от исходного файла');
  }
  const body = css(JSON.parse(readFileSync(input, 'utf8')));
  if (exists) {
    const previous = readFileSync(output, 'utf8');
    const date = new Date(previous.match(/^updatedAt:(.+)$/m)?.[1]);
    if (Number.isFinite(date.getTime()) && previous === header(date) + body) return;
  }
  const result = header(new Date()) + body;
  const temp = mkdtempSync(join(realpathSync.native(dirname(output)), '.tokens-'));
  try {
    const file = join(temp, 'tokens.css');
    writeFileSync(file, result);
    renameSync(file, output);
  } finally {
    try {
      rmSync(temp, { recursive: true, force: true });
    } catch (error) {
      console.warn(`Предупреждение. Не удалось удалить временную папку ${temp}. ${error.message}`);
    }
  }
}

const [input, output, extra] = process.argv.slice(2);
try {
  if (!input || !output || extra !== undefined) throw new Error('Укажите пути — node web/build.js tokens.json tokens.css');
  build(input, output);
  console.log(`${output} — сборка завершена`);
} catch (error) {
  console.error(`${input ?? 'tokens.json'} — ${error.message}`);
  process.exitCode = 1;
}

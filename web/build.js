import { existsSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

function entries(group, path) {
  if (!group || typeof group !== 'object' || Array.isArray(group) || !Object.keys(group).length) {
    throw new Error(`Нет значений ${path}`);
  }
  for (const key of Object.keys(group)) {
    if (!/^[a-z][a-z0-9-]*$/.test(key)) throw new Error(`Проверьте имя ${path}.${key}`);
  }
  return Object.entries(group);
}

function number(value, path) {
  if (!Number.isFinite(value)) throw new Error(`В ${path} нужно число`);
  return value;
}

function colors(group, variable) {
  const roles = entries(group, 'color');
  const themes = ['light', 'dark'].filter(name => Object.hasOwn(group.primary ?? {}, name));
  if (!themes.length || themes.length !== Object.keys(group.primary).length) {
    throw new Error('В color.primary укажите light, dark или обе темы');
  }
  if (!group.shadow) throw new Error('Для теней нужен цвет color.shadow');
  const values = roles.map(([role, palette]) => {
    const [first, second] = themes.map(name => {
      const hex = palette?.[name];
      if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex) || Object.keys(palette).length !== themes.length) {
        throw new Error(`Проверьте темы и цвет color.${role}.${name} в формате #RRGGBB`);
      }
      return hex;
    });
    const value = second && first.toUpperCase() !== second.toUpperCase()
      ? `light-dark(${first}, ${second})` : first;
    return `  ${variable}color-${role}: ${value};`;
  });
  return { themes, values };
}

function shadow(layers, path, variable) {
  if (!Array.isArray(layers)) throw new Error(`В ${path} нужен массив слоёв`);
  return layers.map((layer, i) => {
    const get = key => number(layer?.[key], `${path}[${i}].${key}`);
    const sizes = ['offsetX', 'offsetY', 'blur', 'spread'].map(key => get(key) + 'px');
    return `${sizes.join(' ')} color-mix(in srgb, var(${variable}color-shadow) ${get('opacity')}%, transparent)`;
  }).join(',\n    ') || 'none';
}

function css(tokens) {
  const roots = Object.keys(tokens ?? {});
  const [prefix] = roots;
  if (roots.length !== 1 || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(prefix)) {
    throw new Error('В корне tokens.json нужен один префикс, например ds или alpha');
  }
  const sys = tokens[prefix]?.sys;
  if (!sys) throw new Error(`В файле нет ${prefix}.sys`);
  const variable = `--${prefix}-sys-`;
  const { themes, values } = colors(sys.color, variable);
  const lines = [`  color-scheme: ${themes.join(' ')};`, ...values];
  const add = (name, value) => lines.push(`  ${variable}${name}: ${value};`);
  const rem = value => value / 16 + 'rem';

  for (const [name, value] of entries(sys.measurement, 'measurement')) {
    add('measurement-' + name, number(value, 'measurement.' + name) + 'px');
  }
  for (const [name, value] of entries(sys.shape?.corner, 'shape.corner')) {
    if (name === 'full' && value !== null) throw new Error('Для shape.corner.full укажите null');
    add('shape-corner-' + name, name === 'full' ? 'calc(infinity * 1px)' : number(value, 'shape.corner.' + name) + 'px');
  }
  for (const [name, value] of entries(sys.elevation, 'elevation')) {
    add('elevation-' + name, number(value, 'elevation.' + name) + 'px');
  }
  add('opacity-scrim', number(sys.opacity?.scrim, 'opacity.scrim') + '%');

  const { emphasized, ...base } = sys.typescale ?? {};
  for (const [section, group] of [['typescale', base], ['typescale.emphasized', emphasized]]) {
    for (const [name, style] of entries(group, section)) {
      const path = section + '.' + name;
      const id = path.replaceAll('.', '-');
      const get = key => number(style?.[key], path + '.' + key);
      const size = get('size');
      if (size <= 0) throw new Error(`В ${path}.size нужно число больше нуля`);
      add(id + '-size', rem(size));
      add(id + '-line-height', `calc(${get('line-height')} / ${size})`);
      add(id + '-weight', get('weight'));
      add(id + '-tracking', `calc(${get('tracking')}em / ${size})`);
    }
  }

  const blocks = [`:root {\n${lines.join('\n')}\n}`];
  if (themes.length > 1) {
    for (const name of themes) blocks.push(`[data-scheme="${name}"] { color-scheme: ${name}; }`);
  }
  // В области со своим цветом тени заново подставляем его в оба слоя.
  const shadows = entries(sys.shadow, 'shadow').map(([name, layers]) =>
    `  ${variable}shadow-${name}: ${shadow(layers, 'shadow.' + name, variable)};`);
  blocks.push(`:root, [data-scheme] {\n${shadows.join('\n')}\n}`);
  return `/* Файл создан из tokens.json. Для обновления запустите web/build.js. */\n${blocks.join('\n\n')}\n`;
}

function build(input, output) {
  if (existsSync(output) && realpathSync.native(input) === realpathSync.native(output)) {
    throw new Error('Выберите для CSS путь, отличный от исходного файла');
  }
  const result = css(JSON.parse(readFileSync(input, 'utf8')));
  const temp = mkdtempSync(join(realpathSync.native(dirname(output)), '.tokens-'));
  try {
    const file = join(temp, 'tokens.css');
    writeFileSync(file, result);
    renameSync(file, output);
  } finally {
    rmSync(temp, { recursive: true, force: true });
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

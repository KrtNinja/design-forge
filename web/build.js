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

function colors(group) {
  const roles = entries(group, 'color');
  const themes = ['light', 'dark'].filter(name => Object.hasOwn(group.primary ?? {}, name));
  if (!themes.length || themes.length !== Object.keys(group.primary).length) {
    throw new Error('В color.primary укажите light, dark или обе темы');
  }
  if (!group.shadow) throw new Error('Для теней нужен цвет color.shadow');
  return themes.map((name, index) => {
    const selector = (index === 0 ? ':root, ' : '') + `[data-scheme="${name}"]`;
    const values = roles.map(([role, palette]) => {
      const hex = palette?.[name];
      if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex) || Object.keys(palette).length !== themes.length) {
        throw new Error(`Проверьте темы и цвет color.${role}.${name} в формате #RRGGBB`);
      }
      return `  --ds-sys-color-${role}: ${hex};`;
    });
    return `${selector} {\n  color-scheme: ${name};\n${values.join('\n')}\n}`;
  }).join('\n\n');
}

function shadow(layers, path) {
  if (!Array.isArray(layers)) throw new Error(`В ${path} нужен массив слоёв`);
  return layers.map((layer, i) => {
    const get = key => number(layer?.[key], `${path}[${i}].${key}`);
    const sizes = ['offsetX', 'offsetY', 'blur', 'spread'].map(key => get(key) + 'px');
    return `${sizes.join(' ')} color-mix(in srgb, var(--ds-sys-color-shadow) ${get('opacity')}%, transparent)`;
  }).join(',\n    ') || 'none';
}

function css(tokens) {
  const sys = tokens?.ds?.sys;
  if (!sys) throw new Error('В файле нет ds.sys');
  const themes = colors(sys.color);
  const lines = [];
  const add = (name, value) => lines.push(`  --ds-sys-${name}: ${value};`);
  const rem = value => value / 16 + 'rem';

  for (const [name, value] of entries(sys.measurement, 'measurement')) {
    add('measurement-' + name, rem(number(value, 'measurement.' + name)));
  }
  for (const [name, value] of entries(sys.shape?.corner, 'shape.corner')) {
    if (name === 'full' && value !== null) throw new Error('Для shape.corner.full укажите null');
    add('shape-corner-' + name, name === 'full' ? 'calc(infinity * 1px)' : rem(number(value, 'shape.corner.' + name)));
  }
  for (const [name, value] of entries(sys.elevation, 'elevation')) {
    add('elevation-' + name, number(value, 'elevation.' + name) + 'px');
  }
  add('opacity-scrim', number(sys.opacity?.scrim, 'opacity.scrim') + '%');

  const { emphasized, ...base } = sys.typescale ?? {};
  for (const [prefix, group] of [['typescale', base], ['typescale.emphasized', emphasized]]) {
    for (const [name, style] of entries(group, prefix)) {
      const path = prefix + '.' + name;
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

  // На границе каждой темы заново связываем тени с её цветом.
  const shadows = entries(sys.shadow, 'shadow').map(([name, layers]) =>
    `  --ds-sys-shadow-${name}: ${shadow(layers, 'shadow.' + name)};`);
  return `/* Файл создан из tokens.json. Для обновления запустите web/build.js. */\n` +
    `:root {\n${lines.join('\n')}\n}\n\n${themes}\n\n:root, [data-scheme] {\n${shadows.join('\n')}\n}\n`;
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

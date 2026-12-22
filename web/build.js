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

function componentStyles(tokens, prefix) {
  const blocks = [];
  const names = new Set();
  const variable = path => '--' + path.replaceAll('.', '-');
  const literal = value => /^(?:transparent|#[a-f0-9]{6}|[a-z][a-z0-9-]*)$/i.test(value);

  // Генератор может получить файл отдельно от сборщика. Разбираем всю цепочку,
  // чтобы отличить стиль от одного значения. В CSS сохраняем первый переход.
  function reference(path, data, scopes) {
    const seen = new Set([path]);
    let first;
    let last;
    while (typeof data === 'string' && !literal(data)) {
      last = data.match(/^\{([a-z0-9-]+(?:\.[a-z0-9-]+)+)\}$/)?.[1];
      if (!last?.startsWith(prefix + '.')) throw new Error(`${path} — проверьте ссылку ${data}`);
      if (seen.has(last)) throw new Error(`${path} — цикл ссылок через ${last}`);
      seen.add(last);
      first ??= last;
      const [, level, component] = last.split('.');
      if (level === 'comp') scopes.add(component);
      data = last.split('.').reduce((obj, key) =>
        obj && typeof obj === 'object' && !Array.isArray(obj) && Object.hasOwn(obj, key) ? obj[key] : undefined, tokens);
      if (data === undefined) throw new Error(`${path} — проверьте ссылку ${last}`);
    }
    const style = last.startsWith(prefix + '.sys.typescale.') && typeof data?.size === 'number';
    const color = last.startsWith(prefix + '.sys.color.');
    if (color && last.split('.').length !== 4) throw new Error(`${path} — укажите ссылку на цвет без темы`);
    if (!color && !style && data && typeof data === 'object' && !Array.isArray(data)) {
      throw new Error(`${path} — проверьте ссылку ${last}, она ведёт к группе`);
    }
    return { first, style };
  }

  for (const [component, tree] of entries(tokens[prefix].comp, 'comp')) {
    const lines = [];
    const roles = new Map();
    const scopes = new Set([component]);
    const root = `${prefix}.comp.${component}`;
    function emit(path, value) {
      const id = variable(path);
      if (names.has(id)) throw new Error(`${path} — совпали имена переменных ${id}`);
      names.add(id);
      lines.push(`  ${id}: ${value};`);

      // Ветка <оформление>.role.<роль> заменяет только перечисленные свойства.
      const [variant, group, tone, ...keys] = path.slice(root.length + 1).split('.');
      if (group !== 'role' || !keys.length) return;
      const selector = `[data-comp-${component}="${variant}" i][data-tone="${tone}"]`;
      if (!roles.has(selector)) roles.set(selector, []);
      roles.get(selector).push(`  ${variable([root, variant, ...keys].join('.'))}: var(${id});`);
    }
    function visit(path, data) {
      if (typeof data === 'object') {
        for (const [key, child] of entries(data, path)) visit(path + '.' + key, child);
        return;
      }
      if (typeof data === 'number') {
        const unit = /[.-]opacity$/.test(path) ? '%' : /[.-]ms$/.test(path) ? 'ms' : 'px';
        return emit(path, number(data, path) + unit);
      }
      if (typeof data !== 'string') throw new Error(`Проверьте ${path}`);
      if (literal(data)) return emit(path, data);
      const { first, style } = reference(path, data, scopes);
      if (style) {
        for (const field of ['size', 'line-height', 'weight', 'tracking']) {
          emit(path + '.' + field, `var(${variable(first)}-${field})`);
        }
      } else {
        const length = first.startsWith(prefix + '.sys.typescale.') && first.endsWith('.line-height');
        emit(path, `var(${variable(first)}${length ? '-length' : ''})`);
      }
    }
    visit(root, tree);
    // Пересчитываем ссылки там, где роль меняет цель, в том числе в другом компоненте.
    const selectors = [...scopes].map(name => `[data-comp-${name}]`);
    blocks.push(`:root, [data-scheme], ${selectors.join(', ')} {\n${lines.join('\n')}\n}`);
    for (const [selector, overrides] of roles) blocks.push(`${selector} {\n${overrides.join('\n')}\n}`);
  }
  return blocks;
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

  if (sys.state) {
    for (const [state, group] of entries(sys.state, 'state')) {
      for (const [key, value] of entries(group, 'state.' + state)) {
        const unit = key.endsWith('opacity') ? '%' : 'px';
        add(`state-${state}-${key}`, number(value, `state.${state}.${key}`) + unit);
      }
    }
  }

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
      if (tokens[prefix].comp) add(id + '-line-height-length', rem(get('line-height')));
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
  if (tokens[prefix].comp) blocks.push(...componentStyles(tokens, prefix));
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

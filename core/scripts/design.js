import { lstatSync, readdirSync, realpathSync } from 'node:fs';
import { basename, join, parse, sep } from 'node:path';
import { colorScheme, colorThemes, colorTokens, paletteIssues } from '../foundations/colors/scripts/color-palette.js';
import { elevationScale, elevationTokens, parseElevation } from '../foundations/elevation/scripts/elevation.js';
import { parseSpacing, spacingScale, spacingTokens } from '../foundations/spacing/scripts/spacing.js';
import { parseShape, shapeScale, shapeTokens } from '../foundations/shape/scripts/shape.js';
import { typeScale, typographyTokens } from '../foundations/typography/scripts/typography.js';
import { stateTokens } from '../foundations/state/scripts/state.js';
import { isObject, parseObject, readData } from './project.js';

export { configName, parseObject, projectPrefix, readData } from './project.js';

export const rules = path => readData(join(import.meta.dirname, '..', path), parseObject);

// Только прежние команды передают префикс и ожидают полные имена во входных данных.
export function scaleRules(topic, prefix) {
  const scale = rules(`foundations/${topic}/rules/${topic}.rules.json`);
  if (!prefix) return scale;
  if (topic === 'spacing') scale.prefix = `${prefix}.sys.measurement.${scale.prefix}`;
  if (topic === 'shape') {
    scale.prefix = `${prefix}.sys.shape.corner.`;
    scale.full = null;
  }
  if (topic === 'typography') {
    for (const variant of Object.values(scale.variants)) variant.prefix = `${prefix}.${variant.prefix}`;
  }
  return scale;
}

export function checkColors(source) {
  const data = parseObject(source);
  const { palette } = data;
  if (!isObject(palette)) throw new Error('В корне colors.json нужен объект palette');
  for (const key of Object.keys(data)) {
    if (key !== 'palette') throw new Error(`Уберите лишнее поле ${key} из корня colors.json`);
  }
  for (const key of Object.keys(palette)) {
    if (key !== 'description' && key !== 'themes') throw new Error(`Уберите лишнее поле palette.${key}`);
  }
  if (typeof palette.description !== 'string' || !palette.description.trim()) {
    throw new Error('Заполните palette.description — кратко опишите назначение палитры');
  }
  if (!isObject(palette.themes)) throw new Error('Нужен объект palette.themes с темами продукта');
  const scheme = colorScheme(palette,
    rules('foundations/colors/rules/color-roles.json'), rules('foundations/colors/rules/colors.rules.json'));
  const themes = colorThemes(scheme);
  const issues = paletteIssues(themes, scheme);
  if (issues.length) throw new Error(issues.join('\n'));
  return { roles: Object.keys(scheme.roleNames), themes };
}

// Проверка, генерация и прежняя сборка используют один расчёт групп внутри sys.
export const foundations = {
  colors: source => colorTokens(checkColors(source)),
  typography(source, prefix) {
    const data = parseObject(source);
    const scale = scaleRules('typography', prefix);
    const roles = rules('foundations/typography/rules/typography-roles.json');
    return typographyTokens(typeScale(data, roles, scale, { pairs: !prefix }));
  },
  spacing: (source, prefix) => spacingTokens(spacingScale(parseSpacing(source), scaleRules('spacing', prefix))),
  shape: (source, prefix) => shapeTokens(shapeScale(parseShape(source), scaleRules('shape', prefix))),
  elevation: source => elevationTokens(elevationScale(parseElevation(source), scaleRules('elevation'))),
  state: source => stateTokens(parseObject(source), scaleRules('state')),
};

export const foundationFiles = new Map(Object.entries(foundations).map(([name, check]) => [name + '.json', check]));

export function readFoundation(file) {
  const check = foundationFiles.get(basename(file));
  if (!check) throw new Error(`${file} — неизвестная основа. Допустимы ${[...foundationFiles.keys()].join(', ')}`);
  const info = lstatSync(file, { throwIfNoEntry: false });
  if (info && !info.isFile()) throw new Error(`${file} — нужен обычный файл JSON без символической ссылки`);
  return readData(file, check);
}

export function readFoundations(folder) {
  // Суффиксы «/» и «/.» заставляют lstat пройти по ссылке. Сохраняем корень и все «..».
  const { root } = parse(folder);
  const suffix = sep === '\\' ? /(?:[\\/]\.?)+$/ : /(?:\/\.?)+$/;
  const path = root + folder.slice(root.length).replace(suffix, '');
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (!info) throw new Error(`${folder} — папка не найдена. Создайте её и добавьте хотя бы одну основу`);
  if (!info.isDirectory()) throw new Error(`${folder} — нужна папка с основами без символической ссылки`);
  const directory = realpathSync.native(path);
  const names = readdirSync(directory).filter(name => /\.json$/i.test(name)).sort();
  if (!names.length) throw new Error(`${folder} — добавьте хотя бы один файл JSON с параметрами основы`);
  const files = new Map();
  const errors = [];
  for (const name of names) {
    try {
      files.set(name, { sys: readFoundation(join(directory, name)) });
    } catch (error) {
      errors.push(error.message);
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return files;
}

import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { colorScheme, colorThemes, paletteIssues } from '../foundations/colors/scripts/color-palette.js';
import { elevationScale, parseElevation } from '../foundations/elevation/scripts/elevation.js';
import { parseSpacing, spacingScale } from '../foundations/spacing/scripts/spacing.js';
import { parseShape, shapeScale } from '../foundations/shape/scripts/shape.js';
import { typeScale } from '../foundations/typography/scripts/typography.js';
import { fields } from './fields.js';
import { findDuplicateKey, isPrefix } from './parse-tokens.js';

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function parseObject(source) {
  const data = JSON.parse(source);
  if (!isObject(data)) throw new Error('Нужен объект JSON');
  const duplicate = findDuplicateKey(source);
  if (duplicate !== undefined) throw new Error(`Ключ ${duplicate} повторяется`);
  return data;
}

export function readData(file, parse) {
  try {
    return parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`${file} — файл не найден`);
    if (error.code === 'EISDIR') throw new Error(`${file} — вместо файла указана папка`);
    if (error.code === 'ENOTDIR') throw new Error(`${file} — проверьте путь к папке с данными`);
    if (error.code === 'EACCES') throw new Error(`${file} — нет прав на чтение`);
    if (error instanceof SyntaxError) throw new Error(`${file} — исправьте синтаксис JSON. ${error.message}`);
    throw new Error(`${file} — ${error.message}`);
  }
}

export const configName = '.designconfig.json';

export function projectPrefix(root) {
  const file = join(root, configName);
  if (!lstatSync(file, { throwIfNoEntry: false })) return 'ds';
  return readData(file, source => {
    const data = parseObject(source);
    if (Object.keys(data).length !== 1 || !Object.hasOwn(data, 'prefix')) {
      throw new Error('Укажите только поле prefix, например {"prefix":"alpha"}');
    }
    if (!isPrefix(data.prefix)) {
      throw new Error('Начните prefix со строчной латинской буквы. Используйте строчные латинские буквы, цифры и один дефис между словами');
    }
    return data.prefix;
  });
}

export const rules = path => readData(join(import.meta.dirname, '..', path), parseObject);

// Подставляем префикс в ожидаемые имена. Ключи в данных дизайнера проверяем как есть.
function scaleRules(topic, prefix = 'ds') {
  const scale = rules(`foundations/${topic}/rules/${topic}.rules.json`);
  const variants = scale.variants ? Object.values(scale.variants) : [scale];
  for (const variant of variants) variant.prefix = variant.prefix.replace(/^ds\./, prefix + '.');
  return scale;
}

function checkColors(source) {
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

// Обе команды читают данные одинаково. Для сборки сохраняем результаты проверок и расчётов.
export const checks = {
  colors: checkColors,
  state: source => fields(parseObject(source), rules('foundations/state/rules/state.rules.json')).state,
  typography: (source, prefix) => typeScale(parseObject(source),
    rules('foundations/typography/rules/typography-roles.json'), scaleRules('typography', prefix)),
  spacing: (source, prefix) => spacingScale(parseSpacing(source), scaleRules('spacing', prefix)),
  shape: (source, prefix) => shapeScale(parseShape(source), scaleRules('shape', prefix)),
  elevation: source => elevationScale(parseElevation(source), rules('foundations/elevation/rules/elevation.rules.json')),
};

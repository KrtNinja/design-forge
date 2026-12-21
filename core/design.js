import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { colorScheme, colorThemes, paletteIssues } from './colors/scripts/color-palette.js';
import { elevationScale, parseElevation } from './elevation/elevation.js';
import { parseSpacing, spacingScale } from './spacing/spacing.js';
import { parseShape, shapeScale } from './shape/shape.js';
import { typeScale } from './typography/typography.js';

function parseObject(source) {
  const data = JSON.parse(source);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Нужен объект JSON');
  }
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

export const rules = path => readData(join(import.meta.dirname, path), parseObject);

function checkColors(source) {
  const data = parseObject(source);
  const { palette } = data;
  if (!palette || Object.keys(data).length !== 1 || Object.keys(palette).length !== 2 ||
      typeof palette.description !== 'string' || !palette.description.trim() ||
      !palette.themes || typeof palette.themes !== 'object' || Array.isArray(palette.themes)) {
    throw new Error('В colors.json нужен объект palette с описанием description и темами themes');
  }
  const scheme = colorScheme(palette, rules('colors/rules/color-roles.json'), rules('colors/rules/colors.rules.json'));
  const themes = colorThemes(scheme);
  const issues = paletteIssues(themes, scheme);
  if (issues.length) throw new Error(issues.join('\n'));
  return { roles: Object.keys(scheme.roleNames), themes };
}

// Обе команды читают данные одинаково. Для сборки сохраняем результаты проверок и расчётов.
export const checks = {
  colors: checkColors,
  typography: source => typeScale(parseObject(source),
    rules('typography/typography-roles.json'), rules('typography/typography.rules.json')),
  spacing: source => spacingScale(parseSpacing(source), rules('spacing/spacing.rules.json')),
  shape: source => shapeScale(parseShape(source), rules('shape/shape.rules.json')),
  elevation: source => elevationScale(parseElevation(source), rules('elevation/elevation.rules.json')),
};

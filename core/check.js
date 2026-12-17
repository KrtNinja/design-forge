import { readFileSync } from 'node:fs';
import { colorScheme, colorThemes, paletteIssues } from './colors/color-palette.js';
import { elevationScale, parseElevation } from './elevation/elevation.js';
import { parseSpacing, spacingScale } from './spacing/spacing.js';
import { typeScale } from './typography/typography.js';

function json(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`В ${path} нужен объект JSON`);
  }
  return data;
}

const rules = path => json(new URL(path, import.meta.url));

function checkColors(data) {
  const { palette } = data;
  if (!palette || Object.keys(data).length !== 1 || Object.keys(palette).length !== 2 ||
      typeof palette.description !== 'string' || !palette.description.trim() ||
      !palette.themes || typeof palette.themes !== 'object' || Array.isArray(palette.themes)) {
    throw new Error('В colors.json нужен объект palette с описанием description и темами themes');
  }
  const scheme = colorScheme(palette, rules('colors/color-roles.json'), rules('colors/colors.rules.json'));
  const issues = paletteIssues(colorThemes(scheme), scheme);
  if (issues.length) throw new Error(issues.join('\n'));
}

function check(topic, files) {
  const [file, icons] = files;
  if (topic === 'colors' && files.length === 1) {
    checkColors(json(file));
  } else if (topic === 'elevation' && files.length === 1) {
    elevationScale(parseElevation(readFileSync(file, 'utf8')), rules('elevation/elevation.rules.json'));
  } else if (topic === 'spacing' && files.length === 1) {
    spacingScale(parseSpacing(readFileSync(file, 'utf8')), rules('spacing/spacing.rules.json'));
  } else if (topic === 'typography' && files.length === 2) {
    typeScale(json(file), rules('typography/typography-roles.json'), rules('typography/typography.rules.json'), json(icons));
  } else {
    throw new Error('Укажите основу и файлы данных\n' +
      'node core/check.js colors colors.json\n' +
      'node core/check.js typography typography.json icon-scale.json\n' +
      'node core/check.js elevation elevation.json\n' +
      'node core/check.js spacing spacing.json');
  }
}

try {
  const [topic, ...files] = process.argv.slice(2);
  check(topic, files);
  console.log(`${files[0]} — проверка пройдена`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

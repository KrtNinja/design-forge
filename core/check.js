import { readFileSync } from 'node:fs';
import { colorScheme, colorThemes, paletteIssues } from './colors/color-palette.js';
import { iconScale, parseIcons } from './icons/icons.js';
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

function checkIcons(file) {
  return iconScale(parseIcons(readFileSync(file, 'utf8')), rules('icons/icon-roles.json'), rules('icons/icons.rules.json'));
}

async function checkDrawings(files) {
  const { checkSvg } = await import('./icons/svg.js').catch(error => {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.message.includes('saxes')) {
      throw new Error('Для проверки SVG установите saxes рядом с core/ командой npm install --no-save saxes@6.0.0');
    }
    throw error;
  });
  const { svg } = rules('icons/icons.rules.json');
  for (const path of files) {
    try {
      checkSvg(readFileSync(path, 'utf8'), svg);
    } catch (error) {
      throw new Error(`${path} — ${error.message}`);
    }
  }
}

async function check(topic, files) {
  const [file, icons] = files;
  if (topic === 'colors' && files.length === 1) {
    checkColors(json(file));
  } else if (topic === 'spacing' && files.length === 1) {
    spacingScale(parseSpacing(readFileSync(file, 'utf8')), rules('spacing/spacing.rules.json'));
  } else if (topic === 'icons' && files.length === 1) {
    checkIcons(file);
  } else if (topic === 'svg' && files.length) {
    await checkDrawings(files);
  } else if (topic === 'typography' && files.length === 2) {
    typeScale(json(file), rules('typography/typography-roles.json'), rules('typography/typography.rules.json'), checkIcons(icons));
  } else {
    throw new Error('Укажите основу и файлы данных\n' +
      'node core/check.js colors colors.json\n' +
      'node core/check.js icons icons.json\n' +
      'node core/check.js svg clock.svg mail.svg\n' +
      'node core/check.js typography typography.json icons.json\n' +
      'node core/check.js spacing spacing.json');
  }
}

try {
  const [topic, ...files] = process.argv.slice(2);
  await check(topic, files);
  console.log(`${topic === 'svg' ? files.join(', ') : files[0]} — проверка пройдена`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

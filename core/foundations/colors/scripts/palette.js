import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import roles from '../rules/color-roles.json' with { type: 'json' };
import rules from '../rules/colors.rules.json' with { type: 'json' };
import { contrast, formatContrast } from './color-contrast.js';
import { nearestFill } from './color-match.js';
import { colorScheme } from './color-palette.js';

function init(file) {
  const { roleNames } = colorScheme({}, roles, rules);
  const blank = Object.fromEntries(Object.keys(roleNames).map(name => [name, '']));
  const palette = { description: '', themes: { light: blank, dark: blank } };

  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ palette }, null, 2) + '\n', { flag: 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST' && error.syscall === 'open') {
      throw new Error(`${file} — файл уже существует. Укажите другой путь.`);
    }
    throw new Error(`Не удалось создать ${file}. Проверьте путь и права на запись. ${error.code}`);
  }
  console.log(`${file} — заготовка создана. Заполните описание и цвета нужных тем.`);
}

function match(fill, text) {
  const minimum = rules.contrast[rules.pairs.primary.contrast];
  if (!Number.isFinite(minimum)) throw new Error('В правилах не задан порог контраста для primary');
  const result = nearestFill(fill, text, minimum);
  if (!result) throw new Error('Для этой надписи нет заливки с достаточным контрастом.');

  const ratio = (color, digits) => formatContrast(contrast(color, text), { minimum }, digits);
  console.log(`Исходная заливка    ${fill}    ${ratio(fill, 2)}`);
  if (result.fill !== fill) {
    console.log(`Подобранная заливка ${result.fill}    ${ratio(result.fill, 3)}`);
  }
  console.log(`Цвет надписи        ${text}`);
  if (result.fill === fill) console.log('Контраст достаточен. Оставьте исходную заливку.');
}

try {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'init' && args.length === 1 && args[0]) {
    init(args[0]);
  } else if (command === 'match' && args.length === 2) {
    match(args[0], args[1]);
  } else {
    throw new Error('Укажите команду и её аргументы\n' +
      'node core/foundations/colors/scripts/palette.js init foundations/colors.json\n' +
      'node core/foundations/colors/scripts/palette.js match "#RRGGBB" "#RRGGBB"\n' +
      'Для match укажите сначала цвет заливки, затем цвет надписи.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

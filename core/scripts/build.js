import { existsSync, lstatSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import { componentTokens } from './components.js';
import { checks, configName, projectPrefix, readData } from './design.js';

function colorTokens({ roles, themes }) {
  const tokens = {};
  for (const role of roles) {
    tokens[role] = Object.fromEntries(themes.map(({ name, colors }) => [name, colors[role]]));
  }
  return tokens;
}

const shortName = id => id.split('.').at(-1);

function textStyles({ styles }) {
  const tokens = {};
  for (const { id, style } of styles) {
    const { size, 'line-height': line, weight, tracking } = style;
    tokens[shortName(id)] = { size, 'line-height': line, weight, tracking };
  }
  return tokens;
}

function shortNames(scale) {
  return Object.fromEntries(Object.entries(scale).map(([id, value]) => [shortName(id), value]));
}

function build(directory, output) {
  const data = {};
  // Сначала разрешаем символические ссылки, иначе join может убрать «..» до перехода по ссылке.
  let folder;
  try {
    folder = realpathSync.native(directory);
  } catch (error) {
    throw new Error(`${directory} — не удалось открыть папку с данными. Проверьте путь и права доступа. ${error.code}`);
  }
  const root = dirname(folder);
  const prefix = projectPrefix(root);
  const target = existsSync(output) && realpathSync.native(output);
  const config = join(root, configName);
  if (basename(output) === configName || (target && existsSync(config) && realpathSync.native(config) === target)) {
    throw new Error(`${output} — выберите для результата путь, отличный от файла настроек`);
  }
  function input(file, parse) {
    const value = readData(file, parse);
    if (target && realpathSync.native(file) === target) {
      throw new Error(`${output} — выберите для результата путь, отличный от исходного файла`);
    }
    return value;
  }
  for (const [topic, check] of Object.entries(checks)) {
    const file = join(folder, topic + '.json');
    if (topic === 'state' && !lstatSync(file, { throwIfNoEntry: false })) continue;
    data[topic] = input(file, source => check(source, prefix));
  }

  const [base, emphasized] = data.typography;
  const sys = {
    color: colorTokens(data.colors),
    typescale: { ...textStyles(base), emphasized: textStyles(emphasized) },
    measurement: shortNames(data.spacing),
    shape: { corner: shortNames(data.shape) },
    ...data.elevation,
    ...(data.state && { state: data.state }),
  };
  const directoryName = join(root, 'components');
  if (existsSync(dirname(output))) {
    const parent = realpathSync.native(dirname(output));
    // Сохраняем путь исходных данных и для ещё не созданной основы.
    if (parent === folder && Object.keys(checks).some(name => basename(output).toLowerCase() === name + '.json')) {
      throw new Error(`${output} — выберите для результата путь, отличный от исходного файла`);
    }
    for (const name of ['components', 'docs', 'resources']) {
      const path = join(root, name);
      if (!existsSync(path)) continue;
      const protectedDir = realpathSync.native(path);
      if (parent === protectedDir || parent.startsWith(protectedDir + sep)) {
        throw new Error(`${output} — выберите для результата путь вне ${name}/`);
      }
    }
  }
  const comp = componentTokens(directoryName, input, prefix, sys);
  return { [prefix]: { sys, ...(comp && { comp }) } };
}

function save(output, tokens) {
  // Заменяем файл только после полной записи на том же диске.
  let temp;
  try {
    temp = mkdtempSync(join(realpathSync.native(dirname(output)), '.tokens-'));
    const file = join(temp, 'tokens.json');
    writeFileSync(file, JSON.stringify(tokens, null, 2) + '\n');
    renameSync(file, output);
  } catch (error) {
    throw new Error(`Не удалось записать ${output}. Проверьте путь и права на запись. ${error.code}`);
  } finally {
    if (temp) rmSync(temp, { recursive: true, force: true });
  }
}

try {
  const [directory, output, extra] = process.argv.slice(2);
  if (!directory || !output || extra !== undefined) {
    throw new Error('Укажите папку с данными и путь к результату\nnode core/scripts/build.js foundations/ tokens.json');
  }
  save(output, build(directory, output));
  console.log(`${output} — сборка завершена`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

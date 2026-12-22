import { existsSync, lstatSync, realpathSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import { componentTokens } from './components.js';
import { foundations } from './design.js';
import { configName, projectPrefix, readData, save, serialize } from './project.js';

// До перехода потребителей сохраняем прежний формат значений без типов и ссылок в слоях.
function legacyValues(group) {
  if (!group || typeof group !== 'object') return group;
  if (Object.hasOwn(group, '$value')) {
    const value = group.$value;
    return Array.isArray(value) ? value.map(({ color, ...layer }) => layer) : value;
  }
  const values = {};
  for (const [name, value] of Object.entries(group)) {
    if (name !== '$type') values[name] = legacyValues(value);
  }
  return values;
}

function build(directory, output) {
  const sys = {};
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
  for (const [topic, check] of Object.entries(foundations)) {
    const file = join(folder, topic + '.json');
    if (topic === 'state' && !lstatSync(file, { throwIfNoEntry: false })) continue;
    Object.assign(sys, legacyValues(input(file, source => check(source, prefix))));
  }

  const directoryName = join(root, 'components');
  if (existsSync(dirname(output))) {
    const parent = realpathSync.native(dirname(output));
    // Сохраняем путь исходных данных и для ещё не созданной основы.
    if (parent === folder && Object.keys(foundations).some(name => basename(output).toLowerCase() === name + '.json')) {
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

try {
  const [directory, output, extra] = process.argv.slice(2);
  if (!directory || !output || extra !== undefined) {
    throw new Error('Укажите папку с данными и путь к результату\nnode core/scripts/build.js foundations/ tokens.json');
  }
  save(output, serialize(build(directory, output)));
  console.log(`${output} — сборка завершена`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

import { existsSync, lstatSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, parse, relative, sep } from 'node:path';
import { configName, projectPrefix, readData, runCommand, save, serialize } from './project.js';
import { mergeTokens, publish } from './token-tree.js';

function readSources(directory, errors, generated) {
  const output = join(directory, 'generated');
  const sources = new Map();
  function visit(path) {
    // При расчёте по исходникам предыдущая генерация не участвует в сборке.
    if (generated && path === output) return;
    try {
      const info = lstatSync(path);
      if (info.isDirectory()) {
        for (const name of readdirSync(path).sort()) visit(join(path, name));
      } else if (info.isSymbolicLink() || path === directory) {
        errors.add(`${path} — используйте обычные папки и файлы без символических ссылок`);
      } else if (/\.json$/i.test(path)) {
        if (!info.isFile()) errors.add(`${path} — нужен обычный файл JSON`);
        else sources.set(path, readData(path, source => ({ source, data: JSON.parse(source) })));
      }
    } catch (error) {
      if (error.code === 'ENOENT') errors.add(`${path} — путь не найден. Проверьте папку tokens/ и исходные файлы`);
      else if (error.code) errors.add(`${path} — не удалось прочитать данные. Проверьте права доступа. ${error.code}`);
      else errors.add(error.message);
    }
  }
  // До первой сборки у проекта с основами может ещё не быть папки tokens/.
  if (!generated?.size || lstatSync(directory, { throwIfNoEntry: false })) visit(directory);
  if (generated) {
    for (const [name, data] of generated) {
      sources.set(join(output, name), { source: serialize(data), data });
    }
  }
  return sources;
}

function inside(folder, parent) {
  const subpath = relative(folder, parent);
  return !isAbsolute(subpath) && subpath !== '..' && !subpath.startsWith('..' + sep);
}

// Проверяем каждую папку до перехода к следующей. Две ссылки могут
// провести путь через защищённую папку, а «..» скрывает ссылку при нормализации.
function checkParents(directory) {
  let current = parse(directory).root;
  const separator = sep === '\\' ? /[\\/]/ : /\//;
  for (const part of directory.slice(current.length).split(separator)) {
    if (!part || part === '.') continue;
    current = join(current, part);
    if (lstatSync(current).isSymbolicLink()) {
      throw new Error(`${current} — укажите путь результата без символических ссылок`);
    }
  }
}

export function outputPath(root, path) {
  // Учитываем реальную папку назначения, в том числе в путях вида «ссылка/../файл».
  const output = isAbsolute(path) ? path : root + sep + path;
  const parent = realpathSync.native(dirname(output));
  const file = join(parent, basename(output));
  const info = lstatSync(file, { throwIfNoEntry: false });
  if (output.endsWith(sep) || output.endsWith('/') || (info && !info.isFile())) {
    throw new Error(`${path} — укажите обычный файл для результата`);
  }
  const config = join(root, configName);
  if (basename(file).toLowerCase() === configName || (existsSync(config) && file === realpathSync.native(config))) {
    throw new Error(`${path} — сохраните результат отдельно от настроек`);
  }
  for (const name of ['tokens', 'foundations', 'components', 'docs', 'resources', 'core']) {
    const folder = join(root, name);
    if (!existsSync(folder)) continue;
    // Ссылка может вести и внутрь защищённой папки, и из неё наружу.
    if (inside(folder, dirname(output)) || inside(realpathSync.native(folder), parent)) {
      throw new Error(`${path} — выберите путь вне ${name}/`);
    }
  }
  checkParents(dirname(output));
  return file;
}

export function assembleTokens(root, generated) {
  const errors = new Set();
  const sources = readSources(join(root, 'tokens'), errors, generated);
  const data = mergeTokens(sources, errors);
  let prefix;
  try {
    prefix = projectPrefix(root);
  } catch (error) {
    errors.add(error.message);
  }
  if (errors.size) throw new Error([...errors].sort().join('\n'));
  return serialize({ [prefix]: publish(data, prefix) });
}

runCommand(import.meta, (directory, option, path, ...extra) => {
  const check = option === '--check';
  const valid = option === '--output' ? path && !path.startsWith('-') : (check || option === undefined) && path === undefined;
  if (!directory || directory.startsWith('-') || extra.length || !valid) {
    throw new Error('Укажите корень проекта и один из режимов\nnode core/scripts/assemble.js . [--check | --output repeat.json]');
  }
  const root = realpathSync.native(directory);
  const text = assembleTokens(root);
  if (check) return console.log(`${directory} — токены проверены`);
  const file = outputPath(root, path ?? 'tokens.json');
  save(file, text);
  console.log(`${file} — сборка завершена`);
});

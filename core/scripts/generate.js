import {
  accessSync, constants, lstatSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { foundationFiles, readFoundations } from './design.js';

const inspect = file => lstatSync(file, { throwIfNoEntry: false });

function checkGenerated(folder, output = folder) {
  if (!lstatSync(folder).isDirectory()) throw new Error(`${output} — нужна обычная папка без символической ссылки`);
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (!entry.isFile() || !foundationFiles.has(entry.name)) {
      throw new Error(`${join(output, entry.name)} — перенесите посторонний файл, папку или ссылку за пределы tokens/generated/`);
    }
  }
  accessSync(folder, constants.W_OK | constants.X_OK);
}

// При очистке нет проверки данных. Важно сохранить и исходники, доступные через ссылку на результат.
function protectSources(folder, output) {
  const info = inspect(folder);
  if (!info) return;
  if (info.isSymbolicLink() && realpathSync.native(folder) === output) {
    throw new Error(`${folder} — папка исходных данных указывает на ${output}`);
  }
  if (!info.isDirectory() && !info.isSymbolicLink()) return;
  for (const name of foundationFiles.keys()) {
    const file = join(folder, name);
    if (inspect(file)?.isSymbolicLink() && dirname(realpathSync.native(file)) === output) {
      throw new Error(`${file} — исходный файл указывает на результат генерации`);
    }
  }
}

function removeTemporaryFolder(temp) {
  try {
    rmSync(temp, { recursive: true, force: true });
  } catch (error) {
    console.warn(`Предупреждение. Не удалось удалить временную папку ${temp}. ${error.message}`);
  }
}

function replace(root, files) {
  const tokens = join(root, 'tokens');
  const output = join(tokens, 'generated');
  const parent = inspect(tokens);
  if (parent && !parent.isDirectory()) throw new Error(`${tokens} — нужна обычная папка без символической ссылки`);
  const exists = !!inspect(output);
  if (exists) checkGenerated(output);
  if (!files) {
    if (!exists) return;
    protectSources(join(root, 'foundations'), output);
  }

  // Даже если уборка не удастся, временные JSON останутся за пределами tokens/.
  const temp = mkdtempSync(join(root, '.generated-'));
  const next = join(temp, 'next');
  const previous = join(temp, 'previous');
  let keepBackup = false;
  try {
    if (files) {
      mkdirSync(next);
      for (const [name, data] of files) {
        writeFileSync(join(next, name), JSON.stringify(data, null, 2) + '\n');
      }
      if (!parent) mkdirSync(tokens);
    }
    if (exists) {
      renameSync(output, previous);
      keepBackup = true;
      // Пока готовился новый набор, в папке могли появиться авторские файлы.
      checkGenerated(previous, output);
    }
    if (files) renameSync(next, output);
    keepBackup = false;
  } catch (error) {
    if (keepBackup) {
      try {
        renameSync(previous, output);
        keepBackup = false;
      } catch (restore) {
        throw new Error(`${error.message}\nНе удалось вернуть ${output}. ${restore.message}\nПрежний набор сохранён в ${previous}`);
      }
    }
    throw error;
  } finally {
    if (!keepBackup) removeTemporaryFolder(temp);
  }
}

try {
  const [directory, option, extra] = process.argv.slice(2);
  if (!directory || directory.startsWith('-') || (option !== undefined && option !== '--clean') || extra !== undefined) {
    throw new Error('Укажите корень проекта\nnode core/scripts/generate.js . [--clean]');
  }
  // Разрешаем путь до join, чтобы сохранить смысл «..» после символической ссылки.
  const root = realpathSync.native(directory);
  const clean = option === '--clean';
  replace(root, clean ? null : readFoundations(join(root, 'foundations')));
  console.log(`${join(root, 'tokens/generated')} — ${clean ? 'результаты удалены' : 'основы рассчитаны'}`);
} catch (error) {
  console.error(error.code ? `Проверьте путь и права доступа. ${error.message}` : error.message);
  process.exitCode = 1;
}

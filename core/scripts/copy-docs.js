import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { projectPrefix } from './design.js';

function copyDocs(directory) {
  const destination = join(realpathSync.native(dirname(directory)), basename(directory));
  const prefix = projectPrefix(dirname(destination));
  const existing = lstatSync(destination, { throwIfNoEntry: false });
  if (existing && (!existing.isDirectory() || readdirSync(destination).length)) {
    throw new Error(`${directory} — укажите пустую или новую папку. Документы не изменены`);
  }

  const templates = join(import.meta.dirname, '..', 'docs');
  for (const path of readdirSync(templates, { recursive: true })) {
    if (!path.endsWith('.md')) continue;
    const source = readFileSync(join(templates, path), 'utf8');
    // В статьях есть и полные имена, и отдельные ключи пути, и фрагмент JSON.
    const text = source.replaceAll('`ds.', '`' + prefix + '.')
      .replaceAll('{ds.', '{' + prefix + '.')
      .replaceAll('`ds`', '`' + prefix + '`').replaceAll('"ds":', `"${prefix}":`);
    const file = join(destination, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text, { flag: 'wx' });
  }
}

try {
  const [directory, extra] = process.argv.slice(2);
  if (!directory || extra !== undefined) throw new Error('Укажите папку — node core/scripts/copy-docs.js docs/');
  copyDocs(directory);
  console.log(`${directory} — шаблоны скопированы`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

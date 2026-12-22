import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import { projectPrefix } from './design.js';
import { isPrefix } from './parse-tokens.js';

const core = join(import.meta.dirname, '..');
const exists = file => lstatSync(file, { throwIfNoEntry: false });

function copyDocs(directory, names) {
  const destination = join(realpathSync.native(dirname(directory)), basename(directory));
  const root = dirname(destination);
  const prefix = projectPrefix(root);
  const existing = exists(destination);
  if (existing && (!existing.isDirectory() || readdirSync(destination).length)) {
    throw new Error(`${directory} — укажите пустую или новую папку. Документы не изменены`);
  }

  // Сначала проверяем весь выбор. При обновлении копии сохраняем данные дизайнера.
  const files = new Map();
  const state = 'foundations/state.json';
  for (const name of names) {
    const file = `components/${name}.json`;
    if (!isPrefix(name) || !exists(join(core, file)) || !exists(join(core, 'docs/components', name, 'README.md'))) {
      throw new Error(`${name} — нет такого шаблона компонента`);
    }
    const target = join(root, file);
    const data = readFileSync(join(core, file), 'utf8')
      .replaceAll('{ds.', '{' + prefix + '.');
    if (!exists(target)) files.set(target, data);
    if (data.includes('{' + prefix + '.sys.state.') && !exists(join(root, state))) {
      files.set(join(root, state), readFileSync(join(core, 'foundations/state/state.json'), 'utf8'));
    }
  }

  const templates = join(core, 'docs');
  const withState = exists(join(root, state)) || files.has(join(root, state));
  for (const path of readdirSync(templates, { recursive: true })) {
    if (!path.endsWith('.md')) continue;
    const [section, topic] = path.split(sep);
    if (section === 'components' && !names.has(topic)) continue;
    if (!withState && section === 'foundations' && topic === 'state') continue;
    const source = readFileSync(join(templates, path), 'utf8');
    // В статьях есть и полные имена, и отдельные ключи пути, и фрагмент JSON.
    let text = source.replaceAll('`ds.', '`' + prefix + '.')
      .replaceAll('{ds.', '{' + prefix + '.')
      .replaceAll('`ds`', '`' + prefix + '`').replaceAll('"ds":', `"${prefix}":`);
    if (path === 'README.md') {
      text = text.replace(/^- .*?\]\(components\/([^/]+)\/README\.md\).*\r?\n/gm,
        (line, name) => names.has(name) ? line : '');
      if (!names.size) text = text.replace(/^## Компоненты\s+/m, '');
    }
    if (!withState) text = text.replace(/^.*\]\((?:\.\.\/)?foundations\/state\/README\.md\).*\r?\n/gm, '');
    files.set(join(destination, path), text);
  }
  for (const [file, text] of files) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text, { flag: 'wx' });
  }
}

try {
  const [directory, ...names] = process.argv.slice(2);
  if (!directory) throw new Error('Укажите папку — node core/scripts/copy-docs.js docs/ [компонент ...]');
  copyDocs(directory, new Set(names));
  console.log(`${directory} — шаблоны скопированы. Существующие исходные данные сохранены`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

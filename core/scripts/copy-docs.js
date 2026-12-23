import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import { isPrefix, parseTokens } from './parse-tokens.js';

const core = join(import.meta.dirname, '..');
const exists = file => lstatSync(file, { throwIfNoEntry: false });

function usesState(value) {
  if (typeof value === 'string') return value.startsWith('{sys.state.') && value.endsWith('}');
  return value !== null && typeof value === 'object' && Object.values(value).some(usesState);
}

function copyDocs(directory, names) {
  // Убираем только конечные точки. Переход через ссылку и «..» разрешаем на диске.
  while (basename(directory) === '.' && directory !== dirname(directory)) directory = dirname(directory);
  const destination = join(realpathSync.native(dirname(directory)), basename(directory));
  const existing = exists(destination);
  if (existing && (!existing.isDirectory() || readdirSync(destination).length)) {
    throw new Error(`${directory} — укажите пустую или новую папку. Файлы не изменены`);
  }

  // Проверяем весь выбор и читаем комплект до первой записи.
  const files = new Map();
  for (const name of names) {
    const file = join(core, 'components', name + '.json');
    if (!isPrefix(name) || !exists(file) || !exists(join(core, 'docs/components', name, 'README.md'))) {
      throw new Error(`${name} — нет такого шаблона компонента`);
    }
    const data = readFileSync(file, 'utf8');
    files.set(`tokens/comp/${name}.json`, data);
    if (usesState(parseTokens(data, file))) {
      files.set('foundations/state.json', readFileSync(join(core, 'foundations/state/state.json'), 'utf8'));
    }
  }

  const templates = join(core, 'docs');
  for (const path of readdirSync(templates, { recursive: true })) {
    if (!path.endsWith('.md')) continue;
    const [section, topic] = path.split(sep);
    if (section === 'components' && !names.has(topic)) continue;
    let text = readFileSync(join(templates, path), 'utf8');
    if (path === 'README.md') {
      text = text.replace(/^- .*?\]\(components\/([^/]+)\/README\.md\).*\r?\n/gm,
        (line, name) => names.has(name) ? line : '');
      if (!names.size) text = text.replace(/^## Компоненты\s+/m, '');
    }
    files.set(join('docs', path), text);
  }
  for (const [path, text] of files) {
    const file = join(destination, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text, { flag: 'wx' });
  }
}

try {
  const [directory, ...names] = process.argv.slice(2);
  if (!directory) throw new Error('Укажите папку — node core/scripts/copy-docs.js templates/ [компонент ...]');
  copyDocs(directory, new Set(names));
  console.log(`${directory} — шаблоны скопированы`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

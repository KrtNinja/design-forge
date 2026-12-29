import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';

export const foundations = ['colors', 'typography', 'spacing', 'shape', 'elevation', 'icons', 'state'];

export function checkDocs(files) {
  for (const path of files) {
    if (!/\.(md|html|json)$/.test(path)) continue;
    const text = readFileSync(path, 'utf8');
    // В корневом руководстве имя исполняемого файла входит в команды npm.
    const prose = path === 'README.md' ? text.replace(/^ +"(build|check)": "design-forge \1 design",?$/gm, '') : text;
    assert.doesNotMatch(prose, /(?<![\w/-])(?:strict|srtict|design[ -]?forge)(?![\w/-])/i, path);
    if (!path.endsWith('.json') && (path.startsWith('core' + sep) || path === 'REQUIREMENTS.md')) {
      assert.doesNotMatch(text.replace(/<[^>]*>/g, ''), /\b(?:px|rem)\b|\d(?:px|rem)\b|корнев\S* кегл/iu, path);
    }
    if (path.endsWith('.md')) {
      for (const [, script] of text.matchAll(/^[ \t]*node (\S+\.js)\b/gm)) {
        assert.ok(existsSync(script), `${path} → ${script}`);
      }
    }
  }
}

// Для обязательной ссылки нужны и подпись, и адрес.
export function markdownLinks(text) {
  const visible = text.replace(/<!--[\s\S]*?-->|```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, 'код');
  return new Set(visible.matchAll(/\[[^\]]+\]\(([^)]+)\)/g).map(match => match[1]));
}

export function checkLinks(root, paths, { portable = false } = {}) {
  const realRoot = realpathSync(root);
  for (const path of paths) {
    const file = join(root, path);
    const text = readFileSync(file, 'utf8');
    if (portable) {
      assert.doesNotMatch(text, /design[ -]?forge|<!--\s*demo:|\bcore[/\\]|\.designconfig\.json/i, path);
      // Ссылка на исходники в GitHub тоже потребует доступа к репозиторию ядра.
      assert.doesNotMatch(text, /(?:github\.com|raw\.githubusercontent\.com)\/KrtNinja\/design-forge\//i, path);
    }
    const links = [
      ...markdownLinks(text),
      ...text.matchAll(/<(?:a|img)\b[^>]*?\s(?:href|src)\s*=\s*["']?([^\s"'<>]+)/gi).map(match => match[1]),
      ...text.matchAll(/^ {0,3}\[[^\]\r\n]+\]:\s*(\S+)/gm).map(match => match[1]),
    ];
    for (const href of links) {
      if (/^https?:/i.test(href)) continue;
      const [target, section] = href.split('#');
      const dest = target ? resolve(dirname(file), target) : file;
      const message = `${path} → ${href}`;
      assert.ok(dest.startsWith(root + sep), message);
      assert.ok(existsSync(dest), message);
      assert.ok(realpathSync(dest).startsWith(realRoot + sep), message);
      if (!section) continue;
      const content = readFileSync(dest, 'utf8');
      const headings = [...content.matchAll(/^#+ (.+)$/gm)].map(([, title]) =>
        title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replaceAll(' ', '-'));
      assert.ok(headings.includes(section), message);
    }
  }
}

// Проверяем состав по заданию проекта, а все пути — только в переданной папке.
export function checkMaterials(root, { topics = foundations, components, resources = [] }) {
  const articles = readdirSync(join(root, 'docs'), { recursive: true })
    .filter(path => path.endsWith('.md')).map(path => join('docs', path));
  checkLinks(root, articles, { portable: true });
  const index = readFileSync(join(root, 'docs/README.md'), 'utf8');
  const links = markdownLinks(index);
  for (const path of ['../tokens.json', 'tokens/README.md']) assert.ok(links.has(path), path);
  const reference = readFileSync(join(root, 'docs/tokens/README.md'), 'utf8');
  assert.ok(markdownLinks(reference).has('../../tokens.json'), 'docs/tokens/README.md');
  const tokens = JSON.parse(readFileSync(join(root, 'tokens.json')));
  const [prefix] = Object.keys(tokens);
  assert.deepEqual(Object.keys(tokens), [prefix]);
  const names = Object.keys(tokens[prefix].comp ?? {}).filter(key => key !== '$type');
  if (components) assert.deepEqual(names.sort(), components.toSorted(), 'Состав компонентов');
  for (const [section, entries] of [['foundations', topics], ['components', names]]) {
    for (const name of entries) {
      const path = `${section}/${name}/README.md`;
      assert.ok(links.has(path), path);
      const guide = readFileSync(join(root, 'docs', path), 'utf8');
      assert.ok(markdownLinks(guide).has('../../../tokens.json'), path);
    }
  }
  for (const path of resources) {
    assert.ok(links.has(`../resources/${path}`), path);
    assert.ok(readFileSync(join(root, 'resources', path)).length > 0, path);
  }
  return { tokens, articles, index };
}

// Только для двух эталонных спецификаций кнопки. У продуктов свои критерии.
export function checkButtonCriteria(root) {
  const article = readFileSync(join(root, 'docs/components/button/README.md'), 'utf8');
  for (const name of ['comp.button.motion.shape.duration', 'comp.button.motion.shape.easing']) {
    assert.ok(article.includes('`' + name + '`'), name);
  }
  const [criteria, experiments] = article.split('## Критерии приёмки')[1].split('### Чувствительность тестов');
  const rows = text => [...text.matchAll(/^\| ([\d, ]+) \| .+ \|$/gm)].map(match => match[1]);
  assert.deepEqual(rows(criteria), Array.from({ length: 18 }, (_, i) => String(i + 1).padStart(2, '0')));
  assert.deepEqual(rows(experiments), ['05', '07', '08, 09', '09', '10', '14', '15', '07, 15', '17']);
  for (const scale of [75, 200]) assert.match(criteria, new RegExp('\\b' + scale + '\\s*%'));
  assert.match(experiments, /404/);
}

// Читаем имя из статьи в готовом JSON, включая поля за промежуточными ссылками.
export function readToken(tokens, name) {
  const [prefix] = Object.keys(tokens);
  const keys = name.split('.');
  const seen = new Set();
  let node = tokens[prefix];
  let type;
  for (;;) {
    type = node.$type ?? type;
    if (typeof node === 'object' && !Object.hasOwn(node, '$value')) {
      const key = keys.shift();
      assert.ok(key && !key.startsWith('$') && Object.hasOwn(node, key), name);
      node = node[key];
      continue;
    }
    const value = node.$value ?? node;
    if (typeof value === 'string' && value.startsWith('{')) {
      assert.ok(!seen.has(value), name);
      seen.add(value);
      const [root, ...target] = value.slice(1, -1).split('.');
      assert.equal(root, prefix, name);
      keys.unshift(...target);
      node = tokens[prefix];
      type = undefined;
      continue;
    }
    if (!keys.length) return value;
    assert.equal(type, 'typography', name);
    assert.ok(keys.length === 1 && Object.hasOwn(value, keys[0]), name);
    return value[keys[0]];
  }
}

export function checkHandoff(root, expected) {
  const { articles, tokens, index } = checkMaterials(root, expected);
  const files = new Set(['tokens.json', ...(expected.resources ?? []).map(path => basename(path))]);
  for (const file of articles) {
    const text = readFileSync(join(root, file), 'utf8');
    // В этих статьях в обратных кавычках встречаются и имена файлов поставки.
    for (const [, name] of text.matchAll(/`([^`\s]+\.[^`\s]+)`/g)) {
      if (!files.has(name)) readToken(tokens, name);
    }
  }
  // Набор тем задают именно составные цвета, в том числе за пределами sys.
  let themes;
  function checkThemes(node) {
    if (typeof node !== 'object') return;
    if (Object.hasOwn(node, '$value')) {
      const value = node.$value;
      if (typeof value === 'object' && ('light' in value || 'dark' in value)) {
        const keys = new Set(Object.keys(value));
        themes ??= keys;
        assert.deepEqual(keys, themes, 'Темы в токенах');
      }
      return;
    }
    for (const child of Object.values(node)) checkThemes(child);
  }
  checkThemes(tokens);
  themes ??= new Set();
  if (expected.themes) assert.deepEqual(themes, new Set(expected.themes), 'Тематические цвета');
  const listed = new Set([...index.matchAll(/`(light|dark)`/g)].map(match => match[1]));
  assert.deepEqual(listed, themes, 'Темы в оглавлении');
  return tokens;
}

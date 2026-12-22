import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

export const foundations = ['colors', 'typography', 'spacing', 'shape', 'elevation', 'icons', 'state'];

export function checkDocs(files) {
  for (const path of files) {
    if (!/\.(md|html|json)$/.test(path)) continue;
    const text = readFileSync(path, 'utf8');
    assert.doesNotMatch(text, /(?<![\w/-])(?:strict|srtict|design[ -]?forge)(?![\w/-])/i, path);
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

// Значением токена может быть число, null, массив слоёв, стиль текста или цвета по темам.
function isToken(value, component) {
  return value === null || typeof value !== 'object' || Array.isArray(value) ||
    (!component && (typeof value.size === 'number' || typeof value.light === 'string' || typeof value.dark === 'string'));
}

function checkNames(root, articles, tokens) {
  const [prefix] = Object.keys(tokens);
  assert.deepEqual(Object.keys(tokens), [prefix]);
  const { color } = tokens[prefix].sys;
  const themes = Object.keys(color.primary).sort();
  for (const [role, values] of Object.entries(color)) assert.deepEqual(Object.keys(values).sort(), themes, role);

  for (const file of articles) {
    const section = file.split(sep)[1];
    const spec = section === 'components';
    const text = readFileSync(join(root, file), 'utf8');
    for (const [, raw] of text.matchAll(/`([^`\r\n]+)`/g)) {
      const name = raw.replace(/^\{(.+)\}$/, '$1');
      const keys = name.split('.');
      // Учитываем опечатки в префиксе или уровне, но пропускаем имена файлов вроде tokens.json.
      if (!spec && name === prefix + '.sys') continue;
      const candidate = keys.length >= 3 && (keys[0] === prefix || keys.includes('sys') || keys.includes('comp'));
      if (!candidate && !['sys', 'comp'].includes(keys[1])) continue;
      const message = `${file} → ${name}`;
      assert.equal(keys[0], prefix, message);
      const component = spec && keys[1] === 'comp' && keys.length === 3 && keys[2] === file.split(sep)[2];
      if (!component) assert.match(name, /^[a-z0-9-]+\.(sys|comp)\.[a-z0-9-]+(?:\.[a-z0-9-]+)+$/, message);
      // Общие статьи показывают пути для обеих тем даже в продукте с одной темой.
      if ((section === 'tokens' || section === 'foundations') && keys[2] === 'color' && keys.length === 5) {
        assert.ok(['light', 'dark'].includes(keys.pop()), message);
      }
      let value = tokens;
      for (const key of keys) {
        // У стиля допустимы отдельные поля. Цвет и тень читают целиком.
        if (spec && keys[2] !== 'typescale') assert.ok(!isToken(value, keys[1] === 'comp'), message);
        assert.ok(value !== null && typeof value === 'object' && Object.hasOwn(value, key), message);
        value = value[key];
      }
      assert.ok(component ? value && typeof value === 'object' : isToken(value, keys[1] === 'comp'), message);
    }
  }
}

export function checkHandoff(root) {
  const articles = readdirSync(join(root, 'docs'), { recursive: true })
    .filter(path => path.endsWith('.md')).map(path => join('docs', path));
  checkLinks(root, articles, { portable: true });

  const index = markdownLinks(readFileSync(join(root, 'docs/README.md'), 'utf8'));
  assert.ok(index.has('../tokens.json'), '../tokens.json');
  assert.ok(index.has('tokens/README.md'), 'tokens/README.md');
  const tokens = JSON.parse(readFileSync(join(root, 'tokens.json')));
  const [{ sys, comp }] = Object.values(tokens);
  for (const name of Object.keys(comp ?? {})) {
    const path = `components/${name}/README.md`;
    assert.ok(index.has(path), path);
  }
  for (const name of foundations) {
    if (name === 'state' && !sys.state) continue;
    const path = `foundations/${name}/README.md`;
    assert.ok(index.has(path), path);
    const guide = readFileSync(join(root, 'docs', path), 'utf8');
    assert.ok(markdownLinks(guide).has('../../../tokens.json'), path);
  }
  checkNames(root, articles, tokens);
  return tokens;
}

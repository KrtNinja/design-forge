import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

export const foundations = ['colors', 'typography', 'spacing', 'shape', 'elevation', 'icons'];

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

export function checkHandoff(root) {
  const articles = readdirSync(join(root, 'docs'), { recursive: true })
    .filter(path => path.endsWith('.md')).map(path => join('docs', path));
  checkLinks(root, articles, { portable: true });

  const index = markdownLinks(readFileSync(join(root, 'docs/README.md'), 'utf8'));
  assert.ok(index.has('../tokens.json'), '../tokens.json');
  assert.ok(index.has('tokens/README.md'), 'tokens/README.md');
  for (const name of foundations) {
    const path = `foundations/${name}/README.md`;
    assert.ok(index.has(path), path);
    const guide = readFileSync(join(root, 'docs', path), 'utf8');
    assert.ok(markdownLinks(guide).has('../../../tokens.json'), path);
  }
  return articles;
}

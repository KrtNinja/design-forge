import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import test from 'node:test';
import spacing from '../core/spacing/rules/spacing.rules.json' with { type: 'json' };
import { customPalette, customScale } from './values.js';

test('Код, данные и документация ядра не ссылаются на REQUIREMENTS.md, example-design/, web/ и Storybook', () => {
  const violations = [];
  for (const entry of readdirSync('core', { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const file = join(entry.parentPath, entry.name);
    const source = entry.isSymbolicLink() ? readlinkSync(file) : readFileSync(file, 'utf8');
    for (const [index, line] of source.split(/\r?\n/).entries()) {
      if (/\b(?:example(?:-design)?|docs)(?=[/\\"'`)>?#]|$)|\bweb[/\\]|\b(?:storybook|REQUIREMENTS\.md)\b|<!--\s*demo:/i.test(line)) {
        violations.push(`${file}:${index + 1} — ${line.trim()}`);
      }
    }
  }
  assert.equal(violations.length, 0, violations.join('\n'));
});

test('Токены из руководств по типографике и отступам есть в шкалах', () => {
  const type = customScale();
  const typography = readFileSync('core/typography/README.md', 'utf8');
  const pair = JSON.parse(typography.match(/```json\s+([\s\S]+?)```/)[1]);
  assert.equal(Object.keys(pair).length, 2);
  for (const id of Object.keys(pair)) assert.ok(type[id], id);
  for (const [, id] of typography.matchAll(/`(ds\.[^`]+)`/g)) assert.ok(type[id], id);

  const spaces = new Set(spacing.percentages.flatMap(n => [spacing.prefix + n, 'space' + n]));
  const distances = readFileSync('core/spacing/README.md', 'utf8');
  for (const [, id] of distances.matchAll(/`(ds\.[^`]+|space\d+)`/g)) assert.ok(spaces.has(id), id);
});

const projectDocs = [
  'README.md', 'REQUIREMENTS.md', 'AGENTS.md',
  'web/README.md', 'web/AGENTS.md',
  'storybook/README.md', 'storybook/AGENTS.md',
];

test('Документация соблюдает правила названий и единиц измерения', () => {
  const files = readdirSync('core', { recursive: true }).map(file => join('core', file));
  for (const path of [...files, ...projectDocs]) {
    if (!/\.(md|html|json)$/.test(path)) continue;
    const text = readFileSync(path, 'utf8');
    assert.doesNotMatch(text, /(?<![\w/-])(?:strict|srtict|design[ -]?forge)(?![\w/-])/i, path);
    if (!path.endsWith('.json') && (path.startsWith('core' + sep) || path === 'REQUIREMENTS.md')) {
      assert.doesNotMatch(text.replace(/<[^>]*>/g, ''), /\b(?:px|rem)\b|\d(?:px|rem)\b|корнев\S* кегл/iu, path);
    }
  }
});

function checkLinks(root, paths) {
  for (const path of paths) {
    const file = join(root, path);
    for (const [, href] of readFileSync(file, 'utf8').matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      const [target, section] = href.split('#');
      const dest = target ? resolve(dirname(file), target) : file;
      const message = `${path} → ${href}`;
      assert.ok(dest.startsWith(root + sep), message);
      assert.ok(existsSync(dest), message);
      if (!section) continue;
      const content = readFileSync(dest, 'utf8');
      const headings = [...content.matchAll(/^#+ (.+)$/gm)].map(([, title]) =>
        title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replaceAll(' ', '-'));
      assert.ok(headings.includes(section), message);
    }
  }
}

test('Общее руководство ядра ведёт к README.md каждой основы', () => {
  const guide = readFileSync('core/README.md', 'utf8');
  for (const name of ['colors', 'elevation', 'icons', 'shape', 'spacing', 'typography']) {
    const path = `${name}/README.md`;
    assert.ok(guide.includes(`](${path})`), path);
  }
});

test('Команды в руководствах указывают на существующие скрипты', () => {
  const guides = readdirSync('core', { recursive: true })
    .filter(file => file.endsWith('.md')).map(file => join('core', file));
  for (const file of [...projectDocs, ...guides]) {
    const commands = readFileSync(file, 'utf8').matchAll(/^[ \t]*node (\S+\.js)\b/gm);
    for (const [, script] of commands) assert.ok(existsSync(script), `${file} → ${script}`);
  }
});

test('Все локальные ссылки в документации ядра открываются внутри core/', () => {
  const root = resolve('core');
  checkLinks(root, readdirSync(root, { recursive: true }).filter(path => path.endsWith('.md')));
});

test('Ссылки в документах проекта, web/ и storybook/ ведут к существующим файлам, папкам и разделам', () => {
  checkLinks(resolve('.'), projectDocs);
});

test('Для проверки JSON продукта достаточно одной папки core/', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'core-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync('core', join(cwd, 'core'), { recursive: true });
  rmSync(join(cwd, 'core/icons'), { recursive: true });

  function check(topic, value, error) {
    writeFileSync(join(cwd, 'product.json'), JSON.stringify(value));
    const args = ['core/scripts/check.js', topic, 'product.json'];
    const { status, stderr } = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
    assert.equal(status, error ? 1 : 0, stderr);
    if (error) assert.match(stderr, error);
  }

  const shape = { 'ds.sys.shape.corner.small': 3, 'ds.sys.shape.corner.medium': 5, 'ds.sys.shape.corner.large': 9 };
  check('shape', shape);
  check('shape', { ...shape, 'ds.sys.shape.corner.small': 5 }, /medium должен быть больше .*small/);
  const depth = { shadowScale: 0.9, keyOpacity: 26, ambientOpacity: 14, scrimOpacity: 38 };
  check('elevation', depth);
  check('elevation', { ...depth, scrimOpacity: 100 }, /scrimOpacity/);
  const palette = customPalette();
  check('colors', { palette });
  palette.themes.dark.primary = palette.themes.dark['on-primary'];
  check('colors', { palette }, /dark · on-primary на primary/);
  const scale = customScale();
  check('typography', scale);
  delete scale['ds.sys.typescale.emphasized.label-large'];
  check('typography', scale, /emphasized.label-large/);
  check('spacing', { 'ds.sys.measurement.space100': 6.5 });
  check('spacing', { 'ds.sys.measurement.space100': 0 }, /space100/);
});

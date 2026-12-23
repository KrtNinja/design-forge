import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import test from 'node:test';
import { scaleRules } from '../core/scripts/design.js';
import { checkDocs, checkLinks, foundations } from './docs.js';
import { customPalette, customScale } from './values.js';

const spacing = scaleRules('spacing');

test('Код, данные и документация ядра не ссылаются на REQUIREMENTS.md, example-design/, web/ и Storybook', () => {
  const violations = [];
  for (const entry of readdirSync('core', { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const file = join(entry.parentPath, entry.name);
    const source = entry.isSymbolicLink() ? readlinkSync(file) : readFileSync(file, 'utf8');
    for (const [index, line] of source.split(/\r?\n/).entries()) {
      if (/\bexample(?:-design)?(?=[/\\"'`)>?#]|$)|\bweb[/\\]|\b(?:storybook|REQUIREMENTS\.md)\b|<!--\s*demo:/i.test(line)) {
        violations.push(`${file}:${index + 1} — ${line.trim()}`);
      }
    }
  }
  assert.equal(violations.length, 0, violations.join('\n'));
});

test('Токены из руководств по типографике и отступам есть в шкалах', () => {
  const type = customScale();
  const typography = readFileSync('core/foundations/typography/README.md', 'utf8');
  const examples = [...typography.matchAll(/```json\s+([\s\S]+?)```/g)].map(match => JSON.parse(match[1]));
  const short = examples.find(pair => pair['body-medium']);
  assert.ok(short?.['body-medium'].emphasized, 'Короткий ключ и усиление для generate.js');
  for (const [, id] of typography.matchAll(/`sys\.typescale\.(?:emphasized\.)?([\w-]+)`/g)) assert.ok(type[id], id);

  const spaces = new Set(spacing.percentages.flatMap(n => [spacing.prefix + n, 'sys.measurement.space' + n, 'space' + n]));
  for (const root of ['core', 'core/docs']) {
    const distances = readFileSync(join(root, 'foundations/spacing/README.md'), 'utf8');
    for (const [, id] of distances.matchAll(/`((?:ds\.)?sys\.[^`]+|space\d+)`/g)) assert.ok(spaces.has(id), id);
  }
});

test('Документация ядра соблюдает правила названий, единиц измерения и указывает существующие команды', () => {
  const files = readdirSync('core', { recursive: true }).map(file => join('core', file));
  checkDocs(files);
});

test('Общее руководство ядра ведёт к README.md каждой основы', () => {
  const guide = readFileSync('core/README.md', 'utf8');
  for (const name of foundations) {
    const path = `foundations/${name}/README.md`;
    assert.ok(guide.includes(`](${path})`), path);
  }
});

test('Ссылки из руководств по созданию основ открываются внутри core/', () => {
  const root = resolve('core');
  const guides = readdirSync(root, { recursive: true })
    .filter(path => path.endsWith('.md') && !path.startsWith('docs' + sep));
  checkLinks(root, guides);
});

test('Для проверки JSON продукта достаточно одной папки core/', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'core-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync('core', join(cwd, 'core'), { recursive: true });
  rmSync(join(cwd, 'core/foundations/icons'), { recursive: true });

  function check(topic, value, error) {
    writeFileSync(join(cwd, topic + '.json'), JSON.stringify(value));
    const args = ['core/scripts/check.js', topic + '.json'];
    const { status, stderr } = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
    assert.equal(status, error ? 1 : 0, stderr);
    if (error) assert.match(stderr, error);
  }

  const shape = { 'small': 3, 'medium': 5, 'large': 9 };
  check('shape', shape);
  check('shape', { ...shape, 'small': 5 }, /medium должен быть больше .*small/);
  const depth = { shadowScale: 0.9, keyOpacity: 26, ambientOpacity: 14, scrimOpacity: 38 };
  check('elevation', depth);
  check('elevation', { ...depth, scrimOpacity: 100 }, /scrimOpacity/);
  const palette = customPalette();
  check('colors', { palette });
  palette.themes.dark.primary = palette.themes.dark['on-primary'];
  check('colors', { palette }, /dark · on-primary на primary/);
  const scale = customScale();
  check('typography', scale);
  delete scale['label-large'].emphasized;
  check('typography', scale, /label-large.emphasized/);
  check('spacing', { 'space100': 6.5 });
  check('spacing', { 'space100': 0 }, /space100/);
});

test('Проверка отклоняет ссылки на скрипты ядра и существующие файлы за пределами передачи', t => {
  const root = mkdtempSync(join(tmpdir(), 'docs-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = 'README.md';
  for (const text of [
    '[ссылка](scripts/check.js)',
    '[ссылка][скрипт]\n\n[скрипт]: scripts/check.js',
    '[ссылка](../)',
    '<a href = "../scripts/check.js">Проверить</a>',
    '<a href=../scripts/check.js>Проверить</a>',
    '[код](https://github.com/KrtNinja/design-forge/blob/main/core/scripts/check.js)',
  ]) {
    writeFileSync(join(root, path), text);
    assert.throws(() => checkLinks(root, [path], { portable: true }), { code: 'ERR_ASSERTION' }, text);
  }
});

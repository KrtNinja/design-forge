import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkSvg } from '../core/foundations/icons/scripts/svg.js';
import rules from '../core/foundations/icons/rules/icons.rules.json' with { type: 'json' };

const svg = (body, box = '0 0 24 24') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;
const check = source => checkSvg(source, rules.svg);
const circle = '<circle cx="12" cy="12" r="9"/>';

test('Рисунки с явным штрихом и с заливкой могут использовать разные системы координат', () => {
  check(svg('<title>Время</title><g stroke="currentColor" stroke-width="1.5">' + circle + '<path d="M12 6v6"/></g>'));
  check(svg('<path fill="currentColor" d="M80 -480h800v80H80Z"/>', '0 -960 960 960'));
  check(svg('<rect width="8" height="9"/><ellipse rx="2" ry="3"/><line x2="7"/>', '-1, -2, 1.5e1, 15'));
  check(svg('<polygon points="0,0 6,4 0,8"/><polyline points="0 0 8 8"/>'));
});

test('Проверяются синтаксис XML, пространство имён, корень и квадратная сетка', () => {
  assert.throws(() => check(svg('<g>')), /XML/);
  assert.throws(() => check(svg(circle).replace('http://www.w3.org/2000/svg', 'urn:other')), /xmlns/);
  assert.throws(() => check('<g xmlns="http://www.w3.org/2000/svg"/>'), /Корневым/);
  assert.throws(() => check(svg(circle).replace('viewBox="0 0 24 24"', '')), /viewBox/);
  for (const box of ['', '0 0 24', '0 0 24 24 0', '0 0 24 20', '0 0 0 0', '0 0 -2 -2', '1e500 0 1 1',
    '0 0 24px 24px', '0,,0,24,24', '0 a 24 24', '0 0 0x10 16']) {
    assert.throws(() => check(svg(circle, box)), /viewBox/);
  }
});

test('Ошибки структуры и неподдерживаемые возможности SVG сообщаются явно', () => {
  assert.throws(() => check('<!DOCTYPE svg>' + svg(circle)), /DOCTYPE/);
  assert.throws(() => check('<?xml-stylesheet href="a"?>' + svg(circle)), /инструкции/);
  for (const [source, error] of [
    ['<g><title>Часы</title></g>', /нет фигур/],
    [`<title>${circle}</title>`, /title/],
    ['<path d=" "/>', /d у path/],
    ['<polygon points="1 2 3"/>', /points/],
    ['<polyline points="1 2 a 3"/>', /points/],
    ['<rect width="-3" height="4"/>', /width/],
    ['<ellipse rx="1"/>', /ry/],
    ['<circle r="0"/>', /укажите r/],
    ['<use href="#clock"/>', /элемент use/],
    ['<g style="opacity:1"/>', /атрибут style/],
    ['<path d="M0 0" fill="url(#gradient)"/>', /без ссылки/],
    ['<g xmlns="urn:other"/>', /xmlns/],
  ]) assert.throws(() => check(svg(source)), error);
  for (const width of ['0', '-1', 'auto', '1e500', '1px']) {
    assert.throws(() => check(svg(`<g stroke-width="${width}">${circle}</g>`)), /stroke-width/);
  }
});

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'icons-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('Пример SVG из руководства проходит проверку в отдельном проекте', t => {
  const cwd = tempDir(t);
  cpSync('core', join(cwd, 'core'), { recursive: true });
  symlinkSync(realpathSync('node_modules'), join(cwd, 'node_modules'), 'junction');
  const guide = readFileSync(join(cwd, 'core/foundations/icons/README.md'), 'utf8');
  const example = guide.match(/```svg\r?\n([\s\S]+?)```/)?.[1];
  assert.ok(example, 'В руководстве нет примера SVG');
  const file = 'resources/icons/circle.svg';
  mkdirSync(join(cwd, 'resources/icons'), { recursive: true });
  writeFileSync(join(cwd, file), example);

  const args = ['core/scripts/check.js', 'svg', file];
  assert.ok(guide.includes(`node ${args.join(' ')}`));
  const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  assert.equal(stdout.trim(), `${file} — проверка пройдена`);
});

test('Команда указывает файл, в котором нарушено правило', t => {
  const dir = tempDir(t);
  const files = ['first.svg', 'second.svg'].map(name => join(dir, name));
  writeFileSync(files[0], svg(circle));
  writeFileSync(files[1], svg(circle, '0 0 20 24'));
  const { status, stderr } = spawnSync(process.execPath, ['core/scripts/check.js', 'svg', ...files], { encoding: 'utf8' });
  assert.equal(status, 1);
  assert.match(stderr, /second.svg.*viewBox/);
});

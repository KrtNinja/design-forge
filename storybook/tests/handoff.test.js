import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { checkDocs, checkHandoff, checkLinks, markdownLinks } from '../../tests/docs.js';
import web from '../config/web.json' with { type: 'json' };
import { drawings } from '../web.js';

const projectDocs = [
  'README.md', 'REQUIREMENTS.md', 'AGENTS.md', 'example-design/README.md',
  'web/README.md', 'web/AGENTS.md', 'storybook/README.md', 'storybook/AGENTS.md',
];

test('Ссылки, команды и названия в документах проекта, примера и демонстрации', () => {
  checkDocs(projectDocs);
  checkLinks(resolve('.'), projectDocs);
});

function commonArticle(folder, path) {
  const text = readFileSync(join(folder, path), 'utf8').replaceAll('\r\n', '\n');
  if (path !== 'README.md') return text;
  const product = /^## Темы и ресурсы\n[\s\S]*?(?=^## )/m;
  assert.match(text, product, folder);
  return text.replace(product, '');
}

test('Общие статьи примера совпадают с шаблонами ядра', () => {
  for (const path of readdirSync('core/docs', { recursive: true })) {
    if (!path.endsWith('.md')) continue;
    assert.equal(commonArticle('example-design/docs', path), commonArticle('core/docs', path), path);
  }
});

function handoff(t) {
  const root = mkdtempSync(join(tmpdir(), 'handoff-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const part of ['docs', 'resources', 'tokens.json']) {
    cpSync(join('example-design', part), join(root, part), { recursive: true });
  }
  return root;
}

// В примере один переменный шрифт TTF. Границы оси читаем из самой таблицы OpenType.
// https://learn.microsoft.com/en-us/typography/opentype/spec/fvar
function fontWeightRange(font) {
  assert.ok(font.length >= 12 && font.readUInt32BE(0) === 0x00010000, web.fontFile);
  const tables = font.readUInt16BE(4);
  assert.ok(12 + 16 * tables <= font.length, web.fontFile);
  let fvar;
  for (let i = 0; i < tables; i++) {
    const record = 12 + 16 * i;
    const start = font.readUInt32BE(record + 8);
    const end = start + font.readUInt32BE(record + 12);
    assert.ok(end <= font.length, `${web.fontFile} — таблица выходит за границы файла`);
    if (font.toString('ascii', record, record + 4) === 'fvar') fvar = font.subarray(start, end);
  }
  assert.ok(fvar?.length >= 16, `${web.fontFile} — нужна таблица fvar`);
  const axes = fvar.readUInt16BE(4);
  const count = fvar.readUInt16BE(8);
  const size = fvar.readUInt16BE(10);
  assert.ok(size >= 20 && axes + count * size <= fvar.length, web.fontFile);
  for (let i = 0; i < count; i++) {
    const axis = axes + size * i;
    if (fvar.toString('ascii', axis, axis + 4) === 'wght') {
      // Минимум и максимум в формате Fixed 16.16.
      return [fvar.readInt32BE(axis + 4) / 65536, fvar.readInt32BE(axis + 12) / 65536];
    }
  }
  assert.fail(`${web.fontFile} — не найдена ось wght`);
}

function checkNames(root, articles, tokens) {
  for (const file of articles) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const [, name] of text.matchAll(/`([^`\r\n]+)`/g)) {
      if (name === 'ds.' || name === 'ds.sys') continue;
      if (!name.startsWith('ds.') && !name.includes('.sys.')) continue;
      const message = `${file} → ${name}`;
      assert.match(name, /^ds\.sys\.[a-z0-9-]+(?:\.[a-z0-9-]+)+$/, message);
      // Общие статьи показывают пути для обеих тем даже в продукте с одной темой.
      const path = file === join('docs', 'README.md') ? name :
        name.replace(/^(ds\.sys\.color\.[\w-]+)\.(light|dark)$/, '$1');
      let value = tokens;
      for (const key of path.split('.')) {
        assert.ok(value != null && Object.hasOwn(value, key), message);
        value = value[key];
      }
      // Объект может быть стилем или цветом, но не целой группой.
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        assert.ok('size' in value || 'light' in value || 'dark' in value, message);
      }
    }
  }
}

function checkExample(root) {
  const articles = checkHandoff(root);
  const tokens = JSON.parse(readFileSync(join(root, 'tokens.json')));
  const index = readFileSync(join(root, 'docs/README.md'), 'utf8');
  const { color, typescale } = tokens.ds.sys;
  const themes = Object.keys(color.primary).sort();
  const listed = [...index.matchAll(/`(light|dark)`/g)].map(match => match[1]);
  assert.deepEqual([...new Set(listed)].sort(), themes);
  for (const [role, values] of Object.entries(color)) assert.deepEqual(Object.keys(values).sort(), themes, role);
  checkNames(root, articles, tokens);

  const links = markdownLinks(index);
  const resources = [...drawings.map(name => `icons/${name}.svg`), `fonts/${web.fontFile}`, 'fonts/OFL.txt'];
  for (const path of resources) {
    assert.ok(links.has(`../resources/${path}`), path);
    assert.ok(readFileSync(join(root, 'resources', path)).length > 0, path);
  }
  assert.ok(index.includes(web.font));
  const range = fontWeightRange(readFileSync(join(root, 'resources/fonts', web.fontFile)));
  assert.deepEqual(range, web.fontWeightRange, web.fontFile);
  const [min, max] = range;
  const { emphasized, ...base } = typescale;
  const weights = new Set([...Object.values(base), ...Object.values(emphasized)].map(style => style.weight));
  for (const weight of weights) {
    assert.ok(index.includes(`(${weight})`), `${web.font} ${weight}`);
    assert.ok(weight >= min && weight <= max, `${web.font} ${weight}`);
  }
}

test('В переданной копии доступны все статьи, токены и ресурсы, из JSON получается тот же CSS', t => {
  const root = handoff(t);
  checkExample(root);
  const adapter = mkdtempSync(join(tmpdir(), 'web-'));
  t.after(() => rmSync(adapter, { recursive: true, force: true }));
  cpSync('web/build.js', join(adapter, 'build.js'));
  execFileSync(process.execPath, ['build.js', join(root, 'tokens.json'), 'tokens.css'], { cwd: adapter });
  assert.deepEqual(readFileSync(join(adapter, 'tokens.css')), readFileSync('web/tokens.css'));
});

for (const theme of ['light', 'dark']) {
  test(`Передача с одной темой ${theme} допускает обе иллюстрации путей в справочнике`, t => {
    const root = handoff(t);
    const json = join(root, 'tokens.json');
    const tokens = JSON.parse(readFileSync(json));
    const { color } = tokens.ds.sys;
    for (const [role, pair] of Object.entries(color)) {
      color[role] = { [theme]: pair[theme] ?? pair.light ?? pair.dark };
    }
    writeFileSync(json, JSON.stringify(tokens));
    const file = join(root, 'docs/README.md');
    const index = readFileSync(file, 'utf8').replace(/`(light|dark)`/g, '`' + theme + '`');
    writeFileSync(file, index);
    checkExample(root);

    const other = theme === 'light' ? 'dark' : 'light';
    writeFileSync(file, index + '\n`ds.sys.color.primary.' + other + '`');
    assert.throws(() => checkExample(root), /color\.primary\./);
  });
}

test('Повреждённый файл шрифта не проходит проверку', t => {
  const root = handoff(t);
  const path = join(root, 'resources/fonts', web.fontFile);
  const font = readFileSync(path);
  for (const broken of [font.subarray(0, 1), font.subarray(0, -1000)]) {
    writeFileSync(path, broken);
    assert.throws(() => checkExample(root), error => error.message.includes(web.fontFile));
  }
});

for (const file of ['icons/clock.svg', `fonts/${web.fontFile}`]) {
  test(`Передача неполна без ${file}`, t => {
    const root = handoff(t);
    rmSync(join(root, 'resources', file));
    assert.throws(() => checkExample(root), error => error.message.includes(file));
  });
}

test('Проверка замечает выход за пределы передачи, пропуск ссылки и неверное имя токена', t => {
  const root = handoff(t);
  const path = join(root, 'docs/README.md');
  const text = readFileSync(path, 'utf8');
  const clock = text.match(/\[[^\]]+\]\(\.\.\/resources\/icons\/clock\.svg\)/)[0];
  const guide = text.match(/\[[^\]]+\]\(tokens\/README\.md\)/)[0];
  for (const [changed, error] of [
    [text + '\n[Внешняя\nпапка](../../)', /\.\.\/\.\.\//],
    [text.replace(clock, clock.slice(1)), /clock\.svg/],
    [text.replace(clock, '`' + clock + '`'), /clock\.svg/],
    [text.replace(clock, '<!--' + clock + '-->'), /clock\.svg/],
    [text.replace(guide, guide.slice(1)), /tokens\/README\.md/],
    [text + '\n`ds.ssy.measurement.space100`', /ds\.ssy/],
    [text + '\n`ds.sys.typescale.unknown`', /typescale\.unknown/],
    [text + '\n`ds.sys.shadow..level2`', /shadow\.\.level2/],
    [text + '\n`ds.sys.shadow`', /ds\.sys\.shadow/],
    [text + '\n`ds.sys.color.prímary`', /prímary/],
    [text + '\n`ds.sys.color.constructor`', /color\.constructor/],
  ]) {
    writeFileSync(path, changed);
    assert.throws(() => checkExample(root), error);
  }
});

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import test from 'node:test';
import { checkButtonCriteria, checkDocs, checkLinks, checkMaterials } from '../../tests/docs.js';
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

// Значением токена может быть число, null, массив слоёв, стиль текста или цвета по темам.
function isToken(value, component) {
  return value === null || typeof value !== 'object' || Array.isArray(value) ||
    (!component && (typeof value.size === 'number' || typeof value.light === 'string' || typeof value.dark === 'string'));
}

function checkExampleNames(root, articles, tokens) {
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

function checkExample(root) {
  const resources = [...drawings.map(name => `icons/${name}.svg`), `fonts/${web.fontFile}`, 'fonts/OFL.txt'];
  const { tokens, articles, index } = checkMaterials(root, { components: ['button'], resources });
  checkExampleNames(root, articles, tokens);
  checkButtonCriteria(root);
  const { color, typescale } = tokens.ds.sys;
  const themes = Object.keys(color.primary).sort();
  const listed = [...index.matchAll(/`(light|dark)`/g)].map(match => match[1]);
  assert.deepEqual([...new Set(listed)].sort(), themes);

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

test('Кнопка доступна из оглавления, имена в спецификации ведут к целым токенам', t => {
  const root = handoff(t);
  const index = join(root, 'docs/README.md');
  const spec = 'components/button/README.md';
  const original = readFileSync(index, 'utf8');
  writeFileSync(index, original.replace('](' + spec + ')', ']'));
  assert.throws(() => checkExample(root), /components\/button/);
  writeFileSync(index, original);
  const file = join(root, 'docs', spec);
  const text = readFileSync(file, 'utf8');
  for (const name of ['ds.sys.color.primary.light', 'ds.sys.shadow.level1.0', 'ds.sys.measurement.space999']) {
    writeFileSync(file, text + '\n`' + name + '`');
    assert.throws(() => checkExample(root), error => error.message.includes(name));
  }
  rmSync(file);
  assert.throws(() => checkExample(root), /components\/button/);
});

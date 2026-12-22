import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { projectPrefix } from '../core/scripts/design.js';
import { checkHandoff } from './docs.js';
import { product } from './product.js';

function setPrefix({ cwd, data, write }, prefix) {
  writeFileSync(join(cwd, '.designconfig.json'), JSON.stringify({ prefix }));
  for (const topic of ['spacing', 'shape', 'typography']) {
    data[topic] = Object.fromEntries(Object.entries(data[topic]).map(([id, value]) =>
      [id.replace(/^ds\./, prefix + '.'), value]));
    write(topic);
  }
}

function copyDocs(cwd, ...names) {
  execFileSync(process.execPath, [join(cwd, 'core/scripts/copy-docs.js'), join(cwd, 'docs'), ...names]);
}

test('Смена префикса меняет только имена во всех пяти проверках и сборке', t => {
  const original = product(t);
  const changed = product(t);
  setPrefix(changed, 'alpha');
  for (const topic of Object.keys(original.data)) {
    const extra = topic === 'spacing' ? ['--show'] : [];
    const check = ({ cwd, path }) => execFileSync(process.execPath,
      [join(cwd, 'core/scripts/check.js'), topic, path(topic), ...extra], { encoding: 'utf8' }).replace(cwd, '');
    const expected = check(original).replaceAll('ds.sys.', 'alpha.sys.');
    assert.equal(check(changed), expected, topic);
    if (topic === 'spacing') assert.match(expected, /alpha\.sys\.measurement\.space150 9\.75/);
  }
  assert.deepEqual(changed.build(), { alpha: original.build().ds });
  const result = changed.result();
  const { status, stderr } = changed.run('foundations', 'repeat.json');
  assert.equal(status, 0, stderr);
  assert.equal(readFileSync(join(changed.cwd, 'repeat.json'), 'utf8'), result);
});

test('Шаблоны получают префикс проекта только при копировании в новую или пустую папку', t => {
  const { cwd } = product(t);
  copyDocs(cwd, 'button');
  const articles = readdirSync(join(cwd, 'core/docs'), { recursive: true }).filter(file => file.endsWith('.md'));
  const read = (dir, path) => readFileSync(join(cwd, dir, path), 'utf8');
  for (const path of articles) assert.equal(read('docs', path), read('core/docs', path), path);

  writeFileSync(join(cwd, '.designconfig.json'), '{"prefix":"a-2"}');
  mkdirSync(join(cwd, 'new'));
  execFileSync(process.execPath, ['core/scripts/copy-docs.js', 'new/.', 'button'], { cwd });
  for (const path of articles) assert.equal(read('new', path), read('docs', path).replace(/\bds\b/g, 'a-2'), path);

  const local = join(cwd, 'docs/README.md');
  writeFileSync(local, 'Правила дизайнера');
  const attempt = spawnSync(process.execPath, ['core/scripts/copy-docs.js', 'docs/'], { cwd, encoding: 'utf8' });
  assert.equal(attempt.status, 1);
  assert.match(attempt.stderr, /пустую/);
  assert.equal(readFileSync(local, 'utf8'), 'Правила дизайнера');
  assert.equal(read('docs', 'tokens/README.md'), read('core/docs', 'tokens/README.md'));
});

test('Ошибки настройки останавливают команды и сохраняют предыдущие файлы', t => {
  const { cwd, build, run, result } = product(t);
  const file = join(cwd, '.designconfig.json');
  build();
  const original = result();
  for (const prefix of ['', 'Alpha', '1a', 'a.', 'a--b', 'a-', 'a b', 'а', 'a\n', null, ['alpha']]) {
    writeFileSync(file, JSON.stringify({ prefix }));
    assert.throws(() => projectPrefix(cwd), /prefix/);
  }
  for (const bad of ['{', '[]', '{}', '{"name":"Alpha"}', '{"prefix":"ds","name":"Alpha"}',
    '{"prefix":"alpha","pre\\u0066ix":"ds"}']) {
    writeFileSync(file, bad);
    const { status, stderr } = run('foundations', 'tokens.json');
    assert.equal(status, 1, bad);
    assert.match(stderr, /\.designconfig\.json/);
    assert.equal(result(), original);
  }
  for (const args of [['check', 'spacing', 'foundations/spacing.json'], ['copy-docs', 'docs/']]) {
    const [script, ...paths] = args;
    const { status, stderr } = spawnSync(process.execPath, [`core/scripts/${script}.js`, ...paths], { cwd, encoding: 'utf8' });
    assert.equal(status, 1);
    assert.match(stderr, /prefix повторяется/);
  }
  assert.equal(existsSync(join(cwd, 'docs')), false);
  writeFileSync(file, '{"prefix":"ds"}');
  assert.equal(run('foundations', file).status, 1);
  assert.equal(readFileSync(file, 'utf8'), '{"prefix":"ds"}');
});

test('Проверка и сборка отклоняют чужой префикс в каждом из трёх файлов с полными именами', t => {
  const project = product(t);
  setPrefix(project, 'alpha');
  const { cwd, path, write, run, result, build } = project;
  build();
  const original = result();
  for (const topic of ['spacing', 'shape', 'typography']) {
    const file = path(topic);
    const mixed = readFileSync(file, 'utf8').replace('alpha.sys.', 'ds.sys.');
    writeFileSync(file, mixed);
    const check = spawnSync(process.execPath, ['core/scripts/check.js', topic, file], { cwd, encoding: 'utf8' });
    for (const { status, stderr } of [check, run('foundations', 'tokens.json')]) {
      assert.equal(status, 1);
      assert.ok(stderr.includes(topic + '.json'), stderr);
      assert.match(stderr, /alpha\.sys\./);
    }
    assert.equal(result(), original);
    assert.equal(readFileSync(file, 'utf8'), mixed);
    write(topic);
  }
  rmSync(join(cwd, '.designconfig.json'));
  assert.equal(run('foundations', 'tokens.json').status, 1);
  assert.equal(result(), original);
});

for (const prefix of ['ds', 'alpha', 'tokens']) {
  test(`По именам из спецификации ${prefix} находятся отступ, стиль текста и цвет каждой темы без ядра`, t => {
    const project = product(t);
    if (prefix !== 'ds') setPrefix(project, prefix);
    const { cwd, data, write, build } = project;
    copyDocs(cwd);
    const root = mkdtempSync(join(tmpdir(), 'handoff-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    cpSync(join(cwd, 'docs'), join(root, 'docs'), { recursive: true });
    const spec = join(root, 'docs/components/entry');
    mkdirSync(spec, { recursive: true });
    const file = join(spec, 'README.md');
    const names = ['measurement.space150', 'typescale.body-medium', 'typescale.body-medium.line-height', 'color.primary', 'color.on-primary'];
    const article = names.map(name => '`' + prefix + '.sys.' + name + '`').join('\n');
    writeFileSync(file, article);

    const { palette } = data.colors;
    const { light, dark } = palette.themes;
    for (const themes of [{ light }, { dark }, { light, dark }]) {
      palette.themes = themes;
      write('colors');
      build();
      cpSync(join(cwd, 'tokens.json'), join(root, 'tokens.json'));
      const tokens = checkHandoff(root);
      const { measurement, typescale, color } = tokens[prefix].sys;
      assert.equal(measurement.space150, 9.75);
      assert.deepEqual(typescale['body-medium'], data.typography[prefix + '.sys.typescale.body-medium']);
      assert.deepEqual(Object.keys(color.primary).sort(), Object.keys(themes).sort());
      for (const [theme, values] of Object.entries(themes)) {
        for (const role of ['primary', 'on-primary']) assert.equal(color[role][theme], values[role]);
      }
    }
    const guide = join(root, 'docs/tokens/README.md');
    const text = readFileSync(guide, 'utf8');
    writeFileSync(guide, text + '\n`other.sys`');
    assert.throws(() => checkHandoff(root), /other\.sys/);
    writeFileSync(guide, text);

    for (const invalid of [
      'other.sys.color.primary', 'other.team.sys.color.primary', 'sys.color.primary', prefix + '.sys',
      prefix + '.sys.color.primary.light', prefix + '.sys.typescale.body-medium.unknown', prefix + '.sys.shadow.level2.0.blur',
    ]) {
      writeFileSync(file, article + '\n`' + invalid + '`');
      assert.throws(() => checkHandoff(root), error => error.message.includes(invalid));
    }
  });
}

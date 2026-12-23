import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { projectPrefix } from '../core/scripts/design.js';
import { product } from './product.js';

function setPrefix({ cwd, data, write }, prefix) {
  writeFileSync(join(cwd, '.designconfig.json'), JSON.stringify({ prefix }));
  for (const topic of ['spacing', 'shape', 'typography']) {
    data[topic] = Object.fromEntries(Object.entries(data[topic]).map(([id, value]) =>
      [id.replace(/^ds\./, prefix + '.'), value]));
    write(topic);
  }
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
  const check = spawnSync(process.execPath, ['core/scripts/check.js', 'spacing', 'foundations/spacing.json'],
    { cwd, encoding: 'utf8' });
  assert.equal(check.status, 1);
  assert.match(check.stderr, /prefix повторяется/);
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

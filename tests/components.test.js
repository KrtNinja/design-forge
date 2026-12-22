import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { checkHandoff } from './docs.js';
import { product } from './product.js';

const badge = JSON.parse(readFileSync('core/README.md', 'utf8').split('```json')[1].split('```')[0]);

function copy(cwd, ...names) {
  const result = spawnSync(process.execPath, ['core/scripts/copy-docs.js', 'docs/', ...names], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
}

test('Готовый шаблон собирается с основами продукта, состав компонента выбирает дизайнер', t => {
  const { cwd, build, result, run } = product(t);
  copy(cwd, 'button');
  const source = join(cwd, 'components/button.json');
  const { button } = JSON.parse(readFileSync(source));
  assert.deepEqual(build().ds.comp.button, button);
  checkHandoff(cwd);
  const state = readFileSync(join(cwd, 'foundations/state.json'));
  const { filled, outlined, small, motion } = button;
  delete outlined.role.info;
  small['trailing-space'] = '{ds.sys.measurement.space50}';
  const reduced = { filled, outlined, small, motion, loading: { opacity: 60 } };
  writeFileSync(source, JSON.stringify({ button: reduced }));
  writeFileSync(join(cwd, 'components/badge.json'), JSON.stringify(badge));
  assert.deepEqual(build().ds.comp, { button: reduced, ...badge });
  const first = result();
  writeFileSync(source, JSON.stringify({ button: Object.fromEntries(Object.entries(reduced).reverse()) }));
  build();
  assert.equal(result(), first);
  const previous = readFileSync(source);
  const second = spawnSync(process.execPath, ['core/scripts/copy-docs.js', 'docs-new/', 'button'], { cwd });
  assert.equal(second.status, 0);
  assert.deepEqual(readFileSync(source), previous);
  assert.deepEqual(readFileSync(join(cwd, 'foundations/state.json')), state);
  const article = 'docs/components/button/README.md';
  const spec = readFileSync(join(cwd, article));
  assert.equal(run('foundations', article).status, 1);
  assert.deepEqual(readFileSync(join(cwd, article)), spec);
  assert.equal(run('foundations', 'components/badge.json').status, 1);
  assert.deepEqual(JSON.parse(readFileSync(join(cwd, 'components/badge.json'))), badge);
});

test('Свой компонент без шаблона, кнопки и состояний входит в токены и оглавление', t => {
  const { cwd, build, run } = product(t);
  copy(cwd);
  assert.equal(run('foundations', 'foundations/state.json').status, 1);
  assert.ok(!existsSync(join(cwd, 'foundations/state.json')));
  assert.ok(!existsSync(join(cwd, 'docs/components')));
  assert.ok(!existsSync(join(cwd, 'docs/foundations/state')));
  mkdirSync(join(cwd, 'components'));
  writeFileSync(join(cwd, 'components/badge.json'), JSON.stringify(badge));
  const { comp, sys } = build().ds;
  assert.deepEqual(comp, badge);
  assert.equal(sys.state, undefined);
  assert.throws(() => checkHandoff(cwd), /components\/badge/);
  appendFileSync(join(cwd, 'docs/README.md'), '\n[Метка](components/badge/README.md)\n');
  mkdirSync(join(cwd, 'docs/components/badge'), { recursive: true });
  const spec = join(cwd, 'docs/components/badge/README.md');
  writeFileSync(spec, 'Фон метки — `ds.comp.badge.container.color`.');
  checkHandoff(cwd);
  rmSync(join(cwd, 'components/badge.json'));
  assert.equal(build().ds.comp, undefined);
  assert.throws(() => checkHandoff(cwd), /ds.comp.badge.container.color/);
});

test('Ссылки между файлами работают в обоих направлениях. Ошибки сохраняют эталон', t => {
  const { cwd, build, result, run } = product(t);
  mkdirSync(join(cwd, 'components'));
  const put = (name, data) => writeFileSync(join(cwd, 'components', name + '.json'),
    typeof data === 'string' ? data : JSON.stringify(data));
  put('alert', { alert: { ink: '{ds.comp.chip.color}', space: 4 } });
  put('chip', { chip: { color: '#AABBCC', gap: '{ds.comp.alert.space}' } });
  assert.equal(build().ds.comp.alert.ink, '{ds.comp.chip.color}');
  const original = result();
  for (const [invalid, detail] of [
    ['{', /JSON/],
    ['{"chip":{"color":1,"color":2}}', /повторяется/],
    [{ other: { color: 1 } }, /ключ chip/],
    [{ chip: { color: 1 }, other: {} }, /ключ chip/],
    [{ chip: { color: 'ds.sys.color.primary' } }, /скобках/],
    [{ chip: { color: '{ds.comp.alert.ink}' } }, /цикл/],
    [{ chip: { color: '{other.sys.color.primary}' } }, /префикс/],
    [{ chip: { color: '{ds.sys.state.focus-indicator.thickness}' } }, /state.json/],
    [{ chip: { color: '{ds.sys.color.missing}' } }, /missing/],
    [{ chip: { color: '{ds.sys.color}' } }, /ds.sys.color/],
    [{ chip: { color: '{ds.comp.alert}' } }, /ds.comp.alert/],
    [{ chip: { color: {}, extra: true } }, /chip.color/],
    [{ chip: { 'bad.name': 1 } }, /bad.name/],
  ]) {
    put('chip', invalid);
    const { status, stderr } = run('foundations', 'tokens.json');
    assert.equal(status, 1, stderr);
    assert.match(stderr, detail);
    assert.equal(result(), original);
  }
  put('chip', { chip: { color: 'transparent' } });
  put('alert', { alert: { simple: {
    ink: '{ds.sys.color.primary}', icon: '{ds.comp.alert.simple.ink}',
    role: { active: { ink: '{ds.comp.alert.simple.icon}' } },
  } } });
  assert.match(run('foundations', 'tokens.json').stderr, /цикл/);
  assert.equal(result(), original);
  for (const icon of ['#FF0000', '{ds.sys.color.error}']) {
    const active = { ink: '{ds.comp.alert.simple.icon}', icon };
    put('alert', { alert: { simple: {
      ink: '#0000FF', icon: '{ds.comp.alert.simple.ink}', role: { active },
    } } });
    assert.deepEqual(build().ds.comp.alert.simple.role.active, active);
  }
});

test('Копирование с другим префиксом сохраняет свои состояния и не создаёт лишние шаблоны', t => {
  const { cwd, data, write, build } = product(t);
  writeFileSync(join(cwd, '.designconfig.json'), '{"prefix":"alpha"}');
  for (const name of ['typography', 'spacing', 'shape']) {
    data[name] = JSON.parse(JSON.stringify(data[name]).replaceAll('ds.sys.', 'alpha.sys.'));
    write(name);
  }
  const state = JSON.parse(readFileSync('core/foundations/state/state.json'));
  state.state.hover['state-layer-opacity'] = 7;
  writeFileSync(join(cwd, 'foundations/state.json'), JSON.stringify(state));
  const attempt = spawnSync(process.execPath, ['core/scripts/copy-docs.js', 'docs/', 'button', 'unknown'], { cwd });
  assert.equal(attempt.status, 1);
  assert.ok(!existsSync(join(cwd, 'docs')));
  assert.ok(!existsSync(join(cwd, 'components')));
  copy(cwd, 'button');
  const { sys, comp } = build().alpha;
  assert.deepEqual(sys.state, state.state);
  assert.equal(comp.button.outlined.icon.color, '{alpha.comp.button.outlined.label-text.color}');
  checkHandoff(cwd);
});

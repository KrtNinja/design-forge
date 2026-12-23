import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { legacyBadge, product } from './product.js';

test('В прежнем формате состав компонента выбирает дизайнер. Статьи и токены защищены от записи', t => {
  const { cwd, build, result, run } = product(t);
  const badge = legacyBadge();
  const button = {
    outlined: { icon: { color: '{ds.sys.color.on-surface}' } },
    small: { 'trailing-space': '{ds.sys.measurement.space50}' }, loading: { opacity: 60 },
  };
  mkdirSync(join(cwd, 'components'));
  const source = join(cwd, 'components/button.json');
  writeFileSync(source, JSON.stringify({ button }));
  writeFileSync(join(cwd, 'components/badge.json'), JSON.stringify(badge));
  assert.deepEqual(build().ds.comp, { button, ...badge });
  const first = result();
  writeFileSync(source, JSON.stringify({ button: Object.fromEntries(Object.entries(button).reverse()) }));
  build();
  assert.equal(result(), first);
  const article = 'docs/components/button/README.md';
  mkdirSync(join(cwd, 'docs/components/button'), { recursive: true });
  writeFileSync(join(cwd, article), 'Правила кнопки');
  assert.equal(run('foundations', article).status, 1);
  assert.equal(readFileSync(join(cwd, article), 'utf8'), 'Правила кнопки');
  assert.equal(run('foundations', 'components/badge.json').status, 1);
  assert.deepEqual(JSON.parse(readFileSync(join(cwd, 'components/badge.json'))), badge);
});

test('Прежняя сборка работает с одной меткой без состояний, после удаления метки убирает comp', t => {
  const { cwd, build, run } = product(t);
  assert.equal(run('foundations', 'foundations/state.json').status, 1);
  assert.ok(!existsSync(join(cwd, 'foundations/state.json')));
  mkdirSync(join(cwd, 'components'));
  const badge = legacyBadge();
  writeFileSync(join(cwd, 'components/badge.json'), JSON.stringify(badge));
  const { comp, sys } = build().ds;
  assert.deepEqual(comp, badge);
  assert.equal(sys.state, undefined);
  rmSync(join(cwd, 'components/badge.json'));
  assert.equal(build().ds.comp, undefined);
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

test('Прежняя сборка сохраняет собственные состояния и ссылки с префиксом проекта', t => {
  const { cwd, data, write, build } = product(t);
  writeFileSync(join(cwd, '.designconfig.json'), '{"prefix":"alpha"}');
  for (const name of ['typography', 'spacing', 'shape']) {
    data[name] = JSON.parse(JSON.stringify(data[name]).replaceAll('ds.sys.', 'alpha.sys.'));
    write(name);
  }
  const state = JSON.parse(readFileSync('core/foundations/state/state.json'));
  state.state.hover['state-layer-opacity'] = 7;
  writeFileSync(join(cwd, 'foundations/state.json'), JSON.stringify(state));
  const chip = { background: '{alpha.sys.color.info}', hover: '{alpha.sys.state.hover.state-layer-opacity}' };
  mkdirSync(join(cwd, 'components'));
  writeFileSync(join(cwd, 'components/chip.json'), JSON.stringify({ chip }));
  const { sys, comp } = build().alpha;
  assert.deepEqual(sys.state, state.state);
  assert.deepEqual(comp.chip, chip);
});

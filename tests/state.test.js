import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { project } from './product.js';

test('Состояния проверяются отдельно и входят в сборку без компонента', t => {
  const { path, read, write: input, run } = project(t);
  input('foundations/spacing.json', { space100: 6 });
  const result = () => read('tokens.json');
  function build() {
    run('generate', '.');
    run('assemble', '.');
    return JSON.parse(result());
  }
  const state = {
    hover: { 'state-layer-opacity': 6.5 }, pressed: { 'state-layer-opacity': 14 },
    disabled: { 'state-layer-opacity': 41 }, 'focus-indicator': { thickness: 1.5, 'outer-offset': 0 },
  };
  const file = path('foundations/state.json');
  const write = data => writeFileSync(file, JSON.stringify({ state: data }));
  write(state);
  const actual = build().ds.sys.state;
  for (const [group, values] of Object.entries(state)) {
    assert.deepEqual(actual[group], { $type: group === 'focus-indicator' ? 'dimension' : 'opacity', ...values });
  }
  const saved = result();
  const check = () => spawnSync(process.execPath, ['core/scripts/check.js', file], { encoding: 'utf8' });
  assert.equal(check().status, 0);
  for (const [group, key, values] of [
    ...['hover', 'pressed', 'disabled'].map(group => [group, 'state-layer-opacity', [0, 100, -1, '12', null, undefined]]),
    ['focus-indicator', 'thickness', [0, -1, '2', undefined]],
    ['focus-indicator', 'outer-offset', [-1, null, undefined]],
    ['hover', 'unused', [1]],
  ]) {
    for (const value of values) {
      write({ ...state, [group]: { ...state[group], [key]: value } });
      const { status, stderr } = check();
      assert.equal(status, 1, stderr);
      assert.ok(stderr.includes(key), stderr);
    }
  }
  writeFileSync(file, '{"state":{}, "state":{}}');
  assert.match(check().stderr, /повторяется/);
  assert.equal(result(), saved);
  rmSync(file);
  assert.equal(build().ds.sys.state, undefined);
});

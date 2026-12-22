import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { product } from './product.js';

test('Состояния проверяются отдельно и входят в сборку без компонента', t => {
  const { build, run, path, result } = product(t);
  const state = {
    hover: { 'state-layer-opacity': 6.5 }, pressed: { 'state-layer-opacity': 14 },
    disabled: { 'state-layer-opacity': 41 }, 'focus-indicator': { thickness: 3, 'outer-offset': 0 },
  };
  const file = path('state');
  const write = data => writeFileSync(file, JSON.stringify({ state: data }));
  write(state);
  assert.deepEqual(build().ds.sys.state, state);
  const saved = result();
  const check = () => spawnSync(process.execPath, ['core/scripts/check.js', 'state', file], { encoding: 'utf8' });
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
  assert.match(run('foundations', 'tokens.json').stderr, /повторяется/);
  assert.equal(result(), saved);
  rmSync(file);
  assert.equal(build().ds.sys.state, undefined);
});

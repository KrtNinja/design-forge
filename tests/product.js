import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { customPalette, customScale } from './values.js';

// Проект без кнопки передаёт только выбранные статьи и их ссылки.
export function omitButton(root) {
  const index = join(root, 'docs/README.md');
  writeFileSync(index, readFileSync(index, 'utf8').replace(/^## Компоненты[^]*?(?=^## Основы)/m, ''));
  rmSync(join(root, 'docs/components/button'), { recursive: true });
}

export function product(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'product-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync('core', join(cwd, 'core'), { recursive: true });
  mkdirSync(join(cwd, 'foundations'));
  const data = {
    colors: { palette: customPalette() },
    typography: customScale(),
    spacing: { 'ds.sys.measurement.space100': 6.5 },
    shape: { 'ds.sys.shape.corner.small': 3, 'ds.sys.shape.corner.medium': 5.5, 'ds.sys.shape.corner.large': 12 },
    elevation: { shadowScale: 0.75, keyOpacity: 24, ambientOpacity: 12, scrimOpacity: 28 },
  };
  const path = topic => join(cwd, 'foundations', topic + '.json');
  const write = topic => writeFileSync(path(topic), JSON.stringify(data[topic]));
  for (const topic of Object.keys(data)) write(topic);

  const run = (...args) => spawnSync(process.execPath, ['core/scripts/build.js', ...args], { cwd, encoding: 'utf8' });
  const result = () => readFileSync(join(cwd, 'tokens.json'), 'utf8');
  function build() {
    const { status, stderr } = run('foundations/', 'tokens.json');
    assert.equal(status, 0, stderr);
    return JSON.parse(result());
  }
  return { cwd, data, path, write, run, result, build };
}

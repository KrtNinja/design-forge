import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { customPalette, customScale, iconTokens } from './values.js';

test('Код, данные и документация ядра не ссылаются на example/ и Storybook', () => {
  const violations = [];
  for (const entry of readdirSync('core', { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const file = join(entry.parentPath, entry.name);
    const source = entry.isSymbolicLink() ? readlinkSync(file) : readFileSync(file, 'utf8');
    for (const [index, line] of source.split(/\r?\n/).entries()) {
      if (/\bexample(?=[/\\"'`)>?#]|$)|\bstorybook\b/i.test(line)) {
        violations.push(`${file}:${index + 1} — ${line.trim()}`);
      }
    }
  }
  assert.equal(violations.length, 0, violations.join('\n'));
});

test('Для проверки JSON продукта достаточно одной папки core/', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'core-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync('core', join(cwd, 'core'), { recursive: true });
  writeFileSync(join(cwd, 'icons.json'), JSON.stringify(iconTokens));

  function check(topic, value, error) {
    writeFileSync(join(cwd, 'product.json'), JSON.stringify(value));
    const args = ['core/check.js', topic, 'product.json'];
    if (topic === 'typography') args.push('icons.json');
    const { status, stderr } = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
    assert.equal(status, error ? 1 : 0, stderr);
    if (error) assert.match(stderr, error);
  }

  const palette = customPalette();
  check('colors', { palette });
  palette.themes.dark.primary = palette.themes.dark['on-primary'];
  check('colors', { palette }, /dark · on-primary на primary/);
  check('icons', iconTokens);
  check('icons', { ...iconTokens, 'ds.sys.icon.standalone': -1 }, /standalone/);
  const scale = customScale();
  check('typography', scale);
  writeFileSync(join(cwd, 'icons.json'), JSON.stringify({ ...iconTokens, 'ds.sys.icon.compact': 21 }));
  check('typography', scale, /body-small.*compact.*21/);
  writeFileSync(join(cwd, 'icons.json'), JSON.stringify(iconTokens));
  delete scale['ds.sys.typescale.emphasized.label-large'];
  check('typography', scale, /emphasized.label-large/);
  check('spacing', { 'ds.sys.measurement.space100': 6.5 });
  check('spacing', { 'ds.sys.measurement.space100': 0 }, /space100/);
});

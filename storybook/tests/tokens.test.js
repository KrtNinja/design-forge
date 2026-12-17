import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

function temporaryDirectory(t) {
  const dir = mkdtempSync(join(tmpdir(), 'tokens-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const json = 'example-design/tokens.json';
for (const [saved, command, source] of [[json, 'core/build.js', 'example-design/'], ['web/tokens.css', 'web/build.js', json]]) {
  test(`${saved} побайтно совпадает с результатом сборки`, t => {
    const output = join(temporaryDirectory(t), 'result');
    execFileSync(process.execPath, [command, source, output]);
    assert.ok(existsSync(saved) && readFileSync(saved).equals(readFileSync(output)),
      `Файл ${saved} отсутствует или устарел. Выполните npm run build-tokens и добавьте результат в Git.`);
  });
}

test('Для сборки CSS достаточно web/build.js и готовых токенов продукта', t => {
  const dir = temporaryDirectory(t);
  copyFileSync('web/build.js', join(dir, 'build.js'));
  const input = join(dir, 'product.json');
  const output = join(dir, 'styles.css');
  for (const themes of [['dark'], ['light'], ['dark', 'light']]) {
    const tokens = JSON.parse(readFileSync(json));
    const sys = tokens.ds.sys;
    for (const role of Object.keys(sys.color)) {
      sys.color[role] = Object.fromEntries(themes.map(name => [name, sys.color[role][name]]));
    }
    sys.measurement.space150 = 9.75;
    sys.shape.corner.medium = 5.5;
    sys.shadow.level2[0].blur = 2.25;
    sys.shadow.level2[0].opacity = 19.5;
    sys.opacity.scrim = 28;
    writeFileSync(input, JSON.stringify(tokens));
    execFileSync(process.execPath, ['build.js', input, output], { cwd: dir });
    const css = readFileSync(output, 'utf8');
    assert.ok(css.includes(`:root, [data-scheme="${themes.includes('light') ? 'light' : 'dark'}"]`));
    for (const name of ['light', 'dark']) {
      const selector = `[data-scheme="${name}"] {`;
      assert.equal(css.includes(selector), themes.includes(name));
      if (!themes.includes(name)) continue;
      const block = css.split(selector)[1].split('}')[0];
      assert.ok(block.includes(`color-scheme: ${name};`));
      for (const [role, values] of Object.entries(sys.color)) {
        assert.ok(block.includes(`--ds-sys-color-${role}: ${values[name]};`), role);
      }
    }
    assert.ok(css.includes('--ds-sys-measurement-space150: 0.609375rem;'));
    assert.ok(css.includes('--ds-sys-shape-corner-medium: 0.34375rem;'));
    assert.ok(css.includes('--ds-sys-shape-corner-full: calc(infinity * 1px);'));
    assert.ok(css.includes('--ds-sys-elevation-level2: 3px;'));
    assert.ok(css.includes('--ds-sys-shadow-level0: none;'));
    assert.ok(css.includes('2.25px 0px color-mix(in srgb, var(--ds-sys-color-shadow) 19.5%, transparent)'));
    assert.ok(css.includes('--ds-sys-opacity-scrim: 28%;'));
    assert.doesNotMatch(css, /null|undefined|NaN/);
  }
});

test('Ошибка сборки CSS сохраняет исходные токены и предыдущие стили', t => {
  const dir = temporaryDirectory(t);
  const input = join(dir, 'tokens.json');
  const output = join(dir, 'tokens.css');
  writeFileSync(output, '/* прежние стили */');
  function reject(source, error, target = output) {
    writeFileSync(input, source);
    const result = spawnSync(process.execPath, ['web/build.js', input, target], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, error);
    assert.equal(readFileSync(input, 'utf8'), source);
    assert.equal(readFileSync(output, 'utf8'), '/* прежние стили */');
  }
  reject('{}', /ds\.sys/);
  reject(readFileSync(json, 'utf8'), /путь, отличный от исходного/, input);
  const tokens = JSON.parse(readFileSync(json));
  tokens.ds.sys.shadow.level2[0].blur = null;
  reject(JSON.stringify(tokens), /shadow\.level2\[0\]\.blur/);
  tokens.ds.sys.color.primary = { light: 'не цвет' };
  reject(JSON.stringify(tokens), /color\.primary/);
});

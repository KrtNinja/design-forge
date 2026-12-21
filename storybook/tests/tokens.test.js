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
for (const [saved, command, source] of [[json, 'core/scripts/build.js', 'example-design/foundations/'], ['web/tokens.css', 'web/build.js', json]]) {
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
    for (const [role, values] of Object.entries(sys.color)) {
      const fallback = values.light ?? values.dark;
      sys.color[role] = Object.fromEntries(themes.map(name => [name, values[name] ?? fallback]));
    }
    if (themes.length === 2) {
      sys.color.primary = { light: '#ABCDEF', dark: '#abcdef' };
      sys.color.shadow = { light: '#121212', dark: '#102030' };
    }
    sys.measurement.space150 = 9.75;
    sys.shape.corner.medium = 5.5;
    sys.shadow.level2 = [
      { offsetX: 0, offsetY: 1.125, blur: 2.25, spread: 0, opacity: 19.5 },
      { offsetX: 0, offsetY: 2.25, blur: 6.75, spread: 2.25, opacity: 12 },
    ];
    sys.opacity.scrim = 28;
    writeFileSync(input, JSON.stringify(tokens));
    execFileSync(process.execPath, ['build.js', input, output], { cwd: dir });
    const css = readFileSync(output, 'utf8');
    const root = css.split(':root {')[1].split('}')[0];
    const supported = themes.length === 2 ? 'light dark' : themes[0];
    assert.ok(root.includes(`color-scheme: ${supported};`));
    const variables = [...css.matchAll(/^  (--ds-sys-[\w-]+):/gm)].map(match => match[1]);
    assert.equal(new Set(variables).size, variables.length, 'Каждый токен объявлен один раз');
    if (themes.length === 2) {
      for (const name of themes) assert.ok(css.includes(`[data-scheme="${name}"] { color-scheme: ${name}; }`));
      assert.ok(root.includes('--ds-sys-color-primary: #ABCDEF;'));
      assert.ok(root.includes('--ds-sys-color-shadow: light-dark(#121212, #102030);'));
    } else {
      assert.doesNotMatch(css, /light-dark\(|data-scheme=/);
    }
    for (const [role, { light, dark }] of Object.entries(sys.color)) {
      const expected = light && dark && light.toUpperCase() !== dark.toUpperCase()
        ? `light-dark(${light}, ${dark})` : light ?? dark;
      assert.ok(root.includes(`--ds-sys-color-${role}: ${expected};`), role);
    }
    assert.ok(css.includes('--ds-sys-measurement-space150: 9.75px;'));
    assert.ok(css.includes('--ds-sys-shape-corner-medium: 5.5px;'));
    assert.ok(css.includes('--ds-sys-shape-corner-full: calc(infinity * 1px);'));
    assert.ok(css.includes('--ds-sys-elevation-level2: 3px;'));
    assert.ok(css.includes('--ds-sys-shadow-level0: none;'));
    assert.ok(css.includes('--ds-sys-shadow-level2: 0px 1.125px 2.25px 0px color-mix(in srgb, var(--ds-sys-color-shadow) 19.5%, transparent),\n' +
      '    0px 2.25px 6.75px 2.25px color-mix(in srgb, var(--ds-sys-color-shadow) 12%, transparent);'));
    assert.ok(css.includes('--ds-sys-opacity-scrim: 28%;'));
    assert.doesNotMatch(css, /null|undefined|NaN/);

    for (const prefix of ['alpha', 'a-2']) {
      writeFileSync(input, JSON.stringify({ [prefix]: { sys } }));
      execFileSync(process.execPath, ['build.js', input, output], { cwd: dir });
      const changed = readFileSync(output, 'utf8');
      assert.equal(changed, css.replaceAll('--ds-sys-', `--${prefix}-sys-`));
      assert.ok(changed.includes(`var(--${prefix}-sys-color-shadow)`));
    }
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
  reject('{}', /префикс/);
  reject('{"alpha":{}}', /alpha\.sys/);
  reject(readFileSync(json, 'utf8'), /путь, отличный от исходного/, input);
  const tokens = JSON.parse(readFileSync(json));
  reject(JSON.stringify({ ...tokens, alpha: tokens.ds }), /префикс/);
  for (const bad of ['', 'Alpha', '1a', 'a.b', 'a--b', 'a-', 'a b', 'а']) {
    reject(JSON.stringify({ [bad]: tokens.ds }), /префикс/);
  }
  tokens.ds.sys.shadow.level2[0].blur = null;
  reject(JSON.stringify(tokens), /shadow\.level2\[0\]\.blur/);
  tokens.ds.sys.color.primary = { light: 'не цвет' };
  reject(JSON.stringify(tokens), /color\.primary/);
});

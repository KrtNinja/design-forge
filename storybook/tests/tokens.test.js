import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, renameSync, copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { legacyBadge } from '../../tests/product.js';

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
      writeFileSync(input, JSON.stringify({ [prefix]: tokens.ds }).replaceAll('{ds.', '{' + prefix + '.'));
      execFileSync(process.execPath, ['build.js', input, output], { cwd: dir });
      const changed = readFileSync(output, 'utf8');
      assert.equal(changed, css.replaceAll('--ds-', `--${prefix}-`));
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
  for (const [ref, reason] of [
    ['{ds.sys.color.missing}', /missing/],
    ['{ds.sys.color.primary.light}', /без темы/],
    ['{ds.comp.button.outlined.icon.color}', /цикл/],
    ['{ds.comp.button.outlined}', /ссылку/],
    ['{other.sys.color.primary}', /ссылку/],
  ]) {
    const broken = structuredClone(tokens);
    broken.ds.comp.button.outlined['label-text'].color = ref;
    reject(JSON.stringify(broken), reason);
  }
  tokens.ds.sys.shadow.level2[0].blur = null;
  reject(JSON.stringify(tokens), /shadow\.level2\[0\]\.blur/);
  tokens.ds.sys.color.primary = { light: 'не цвет' };
  reject(JSON.stringify(tokens), /color\.primary/);
});

test('Кнопка сохраняет связи с основами и с подписью для всех оформлений', () => {
  const { ds: { sys, comp } } = JSON.parse(readFileSync(json));
  const source = JSON.parse(readFileSync('example-design/components/button.json'));
  assert.deepEqual(comp.button, source.button);
  assert.deepEqual(comp.button.motion.shape, { 'duration-ms': 100, easing: 'ease-out' });
  for (const [size, height] of [['xsmall', 32], ['small', 40], ['medium', 56]]) {
    const group = comp.button[size];
    const label = size === 'medium' ? 'title-medium' : 'label-large';
    assert.equal(group.container['min-height'], height);
    assert.equal(group['label-text'], `{ds.sys.typescale.${label}}`);
    assert.equal(group.icon.size, `{ds.sys.typescale.${label}.line-height}`);
  }
  assert.deepEqual(sys.state, JSON.parse(readFileSync('core/foundations/state/state.json')).state);
  assert.deepEqual(sys.state, JSON.parse(readFileSync('example-design/foundations/state.json')).state);
  for (const variant of ['filled', 'tonal', 'elevated', 'outlined', 'text']) {
    const style = comp.button[variant];
    assert.equal(style.icon.color, `{ds.comp.button.${variant}.label-text.color}`);
    assert.equal(style.disabled.icon.opacity, `{ds.comp.button.${variant}.disabled.label-text.opacity}`);
    assert.equal(style.hovered['state-layer'].opacity, '{ds.sys.state.hover.state-layer-opacity}');
    assert.equal(style.pressed['state-layer'].opacity, '{ds.sys.state.pressed.state-layer-opacity}');
    for (const [role, override] of Object.entries(style.role)) {
      const container = variant === 'filled' ? '' : '-container';
      assert.equal(override['label-text'].color, `{ds.sys.color.on-${role}${container}}`);
      if (['filled', 'tonal'].includes(variant)) assert.equal(override.container.color, `{ds.sys.color.${role}${container}}`);
      else assert.deepEqual(Object.keys(override), ['label-text']);
    }
  }
  const css = readFileSync('web/tokens.css', 'utf8');
  assert.ok(css.includes('--ds-comp-button-outlined-icon-color: var(--ds-comp-button-outlined-label-text-color);'));
  assert.ok(css.includes('--ds-comp-button-small-icon-size: var(--ds-sys-typescale-label-large-line-height-length);'));
});

test('Ошибки ссылок, имён и формата останавливают сборку до замены эталона. Ссылки учитывают префикс', t => {
  const root = temporaryDirectory(t);
  const file = join(root, 'components/button.json');
  const dir = join(root, 'foundations');
  cpSync('example-design/foundations', dir, { recursive: true });
  cpSync('example-design/components', join(root, 'components'), { recursive: true });
  const result = join(root, 'tokens.json');
  const source = readFileSync(file, 'utf8');
  const run = (target = result) => spawnSync(process.execPath, ['core/scripts/build.js', dir, target], { encoding: 'utf8' });
  writeFileSync(result, 'эталон');
  for (const [change, path] of [
    [b => b.filled.icon.color = 'ds.comp.button.filled.label-text.color', 'filled.icon.color'],
    [b => b.filled.container.color = 'ds.sys.color.primary', 'filled.container.color'],
    [b => b.filled.container.color = '{{ds.sys.color.primary}}', 'filled.container.color'],
    [b => b.text.container.color = '{transparent}', 'text.container.color'],
    [b => b.small.icon.size = '{ds.sys.typescale.label-large}.line-height', 'icon.size'],
    [b => b.elevated.container.color = '{ds.sys.color.missing}', 'missing'],
    [b => b.filled.icon.color = '{ds.comp.button.filled.icon.color}', 'filled.icon.color'],
    [b => b.text['label-text'].color = '{ds.comp.button.text.icon.color}', 'text.label-text.color'],
    [b => b.motion.shape.easing = 'ease; color:red', 'easing'],
    [b => b.text.role.info['label-text'].color = '{ds.comp.button.text.label-text.color}', 'role.info'],
  ]) {
    const data = JSON.parse(source);
    change(data.button);
    writeFileSync(file, JSON.stringify(data));
    const { status, stderr } = run();
    assert.equal(status, 1, path);
    assert.ok(stderr.includes(path), stderr);
    assert.equal(readFileSync(result, 'utf8'), 'эталон');
  }
  writeFileSync(file, source.replace('"button":', '"button":{}, "button":'));
  assert.match(run().stderr, /повторяется/);
  writeFileSync(file, source);
  assert.equal(run(file).status, 1);
  assert.equal(readFileSync(file, 'utf8'), source);
  const state = join(dir, 'state.json');
  renameSync(state, state + '.old');
  assert.match(run().stderr, /state.json/);
  renameSync(state + '.old', state);
  for (const topic of ['spacing', 'typography', 'shape']) {
    const path = join(dir, topic + '.json');
    writeFileSync(path, readFileSync(path, 'utf8').replaceAll('ds.sys.', 'a-2.sys.'));
  }
  writeFileSync(join(root, '.designconfig.json'), '{"prefix":"a-2"}');
  assert.equal(run().status, 1);
  writeFileSync(file, source.replaceAll('ds.', 'a-2.'));
  const { status, stderr } = run();
  assert.equal(status, 0, stderr);
  const tokens = JSON.parse(readFileSync(result));
  assert.equal(tokens['a-2'].comp.button.outlined.icon.color, '{a-2.comp.button.outlined.label-text.color}');
});

test('Новый компонент попадает в CSS отдельно и рядом с изменённой кнопкой', t => {
  const root = temporaryDirectory(t);
  const input = join(root, 'tokens.json');
  const output = join(root, 'tokens.css');
  const dir = join(root, 'foundations');
  cpSync('example-design/foundations', dir, { recursive: true });
  const components = join(root, 'components');
  cpSync('example-design/components', components, { recursive: true });
  const button = join(components, 'button.json');
  const { small, outlined } = JSON.parse(readFileSync(button)).button;
  writeFileSync(button, JSON.stringify({ button: { small, outlined } }));
  const badge = legacyBadge();
  badge.badge.icon = { size: '{ds.sys.typescale.label-medium.line-height}' };
  badge.badge.base = {
    label: '{ds.comp.badge.label-text.style}', ink: '{ds.sys.color.primary}',
    icon: '{ds.comp.badge.base.ink}', role: { active: { ink: '{ds.sys.color.secondary}' } },
  };
  writeFileSync(join(components, 'badge.json'), JSON.stringify(badge));
  for (const withButton of [true, false]) {
    if (!withButton) {
      rmSync(button);
      rmSync(join(dir, 'state.json'));
    }
    execFileSync(process.execPath, ['core/scripts/build.js', dir, input]);
    const { comp } = JSON.parse(readFileSync(input)).ds;
    assert.deepEqual(comp, withButton ? { ...badge, button: { small, outlined } } : badge);
    execFileSync(process.execPath, ['web/build.js', input, output]);
    const css = readFileSync(output, 'utf8');
    assert.equal(css.includes('--ds-comp-button-outlined-container-color:'), withButton);
    assert.ok(!css.includes('--ds-comp-button-filled-'));
    assert.ok(css.includes('--ds-comp-badge-container-color: var(--ds-sys-color-info-container);'));
    assert.ok(css.includes('--ds-comp-badge-base-label-size: var(--ds-comp-badge-label-text-style-size);'));
    assert.ok(css.includes('--ds-comp-badge-icon-size: var(--ds-sys-typescale-label-medium-line-height-length);'));
    assert.ok(css.includes('[data-comp-badge="base" i][data-tone="active"]'));
    assert.ok(css.includes('--ds-comp-badge-base-ink: var(--ds-comp-badge-base-role-active-ink);'));
    for (const [, ref] of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(css.includes(ref + ':'), ref);
  }
  const tokens = JSON.parse(readFileSync(input));
  for (const name of ['tone', 'scheme']) {
    tokens.ds.comp[name] = { quiet: { ink: '#0000FF', role: { risk: { ink: '#FF0000' } } } };
  }
  tokens.ds.comp.chip = { shared: '{ds.comp.badge.base.ink}' };
  tokens.ds.comp.badge.base.via = '{ds.comp.chip.shared}';
  writeFileSync(input, JSON.stringify(tokens));
  execFileSync(process.execPath, ['web/build.js', input, output]);
  const original = readFileSync(output);
  assert.match(original.toString(), /\[data-comp-chip\], \[data-comp-badge\] \{[^}]*--ds-comp-chip-shared: var\(--ds-comp-badge-base-ink\)/);
  for (const name of ['tone', 'scheme']) {
    assert.ok(original.toString().includes(`[data-comp-${name}="quiet" i][data-tone="risk"]`));
  }
  tokens.ds.comp.badge['base-ink'] = 'transparent';
  writeFileSync(input, JSON.stringify(tokens));
  const result = spawnSync(process.execPath, ['web/build.js', input, output]);
  assert.equal(result.status, 1);
  assert.match(result.stderr.toString(), /совпали имена/);
  assert.deepEqual(readFileSync(output), original);
});

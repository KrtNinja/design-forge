import assert from 'node:assert/strict';
import test from 'node:test';
import scheme from '../docs/color-pairs.json' with { type: 'json' };
import { contrast, formatContrast as format, isOpaqueHex } from '../examples/color-contrast.js';
import { primaryTextRoles, colorThemes } from '../examples/color-palette.js';

const aaContrast = scheme.contrast;
const formatContrast = ratio => format(ratio, aaContrast);

test('WCAG 2.2 AA — пороги контраста текста и значимых деталей', () => {
  assert.deepEqual(aaContrast, { text: 4.5, largeText: 3, nonText: 3 });
});

test('Округление до двух знаков не скрывает контраст ниже порогов AA', () => {
  assert.equal(formatContrast(contrast('#168760', '#FFFFFF')), 'менее 4,5:1');
  assert.equal(formatContrast(contrast('#05AB60', '#FFFFFF')), 'менее 3:1');
  assert.equal(formatContrast(4.5), '4,5:1');
  assert.equal(formatContrast(3), '3:1');
  assert.equal(formatContrast(contrast('#0073E6', '#FFFFFF')), '4,57:1');
});

test('Контраст чёрного и белого равен 21:1', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
});

test('Оба цвета для расчёта контраста должны иметь формат #RRGGBB', () => {
  for (const invalid of ['#26262600', '#26262680', '#FFF', '#12345Z', '262626']) {
    assert.throws(() => contrast(invalid, '#FFFFFF'), /#RRGGBB/);
    assert.throws(() => contrast('#FFFFFF', invalid), /#RRGGBB/);
  }
});

test('Палитра содержит описание и полные темы без общих значений', () => {
  assert.deepEqual(Object.keys(scheme.palette).sort(), ['description', 'themes']);
  assert.ok(scheme.palette.description.trim());
  assert.ok(!Object.hasOwn(scheme, 'common'));
  for (const [name, colors] of Object.entries(scheme.palette.themes)) {
    assert.ok(['light', 'dark'].includes(name));
    for (const [role, value] of Object.entries(colors)) {
      assert.ok(isOpaqueHex(value), `${name}.${role} — ожидается #RRGGBB, получено ${value}`);
    }
  }
  for (const pair of Object.values(scheme.groups).flat()) {
    for (const key of [pair.role, pair.foreground, pair.background]) assert.ok(scheme.roleNames[key], key);
  }
});

test('У основного действия и каждого состояния своя роль для надписи на заливке', () => {
  const { accents, states } = scheme.groups;
  const primary = accents.find(pair => pair.role === 'primary');
  for (const { role, foreground, background } of [primary, ...states]) {
    assert.equal(background, role);
    assert.equal(foreground, `on-${background}`);
  }
});

test('Отсутствующую роль нельзя взять из другой темы или заменить названием оттенка', () => {
  const copy = structuredClone(scheme);
  const [name, colors] = Object.entries(copy.palette.themes)[0];
  const check = () => assert.throws(() => colorThemes(copy), err =>
    err.message.includes(`palette.themes.${name}.primary`));
  delete colors.primary;
  check();
  colors.primary = 'green';
  check();
});

test('Для одной темы достаточно её значений', () => {
  for (const [name, colors] of Object.entries(scheme.palette.themes)) {
    const single = { ...scheme, palette: { ...scheme.palette, themes: { [name]: colors } } };
    assert.deepEqual(colorThemes(single).map(theme => theme.name), [name]);
  }
});

test('Без темы палитра неполна', () => {
  assert.throws(() => colorThemes({ ...scheme, palette: { themes: {} } }), /хотя бы одна тема/);
});

test('К светлой и тёмной надписям пример подбирает разные варианты для сравнения', () => {
  const neutrals = { 'surface-container': '#FFFFFF', surface: '#F2F3F6', 'on-surface': '#262626' };
  assert.deepEqual(primaryTextRoles({ ...neutrals, 'on-primary': '#FFFFFF' }), ['on-surface', 'on-primary']);
  assert.deepEqual(primaryTextRoles({ ...neutrals, 'on-primary': '#131618' }), ['surface-container', 'on-primary']);
});

for (const { name, colors } of colorThemes(scheme)) {
  test(`В таблице схем есть значение каждой роли для темы ${name}`, () => {
    const roles = Object.keys(colors).sort();
    assert.deepEqual(Object.keys(scheme.roleNames).sort(), roles);
  });

  test(`Контраст цветовых пар в теме ${name}`, () => {
    function check(foreground, background) {
      const ratio = contrast(colors[foreground], colors[background]);
      const minimum = ['outline', 'focus'].includes(foreground) ? aaContrast.nonText : aaContrast.text;
      assert.ok(ratio >= minimum, `${foreground} / ${background}: ${ratio} < ${minimum}`);
    }

    for (const { foreground, background } of Object.values(scheme.groups).flat()) {
      if (foreground !== 'outline-variant') check(foreground, background);
    }
    for (const foreground of ['on-surface', 'link', 'outline', 'focus']) check(foreground, 'surface');
    check('on-surface-variant', 'surface-container');
  });
}

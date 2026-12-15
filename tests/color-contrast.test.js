import assert from 'node:assert/strict';
import test from 'node:test';
import palette from '../docs/color-pairs.json' with { type: 'json' };
import { contrast, formatContrast as format, isOpaqueHex } from '../examples/color-contrast.js';
import { actionInks, colorThemes } from '../examples/color-palette.js';

const aaContrast = palette.contrast;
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

test('Все роли ссылаются на именованные цвета палитры', () => {
  for (const [key, value] of Object.entries(palette.palette)) {
    assert.ok(isOpaqueHex(value), `${key} — ожидается #RRGGBB, получено ${value}`);
  }
  for (const roles of [palette.common, ...Object.values(palette.themes)]) {
    for (const key of Object.values(roles)) assert.ok(Object.hasOwn(palette.palette, key), key);
  }
  for (const { role } of Object.values(palette.groups).flat()) assert.ok(palette.roleNames[role], role);
});

test('Для отсутствующего цвета названы роль и тема', () => {
  const scheme = { ...palette, common: { ...palette.common, action: 'missing' } };
  assert.throws(() => colorThemes(scheme), /light.action.*missing/);
});

test('Палитра с одной темой содержит только эту тему', () => {
  for (const name of ['light', 'dark']) {
    const themes = colorThemes({ common: {}, themes: { [name]: {} } });
    assert.deepEqual(themes.map(theme => theme.name), [name]);
  }
});

test('Цвета действия из темы имеют приоритет над общими', () => {
  const colors = { a: '#00AA00', b: '#FFFFFF', c: '#000000' };
  const common = { action: 'a', 'on-action': 'c' };
  const themes = colorThemes({ palette: colors, common, themes: { light: { action: 'b' }, dark: {} } });
  assert.deepEqual(themes.map(theme => theme.colors), [
    { action: colors.b, 'on-action': colors.c },
    { action: colors.a, 'on-action': colors.c },
  ]);
});

test('К светлой и тёмной надписям пример подбирает разные варианты для сравнения', () => {
  const neutrals = { surface: '#FFFFFF', page: '#F2F3F6', text: '#262626' };
  assert.deepEqual(actionInks({ ...neutrals, 'on-action': '#FFFFFF' }), ['#262626', '#FFFFFF']);
  assert.deepEqual(actionInks({ ...neutrals, 'on-action': '#131618' }), ['#FFFFFF', '#131618']);
});

for (const { name, colors } of colorThemes(palette)) {
  test(`В таблице схем есть значение каждой роли для темы ${name}`, () => {
    const roles = Object.keys(colors).sort();
    assert.deepEqual(Object.keys(palette.roleNames).sort(), roles);
  });

  test(`Контраст цветовых пар в теме ${name}`, () => {
    function check(foreground, background) {
      const ratio = contrast(colors[foreground], colors[background]);
      const minimum = ['outline', 'focus'].includes(foreground) ? aaContrast.nonText : aaContrast.text;
      assert.ok(ratio >= minimum, `${foreground} / ${background}: ${ratio} < ${minimum}`);
    }

    for (const { foreground, background } of Object.values(palette.groups).flat()) {
      if (foreground !== 'divider') check(foreground, background);
    }
    for (const foreground of ['text', 'link', 'outline', 'focus']) check(foreground, 'page');
    check('secondary', 'surface');
  });
}

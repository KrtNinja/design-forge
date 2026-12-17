import assert from 'node:assert/strict';
import test from 'node:test';
import colorsFile from '../example/design/colors.json' with { type: 'json' };
import roles from '../core/colors/color-roles.json' with { type: 'json' };
import rules from '../core/colors/colors.rules.json' with { type: 'json' };
import { contrast, contrastIssues, formatContrast as format } from '../core/colors/color-contrast.js';
import { nearestFill } from '../core/colors/color-match.js';
import { colorScheme, colorThemes, themeDifferences } from '../core/colors/color-palette.js';
import { primaryTextRoles } from '../example/storybook/color-palette.js';

const scheme = colorScheme(colorsFile.palette, roles, rules);
const aaContrast = rules.contrast;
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

test('Подбор сохраняет заливку при достаточном контрасте, включая точное равенство порогу', () => {
  const fill = '#148F2B';
  const original = { fill, distance: 0 };
  assert.deepEqual(nearestFill(fill, '#FFFFFF', aaContrast.largeText), original);
  assert.deepEqual(nearestFill(fill, '#FFFFFF', contrast(fill, '#FFFFFF')), original);
  assert.deepEqual(nearestFill(fill, '#000000', aaContrast.text), original);
});

test('Ближайшая к фирменному цвету заливка по ΔEOK проходит проверку без округления', () => {
  const white = '#FFFFFF';
  const result = nearestFill('#148F2B', white, aaContrast.text);
  assert.equal(result.fill, '#038A25');
  assert.ok(Math.abs(result.distance - 0.01648934248) < 1e-8);
  const ratio = contrast(white, result.fill);
  assert.ok(ratio >= aaContrast.text);
  assert.equal(format(ratio, aaContrast, 4), '4,5007:1');
});

test('Подбор учитывает нехватку контраста, даже когда округление даёт значение порога', () => {
  const { fill } = nearestFill('#168760', '#FFFFFF', aaContrast.text);
  assert.equal(fill, '#158760');
  assert.ok(contrast(fill, '#FFFFFF') >= aaContrast.text);
});

test('Подбор осветляет фон под тёмный текст и не предлагает цвет при недостижимом пороге', () => {
  const { fill } = nearestFill('#123456', '#000000', aaContrast.text);
  assert.equal(fill, '#357C9A');
  assert.ok(contrast(fill, '#000000') >= aaContrast.text);
  assert.equal(nearestFill('#123456', '#777777', 7), null);
});

test('Оба цвета для расчёта контраста должны иметь формат #RRGGBB', () => {
  for (const invalid of ['#26262600', '#26262680', '#FFF', '#12345Z', '262626']) {
    assert.throws(() => contrast(invalid, '#FFFFFF'), /#RRGGBB/);
    assert.throws(() => contrast('#FFFFFF', invalid), /#RRGGBB/);
  }
});

test('В файле палитры только описание и значения тем', () => {
  assert.deepEqual(Object.keys(colorsFile), ['palette']);
  assert.deepEqual(Object.keys(scheme.palette).sort(), ['description', 'themes']);
  assert.ok(scheme.palette.description.trim());
});

test('Список ролей Material 3 отделён от дополнений и значений палитры', () => {
  const { text, focus, states, ...material } = roles;
  const entries = Object.values(material).flatMap(group => Object.entries(group));
  assert.equal(entries.length, 45);
  const extra = [text, focus, states].flatMap(group => Object.entries(group));
  assert.equal(extra.length, 9);
  const all = [...entries, ...extra];
  assert.equal(new Set(all.map(([id]) => id)).size, all.length);
  for (const [id, label] of all) assert.ok(label.trim(), id);
});

test('Для каждой пары известны роли, фоны и порог контраста', () => {
  const active = new Set(rules.unpaired);
  for (const [role, pair] of Object.entries(rules.pairs)) {
    assert.ok(scheme.roleNames[role], role);
    assert.ok(pair.backgrounds.length > 0, role);
    assert.ok(Object.hasOwn(aaContrast, pair.contrast) || (role === 'outline-variant' && pair.contrast === null), role);
    active.add(pair.foreground);
    for (const background of pair.backgrounds) active.add(background);
  }
  assert.deepEqual(active, new Set(Object.keys(Object.values(colorsFile.palette.themes)[0])));
});

test('Цвета тени и затемнения обязательны в каждой теме и проверяются без пары', () => {
  assert.deepEqual(new Set(rules.unpaired), new Set(Object.keys(roles.effects)));
  for (const role of rules.unpaired) {
    for (const pair of Object.values(rules.pairs)) {
      assert.notEqual(pair.foreground, role);
      assert.ok(!pair.backgrounds.includes(role));
    }
    for (const name of Object.keys(scheme.palette.themes)) {
      const copy = structuredClone(scheme);
      const colors = copy.palette.themes[name];
      const check = () => assert.throws(() => colorThemes(copy), err => err.message.includes(`palette.themes.${name}.${role}`));
      delete colors[role];
      check();
      colors[role] = '#00000080';
      check();
    }
  }
});

test('У каждой акцентной заливки и каждого состояния своя роль для надписи', () => {
  const fills = ['primary', 'secondary', 'tertiary', 'error'].flatMap(role => [role, `${role}-container`]);
  for (const role of [...fills, 'success', 'warning', 'info']) {
    assert.equal(rules.pairs[role].foreground, `on-${role}`);
    assert.deepEqual(rules.pairs[role].backgrounds, [role]);
    assert.equal(rules.pairs[role].contrast, 'text');
  }
});

test('Для каждого фиксированного акцента проверяем два цвета текста на обеих заливках', () => {
  const expected = new Set();
  for (const accent of ['primary', 'secondary', 'tertiary']) {
    const backgrounds = [`${accent}-fixed`, `${accent}-fixed-dim`];
    for (const role of backgrounds) expected.add(role);
    for (const foreground of [`on-${accent}-fixed`, `on-${accent}-fixed-variant`]) {
      expected.add(foreground);
      assert.deepEqual(rules.pairs[foreground], { foreground, backgrounds, contrast: 'text' });
    }
  }
  assert.deepEqual(new Set(Object.keys(roles.fixed)), expected);
});

test('У фиксированных ролей одинаковые цвета во всех темах', () => {
  assert.ok(rules.sameAcrossThemes.includes('fixed'));
  const themes = colorThemes(scheme);
  assert.deepEqual(themeDifferences(themes, scheme), []);
  const { colors } = themes[0];
  const other = { name: 'other', colors: { ...colors } };
  const compare = () => themeDifferences([themes[0], other], scheme);
  other.colors.primary = '#ABCDEF';
  for (const role of Object.keys(roles.fixed)) {
    other.colors[role] = colors[role].toLowerCase();
    assert.deepEqual(compare(), []);
    other.colors[role] = colors[role].toUpperCase() === '#ABCDEF' ? '#123456' : '#ABCDEF';
    assert.deepEqual(compare(), [role]);
    other.colors[role] = colors[role];
  }
});

test('На каждой поверхности проверяем основной текст и пояснение, на обычной панели ещё и подпись', () => {
  const backgrounds = Object.keys(roles.surface).filter(role => role.startsWith('surface'));
  const variant = rules.pairs['on-surface-variant'];
  assert.equal(variant.foreground, 'on-surface-variant');
  assert.equal(variant.contrast, 'text');
  assert.deepEqual(new Set(variant.backgrounds), new Set(backgrounds));
  for (const role of backgrounds) {
    assert.deepEqual(rules.pairs[role], { foreground: 'on-surface', backgrounds: [role], contrast: 'text' });
  }
  assert.deepEqual(rules.pairs.caption, { foreground: 'caption', backgrounds: ['surface-container'], contrast: 'text' });
});

test('На инверсном фоне отдельно проверяем контраст текста и действия', () => {
  for (const foreground of ['inverse-on-surface', 'inverse-primary']) {
    assert.deepEqual(rules.pairs[foreground], { foreground, backgrounds: ['inverse-surface'], contrast: 'text' });
  }
});

test('Неизвестные темы и роли не проходят проверку', () => {
  const copy = structuredClone(scheme);
  const [name, colors] = Object.entries(copy.palette.themes)[0];
  colors.other = colors.primary;
  assert.throws(() => colorThemes(copy), err => err.message.includes(`palette.themes.${name}.other`));
  copy.palette.themes = { unknown: colors };
  assert.throws(() => colorThemes(copy), /palette.themes.unknown/);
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
    const themes = colorThemes(single);
    assert.deepEqual(themes.map(theme => theme.name), [name]);
    assert.deepEqual(themeDifferences(themes, single), []);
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

test('Проверка находит все нарушения, в том числе на втором фоне, и сохраняет цвета', () => {
  const theme = {
    name: 'light',
    colors: { ...colorThemes(scheme)[0].colors, primary: '#6750A4', 'on-primary': '#131618',
      link: '#737373', surface: '#F2F3F6', 'surface-container': '#FFFFFF' },
  };
  const before = structuredClone(theme);
  const issues = contrastIssues(theme, rules);
  assert.ok(issues.some(issue => issue.includes('light · on-primary на primary — 2,82:1, минимум 4,5:1')));
  assert.ok(issues.some(issue => issue.includes('link на surface — 4,27:1')));
  assert.ok(!issues.some(issue => issue.includes('link на surface-container')));
  assert.deepEqual(theme, before);
});

test('Контраст всех обязательных сочетаний во всех темах', () => {
  const issues = colorThemes(scheme).flatMap(theme => contrastIssues(theme, rules));
  assert.equal(issues.length, 0, issues.join('\n'));
});

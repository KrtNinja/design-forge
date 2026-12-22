import assert from 'node:assert/strict';
import test from 'node:test';
import roles from '../core/foundations/colors/rules/color-roles.json' with { type: 'json' };
import rules from '../core/foundations/colors/rules/colors.rules.json' with { type: 'json' };
import { contrast, contrastIssues, formatContrast as format } from '../core/foundations/colors/scripts/color-contrast.js';
import { nearestFill } from '../core/foundations/colors/scripts/color-match.js';
import { colorScheme, colorThemes, themeDifferences } from '../core/foundations/colors/scripts/color-palette.js';

import { customPalette } from './values.js';

const scheme = colorScheme(customPalette(), roles, rules);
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

test('Список ролей Material 3 отделён от дополнений и значений палитры', () => {
  const { text, focus, states, ...material } = roles;
  const entries = Object.values(material).flatMap(group => Object.entries(group));
  assert.equal(entries.length, 45);
  const extra = [text, focus, states].flatMap(group => Object.entries(group));
  assert.equal(extra.length, 15);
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
  assert.deepEqual(active, new Set(Object.keys(scheme.roleNames)));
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
  const fills = ['primary', 'secondary', 'tertiary', 'error', 'success', 'warning', 'info'].flatMap(role => [role, `${role}-container`]);
  for (const role of fills) {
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

// Эталон не читает ни правила, ни справочник. Сравнение списков сохраняет дубликаты.
function expectedPairs() {
  const pairs = [];
  const add = (foreground, background, kind = 'text') => pairs.push([foreground, background, kind]);
  for (const background of ['surface', 'surface-dim', 'surface-bright', 'surface-container-lowest',
    'surface-container-low', 'surface-container', 'surface-container-high', 'surface-container-highest']) {
    for (const role of ['on-surface', 'on-surface-variant', 'link', 'caption']) add(role, background);
    for (const role of ['outline', 'focus']) add(role, background, 'nonText');
  }
  for (const role of ['primary', 'primary-container', 'secondary', 'secondary-container', 'tertiary',
    'tertiary-container', 'success', 'success-container', 'warning', 'warning-container', 'info',
    'info-container', 'error', 'error-container']) add(`on-${role}`, role);
  for (const fixed of ['primary-fixed', 'secondary-fixed', 'tertiary-fixed']) {
    for (const background of [fixed, `${fixed}-dim`]) {
      add(`on-${fixed}`, background);
      add(`on-${fixed}-variant`, background);
    }
  }
  add('inverse-on-surface', 'inverse-surface');
  add('inverse-primary', 'inverse-surface');
  return pairs;
}

test('В каждой теме ровно 76 обязательные пары с заданными порогами', () => {
  const expected = expectedPairs();
  assert.equal(expected.length, 76);
  const pairs = Object.values(rules.pairs).flatMap(({ foreground, backgrounds, contrast }) =>
    backgrounds.map(background => [foreground, background, contrast]));
  assert.deepEqual(pairs.filter(pair => pair[2] !== null).sort(), expected.sort());
  assert.deepEqual(pairs.filter(pair => pair[2] === null), [['outline-variant', 'surface-container', null]]);
});

test('Каждое из 76 нарушений обнаруживается отдельно, включая второй фон фиксированных акцентов', () => {
  for (const [foreground, background, kind] of expectedPairs()) {
    // Только на выбранном фоне контраст не дотягивает до порога. На белом он достаточен.
    const text = kind === 'text';
    const colors = { ...customPalette().themes.light, [background]: '#F0F0F0', [foreground]: text ? '#767676' : '#949494' };
    const issue = text ? '3,99:1, минимум 4,5:1' : '2,66:1, минимум 3:1';
    assert.deepEqual(contrastIssues({ name: 'light', colors }, rules), [`light · ${foreground} на ${background} — ${issue}`]);
  }
});

test('Контраст сравнивается до округления, равенство порогу допустимо', () => {
  for (const [role, below, above, minimum] of [
    ['link', '#168760', '#038A25', '4,5:1'],
    ['focus', '#05AB60', '#05AB5F', '3:1'],
  ]) {
    const colors = { ...customPalette().themes.light, [role]: below };
    const theme = { name: 'light', colors };
    const issues = contrastIssues(theme, rules);
    assert.equal(issues.length, 8);
    assert.ok(issues.includes(`light · ${role} на surface — менее ${minimum}, минимум ${minimum}`));
    const kind = rules.pairs[role].contrast;
    const exact = { ...rules.contrast, [kind]: contrast(below, colors.surface) };
    assert.deepEqual(contrastIssues(theme, { ...rules, contrast: exact }), []);
    colors[role] = above;
    assert.deepEqual(contrastIssues(theme, rules), []);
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

test('В каждой теме обязательны шесть ролей контейнеров успеха, предупреждения и информации', () => {
  for (const theme of ['light', 'dark']) {
    for (const name of ['success', 'warning', 'info']) {
      for (const prefix of ['', 'on-']) {
        const role = prefix + name + '-container';
        const copy = structuredClone(scheme);
        delete copy.palette.themes[theme][role];
        assert.throws(() => colorThemes(copy), err => err.message.includes(`palette.themes.${theme}.${role}`));
      }
    }
  }
});

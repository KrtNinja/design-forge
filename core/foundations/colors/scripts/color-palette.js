import { contrastIssues, isOpaqueHex } from './color-contrast.js';

const labels = { light: 'Светлая тема', dark: 'Тёмная тема' };

export function colorScheme(palette, roles, rules) {
  const active = new Set(Object.values(rules.pairs).flatMap(pair => [pair.foreground, ...pair.backgrounds]));
  for (const role of rules.unpaired) active.add(role);
  const names = Object.values(roles).flatMap(group => Object.entries(group));
  const roleNames = Object.fromEntries(names.filter(([role]) => active.has(role)));
  for (const role of active) {
    if (!roleNames[role]) throw new Error(`В color-roles.json нет описания роли ${role}`);
  }
  return { ...rules, roles, roleNames, palette };
}

export function colorThemes({ palette, roleNames }) {
  const themes = [];
  for (const name of Object.keys(palette.themes)) {
    if (!Object.hasOwn(labels, name)) throw new Error(`Неизвестная тема palette.themes.${name}`);
  }
  for (const [name, label] of Object.entries(labels)) {
    if (!Object.hasOwn(palette.themes, name)) continue;
    const colors = palette.themes[name];
    for (const role of Object.keys(roleNames)) {
      if (!isOpaqueHex(colors?.[role])) throw new Error(`Укажите цвет palette.themes.${name}.${role} в формате #RRGGBB`);
    }
    for (const role of Object.keys(colors)) {
      if (!Object.hasOwn(roleNames, role)) throw new Error(`Неизвестная роль palette.themes.${name}.${role}`);
    }
    themes.push({ name, label, colors });
  }
  if (!themes.length) throw new Error('В палитре нужна хотя бы одна тема');
  return themes;
}

export function themeDifferences(themes, { sameAcrossThemes, roles, roleNames }) {
  const fixed = sameAcrossThemes.flatMap(group => Object.keys(roles[group]));
  return fixed.filter(role => Object.hasOwn(roleNames, role) &&
    new Set(themes.map(({ colors }) => colors[role].toUpperCase())).size > 1);
}

export function paletteIssues(themes, scheme) {
  const issues = themeDifferences(themes, scheme).map(role => {
    const values = themes.map(({ name, colors }) => `${name} ${colors[role]}`);
    return `${role} — укажите один цвет во всех темах (${values.join(', ')})`;
  });
  return issues.concat(themes.flatMap(theme => contrastIssues(theme, scheme)));
}

export function colorTokens({ roles, themes }) {
  const color = { $type: 'color' };
  for (const role of roles) {
    color[role] = { $value: Object.fromEntries(themes.map(({ name, colors }) => [name, colors[role]])) };
  }
  return { color };
}

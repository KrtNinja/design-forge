import { contrast, isOpaqueHex } from './color-contrast.js';
import { variables } from './web.js';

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

export function primaryTextRoles(colors) {
  const ratio = role => contrast(colors['on-primary'], colors[role]);
  const alternative = ['surface-container', 'surface', 'on-surface'].reduce((best, role) =>
    ratio(role) > ratio(best) ? role : best);
  return [alternative, 'on-primary'];
}

export function themePicker(themes) {
  if (themes.length === 1) return `<p>${themes[0].label}</p>`;
  const radios = themes.map(({ name, label }, index) =>
    `<label><input type="radio" name="color-scheme" value="${name}"${index === 0 ? ' checked' : ''}>${label}</label>`);
  return `<fieldset class="scheme-picker"><legend>Тема оформления</legend>\n${radios.join('\n')}</fieldset>`;
}

export function themeStyles(themes, selector) {
  return themes.map(({ name, colors }, index) => {
    const target = index === 0 ? selector : `${selector}:has([value="${name}"]:checked)`;
    const preview = selector === '.color-guide' ? `, [data-scheme="${name}"]` : '';
    return `${target}${preview} {\n  color-scheme: ${name};\n${variables(colors)}\n}`;
  }).join('\n');
}

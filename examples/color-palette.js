import { contrast, isOpaqueHex } from './color-contrast.js';
import { variables } from './web.js';

const labels = { light: 'Светлая тема', dark: 'Тёмная тема' };

export function colorThemes({ palette, roleNames }) {
  const themes = [];
  for (const [name, label] of Object.entries(labels)) {
    const colors = palette.themes[name];
    if (!colors) continue;
    for (const role of Object.keys(roleNames)) {
      if (!isOpaqueHex(colors[role])) throw new Error(`Укажите цвет palette.themes.${name}.${role} в формате #RRGGBB`);
    }
    themes.push({ name, label, colors });
  }
  if (!themes.length) throw new Error('В палитре нужна хотя бы одна тема');
  return themes;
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

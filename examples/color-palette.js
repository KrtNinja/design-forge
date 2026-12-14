import { contrast } from './color-contrast.js';

const labels = { light: 'Светлая тема', dark: 'Тёмная тема' };

export function colorThemes({ common, themes }) {
  return Object.entries(labels)
    .filter(([name]) => Object.hasOwn(themes, name))
    .map(([name, label]) => ({ name, label, colors: { ...common, ...themes[name] } }));
}

export function actionInks(colors) {
  const ink = colors['on-action'];
  const neutrals = [colors.surface, colors.page, colors.text];
  const alternative = neutrals.reduce((best, color) =>
    contrast(ink, color) > contrast(ink, best) ? color : best);
  return [alternative, ink];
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
    const properties = Object.entries(colors).map(([role, hex]) => `  --${role}: ${hex};`).join('\n');
    return `${target}${preview} {\n  color-scheme: ${name};\n${properties}\n}`;
  }).join('\n');
}

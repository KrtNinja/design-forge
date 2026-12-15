import { contrast } from './color-contrast.js';

const labels = { light: 'Светлая тема', dark: 'Тёмная тема' };

export function colorThemes({ palette, common, themes }) {
  return Object.entries(labels)
    .filter(([name]) => Object.hasOwn(themes, name))
    .map(([name, label]) => {
      const roles = { ...common, ...themes[name] };
      const colors = {};
      for (const [role, key] of Object.entries(roles)) {
        if (!Object.hasOwn(palette, key)) throw new Error(`У роли ${name}.${role} нет цвета «${key}» в палитре`);
        colors[role] = palette[key];
      }
      return { name, label, roles, colors };
    });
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

export function roleStyles(roles) {
  return Object.entries(roles).map(([role, key]) => `  --${role}: var(--color-${key});`).join('\n');
}

export function themeStyles(themes, selector) {
  return themes.map(({ name, roles }, index) => {
    const target = index === 0 ? selector : `${selector}:has([value="${name}"]:checked)`;
    const preview = selector === '.color-guide' ? `, [data-scheme="${name}"]` : '';
    return `${target}${preview} {\n  color-scheme: ${name};\n${roleStyles(roles)}\n}`;
  }).join('\n');
}

import { contrast } from '../core/colors/color-contrast.js';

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

function switchTheme({ target }) {
  if (target.matches('.scheme-picker input[name="color-scheme"]')) {
    target.closest('section').dataset.scheme = target.value;
  }
}

globalThis.document?.addEventListener('change', switchTheme);
import.meta.hot?.dispose(() => document.removeEventListener('change', switchTheme));

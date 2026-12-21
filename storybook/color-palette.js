import { contrast } from '../core/foundations/colors/scripts/color-contrast.js';

const preference = globalThis.matchMedia?.('(prefers-color-scheme: dark)');

export function preferredTheme(themes) {
  const name = preference?.matches ? 'dark' : 'light';
  return themes.find(theme => theme.name === name) ?? themes[0];
}

export function primaryTextRoles(colors) {
  const ratio = role => contrast(colors['on-primary'], colors[role]);
  const alternative = ['surface-container', 'surface', 'on-surface'].reduce((best, role) =>
    ratio(role) > ratio(best) ? role : best);
  return [alternative, 'on-primary'];
}

export function themePicker(themes) {
  if (themes.length === 1) return `<p>${themes[0].label}</p>`;
  const active = preferredTheme(themes);
  const radios = themes.map(({ name, label }) =>
    `<label><input type="radio" name="color-scheme" value="${name}"${name === active.name ? ' checked' : ''}>${label}</label>`);
  return `<fieldset class="scheme-picker"><legend>Тема оформления</legend>\n${radios.join('\n')}</fieldset>`;
}

function switchTheme({ target }) {
  if (target.matches('.scheme-picker input[name="color-scheme"]')) {
    target.closest('section').dataset.scheme = target.value;
  }
}

function followPreference({ matches }) {
  const name = matches ? 'dark' : 'light';
  // Без явного выбора цвета следуют системной теме через CSS.
  const selector = `.guide > section:not([data-scheme]) .scheme-picker input[value="${name}"]`;
  for (const radio of document.querySelectorAll(selector)) radio.checked = true;
}

preference?.addEventListener('change', followPreference);
globalThis.document?.addEventListener('change', switchTheme);
import.meta.hot?.dispose(() => {
  preference?.removeEventListener('change', followPreference);
  document.removeEventListener('change', switchTheme);
});

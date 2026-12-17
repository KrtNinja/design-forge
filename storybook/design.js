import { colorScheme, colorThemes } from '../core/colors/color-palette.js';
import roles from '../core/colors/color-roles.json' with { type: 'json' };
import rules from '../core/colors/colors.rules.json' with { type: 'json' };
import web from './config/web.json' with { type: 'json' };

// В файле цвета сгруппированы по ролям. Для показа собираем палитру каждой темы.
function palette(color) {
  const themes = Object.create(null);
  for (const [role, values] of Object.entries(color)) {
    for (const [theme, value] of Object.entries(values)) {
      (themes[theme] ??= Object.create(null))[role] = value;
    }
  }
  return { themes };
}

function named(group, prefix) {
  return Object.fromEntries(Object.entries(group).map(([name, value]) => [prefix + name, value]));
}

export async function loadDesign() {
  if (globalThis.document && !getComputedStyle(document.documentElement).getPropertyValue('--ds-sys-color-primary')) {
    throw new Error('Проверьте подключение tokens.css. Нет переменной --ds-sys-color-primary');
  }
  const response = await fetch('./tokens.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`tokens.json — HTTP ${response.status}`);
  const tokens = await response.json();
  const sys = tokens?.ds?.sys;
  if (!sys) throw new Error('В tokens.json нет ds.sys');
  const scheme = colorScheme(palette(sys.color), roles, rules);
  const { emphasized, ...base } = sys.typescale;
  return {
    web, scheme, themes: colorThemes(scheme),
    type: { ...named(base, 'ds.sys.typescale.'), ...named(emphasized, 'ds.sys.typescale.emphasized.') },
    spacing: named(sys.measurement, 'ds.sys.measurement.'),
    radii: sys.shape.corner,
    depth: { elevation: sys.elevation, shadow: sys.shadow, opacity: sys.opacity },
  };
}

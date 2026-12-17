import { colorScheme, colorThemes } from '../core/colors/color-palette.js';
import roles from '../core/colors/color-roles.json' with { type: 'json' };
import rules from '../core/colors/colors.rules.json' with { type: 'json' };
import web from './config/web.json' with { type: 'json' };

// Читаем каждую тему в своей области. Нейтральная схема родителя позволяет
// отличить отсутствующую тему от цветов, унаследованных от :root.
function readScheme() {
  const scheme = colorScheme({ themes: {} }, roles, rules);
  const scope = document.createElement('div');
  scope.hidden = true;
  scope.style.colorScheme = 'normal';
  const sample = document.createElement('div');
  scope.append(sample);
  document.body.append(scope);
  try {
    for (const name of ['light', 'dark']) {
      sample.dataset.scheme = name;
      const style = getComputedStyle(sample);
      if (style.colorScheme !== name) continue;
      scheme.palette.themes[name] = Object.fromEntries(Object.keys(scheme.roleNames).map(role =>
        [role, style.getPropertyValue('--ds-sys-color-' + role).trim()]));
    }
    if (!Object.keys(scheme.palette.themes).length) {
      throw new Error('В tokens.css нет доступных тем. Проверьте подключение файла.');
    }
    return scheme;
  } finally {
    scope.remove();
  }
}

function named(group, prefix) {
  return Object.fromEntries(Object.entries(group).map(([name, value]) => [prefix + name, value]));
}

export async function loadDesign() {
  const response = await fetch('./tokens.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`tokens.json — HTTP ${response.status}`);
  const tokens = await response.json();
  const sys = tokens?.ds?.sys;
  if (!sys) throw new Error('В tokens.json нет ds.sys');
  const scheme = readScheme();
  const { emphasized, ...base } = sys.typescale;
  return {
    web, scheme, themes: colorThemes(scheme), sourceColors: sys.color,
    type: { ...named(base, 'ds.sys.typescale.'), ...named(emphasized, 'ds.sys.typescale.emphasized.') },
    spacing: named(sys.measurement, 'ds.sys.measurement.'),
    radii: sys.shape.corner,
    depth: { elevation: sys.elevation, shadow: sys.shadow, opacity: sys.opacity },
  };
}

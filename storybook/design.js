import { isPrefix } from '../core/scripts/parse-tokens.js';
import { colorScheme, colorThemes } from '../core/foundations/colors/scripts/color-palette.js';
import roles from '../core/foundations/colors/rules/color-roles.json' with { type: 'json' };
import rules from '../core/foundations/colors/rules/colors.rules.json' with { type: 'json' };
import web from './config/web.json' with { type: 'json' };

// В переменной может остаться light-dark(). Браузер выбирает цвет в свойстве фона.
function readColors(name, roles, prefix) {
  const scope = document.createElement('div');
  scope.hidden = true;
  scope.dataset.scheme = name;
  scope.style.forcedColorAdjust = 'none';
  const samples = roles.map(role => {
    const sample = document.createElement('span');
    sample.style.backgroundColor = `var(--${prefix}-sys-color-${role})`;
    scope.append(sample);
    return sample;
  });
  document.body.append(scope);
  try {
    return Object.fromEntries(roles.map((role, i) => {
      const color = getComputedStyle(samples[i]).backgroundColor;
      const rgb = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
      if (!rgb) throw new Error(`Проверьте --${prefix}-sys-color-${role} в tokens.css для темы ${name}.`);
      const hex = rgb.slice(1).map(channel => Number(channel).toString(16).padStart(2, '0')).join('');
      return [role, '#' + hex.toUpperCase()];
    }));
  } finally {
    scope.remove();
  }
}

function readScheme(prefix) {
  const scheme = colorScheme({ themes: {} }, roles, rules);
  const supported = getComputedStyle(document.documentElement).colorScheme.split(/\s+/);
  for (const name of ['light', 'dark']) {
    if (supported.includes(name)) scheme.palette.themes[name] = readColors(name, Object.keys(scheme.roleNames), prefix);
  }
  if (!Object.keys(scheme.palette.themes).length) {
    throw new Error('В tokens.css нет доступных тем. Проверьте подключение файла.');
  }
  return scheme;
}

function named(group, prefix) {
  return Object.fromEntries(Object.entries(group).map(([name, value]) => [prefix + name, value]));
}

export async function loadDesign() {
  const response = await fetch('./tokens.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`tokens.json — HTTP ${response.status}`);
  const tokens = await response.json();
  const roots = Object.keys(tokens ?? {});
  const [prefix] = roots;
  if (roots.length !== 1 || !isPrefix(prefix)) throw new Error('В корне tokens.json нужен один префикс');
  const sys = tokens[prefix]?.sys;
  if (!sys) throw new Error(`В tokens.json нет ${prefix}.sys`);
  const scheme = readScheme(prefix);
  const { emphasized, ...base } = sys.typescale;
  return {
    tokens, prefix, web, scheme, themes: colorThemes(scheme), sourceColors: sys.color,
    type: { ...named(base, `${prefix}.sys.typescale.`), ...named(emphasized, `${prefix}.sys.typescale.emphasized.`) },
    spacing: sys.measurement,
    radii: sys.shape.corner,
    depth: { elevation: sys.elevation, shadow: sys.shadow, opacity: sys.opacity },
  };
}

import { isPrefix } from '../core/scripts/parse-tokens.js';
import { colorScheme, colorThemes } from '../core/foundations/colors/scripts/color-palette.js';
import roles from '../core/foundations/colors/rules/color-roles.json' with { type: 'json' };
import rules from '../core/foundations/colors/rules/colors.rules.json' with { type: 'json' };
import web from './config/web.json' with { type: 'json' };

// В переменной может остаться light-dark(). Браузер выбирает цвет в свойстве фона.
function readColors(name, roles, prefix) {
  const scope = document.createElement('div');
  scope.hidden = true;
  scope.style.colorScheme = name;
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

// Для подписей берём только готовые значения. Путь может проходить
// через несколько ссылок и оканчиваться полем стиля.
function value(tokens, node) {
  while (true) {
    node = node?.$value ?? node;
    if (typeof node !== 'string' || !node.startsWith('{')) return node;
    node = node.slice(1, -1).split('.').reduce((data, key) => value(tokens, data)[key], tokens);
  }
}

function labels(tokens, group, prefix = '') {
  return Object.fromEntries(Object.entries(group).filter(([name]) => name !== '$type')
    .map(([name, node]) => [prefix + name, value(tokens, node)]));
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
  const sourceColors = labels(tokens, sys.color);
  for (const [role, color] of Object.entries(sourceColors)) {
    sourceColors[role] = typeof color === 'string' ? { light: color, dark: color } : labels(tokens, color ?? {});
  }
  const { emphasized, ...base } = sys.typescale;
  const bySize = group => Object.fromEntries(Object.entries(labels(tokens, group))
    .sort(([, a], [, b]) => (a === 'full' ? Infinity : a) - (b === 'full' ? Infinity : b)));
  return {
    prefix, web, scheme, themes: colorThemes(scheme), sourceColors,
    button: tokens[prefix].comp?.button, read: node => value(tokens, node),
    type: { ...labels(tokens, base, `${prefix}.sys.typescale.`), ...labels(tokens, emphasized, `${prefix}.sys.typescale.emphasized.`) },
    spacing: bySize(sys.measurement),
    radii: bySize(sys.shape.corner),
    depth: {
      elevation: labels(tokens, sys.elevation), shadow: labels(tokens, sys.shadow), opacity: labels(tokens, sys.opacity),
    },
  };
}

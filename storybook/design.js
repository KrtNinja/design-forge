import { colorScheme, colorThemes } from '../core/colors/color-palette.js';
import { elevationScale, parseElevation } from '../core/elevation/elevation.js';
import { parseShape, shapeScale } from '../core/shape/shape.js';
import { parseSpacing, spacingScale } from '../core/spacing/spacing.js';
import { typeScale } from '../core/typography/typography.js';

async function read(path, parse = JSON.parse) {
  const response = await fetch(`./${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${path} — HTTP ${response.status}`);
  return parse(await response.text());
}

async function readElevation() {
  const [elevation, rules] = await Promise.all([
    read('example-design/elevation.json', parseElevation), read('core/elevation/elevation.rules.json'),
  ]);
  return { elevation, levels: rules.levels, depth: elevationScale(elevation, rules) };
}

export async function loadDesign({ typography = false, elevation = false } = {}) {
  const [web, { palette }, roles, colorRules, type, typeRoles, typeRules,
    spacingBase, spacingRules, shape, shapeRules, shadows] = await Promise.all([
    read('storybook/config/web.json'), read('example-design/colors.json'),
    read('core/colors/color-roles.json'), read('core/colors/colors.rules.json'),
    read('example-design/typography.json'),
    typography && read('core/typography/typography-roles.json'),
    typography && read('core/typography/typography.rules.json'),
    read('example-design/spacing.json', parseSpacing), read('core/spacing/spacing.rules.json'),
    read('example-design/shape.json', parseShape), read('core/shape/shape.rules.json'),
    elevation && readElevation(),
  ]);

  const scheme = colorScheme(palette, roles, colorRules);
  const themes = colorThemes(scheme);
  const scale = typography && typeScale(type, typeRoles, typeRules);
  const spacing = spacingScale(spacingBase, spacingRules);
  const corners = shapeScale(shape, shapeRules);
  const radii = Object.fromEntries(Object.entries(corners).map(([id, size]) => [id.slice(shapeRules.prefix.length), size]));
  return { web, scheme, themes, type, scale, spacing, radii, ...shadows };
}

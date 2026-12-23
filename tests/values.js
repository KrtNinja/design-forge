import colors from '../core/foundations/colors/rules/colors.rules.json' with { type: 'json' };
import typeRoles from '../core/foundations/typography/rules/typography-roles.json' with { type: 'json' };
import { scaleRules } from '../core/scripts/design.js';

const typeRules = scaleRules('typography', 'ds');

export function customPalette() {
  const light = {};
  for (const { foreground, backgrounds } of Object.values(colors.pairs)) {
    for (const role of backgrounds) light[role] = '#FFFFFF';
    light[foreground] = '#000000';
  }
  for (const role of colors.unpaired) light[role] = '#000000';
  return { description: 'Проверка контраста', themes: { light, dark: { ...light, primary: '#EEEEEE' } } };
}

// Собираем другую шкалу по справочнику и правилам, без значений из typography.json.
export function customScale() {
  const sizes = {
    display: [52, 42, 34], headline: [31, 27, 24], title: [21, 18, 15],
    body: [17, 15, 13], label: [15, 13, 12],
  };
  const { base, emphasized } = typeRules.variants;
  const tokens = {};
  for (const role of Object.keys(typeRoles)) {
    for (const [i, level] of typeRules.sizesDescending.entries()) {
      const size = sizes[role][i];
      const key = `${role}-${level}`;
      const metrics = { size, 'line-height': size + 7 };
      tokens[`${base.prefix}.${key}`] = { ...metrics, weight: 400, tracking: -0.1 };
      tokens[`${emphasized.prefix}.${key}`] = { ...metrics, weight: 700, tracking: 0.1255 };
    }
  }
  return tokens;
}

export function parameters() {
  const typography = {};
  for (const role of ['display', 'headline', 'title', 'body', 'label']) {
    for (const [level, size] of Object.entries({ large: 17, medium: 14, small: 12 })) {
      typography[role + '-' + level] = {
        size, 'line-height': size + 6, weight: 400, tracking: 0.25, emphasized: { weight: 500 },
      };
    }
  }
  typography['body-medium'].comment = 'Ячейка таблицы';
  typography['body-large'].emphasized = { weight: 700, tracking: 0, comment: 'Без разрядки' };
  return {
    spacing: { space100: 6.5 },
    shape: { small: 3, medium: 5.5, large: 12 },
    typography,
    colors: { palette: customPalette() },
    elevation: { shadowScale: 1.25, keyOpacity: 0, ambientOpacity: 100, scrimOpacity: 28 },
    state: { state: {
      hover: { 'state-layer-opacity': 7.5 }, pressed: { 'state-layer-opacity': 11 },
      disabled: { 'state-layer-opacity': 37 }, 'focus-indicator': { thickness: 2, 'outer-offset': 0 },
    } },
  };
}

import { iconScale } from '../core/icons/icons.js';
import iconRules from '../core/icons/icons.rules.json' with { type: 'json' };
import iconRoles from '../core/icons/icon-roles.json' with { type: 'json' };
import colors from '../core/colors/colors.rules.json' with { type: 'json' };
import typeRoles from '../core/typography/typography-roles.json' with { type: 'json' };
import typeRules from '../core/typography/typography.rules.json' with { type: 'json' };

export const iconTokens = { 'ds.sys.icon.compact': 18, 'ds.sys.icon.body': 22, 'ds.sys.icon.standalone': 26 };
export const icons = iconScale(iconTokens, iconRoles, iconRules);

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

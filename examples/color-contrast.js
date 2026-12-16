export function formatContrast(ratio, thresholds, digits = 2) {
  const rounded = Number(ratio.toFixed(digits));
  // Округление не должно скрывать нехватку контраста у порога AA.
  const below = Object.values(thresholds).some(min => ratio < min && rounded === min);
  return (below ? 'менее ' : '') + rounded.toLocaleString('ru-RU', { maximumFractionDigits: digits }) + ':1';
}

export function isOpaqueHex(hex) {
  return typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex);
}

// Для перебора sRGB достаточно один раз перевести в линейную шкалу 256 значений канала.
const channels = Array.from({ length: 256 }, (_, i) => {
  const value = i / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
});

export function linearRgb(hex) {
  if (!isOpaqueHex(hex)) {
    throw new TypeError(`Для расчёта контраста нужен цвет в формате #RRGGBB. Получено ${hex}.`);
  }
  return [1, 3, 5].map(start => channels[Number.parseInt(hex.slice(start, start + 2), 16)]);
}

function luminance(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function contrast(foreground, background) {
  return ratio(luminance(...linearRgb(foreground)), luminance(...linearRgb(background)));
}

export function contrastingLabel(background) {
  const value = luminance(...linearRgb(background));
  return ratio(0, value) > ratio(1, value) ? 'black' : 'white';
}

export function forEachContrastingColor(text, minimum, visit) {
  const ink = luminance(...linearRgb(text));
  for (let color = 0; color < 2 ** 24; color++) {
    const r = channels[color >> 16];
    const g = channels[(color >> 8) & 255];
    const b = channels[color & 255];
    if (ratio(ink, luminance(r, g, b)) >= minimum) visit(color, r, g, b);
  }
}

export function contrastIssues({ name, colors }, { pairs, contrast: thresholds }) {
  const issues = [];
  for (const { foreground, backgrounds, contrast: kind } of Object.values(pairs)) {
    if (kind === null) continue;
    const minimum = thresholds[kind];
    if (!Number.isFinite(minimum)) throw new Error(`Неизвестный порог контраста для ${foreground}`);
    for (const background of backgrounds) {
      const ratio = contrast(colors[foreground], colors[background]);
      if (ratio < minimum) {
        issues.push(`${name} · ${foreground} на ${background} — ${formatContrast(ratio, thresholds)}, минимум ${formatContrast(minimum, thresholds)}`);
      }
    }
  }
  return issues;
}

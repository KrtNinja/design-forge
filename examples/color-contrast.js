export function formatContrast(ratio, thresholds) {
  const rounded = Number(ratio.toFixed(2));
  // Округление не должно скрывать нехватку контраста у порога AA.
  const below = Object.values(thresholds).some(min => ratio < min && rounded === min);
  return (below ? 'менее ' : '') + rounded.toLocaleString('ru-RU') + ':1';
}

export function isOpaqueHex(hex) {
  return typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex);
}

function luminance(hex) {
  if (!isOpaqueHex(hex)) {
    throw new TypeError(`Для расчёта контраста нужен цвет в формате #RRGGBB. Получено ${hex}.`);
  }

  const channels = [1, 3, 5].map(start => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function contrast(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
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

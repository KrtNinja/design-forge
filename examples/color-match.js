import { contrast, forEachContrastingColor, linearRgb } from './color-contrast.js';

// CSS Color 4, sRGB → XYZ D65 → LMS. Первые две матрицы перемножены заранее.
// https://www.w3.org/TR/css-color-4/#color-conversion-code
function oklab(r, g, b) {
  const l = Math.cbrt(0.41222146947076305 * r + 0.5363325372617348 * g + 0.0514459932675022 * b);
  const m = Math.cbrt(0.21190349581782522 * r + 0.6806995506452344 * g + 0.10739695353694055 * b);
  const s = Math.cbrt(0.08830245919005643 * r + 0.2817188391361215 * g + 0.6299787016738222 * b);
  return [
    0.2104542683093140 * l + 0.7936177747023054 * m - 0.0040720430116193 * s,
    1.9779985324311684 * l - 2.4285922420485799 * m + 0.4505937096174110 * s,
    0.0259040424655478 * l + 0.7827717124575296 * m - 0.8086757549230774 * s,
  ];
}

export function nearestFill(fill, text, minimum) {
  if (contrast(text, fill) >= minimum) return { fill, distance: 0 };

  const [L, a, b] = oklab(...linearRgb(fill));
  let best;
  let minSquared = Infinity;
  forEachContrastingColor(text, minimum, (rgb, red, green, blue) => {
    const [lightness, x, y] = oklab(red, green, blue);
    const squared = (lightness - L) ** 2 + (x - a) ** 2 + (y - b) ** 2;
    // Обход по возрастанию RGB оставляет первый цвет при равном расстоянии.
    if (squared < minSquared) {
      minSquared = squared;
      best = rgb;
    }
  });
  if (best === undefined) return null;
  return { fill: '#' + best.toString(16).padStart(6, '0').toUpperCase(), distance: Math.sqrt(minSquared) };
}

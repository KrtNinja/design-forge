export function variables(values, prefix = '') {
  return Object.entries(values).map(([name, value]) => `  --${prefix}${name}: ${value};`).join('\n');
}

export function shadowCSS(shadows) {
  return shadows.map(({ offsetY, blur, spread, opacity }) =>
    `0 ${offsetY}px ${blur}px ${spread}px color-mix(in srgb, var(--shadow) ${opacity}%, transparent)`
  ).join(', ') || 'none';
}

function textSize(size) {
  return `calc(${size / 16}rem * var(--scale, 1) * var(--text-scale, 1))`;
}

export function iconSize({ size, sizeU }) {
  return sizeU === undefined ? textSize(size) : `calc(${sizeU} * var(--u))`;
}

export function textStyle({ size, 'line-height': line, weight, tracking }) {
  return `font-size: ${textSize(size)};
  line-height: calc(${line} / ${size});
  font-weight: ${weight};
  letter-spacing: calc(${tracking}em / ${size});`;
}

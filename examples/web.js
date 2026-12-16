export function variables(values, prefix = '') {
  return Object.entries(values).map(([name, value]) => `  --${prefix}${name}: ${value};`).join('\n');
}

export function shadowCSS(shadows) {
  return shadows.map(({ offsetY, blur, spread, opacity }) =>
    `0 ${offsetY}px ${blur}px ${spread}px color-mix(in srgb, var(--shadow) ${opacity}%, transparent)`
  ).join(', ') || 'none';
}

export function rem(size) {
  return `${size / 16}rem`;
}

export function scaledSize(size, scale) {
  const factor = scale ? ` * var(--${scale}-scale, 1)` : '';
  return `calc(${rem(size)} * var(--scale, 1)${factor})`;
}

export function iconSize({ size, scaleWithText }) {
  return scaledSize(size, scaleWithText ? 'text' : null);
}

export function textStyle({ size, 'line-height': line, weight, tracking }) {
  return `font-size: ${scaledSize(size, 'text')};
  line-height: calc(${line} / ${size});
  font-weight: ${weight};
  letter-spacing: calc(${tracking}em / ${size});`;
}

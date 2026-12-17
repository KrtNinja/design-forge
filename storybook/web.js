export function variables(values, prefix = '') {
  return Object.entries(values).map(([name, value]) => `  --${prefix}${name}: ${value};`).join('\n');
}

export function shadowCSS(shadows) {
  const size = value => value ? `calc(${value}px * var(--scale, 1))` : '0';
  return shadows.map(({ offsetX, offsetY, blur, spread, opacity }) =>
    `${size(offsetX)} ${size(offsetY)} ${size(blur)} ${size(spread)} color-mix(in srgb, var(--shadow) ${opacity}%, transparent)`
  ).join(', ') || 'none';
}

export function rem(size) {
  return `${size / 16}rem`;
}

export function scaledSize(size, scale) {
  const factor = scale ? ` * var(--${scale}-scale, 1)` : '';
  return `calc(${rem(size)} * var(--scale, 1)${factor})`;
}

export function textStyle({ size, 'line-height': line, weight, tracking }) {
  return `font-size: ${scaledSize(size, 'text')};
  line-height: calc(${line} / ${size});
  font-weight: ${weight};
  letter-spacing: calc(${tracking}em / ${size});`;
}

export const drawings = ['clock', 'add', 'mail', 'document'];
export const sign = name => `<i class="icon" aria-hidden="true" style="mask-image: url('./example-design/icons/${name}.svg')"></i>`;

export function variables(values, prefix = '') {
  return Object.entries(values).map(([name, value]) => `  --${prefix}${name}: ${value};`).join('\n');
}

function textSize(size) {
  return `calc(${size / 16}rem * var(--scale, 1) * var(--text-scale, 1))`;
}

export function iconSize({ size, sizeU }) {
  return sizeU === undefined ? textSize(size) : `calc(${sizeU} * var(--u))`;
}

export function textStyle({ size, line, weight }) {
  return `font-size: ${textSize(size)};
  line-height: calc(${line} / ${size});
  font-weight: ${weight};`;
}

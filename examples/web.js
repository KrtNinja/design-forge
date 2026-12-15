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

export function shadowCSS(shadows) {
  return shadows.map(({ offsetY, blur, spread, opacity }) =>
    `0 ${offsetY}px ${blur}px ${spread}px rgb(0 0 0 / ${opacity}%)`
  ).join(', ') || 'none';
}

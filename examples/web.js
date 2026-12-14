export function textRem(size) {
  return size / 16;
}

function textSize(size) {
  return `calc(${textRem(size)}rem * var(--scale, 1) * var(--text-scale, 1))`;
}

export function iconSize({ size, sizeU }) {
  return sizeU === undefined ? textSize(size) : `calc(${sizeU} * var(--u))`;
}

export function textStyle({ size, line, weight }) {
  return `font-size: ${textSize(size)};
  line-height: calc(${line} / ${size});
  font-weight: ${weight};`;
}

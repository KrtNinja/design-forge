export function iconSize({ units, base }) {
  return `calc(${units} * var(--${base.toLowerCase()}))`;
}

export function textStyle({ sizeT, lineT, weight }) {
  return `font-size: calc(${sizeT} * var(--t));
  line-height: calc(${lineT} / ${sizeT});
  font-weight: ${weight};`;
}

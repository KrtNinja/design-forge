export function rem(size) {
  return `${size / 16}rem`;
}

export function scaledSize(size, scale) {
  const factor = scale ? ` * var(--${scale}-scale, 1)` : '';
  return `calc(${rem(size)} * var(--scale, 1)${factor})`;
}

export function textStyle(name) {
  const id = '--ds-sys-typescale-' + name;
  return `font-size: calc(var(${id}-size) * var(--scale, 1) * var(--text-scale, 1));
  line-height: var(${id}-line-height);
  font-weight: var(${id}-weight);
  letter-spacing: var(${id}-tracking);`;
}

export const drawings = ['clock', 'add', 'mail', 'document'];
export const sign = name => `<i class="icon" aria-hidden="true" style="mask-image: url('./icons/${name}.svg')"></i>`;

import web from '../docs/web.json' with { type: 'json' };

export function unitPx(rootPx) {
  return rootPx * web.unitRem;
}

// Значения в подписях приведены для корневого кегля 16 px и исходных масштабов.
export const exampleU = unitPx(16);

export function textStyle({ sizeT, lineT, weight }) {
  return `font-size: calc(${sizeT} * var(--t));
  line-height: calc(${lineT} / ${sizeT});
  font-weight: ${weight};`;
}

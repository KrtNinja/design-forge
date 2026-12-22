import { parseTokens, shortNames } from '../../../scripts/parse-tokens.js';

export const parseShape = source => parseTokens(source, 'shape.json');

export function shapeScale(settings, { prefix = '', none, increasing, full }) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new Error('В shape.json нужен объект с числовыми радиусами');
  }
  const unused = new Set(Object.keys(settings));
  const tokens = { [prefix + 'none']: none };
  let previous = prefix + 'none';
  for (const name of increasing) {
    const id = prefix + name;
    if (!unused.delete(id)) throw new Error(`Добавьте ${id} в shape.json`);
    const value = settings[id];
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`${id} — укажите в shape.json число больше нуля`);
    }
    if (value <= tokens[previous]) {
      throw new Error(`${id} должен быть больше ${previous} (${tokens[previous]})`);
    }
    tokens[id] = value;
    previous = id;
  }
  if (unused.size) throw new Error(`Уберите из shape.json лишние токены — ${[...unused].join(', ')}`);
  tokens[prefix + 'full'] = full;
  return tokens;
}

// Все четыре угла одинаковы. Ширина и высота уже учитывают масштаб интерфейса.
export function radiusForBox(radius, width, height, radiusScale = 1) {
  if (![width, height].every(side => Number.isFinite(side) && side > 0)) {
    throw new Error('Укажите ширину и высоту больше нуля');
  }
  const limit = Math.min(width, height) / 2;
  if (radius === 'full' || radius === null) return limit;
  if (![radius, radiusScale].every(value => Number.isFinite(value) && value >= 0)) {
    throw new Error('Радиус и масштаб скруглений должны быть неотрицательными числами');
  }
  return Math.min(radius * radiusScale, limit);
}

// Только для контуров с одинаковым расстоянием до обеих сторон угла.
export function innerRadius(outer, distance) {
  if (![outer, distance].every(value => Number.isFinite(value) && value >= 0)) {
    throw new Error('Радиус и расстояние между контурами должны быть неотрицательными числами');
  }
  return Math.max(0, outer - distance);
}

export function shapeTokens(scale) {
  return { shape: { corner: { $type: 'radius', ...shortNames(scale) } } };
}

import { parseTokens } from '../../../scripts/parse-tokens.js';

export const parseElevation = source => parseTokens(source, 'elevation.json');

function checkSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new Error('В elevation.json нужен объект с параметрами теней и затемнения');
  }
  const fields = ['shadowScale', 'keyOpacity', 'ambientOpacity', 'scrimOpacity'];
  for (const key of Object.keys(settings)) {
    if (!fields.includes(key)) throw new Error(`Уберите лишнее поле ${key} из elevation.json`);
  }
  for (const key of fields) {
    const value = settings[key];
    if (!Number.isFinite(value)) throw new Error(`elevation.json · ${key} — укажите число`);
    if (key === 'shadowScale') {
      if (value <= 0) throw new Error('shadowScale — укажите число больше нуля');
    } else if (key === 'scrimOpacity') {
      if (value <= 0 || value >= 100) throw new Error('scrimOpacity — укажите процент больше 0 и меньше 100');
    } else if (value < 0 || value > 100) {
      throw new Error(`${key} — укажите процент от 0 до 100`);
    }
  }
}

function layerSize(layer, field, scale, path) {
  const size = layer?.[field];
  if (!Number.isFinite(size) || size < 0) {
    throw new Error(`elevation.rules.json · ${path}.${field} — укажите неотрицательное число`);
  }
  const result = size * scale;
  if (!Number.isFinite(result) || (size > 0 && result === 0)) {
    throw new Error(`Проверьте shadowScale — не удалось вычислить ${path}.${field}`);
  }
  return result;
}

// Возвращаем группы внутри sys. Высота уровня не зависит от масштаба тени.
export function elevationScale(settings, { levels }) {
  checkSettings(settings);
  if (!Array.isArray(levels) || levels.length !== 6) {
    throw new Error('elevation.rules.json · levels — задайте шесть уровней от 0 до 5');
  }
  const { shadowScale, keyOpacity, ambientOpacity, scrimOpacity } = settings;
  const elevation = {};
  const shadow = {};
  for (const [index, level] of levels.entries()) {
    const id = 'level' + index;
    const { height, layers, use } = level ?? {};
    if (!Number.isFinite(height) || (index === 0 ? height !== 0 : height <= levels[index - 1].height)) {
      throw new Error(`elevation.rules.json · ${id}.height — начните с нуля и увеличивайте высоту с каждым уровнем`);
    }
    if (typeof use !== 'string' || !use.trim()) {
      throw new Error(`elevation.rules.json · ${id}.use — укажите пример применения уровня`);
    }
    const count = index === 0 ? 0 : 2;
    if (!Array.isArray(layers) || layers.length !== count) {
      throw new Error(`elevation.rules.json · ${id}.layers — число слоёв должно быть ${count}`);
    }
    elevation[id] = height;
    shadow[id] = layers.map((layer, i) => {
      const size = field => layerSize(layer, field, shadowScale, `${id}.layers[${i}]`);
      return {
        offsetX: 0, offsetY: size('offsetY'), blur: size('blur'), spread: size('spread'),
        opacity: i === 0 ? keyOpacity : ambientOpacity,
      };
    });
  }
  return { elevation, shadow, opacity: { scrim: scrimOpacity } };
}

export function elevationTokens({ elevation, shadow, opacity }) {
  const shadows = { $type: 'shadow' };
  for (const [level, layers] of Object.entries(shadow)) {
    shadows[level] = { $value: layers.map(layer => ({ ...layer, color: '{sys.color.shadow}' })) };
  }
  return {
    elevation: { $type: 'dimension', ...elevation },
    shadow: shadows,
    opacity: { $type: 'opacity', ...opacity },
  };
}

import { fields } from '../../scripts/fields.js';

const label = { 'label-text': { color: 'color' } };
const shadow = { shadow: 'shadow' };
const paint = { color: 'color', opacity: 'percentage' };
const map = (names, create) => Object.fromEntries(names.map(name => [name, create(name)]));

// Ветви role содержат только заменяемые поля. Связи внутри кнопки направлены к подписи,
// а сама подпись может ссылаться только на основу. Так циклы невозможны и после выбора роли.
function variant(name, roles, prefix) {
  const filled = name === 'filled';
  const surface = filled || name === 'tonal';
  const outlined = name === 'outlined';
  const ink = `${prefix}.comp.button.${name}.label-text`;
  const sys = `${prefix}.sys.state`;
  const layer = state => ({
    'state-layer': { color: filled ? 'layer-color' : ink + '.color', opacity: `${sys}.${state}.state-layer-opacity` },
    container: shadow,
  });
  const background = surface || name === 'elevated';
  return {
    container: { color: background ? 'color' : 'transparent', ...shadow },
    ...(outlined && { outline: { color: 'color' } }),
    ...label,
    icon: { color: ink + '.color' },
    role: map(roles, () => surface ? { container: { color: 'color' }, ...label } : label),
    hovered: layer('hover'),
    pressed: layer('pressed'),
    focused: { 'focus-indicator': {
      color: 'color', thickness: sys + '.focus-indicator.thickness', 'outer-offset': sys + '.focus-indicator.outer-offset',
    } },
    disabled: {
      container: { ...(background ? paint : { color: 'transparent' }), ...shadow },
      ...(outlined && { outline: paint }),
      'label-text': { color: 'color', opacity: sys + '.disabled.state-layer-opacity' },
      icon: { color: `${prefix}.comp.button.${name}.disabled.label-text.color`,
        opacity: `${prefix}.comp.button.${name}.disabled.label-text.opacity` },
    },
  };
}

export function buttonTokens(source, rules, prefix, sys) {
  const schema = {
    ...map(rules.variants, name => variant(name, rules.roles, prefix)),
    ...map(rules.sizes, () => rules.size),
    motion: { shape: { 'duration-ms': 'nonnegative', easing: 'easing' } },
  };
  function convert(value, type, path) {
    if (typeof value !== 'string') return;
    if (type === 'transparent' && value === type) return value;
    if (type === 'layer-color' && /^#[0-9a-f]{6}$/i.test(value)) return value;
    if (type === 'easing' && rules.easing.includes(value)) return value;
    const ref = `{${value}}`;
    if ((type.startsWith(prefix + '.sys.') || type.startsWith(prefix + '.comp.')) && value === type) return ref;
    if (type === 'line-height') {
      const size = path.split('.')[1];
      if (value === source.button[size]['label-text'] + '.line-height') return ref;
      return;
    }
    const group = type === 'layer-color' ? 'color' : type;
    if (!['measurement', 'typescale', 'color', 'shadow', 'shape.corner'].includes(group)) return;
    const start = `${prefix}.sys.${group}.`;
    if (!value.startsWith(start)) return;
    const name = value.slice(start.length);
    if (group === 'typescale') {
      if (!/^(emphasized\.)?[a-z0-9-]+$/.test(name)) return;
      const style = name.split('.').reduce((data, key) => data?.[key], sys.typescale);
      if (typeof style?.size === 'number') return ref;
    } else if (Object.hasOwn(group === 'shape.corner' ? sys.shape.corner : sys[group], name)) return ref;
  }
  const tokens = fields(source, { button: schema }, convert);
  const lookup = (group, ref) => group[ref.split('.').at(-1)];
  for (const name of rules.sizes) {
    const size = source.button[name];
    const radius = ref => lookup(sys.shape.corner, ref) ?? Infinity;
    if (radius(size.pressed.container.shape) >= radius(size.container.shape)) {
      throw new Error(`button.${name}.pressed.container.shape — уменьшите радиус при нажатии`);
    }
    if (lookup(sys.measurement, size['leading-space']) !== lookup(sys.measurement, size['trailing-space'])) {
      throw new Error(`button.${name}.trailing-space — выровняйте боковые отступы`);
    }
  }
  for (const name of rules.variants) {
    if (lookup(sys.shadow, source.button[name].disabled.container.shadow).length) {
      throw new Error(`button.${name}.disabled.container.shadow — выберите уровень без тени`);
    }
  }
  return tokens;
}

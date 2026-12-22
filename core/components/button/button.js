import { fields } from '../../scripts/fields.js';

const label = { 'label-text': { color: 'color' } };
const shadow = { shadow: 'shadow' };
const paint = { color: 'color', opacity: 'percentage' };
const map = (names, create) => Object.fromEntries(names.map(name => [name, create(name)]));
const reference = value => value.match(/^\{([a-z0-9-]+(?:\.[a-z0-9-]+)+)\}$/)?.[1];

// Ветви role содержат только заменяемые поля. Связи внутри кнопки направлены к подписи,
// а сама подпись может ссылаться только на основу. Так циклы невозможны и после выбора роли.
function variant(name, roles, prefix) {
  const filled = name === 'filled';
  const surface = filled || name === 'tonal';
  const outlined = name === 'outlined';
  const ink = `{${prefix}.comp.button.${name}.label-text.color}`;
  const stateRef = key => `{${prefix}.sys.state.${key}}`;
  const layer = state => ({
    'state-layer': { color: filled ? 'layer-color' : ink, opacity: stateRef(state + '.state-layer-opacity') },
    container: shadow,
  });
  const background = surface || name === 'elevated';
  return {
    container: { color: background ? 'color' : 'transparent', ...shadow },
    ...(outlined && { outline: { color: 'color' } }),
    ...label,
    icon: { color: ink },
    role: map(roles, () => surface ? { container: { color: 'color' }, ...label } : label),
    hovered: layer('hover'),
    pressed: layer('pressed'),
    focused: { 'focus-indicator': {
      color: 'color', thickness: stateRef('focus-indicator.thickness'), 'outer-offset': stateRef('focus-indicator.outer-offset'),
    } },
    disabled: {
      container: { ...(background ? paint : { color: 'transparent' }), ...shadow },
      ...(outlined && { outline: paint }),
      'label-text': { color: 'color', opacity: stateRef('disabled.state-layer-opacity') },
      icon: { color: `{${prefix}.comp.button.${name}.disabled.label-text.color}`,
        opacity: `{${prefix}.comp.button.${name}.disabled.label-text.opacity}` },
    },
  };
}

export function buttonTokens(source, rules, prefix, sys) {
  const schema = {
    ...map(rules.variants, name => variant(name, rules.roles, prefix)),
    ...map(rules.sizes, () => rules.size),
    motion: { shape: { 'duration-ms': 'nonnegative', easing: 'easing' } },
  };
  function validate(value, type, path) {
    if (typeof value !== 'string') return;
    if (type === 'transparent' || type.startsWith('{')) return value === type ? value : undefined;
    if (type === 'layer-color' && /^#[0-9a-f]{6}$/i.test(value)) return value;
    if (type === 'easing') return rules.easing.includes(value) ? value : undefined;
    const group = type === 'layer-color' ? 'color' : type;
    if (!['measurement', 'typescale', 'color', 'shadow', 'shape.corner', 'line-height'].includes(group)) return;
    const ref = reference(value);
    if (!ref) throw new Error(`${path} — укажите полное имя токена в фигурных скобках, получено ${JSON.stringify(value)}`);
    if (type === 'line-height') {
      const size = path.split('.')[1];
      if (ref === reference(source.button[size]['label-text']) + '.line-height') return value;
      return;
    }
    const start = `${prefix}.sys.${group}.`;
    if (!ref.startsWith(start)) return;
    const name = ref.slice(start.length);
    if (group === 'typescale') {
      if (!/^(emphasized\.)?[a-z0-9-]+$/.test(name)) return;
      const style = name.split('.').reduce((data, key) => data?.[key], sys.typescale);
      if (typeof style?.size === 'number') return value;
    } else if (Object.hasOwn(group === 'shape.corner' ? sys.shape.corner : sys[group], name)) return value;
  }
  const tokens = fields(source, { button: schema }, validate);
  const lookup = (group, value) => group[reference(value).split('.').at(-1)];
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

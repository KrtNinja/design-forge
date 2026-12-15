import spec from '../docs/button.json' with { type: 'json' };

export const looks = spec.looks;
export const states = {
  rest: 'Доступна', disabled: 'Недоступна', hover: 'Наведение', focus: 'В фокусе', pressed: 'Нажата',
};

// Наложение цвета с заданной долей в sRGB.
function mix(base, layer, percent) {
  return base.replace(/[a-f\d]{2}/gi, (channel, i) => {
    const a = parseInt(channel, 16);
    const b = parseInt(layer.slice(i, i + 2), 16);
    return Math.round(a + (b - a) * percent / 100).toString(16).padStart(2, '0').toUpperCase();
  });
}

export function buttonColors(colors) {
  const { action, surface, text } = colors;
  return {
    ...colors,
    neutral: mix(surface, text, spec.neutralPercent),
    tonal: mix(surface, action, spec.tonalPercent),
    'tonal-selected': mix(surface, action, 2 * spec.tonalPercent),
  };
}

export function appearance(colors, look, mode, state) {
  const [fill, ink] = looks[look][mode];
  const disabled = state === 'disabled';
  const foreground = disabled ? colors.secondary : colors[ink];
  const border = mode === 'on' ? mix(colors.action, foreground, spec.selectionInkPercent)
    : look === 'outlined' ? colors.outline : null;
  const elevated = look === 'elevated' && !disabled;
  const layer = { hover: spec.hoverPercent, pressed: spec.pressedPercent }[state];
  let background = colors[fill];
  if (disabled) background = ['text', 'outlined'].includes(look) ? null : colors.neutral;
  if (layer) background = mix(background ?? colors.page, colors[ink], layer);
  return {
    background,
    foreground,
    border,
    level: elevated ? (state === 'hover' ? 2 : 1) : 0,
  };
}

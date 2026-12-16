function checkStyle(id, style, rules) {
  const { size, 'line-height': line, weight, tracking } = style;
  if (![size, line, weight, tracking].every(Number.isFinite)) {
    throw new Error(`${id} — укажите числа для size, line-height, weight и tracking`);
  }
  for (const key of rules.positive) {
    if (style[key] <= 0) throw new Error(`${id} — ${key} должен быть больше нуля`);
  }
  const { min, max } = rules.weight;
  if (weight < min || weight > max) throw new Error(`${id} — укажите weight от ${min} до ${max}`);
  const minimum = size * rules.minLineHeightRatio;
  if (line < minimum) throw new Error(`${id} — увеличьте line-height до ${minimum} или больше по typography.rules.json`);
}

function checkEmphasis(id, style, baseId, original, { sameAsBase, greaterThanBase }) {
  for (const field of sameAsBase) {
    if (style[field] !== original[field]) throw new Error(`${id} — сохраните ${field} как у ${baseId}`);
  }
  for (const field of greaterThanBase) {
    if (style[field] <= original[field]) throw new Error(`${id} — увеличьте ${field} относительно ${baseId}`);
  }
}

function checkIcons(tokens, prefix, pairs, icons) {
  for (const [key, icon] of Object.entries(pairs)) {
    const id = `${prefix}.${key}`;
    const side = icons[icon]?.size;
    if (!tokens[id]) throw new Error(`Нет стиля ${id} для иконки ${icon}`);
    if (!Number.isFinite(side) || side <= 0) throw new Error(`${id} — проверьте размер иконки ${icon} в icon-scale.json`);
    if (tokens[id]['line-height'] < side) throw new Error(`${id} — для иконки ${icon} нужна высота строки от ${side}`);
  }
}

export function typeScale(tokens, roles, rules, icons) {
  const { base, emphasized } = rules.variants;
  const unused = new Set(Object.keys(tokens));
  const groups = [];

  for (const { prefix, label } of [base, emphasized]) {
    const styles = [];
    for (const [role, descriptions] of Object.entries(roles)) {
      let previous;
      for (const size of rules.sizesDescending) {
        const key = `${role}-${size}`;
        const id = `${prefix}.${key}`;
        const name = descriptions[size];
        if (typeof name !== 'string' || !name.trim()) throw new Error(`Укажите назначение ${id} в typography-roles.json`);
        if (!unused.delete(id)) throw new Error(`Проверьте наличие и уникальность ${id} в шкале`);
        const style = tokens[id] ?? {};
        checkStyle(id, style, rules);
        if (previous && style.size >= previous.style.size) {
          throw new Error(`${id} — кегль должен быть меньше, чем у ${previous.id}`);
        }
        if (prefix === emphasized.prefix) {
          const baseId = `${base.prefix}.${key}`;
          checkEmphasis(id, style, baseId, tokens[baseId], emphasized);
        }
        previous = { id, name, style };
        styles.push(previous);
      }
    }
    checkIcons(tokens, prefix, rules.icons, icons);
    groups.push({ prefix, label, styles });
  }
  if (unused.size) throw new Error(`Нет роли для ${[...unused].join(', ')}`);
  return groups;
}

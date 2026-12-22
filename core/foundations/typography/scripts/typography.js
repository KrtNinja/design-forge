function checkStyle(id, style, rules) {
  const { size, 'line-height': line, weight } = style;
  for (const key of ['size', 'line-height', 'weight', 'tracking']) {
    if (!Number.isFinite(style[key])) throw new Error(`${id}.${key} — укажите число`);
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

export function typeScale(data, roles, rules, { pairs = false } = {}) {
  const { base, emphasized } = rules.variants;
  const tokens = pairs ? expandStyles(data, rules) : data;
  function sourceName(id) {
    if (!pairs) return id;
    const key = id.split('.').at(-1);
    return id.startsWith(emphasized.prefix + '.') ? key + '.emphasized' : key;
  }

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
        const field = sourceName(id);
        if (!unused.delete(id)) throw new Error(`Проверьте наличие и уникальность ${field} в шкале`);
        const style = tokens[id] ?? {};
        checkStyle(field, style, rules);
        if (previous && style.size >= previous.style.size) {
          throw new Error(`${field} — кегль должен быть меньше, чем у ${sourceName(previous.id)}`);
        }
        if (prefix === emphasized.prefix) {
          const baseId = `${base.prefix}.${key}`;
          checkEmphasis(field, style, sourceName(baseId), tokens[baseId], emphasized);
        }
        previous = { id, name, style };
        styles.push(previous);
      }
    }
    groups.push({ prefix, label, styles });
  }
  if (unused.size) throw new Error(`Нет роли для ${[...unused].map(sourceName).join(', ')}`);
  return groups;
}

function checkFields(id, style, allowed) {
  if (!style || typeof style !== 'object' || Array.isArray(style)) throw new Error(`${id} — нужен объект`);
  for (const key of Object.keys(style)) {
    if (!allowed.includes(key)) throw new Error(`Уберите лишнее поле ${id}.${key}`);
  }
}

// Разворачиваем пару до проверки общих для обоих форматов ограничений.
function expandStyles(pairs, { variants }) {
  const styles = {};
  for (const [key, style] of Object.entries(pairs)) {
    if (key.includes('.')) throw new Error(`${key} — используйте короткое имя пары, например body-medium`);
    checkFields(key, style, ['size', 'line-height', 'weight', 'tracking', 'emphasized', 'comment']);
    const { emphasized, ...base } = style;
    checkFields(`${key}.emphasized`, emphasized, ['weight', 'tracking', 'comment']);
    if (!Object.hasOwn(emphasized, 'weight')) throw new Error(`Добавьте ${key}.emphasized.weight`);
    styles[`${variants.base.prefix}.${key}`] = base;
    styles[`${variants.emphasized.prefix}.${key}`] = { ...base, ...emphasized };
  }
  return styles;
}

function textStyles({ styles }) {
  const tokens = {};
  for (const { id, style } of styles) {
    const { size, 'line-height': line, weight, tracking } = style;
    tokens[id.split('.').at(-1)] = { $value: { size, 'line-height': line, weight, tracking } };
  }
  return tokens;
}

export function typographyTokens([base, emphasized]) {
  return { typescale: { $type: 'typography', ...textStyles(base), emphasized: textStyles(emphasized) } };
}

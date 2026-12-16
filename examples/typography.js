export function typeScale(tokens, roles, rules) {
  const { variants, sizes, positive, minLineHeightRatio } = rules;
  const unused = new Set(Object.keys(tokens));
  const groups = [];

  for (const [prefix, label] of Object.entries(variants)) {
    const styles = [];
    for (const [role, descriptions] of Object.entries(roles)) {
      for (const size of sizes) {
        const id = `${prefix}.${role}-${size}`;
        const name = descriptions[size];
        if (typeof name !== 'string' || !name.trim()) throw new Error(`Укажите назначение ${id} в typography-roles.json`);
        if (!unused.delete(id)) throw new Error(`Проверьте наличие и уникальность ${id} в шкале`);
        const style = tokens[id] ?? {};
        const { size: fontSize, 'line-height': line, weight, tracking } = style;
        if (![fontSize, line, weight, tracking].every(Number.isFinite) ||
            positive.some(key => style[key] <= 0) || line < fontSize * minLineHeightRatio) {
          throw new Error(`Проверьте параметры ${id} по typography.rules.json`);
        }
        styles.push({ id, name, style });
      }
    }
    groups.push({ prefix, label, styles });
  }
  if (unused.size) throw new Error(`Нет роли для ${[...unused].join(', ')}`);
  return groups;
}

export function spacingDistances(steps, roles, rules) {
  const values = new Map();
  for (const { id, units } of steps) {
    if (values.has(id)) throw new Error(`Токен ${id} повторяется в spacing.json`);
    if (!Number.isFinite(units) || (rules && units < rules.minimumUnits)) {
      throw new Error(`Проверьте значение ${id} в spacing.json`);
    }
    values.set(id, units);
  }

  const distances = {};
  for (const { id, token, use } of roles) {
    if (Object.hasOwn(distances, id)) throw new Error(`Роль ${id} повторяется в spacing-roles.json`);
    if (!values.has(token)) throw new Error(`Нет токена ${token} для роли ${id} в spacing.json`);
    if (!use?.trim()) throw new Error(`Укажите назначение ${id} в spacing-roles.json`);
    distances[id] = values.get(token);
  }

  if (rules) {
    const { zeroToken, increasingRoles } = rules;
    if (values.get(zeroToken) !== 0) throw new Error(`Значение ${zeroToken} должно быть нулевым`);
    for (let i = 1; i < increasingRoles.length; i++) {
      const smaller = increasingRoles[i - 1];
      const larger = increasingRoles[i];
      if (!(distances[smaller] < distances[larger])) {
        throw new Error(`По spacing.rules.json отступ ${smaller} должен быть меньше ${larger}`);
      }
    }
  }
  return distances;
}

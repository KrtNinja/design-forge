function checkScale(steps, values, { prefix, percentages }) {
  const baseId = prefix + 100;
  const base = values.get(baseId);
  if (!(base > 0)) throw new Error(`${baseId} — задайте базовый шаг больше нуля в spacing.json`);

  for (const [index, percent] of percentages.entries()) {
    const id = prefix + percent;
    if (!values.has(id)) throw new Error(`Добавьте токен ${id} в spacing.json`);
    if (steps[index].id !== id) {
      throw new Error(`В позиции ${index + 1} нужен ${id}. Сверьте порядок с percentages в spacing.rules.json`);
    }
    const expected = base * (percent / 100);
    // Десятичная дробь из JSON и результат умножения могут различаться на погрешность вычисления.
    if (!Number.isFinite(expected) || Math.abs(values.get(id) - expected) > Number.EPSILON * expected) {
      throw new Error(`${id} — укажите ${percent}% от ${baseId} в поле units. Пересчитайте шкалу без округления`);
    }
  }
  if (steps.length > percentages.length) {
    throw new Error(`Лишний токен ${steps[percentages.length].id} в spacing.json`);
  }
}

function checkRoles(distances, { zeroRole, increasingRoles }) {
  for (const role of [zeroRole, ...increasingRoles]) {
    if (!Object.hasOwn(distances, role)) throw new Error(`Добавьте роль ${role} в spacing-roles.json`);
  }
  if (distances[zeroRole] !== 0) throw new Error(`Для стыка ${zeroRole} выберите токен с нулевым значением`);
  for (let i = 1; i < increasingRoles.length; i++) {
    const smaller = increasingRoles[i - 1];
    const larger = increasingRoles[i];
    if (distances[smaller] >= distances[larger]) {
      throw new Error(`По spacing.rules.json отступ ${smaller} должен быть меньше ${larger}. Проверьте token у обеих ролей`);
    }
  }
}

export function spacingDistances(steps, roles, rules) {
  if (!Array.isArray(steps)) throw new Error('В spacing.json нужен массив записей с id и units');
  const values = new Map();
  for (const step of steps) {
    const { id, units } = step ?? {};
    if (typeof id !== 'string' || !id.trim()) throw new Error('Укажите полное имя токена в поле id в spacing.json');
    if (values.has(id)) throw new Error(`Токен ${id} повторяется в spacing.json`);
    if (!Number.isFinite(units) || units < 0) {
      throw new Error(`${id} — укажите неотрицательное число в поле units в spacing.json`);
    }
    values.set(id, units);
  }
  if (rules) checkScale(steps, values, rules);

  if (!Array.isArray(roles)) throw new Error('В spacing-roles.json нужен массив ролей');
  const distances = {};
  for (const role of roles) {
    const { id, token, use } = role ?? {};
    if (typeof id !== 'string' || !/^[a-z][a-z-]*$/.test(id)) {
      throw new Error(`Проверьте имя роли ${id} в spacing-roles.json`);
    }
    if (Object.hasOwn(distances, id)) throw new Error(`Роль ${id} повторяется в spacing-roles.json`);
    if (!values.has(token)) throw new Error(`Нет токена ${token} для роли ${id} в spacing.json`);
    if (typeof use !== 'string' || !use.trim()) throw new Error(`Укажите назначение ${id} в spacing-roles.json`);
    distances[id] = values.get(token);
  }
  if (rules) checkRoles(distances, rules);
  return distances;
}

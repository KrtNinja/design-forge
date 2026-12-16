export function parseSpacing(source) {
  const tokens = JSON.parse(source);
  // При повторе ключа JSON.parse оставляет последнее значение. Проверяем имена в исходном тексте.
  if (tokens && typeof tokens === 'object' && !Array.isArray(tokens)) {
    const seen = new Set();
    for (const [key] of source.matchAll(/"(?:[^"\\]|\\.)*"(?=\s*:)/g)) {
      const id = JSON.parse(key);
      if (seen.has(id)) throw new Error(`Токен ${id} повторяется в spacing.json`);
      seen.add(id);
    }
  }
  return tokens;
}

function checkScale(tokens, { prefix, percentages }) {
  const baseId = prefix + 100;
  const base = tokens[baseId];
  if (!(base > 0)) throw new Error(`${baseId} — задайте базовый шаг больше нуля в spacing.json`);

  const unused = new Set(Object.keys(tokens));
  for (const percent of percentages) {
    const id = prefix + percent;
    if (!unused.delete(id)) throw new Error(`Добавьте токен ${id} в spacing.json`);
    const expected = base * (percent / 100);
    // Десятичная дробь из JSON и результат умножения могут различаться на погрешность вычисления.
    if (!Number.isFinite(expected) || Math.abs(tokens[id] - expected) > Number.EPSILON * expected) {
      throw new Error(`${id} — укажите ${percent}% от ${baseId}. Пересчитайте шкалу без округления`);
    }
  }
  if (unused.size) throw new Error(`Лишний токен ${[...unused].join(', ')} в spacing.json`);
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

export function spacingDistances(tokens, roles, rules) {
  if (!tokens || typeof tokens !== 'object' || Array.isArray(tokens)) {
    throw new Error('В spacing.json нужен объект с полными именами токенов и числовыми значениями');
  }
  for (const [id, size] of Object.entries(tokens)) {
    if (!Number.isFinite(size) || size < 0) {
      throw new Error(`${id} — укажите неотрицательное число в spacing.json`);
    }
  }
  if (rules) checkScale(tokens, rules);

  if (!Array.isArray(roles)) throw new Error('В spacing-roles.json нужен массив ролей');
  const distances = {};
  for (const role of roles) {
    const { id, token, use } = role ?? {};
    if (typeof id !== 'string' || !/^[a-z][a-z-]*$/.test(id)) {
      throw new Error(`Проверьте имя роли ${id} в spacing-roles.json`);
    }
    if (Object.hasOwn(distances, id)) throw new Error(`Роль ${id} повторяется в spacing-roles.json`);
    if (typeof token !== 'string' || !Object.hasOwn(tokens, token)) {
      throw new Error(`Нет токена ${token} для роли ${id} в spacing.json`);
    }
    if (typeof use !== 'string' || !use.trim()) throw new Error(`Укажите назначение ${id} в spacing-roles.json`);
    distances[id] = tokens[token];
  }
  if (rules) checkRoles(distances, rules);
  return distances;
}

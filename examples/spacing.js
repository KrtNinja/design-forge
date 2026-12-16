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

export function spacingScale(settings, { prefix, percentages }) {
  const baseId = prefix + 100;
  if (!settings || Object.keys(settings).length !== 1 || !Object.hasOwn(settings, baseId)) {
    throw new Error(`В spacing.json нужен объект с единственным ключом ${baseId}`);
  }
  const base = settings[baseId];
  if (!Number.isFinite(base) || base <= 0) {
    throw new Error(`${baseId} — укажите в spacing.json число больше нуля`);
  }
  if (!Array.isArray(percentages) || !percentages.includes(0) || !percentages.includes(100) ||
      percentages.some(p => !Number.isSafeInteger(p) || p < 0) || new Set(percentages).size !== percentages.length) {
    throw new Error('В spacing.rules.json задайте percentages целыми числами от нуля без повторов, включая 0 и 100');
  }

  const tokens = {};
  for (const percent of percentages) {
    const size = base * (percent / 100);
    if (!Number.isFinite(size) || (percent > 0 && size === 0)) {
      throw new Error(`Проверьте размер ${baseId} в spacing.json — не удалось вычислить ${prefix}${percent}`);
    }
    tokens[prefix + percent] = size;
  }
  return tokens;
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
  if (!Array.isArray(roles)) throw new Error('В spacing-roles.json нужен массив ролей');
  const distances = {};
  for (const role of roles) {
    const { id, token, use } = role ?? {};
    if (typeof id !== 'string' || !/^[a-z][a-z-]*$/.test(id)) {
      throw new Error(`Проверьте имя роли ${id} в spacing-roles.json`);
    }
    if (Object.hasOwn(distances, id)) throw new Error(`Роль ${id} повторяется в spacing-roles.json`);
    if (typeof token !== 'string' || !Object.hasOwn(tokens, token)) {
      throw new Error(`Нет токена ${token} для роли ${id}. Сверьте имя с prefix и percentages в spacing.rules.json`);
    }
    if (typeof use !== 'string' || !use.trim()) throw new Error(`Укажите назначение ${id} в spacing-roles.json`);
    distances[id] = tokens[token];
  }
  if (rules) checkRoles(distances, rules);
  return distances;
}

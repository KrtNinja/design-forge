export const isPrefix = value => typeof value === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value);

// Вызываем после проверки синтаксиса. JSON.parse оставляет только последнее значение ключа.
export function* duplicateKeys(source) {
  const objects = [];
  // Читаем строки целиком, чтобы не принять скобки и кавычки в значениях за разметку JSON.
  for (const [token, quoted, colon] of source.matchAll(/("(?:[^"\\]|\\.)*")(\s*:)?|[{}\[\],]/g)) {
    if (token === '{') {
      objects.push({ keys: new Set() });
    } else if (token === '[') {
      objects.push({ key: 0 });
    } else if (token === ',') {
      if (!objects.at(-1).keys) objects.at(-1).key++;
    } else if (token === '}' || token === ']') {
      objects.pop();
    } else if (colon) {
      const current = objects.at(-1);
      current.key = JSON.parse(quoted);
      if (current.keys.has(current.key)) yield objects.map(object => object.key);
      current.keys.add(current.key);
    }
  }
}

export function findDuplicateKey(source) {
  return duplicateKeys(source).next().value?.join('.');
}

export function parseTokens(source, file) {
  const tokens = JSON.parse(source);
  if (tokens && typeof tokens === 'object' && !Array.isArray(tokens)) {
    const duplicate = findDuplicateKey(source);
    if (duplicate !== undefined) throw new Error(`Токен ${duplicate} повторяется в ${file}`);
  }
  return tokens;
}

// До перехода часть исходных файлов содержит полные имена с префиксом продукта.
export function shortNames(scale) {
  return Object.fromEntries(Object.entries(scale).map(([id, value]) => [id.split('.').at(-1), value]));
}

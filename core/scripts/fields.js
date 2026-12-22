// Проверяем обязательные поля в порядке правил. Результат не зависит от порядка ключей на входе.
export function fields(data, schema, convert, path = '') {
  if (typeof schema === 'string') {
    if (schema === 'percentage' && Number.isFinite(data) && data > 0 && data < 100) return data;
    if (schema === 'positive' && Number.isFinite(data) && data > 0) return data;
    if (schema === 'nonnegative' && Number.isFinite(data) && data >= 0) return data;
    const value = convert?.(data, schema, path);
    if (value !== undefined) return value;
    const expected = {
      percentage: 'число больше 0 и меньше 100', positive: 'число больше 0', nonnegative: 'число от 0',
    }[schema] ?? schema;
    throw new Error(`${path} — ожидается ${expected}, получено ${JSON.stringify(data)}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(`${path} — нужен объект`);
  const next = key => path ? path + '.' + key : key;
  for (const key of Object.keys(data)) {
    if (!Object.hasOwn(schema, key)) throw new Error(`Уберите лишнее поле ${next(key)}`);
  }
  return Object.fromEntries(Object.entries(schema).map(([key, rule]) => {
    if (!Object.hasOwn(data, key)) throw new Error(`Добавьте поле ${next(key)}`);
    return [key, fields(data[key], rule, convert, next(key))];
  }));
}

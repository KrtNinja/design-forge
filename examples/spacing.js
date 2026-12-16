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
  for (const percent of [...percentages].sort((a, b) => a - b)) {
    const size = base * (percent / 100);
    if (!Number.isFinite(size) || (percent > 0 && size === 0)) {
      throw new Error(`Проверьте размер ${baseId} в spacing.json — не удалось вычислить ${prefix}${percent}`);
    }
    tokens[prefix + percent] = size;
  }
  return tokens;
}

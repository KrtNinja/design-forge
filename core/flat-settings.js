export function parseFlatSettings(source, file) {
  const tokens = JSON.parse(source);
  // При повторе ключа JSON.parse оставляет последнее значение. Проверяем имена в исходном тексте.
  if (tokens && typeof tokens === 'object' && !Array.isArray(tokens)) {
    const seen = new Set();
    for (const [key] of source.matchAll(/"(?:[^"\\]|\\.)*"(?=\s*:)/g)) {
      const id = JSON.parse(key);
      if (seen.has(id)) throw new Error(`Ключ ${id} повторяется в ${file}`);
      seen.add(id);
    }
  }
  return tokens;
}

import { parseTokens } from '../parse-tokens.js';

export const parseIcons = source => parseTokens(source, 'icons.json');

export function iconScale(tokens, roles, { prefix }) {
  if (!tokens || typeof tokens !== 'object' || Array.isArray(tokens)) {
    throw new Error('В icons.json нужен объект с размерами иконок');
  }
  const unused = new Set(Object.keys(tokens));
  const scale = {};
  for (const [key, { name, scaleWithText }] of Object.entries(roles)) {
    const id = `${prefix}.${key}`;
    if (typeof name !== 'string' || !name.trim() || typeof scaleWithText !== 'boolean') {
      throw new Error(`Проверьте name и scaleWithText для ${key} в icon-roles.json`);
    }
    if (!unused.delete(id)) throw new Error(`В icons.json нет токена ${id}`);
    const size = tokens[id];
    if (!Number.isFinite(size) || size <= 0) {
      throw new Error(`${id} — укажите в icons.json число больше нуля`);
    }
    scale[key] = { id, name, size, scaleWithText };
  }
  if (unused.size) throw new Error(`Лишние ключи в icons.json — ${[...unused].join(', ')}`);
  return scale;
}

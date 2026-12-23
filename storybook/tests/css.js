import assert from 'node:assert/strict';

export function updatedAt(css) {
  const match = css.match(/^updatedAt:(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)$/m);
  assert.ok(match, 'Нужна дата обновления CSS в UTC');
  const date = match[1];
  assert.equal(new Date(date).toISOString(), date);
  assert.ok(css.startsWith(`/*
Не менять файл вручную. Сгенерирован на основе tokens.json дизайн-системы.
updatedAt:${date}
*/
:root {`), 'Проверьте заголовок CSS');
  return date;
}

// На новом пути отличается только время создания. Остальные байты сравниваем как есть.
export function withoutDate(css) {
  return css.replace(updatedAt(css), '');
}

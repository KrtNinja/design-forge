import assert from 'node:assert/strict';
import { pixel } from './browser.js';

// Нулевая точка каждой шкалы — первый пиксель снаружи кнопки.
export function checkBorder(image, box, focused, reason) {
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const sides = {
    слева: n => pixel(image, Math.round(box.x) - 1 - n, y),
    справа: n => pixel(image, Math.round(box.x + box.width) + n, y),
    сверху: n => pixel(image, x, Math.round(box.y) - 1 - n),
    снизу: n => pixel(image, x, Math.round(box.y + box.height) + n),
  };
  for (const [side, at] of Object.entries(sides)) {
    if (focused) {
      assert.notEqual(at(1), at(2), 'Контур слился с зазором ' + side);
      assert.notEqual(at(3), at(4), 'Контур слился с фоном ' + side);
    }
    assert.notEqual(at(-1), at(-2), reason ?? 'Рамка слилась с заливкой ' + side);
    assert.notEqual(at(-1), at(0), reason ?? 'Рамка слилась с фоном ' + side);
  }
}

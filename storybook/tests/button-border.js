import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pixel } from './browser.js';

const { ds } = JSON.parse(readFileSync('storybook-static/tokens.json'));
const focus = ds.sys.state['focus-indicator'];
export const focusDimensions = [focus.thickness + 'px', focus['outer-offset'] + 'px'];
export const focusStart = Math.round(focus['outer-offset']);
export const focusEnd = focusStart + Math.max(1, Math.floor(focus.thickness));
const border = Math.max(1, Math.floor(ds.comp.button.small.outlined.outline.width.$value));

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
      assert.notEqual(at(focusStart - 1), at(focusStart), 'Контур слился с зазором ' + side);
      assert.notEqual(at(focusEnd - 1), at(focusEnd), 'Контур слился с фоном ' + side);
    }
    assert.notEqual(at(-1), at(-1 - border), reason ?? 'Рамка слилась с заливкой ' + side);
    assert.notEqual(at(-1), at(0), reason ?? 'Рамка слилась с фоном ' + side);
  }
}

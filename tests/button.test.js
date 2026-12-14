import assert from 'node:assert/strict';
import test from 'node:test';
import button from '../docs/button.json' with { type: 'json' };
import palette from '../docs/color-pairs.json' with { type: 'json' };
import { aaContrast, contrast } from '../examples/color-contrast.js';
import { colorThemes } from '../examples/color-palette.js';

function overlay(background, ink, percent) {
  return background.replace(/[0-9a-f]{2}/gi, (channel, index) => {
    const base = parseInt(channel, 16);
    const top = parseInt(ink.slice(index, index + 2), 16);
    return Math.round(base + (top - base) * percent / 100).toString(16).padStart(2, '0');
  });
}

for (const { name, colors } of colorThemes(palette)) {
  test(`Контраст надписи на кнопке при наведении и нажатии в теме ${name}`, () => {
    for (const [state, percent] of Object.entries(button.overlayPercent)) {
      for (const [ink, base] of [['on-action', 'action'], ['text', 'page'], ['text', 'surface']]) {
        const background = overlay(colors[base], colors[ink], percent);
        const ratio = contrast(colors[ink], background);
        assert.ok(ratio >= aaContrast.text, `${state}, ${ink} / ${base}: ${ratio}`);
      }
    }
  });
}

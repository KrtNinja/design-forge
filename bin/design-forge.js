#!/usr/bin/env node
import { lstatSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { readFoundations } from '../core/scripts/design.js';
import { replaceGenerated } from '../core/scripts/generate.js';
import { assembleTokens, outputPath } from '../core/scripts/assemble.js';
import { runCommand, save } from '../core/scripts/project.js';

runCommand(import.meta, (command, directory = '.', ...extra) => {
  if (!['build', 'check'].includes(command) || !directory || directory.startsWith('-') || extra.length) {
    throw new Error('Использование: design-forge <build|check> [папка проекта]');
  }
  const root = realpathSync.native(directory);
  const input = join(root, 'foundations');
  const generated = lstatSync(input, { throwIfNoEntry: false }) ? readFoundations(input) : new Map();
  const text = assembleTokens(root, generated);
  if (command === 'check') {
    console.log(`${directory} — исходные данные и связи токенов проверены`);
    return;
  }

  const file = outputPath(root, 'tokens.json');
  replaceGenerated(root, generated.size ? generated : null);
  save(file, text);
  console.log(`${file} — сборка завершена`);
});

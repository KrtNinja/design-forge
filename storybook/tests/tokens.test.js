import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('example-design/tokens.json побайтно совпадает с результатом сборки', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tokens-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, 'tokens.json');
  execFileSync(process.execPath, ['core/build.js', 'example-design/', output]);

  const saved = 'example-design/tokens.json';
  assert.ok(existsSync(saved) && readFileSync(saved).equals(readFileSync(output)),
    `Файл ${saved} отсутствует или устарел. Выполните npm run build-tokens и добавьте результат в Git.`);
});

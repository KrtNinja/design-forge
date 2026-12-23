import { execFileSync } from 'node:child_process';
import { copyFileSync, lstatSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const project = 'example-design';
const json = join(project, 'tokens.json');
const css = 'web/tokens.css';
const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });

function build() {
  const temp = mkdtempSync('.tokens-');
  const next = join(temp, 'tokens.json');
  const styles = join(temp, 'tokens.css');
  const previous = join(temp, 'previous.json');
  let keep = false;
  try {
    run('core/scripts/generate.js', project);
    run('core/scripts/assemble.js', project, '--output', join(process.cwd(), next));
    // Генератор сохраняет дату, если содержимое CSS не изменилось.
    if (lstatSync(css, { throwIfNoEntry: false })?.isFile()) copyFileSync(css, styles);
    run('web/build.js', next, styles);

    // Обе сборки завершены. Если вторую замену выполнить нельзя, возвращаем первый файл.
    const exists = lstatSync(json, { throwIfNoEntry: false });
    if (exists && !exists.isFile()) throw new Error(`${json} — нужен обычный файл`);
    if (exists) copyFileSync(json, previous);
    renameSync(next, json);
    try {
      renameSync(styles, css);
    } catch (error) {
      keep = !!exists;
      if (exists) renameSync(previous, json);
      else rmSync(json);
      keep = false;
      throw error;
    }
  } finally {
    if (keep) console.error(`Копия исходного ${json} сохранена в ${previous}`);
    else {
      try {
        rmSync(temp, { recursive: true, force: true });
      } catch (error) {
        console.warn(`Не удалось удалить временную папку ${temp}. ${error.message}`);
      }
    }
  }
}

try {
  build();
  console.log(`Обновлены ${json} и ${css}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

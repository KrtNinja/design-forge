import { lstatSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { findDuplicateKey, isPrefix } from './parse-tokens.js';

export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function parseObject(source) {
  const data = JSON.parse(source);
  if (!isObject(data)) throw new Error('Нужен объект JSON');
  const duplicate = findDuplicateKey(source);
  if (duplicate !== undefined) throw new Error(`Ключ ${duplicate} повторяется`);
  return data;
}

export function readData(file, parse) {
  try {
    return parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`${file} — файл не найден`);
    if (error.code === 'EISDIR') throw new Error(`${file} — вместо файла указана папка`);
    if (error.code === 'ENOTDIR') throw new Error(`${file} — проверьте путь к папке с данными`);
    if (error.code === 'EACCES') throw new Error(`${file} — нет прав на чтение`);
    if (error instanceof SyntaxError) throw new Error(`${file} — исправьте синтаксис JSON. ${error.message}`);
    throw new Error(`${file} — ${error.message}`);
  }
}

export const configName = '.designconfig.json';

export function projectPrefix(root) {
  const file = join(root, configName);
  if (!lstatSync(file, { throwIfNoEntry: false })) return 'ds';
  if (!statSync(file).isFile()) throw new Error(`${file} — для настроек нужен обычный файл JSON`);
  return readData(file, source => {
    const data = parseObject(source);
    if (Object.keys(data).length !== 1 || !Object.hasOwn(data, 'prefix')) {
      throw new Error('Укажите только поле prefix, например {"prefix":"alpha"}');
    }
    if (!isPrefix(data.prefix)) {
      throw new Error('Начните prefix со строчной латинской буквы. Используйте строчные латинские буквы, цифры и один дефис между словами');
    }
    return data.prefix;
  });
}

export function serialize(tokens) {
  return JSON.stringify(tokens, null, 2) + '\n';
}

export function save(output, text) {
  // Заменяем файл только после полной записи на том же диске.
  let temp;
  try {
    temp = mkdtempSync(join(realpathSync.native(dirname(output)), '.tokens-'));
    const file = join(temp, 'tokens.json');
    writeFileSync(file, text);
    renameSync(file, output);
  } catch (error) {
    throw new Error(`Не удалось записать ${output}. Проверьте путь и права на запись. ${error.code}`);
  } finally {
    try {
      if (temp) rmSync(temp, { recursive: true, force: true });
    } catch (error) {
      console.warn(`Предупреждение. Не удалось удалить временную папку ${temp}. ${error.message}`);
    }
  }
}

// Скрипты ядра можно запускать отдельно и импортировать без запуска команд.
export function runCommand(meta, command) {
  const main = meta.main ?? (process.argv[1] && meta.filename === realpathSync.native(process.argv[1]));
  if (!main) return;
  try {
    command(...process.argv.slice(2));
  } catch (error) {
    if (error instanceof RangeError) console.error('Уменьшите глубину вложенности или размер данных в tokens/');
    else console.error(error.code ? `Проверьте путь и права доступа. ${error.message}` : error.message);
    process.exitCode = 1;
  }
}

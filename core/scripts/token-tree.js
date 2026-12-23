import { duplicateKeys, isPrefix } from './parse-tokens.js';
import { isObject } from './project.js';
import { checkValues, types } from './token-values.js';
import { checkReferences } from './token-links.js';

// Ключ «a.b» внутри JSON и два вложенных ключа a и b — разные пути.
const segment = key => typeof key === 'string' && key.includes('.') ? JSON.stringify(key) : key;

// До объединения различаем пустую группу и отдельный токен. У одного
// токена только один источник, даже когда его тип наследуется из другого файла.
export function mergeTokens(sources, errors) {
  const incomplete = errors.size > 0;
  const root = { children: new Map() };
  const tokens = new Map();
  const invalid = new Set();

  function merge(parent, key, raw, file, duplicates) {
    const name = parent.name ? parent.name + '.' + segment(key) : segment(key);
    if (!isPrefix(key)) {
      errors.add(`${file} — неверное имя ${name}. Используйте строчные латинские буквы, цифры и один дефис между словами`);
      return;
    }
    const group = isObject(raw) && !Object.hasOwn(raw, '$value');
    if (parent === root && !group) {
      errors.add(`${file} — ${name}: в корне нужны именованные группы токенов`);
      invalid.add(name);
      return;
    }
    if (duplicates.has(name)) {
      invalid.add(name);
      return;
    }
    let node = parent.children.get(key);
    if (!node) {
      node = { name, file, raw, duplicates, children: group ? new Map() : null };
      parent.children.set(key, node);
    } else if (!group || !node.children) {
      const problem = group || node.children ? 'конфликт группы и токена' : 'токен определён повторно';
      errors.add(`${node.file} и ${file} — ${name}: ${problem}`);
      invalid.add(name);
      return;
    }
    if (!isObject(raw)) return;
    if (duplicates.has(name + '.$type')) {
      node.badType = true;
    } else if (Object.hasOwn(raw, '$type')) {
      if (!types.has(raw.$type)) {
        errors.add(`${file} — ${name}: неизвестный тип ${JSON.stringify(raw.$type)}`);
        node.badType = true;
      } else if (node.typeFile && node.type !== raw.$type) {
        errors.add(`${node.typeFile} и ${file} — ${name}: разные типы группы ${node.type} и ${raw.$type}`);
        node.badType = true;
      } else if (!node.typeFile) {
        node.type = raw.$type;
        node.typeFile = file;
      }
    }
    if (duplicates.has(name + '.$value')) invalid.add(name);
    for (const [child, value] of Object.entries(raw)) {
      if (child === '$type' || child === '$value') continue;
      if (group) merge(node, child, value, file, duplicates);
      else errors.add(`${file} — ${name}.${child}: у токена с $value не может быть дочерних полей`);
    }
  }

  for (const [file, { source, data }] of sources) {
    if (!isObject(data)) {
      errors.add(`${file} — в корне нужен объект с группами токенов`);
      continue;
    }
    const duplicates = new Set();
    for (const keys of duplicateKeys(source)) {
      const path = keys.map(segment).join('.');
      errors.add(`${file} — ключ ${path} повторяется`);
      duplicates.add(path);
    }
    for (const [key, value] of Object.entries(data)) merge(root, key, value, file, duplicates);
  }

  function collect(group, inherited) {
    const result = {};
    for (const [key, node] of group.children) {
      if (invalid.has(node.name)) continue;
      const type = node.badType ? null : node.type ?? inherited;
      if (node.children) {
        const children = collect(node, type);
        if (Object.keys(children).length) {
          if (node.type) children.$type = node.type;
          result[key] = children;
        }
      } else {
        // Даже при ошибке объявленного типа можно проверить саму ссылку.
        const { name, file, raw, duplicates } = node;
        const value = isObject(raw) ? raw.$value : raw;
        tokens.set(name, { name, file, type, raw, duplicates, value, links: [] });
        result[key] = raw;
      }
    }
    return result;
  }

  const data = collect(root);
  if (!tokens.size && !errors.size) errors.add('Добавьте в tokens/ хотя бы один токен с заданным значением');
  checkValues(tokens, errors, incomplete);
  checkReferences(tokens, invalid, errors, incomplete);
  return data;
}

// Имена объектов сортируем независимо от разбиения по файлам.
// Слои тени остаются в заданном порядке, ссылки сохраняют ближайшую цель.
export function publish(value, prefix) {
  if (Array.isArray(value)) return value.map(item => publish(item, prefix));
  if (isObject(value)) {
    const result = {};
    for (const key of Object.keys(value).sort()) result[key] = publish(value[key], prefix);
    return result;
  }
  if (typeof value === 'string' && value.startsWith('{')) return '{' + prefix + '.' + value.slice(1);
  return value;
}

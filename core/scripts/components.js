import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseObject } from './design.js';
import { isPrefix } from './parse-tokens.js';

function group(value, path, values) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Object.keys(value).length) {
    throw new Error(`${path} — нужен непустой объект`);
  }
  return Object.fromEntries(Object.keys(value).sort().map(key => {
    const name = `${path}.${key}`;
    if (!isPrefix(key)) throw new Error(`Проверьте имя ${name}`);
    const valueAtKey = value[key];
    if (typeof valueAtKey === 'object') return [key, group(valueAtKey, name, values)];
    if (!Number.isFinite(valueAtKey) && !(typeof valueAtKey === 'string' &&
        /^(?:[a-z][a-z0-9-]*|#[a-f0-9]{6}|\{[a-z0-9.-]+\})$/i.test(valueAtKey))) {
      throw new Error(`${name} — укажите число, цвет, ключевое слово или полное имя токена в фигурных скобках`);
    }
    values.set(name, valueAtKey);
    return [key, valueAtKey];
  }));
}

// Цвет по темам и тень из нескольких слоёв читают целиком. У стиля допустимы и отдельные поля.
function systemToken(sys, path) {
  const keys = path.split('.');
  let value = sys;
  for (const key of keys) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || !Object.hasOwn(value, key)) return false;
    value = value[key];
  }
  if (keys[0] === 'color') return keys.length === 2;
  return value === null || typeof value === 'number' || Array.isArray(value) ||
    (keys[0] === 'typescale' && typeof value.size === 'number');
}

// Проверяем связи после чтения всех файлов, не заменяя ссылки значениями.
function checkReferences(values, prefix, sys) {
  const edges = new Map();
  const roles = new Map();
  const system = prefix + '.sys.';
  const location = name => `components/${name.split('.')[2]}.json — ${name}`;
  for (const [name, value] of values) {
    // Любая замена, в том числе число или цвет, прерывает исходную цепочку.
    const [, base, role, field] = name.match(/^([^.]+\.comp\.[^.]+\.[^.]+)\.role\.([^.]+)\.(.+)$/) ?? [];
    if (base) {
      const key = base + '.role.' + role;
      if (!roles.has(key)) roles.set(key, new Map());
      roles.get(key).set(base + '.' + field, name);
    }
    if (typeof value !== 'string' || !value.startsWith('{')) continue;
    const target = value.slice(1, -1);
    if (target.startsWith(system) && systemToken(sys, target.slice(system.length))) continue;
    if (!values.has(target)) {
      const hint = target.startsWith(system + 'state.') && !sys.state ? 'Добавьте foundations/state.json' :
        `Проверьте имя токена и префикс ${prefix}`;
      throw new Error(`${location(name)} — не найдена цель ссылки ${value}. ${hint}`);
    }
    edges.set(name, target);
  }
  function checkCycles(start, overrides) {
    const seen = new Set();
    let path = start;
    while (path) {
      if (seen.has(path)) throw new Error(`${location(start)} — цикл ссылок через ${path}`);
      seen.add(path);
      path = overrides?.get(path) ?? edges.get(path);
    }
  }
  for (const name of edges.keys()) checkCycles(name);
  for (const changes of roles.values()) {
    for (const name of changes.values()) checkCycles(name, changes);
  }
}

export function componentTokens(directory, input, prefix, sys) {
  if (!lstatSync(directory, { throwIfNoEntry: false })) return;
  const files = readdirSync(directory).filter(file => /\.json$/i.test(file)).sort();
  if (!files.length) return;
  const values = new Map();
  const comp = Object.fromEntries(files.map(file => input(join(directory, file), source => {
    const name = file.slice(0, -5);
    const data = parseObject(source);
    if (!isPrefix(name) || file !== name + '.json') throw new Error('Проверьте имя файла компонента');
    if (Object.keys(data).length !== 1 || !Object.hasOwn(data, name)) {
      throw new Error(`В корне нужен единственный ключ ${name}`);
    }
    return [name, group(data[name], `${prefix}.comp.${name}`, values)];
  })));
  checkReferences(values, prefix, sys);
  return comp;
}

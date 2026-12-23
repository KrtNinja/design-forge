const styleFields = new Map([
  ['size', 'dimension'], ['line-height', 'dimension'], ['weight', 'number'], ['tracking', 'dimension'],
]);

// Сначала ищем самостоятельный токен. У группы могут быть свои токены
// с именами light, dark или size. Внутри значения доступны лишь поля стиля.
function destinations(tokens, invalid, errors, incomplete) {
  function ambiguous(path) {
    for (const name of invalid) {
      if (path === name || path.startsWith(name + '.')) return true;
    }
    return incomplete;
  }
  const roles = new Map();
  for (const { name, links, file } of tokens.values()) {
    for (const link of links) {
      const { target } = link;
      const split = target.lastIndexOf('.');
      const parent = target.slice(0, split);
      if (tokens.has(target)) {
        link.id = target;
      } else if (split > 0 && tokens.has(parent)) {
        link.id = parent;
        link.field = target.slice(split + 1);
      } else if (!ambiguous(target)) {
        errors.add(`${file} — ${link.path}: нет токена {${target}}. Проверьте путь без префикса`);
      }
    }
    const parts = name.split('.');
    if (parts[0] !== 'comp' || parts[3] !== 'role') continue;
    const role = parts.slice(0, 5).join('.');
    const target = [...parts.slice(0, 3), ...parts.slice(5)].join('.');
    if (parts.length < 6 || parts[5] === 'role' || !tokens.has(target)) {
      if (!ambiguous(target)) {
        errors.add(`${file} — ${name}: роль должна заменять существующий токен целиком. Проверьте ${target}`);
      }
      continue;
    }
    if (!roles.has(role)) roles.set(role, new Map());
    roles.get(role).set(target, name);
  }
  return roles;
}

// В каждом варианте проверяем всю цепочку, включая промежуточные ссылки
// и вложенные цвета. Выбранные замены действуют одновременно.
function resolve(tokens, errors, overrides, baseErrors = errors) {
  const resolved = new Map();
  const active = new Map();
  const stack = [];
  function enter(name) {
    const replacement = overrides?.get(name);
    const links = replacement === undefined ? tokens.get(name).links : [{ id: replacement }];
    active.set(name, stack.length);
    stack.push({ name, links, next: 0 });
  }

  for (const start of tokens.keys()) {
    if (resolved.has(start)) continue;
    enter(start);
    while (stack.length) {
      const frame = stack.at(-1);
      if (frame.next < frame.links.length) {
        const { id } = frame.links[frame.next++];
        if (!id || resolved.has(id)) continue;
        if (active.has(id)) {
          // При выборе роли обход может войти в тот же цикл с другой стороны.
          // Сохраняем направление, начиная с наименьшего имени.
          const names = stack.slice(active.get(id)).map(item => item.name);
          const start = names.reduce((first, name, i) => name < names[first] ? i : first, 0);
          const cycle = [...names.slice(start), ...names.slice(0, start)];
          const files = new Set(cycle.map(path => tokens.get(path).file));
          // При другом входе обход может впервые найти пересекающийся
          // базовый цикл. Роль влияет лишь на цикл с заменой внутри него.
          const issues = overrides && cycle.some(name => overrides.has(name)) ? errors : baseErrors;
          issues.add(`${[...files].join(', ')} — цикл ссылок: ${cycle.join(' → ')} → ${cycle[0]}`);
        } else {
          enter(id);
        }
        continue;
      }

      const { name, links } = stack.pop();
      active.delete(name);
      const token = tokens.get(name);
      let result = token.alias || overrides?.has(name) ? undefined : token;
      for (const link of links) {
        let value = resolved.get(link.id);
        if (!value?.type) continue;
        const origin = `${token.file} — ${link.path}: ссылка {${link.target}} (${tokens.get(link.id).file})`;
        if (link.field) {
          if (value.type !== 'typography' || !styleFields.has(link.field)) {
            errors.add(`${origin} — доступны только поля стиля текста`);
            continue;
          }
          value = { type: styleFields.get(link.field) };
        }
        if (link.expected && link.expected !== value.type) {
          errors.add(`${origin} — нужен тип ${link.expected}, получен ${value.type}`);
          continue;
        }
        if (link.constant && value.themed) {
          errors.add(`${origin} — внутри темы нужен постоянный цвет. Проверьте ${value.name} в ${value.file}`);
        }
        if (token.alias || overrides?.has(name)) result = value;
      }
      resolved.set(name, token.type === null ? undefined : result);
    }
  }
  return resolved;
}

export function checkReferences(tokens, invalid, errors, incomplete) {
  const roles = destinations(tokens, invalid, errors, incomplete);
  const base = resolve(tokens, errors);
  for (const [role, changes] of roles) {
    for (const [target, name] of changes) {
      const expected = base.get(target)?.type;
      const actual = base.get(name)?.type;
      if (!expected || !actual || expected !== actual) {
        // Недостоверная замена обрывает цепочку. Возврат к исходному
        // свойству мог бы создать цикл, которого после исправления нет.
        changes.set(target, null);
        if (actual && expected) {
          errors.add(`${tokens.get(name).file} — ${name}: роль меняет тип ${target} (${tokens.get(target).file}) с ${expected} на ${actual}`);
        }
      }
    }
    // У повторного определения нет единственного значения. Оно могло
    // заменить как один токен, так и несколько токенов в общей ветке.
    for (const name of invalid) {
      if (!name.startsWith(role + '.')) continue;
      const path = name.split('.').filter((_, i) => i !== 3 && i !== 4).join('.');
      for (const target of tokens.keys()) {
        if (target === path || target.startsWith(path + '.')) changes.set(target, null);
      }
    }
    const issues = new Set();
    resolve(tokens, issues, changes, errors);
    for (const issue of issues) {
      if (!errors.has(issue)) errors.add(`${issue} при выборе ${role}`);
    }
  }
}

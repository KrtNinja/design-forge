import { execFileSync } from 'node:child_process';
import {
  cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { parameters } from './values.js';

const buttonFile = 'tokens/comp/button.json';
const buttonArticle = 'docs/components/button/README.md';
const index = 'docs/README.md';
const both = ['light', 'dark'];

const badgeArticle = 'docs/components/badge/README.md';
function temporary(t) {
  const root = mkdtempSync(join(tmpdir(), 'templates-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

export function contents(root) {
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(item => item.isFile()).map(item => {
      const file = join(item.parentPath, item.name);
      return [relative(root, file), readFileSync(file)];
    }));
}

export function project(t) {
  const cwd = temporary(t);
  const path = file => join(cwd, file);
  cpSync('core', path('core'), { recursive: true });
  function write(file, value) {
    mkdirSync(dirname(path(file)), { recursive: true });
    writeFileSync(path(file), typeof value === 'string' ? value : JSON.stringify(value));
  }
  const read = file => readFileSync(path(file), 'utf8');
  const run = (script, ...args) => execFileSync(process.execPath, [`core/scripts/${script}.js`, ...args], { cwd });
  function handoff() {
    const root = temporary(t);
    for (const part of ['docs', 'resources', 'tokens.json']) cpSync(path(part), join(root, part), { recursive: true });
    return root;
  }
  return { cwd, path, read, write, run, handoff };
}

// Состав поставки задаём независимо от шаблонов. Макеты файлов нужны только для проверки путей.
export function design(t, { themes = both, button = true } = {}) {
  const app = project(t);
  const { path, read, write, run } = app;
  run('copy-docs', 'templates/', ...button ? ['button'] : []);
  for (const part of readdirSync(path('templates'))) renameSync(path('templates/' + part), path(part));
  const { state, ...data } = parameters();
  const palette = data.colors.palette.themes;
  data.colors.palette.themes = Object.fromEntries(themes.map(key => [key, palette[key]]));
  for (const colors of Object.values(data.colors.palette.themes)) colors['on-warning-container'] = '#703100';
  for (const [name, values] of Object.entries(data)) write('foundations/' + name + '.json', values);
  let text = read(index);
  if (!button) {
    rmSync(path('docs/foundations/state'), { recursive: true });
    text = text.replace(/^- .*\(foundations\/state\/README\.md\).*$/m, '');
  }
  const names = themes.map(name => '`' + name + '`').join(', ');
  write(index, text.replace(/^Доступные темы .*$/m, 'Темы — ' + names + '.')
    .replace(/^Файлы шрифтов .*$/m, '[Текст, 400 и 500](../resources/fonts/text.ttf). [Добавить](../resources/icons/add.svg).'));
  write('resources/icons/add.svg', '<svg xmlns="http://www.w3.org/2000/svg"><path d="M1 4h6M4 1v6"/></svg>');
  write('resources/fonts/text.ttf', 'Контрольный файл шрифта');
  run('generate', '.');
  return app;
}

export function withBadge(t) {
  const app = design(t);
  const { read, write, run } = app;
  const { filled, outlined, small, motion } = JSON.parse(read(buttonFile)).comp.button;
  outlined.role.warning['label-text'].color = '{signal.ink}';
  write(buttonFile, { comp: { button: { filled, outlined, small, motion } } });
  write(buttonArticle, `# Кнопка

Используйте Filled для главного действия, Outlined для дополнительного. Доступен только размер S.
В [токенах](../../../tokens.json) сверьте минимум высоты \`comp.button.small.container.min-height\`
и стиль \`comp.button.small.label-text\`. При переносе растёт высота. Иконка следует за первой строкой.
[Шрифт и иконка](../../README.md#темы-и-ресурсы).

Проверьте, что при выборе warning у Outlined цвет подписи меняется на \`comp.button.outlined.role.warning.label-text.color\`,
а рамка сохраняет цвет \`comp.button.outlined.outline.color\`. Enter и пробел запускают действие один раз.
`);
  write('tokens/signal.json', { signal: {
    blue: { $type: 'color', light: '#17314A', dark: '#243355' },
    ink: { $type: 'color', $value: { light: '{signal.blue.light}', dark: '{signal.blue.dark}' } },
    short: { $type: 'duration', $value: 140 },
    label: '{comp.button.small.label-text}',
    caption: '{comp.button.outlined.icon.color}',
  } });
  write('tokens/comp/badge.json', { comp: { badge: {
    fade: '{signal.short}', gap: '{sys.measurement.space50}', style: '{signal.label}', color: '{signal.caption}',
    icon: '{comp.badge.style.line-height}', warning: '{comp.button.outlined.role.warning.label-text.color}',
  } } });
  write(index, read(index).replace('## Компоненты', '## Компоненты\n\n- [Метка](components/badge/README.md)'));
  write(badgeArticle, `# Метка

Показывает статус текстом и не получает фокус. Возьмите [значения](../../../tokens.json),
[шрифт и иконку](../../README.md#темы-и-ресурсы). Цвет задаёт \`comp.badge.color\`.
Длительность появления \`comp.badge.fade\` совпадает с общей длительностью \`signal.short\`.

Примените стиль подписи целиком. Сверьте кегль \`comp.badge.style.size\`, высоту строки
\`comp.badge.style.line-height\`, насыщенность \`comp.badge.style.weight\` и интервал \`comp.badge.style.tracking\`.

## Критерии приёмки

1. Расстояние от иконки до текста равно \`comp.badge.gap\`. Без иконки промежуток исчезает.
2. При переносе и увеличении текста до 200 % видна вся подпись.
`);
  run('assemble', '.');
  return app;
}

import { Marked } from 'marked';
import { colorScheme, colorThemes } from './color-palette.js';

// В Markdown ссылки на шкалы нужны для чтения в репозитории.
// В Storybook сами шкалы уже показаны рядом с текстом.
const markdown = new Marked({
  renderer: {
    link({ href, tokens }) {
      const label = this.parser.parseInline(tokens);
      return href.startsWith('https://')
        ? `<a href="${href}" target="_blank" rel="noopener">${label}</a>`
        : label;
    },
  },
});

function resolveValues(source, scheme, type) {
  const values = {
    contrast: Object.fromEntries(Object.entries(scheme.contrast)
      .map(([key, ratio]) => [key, ratio.toLocaleString('ru-RU') + ':1'])),
    type: Object.fromEntries(Object.entries(type)
      .map(([key, { size, line, weight }]) => [key, `с кеглем ${size}, высотой строки ${line} и насыщенностью ${weight}`])),
  };
  return source.replace(/`(contrast|type)\.([\w-]+)`/g, (_, group, name) => {
    if (!Object.hasOwn(values[group], name)) throw new Error(`Нет значения ${group}.${name} в docs`);
    return values[group][name];
  });
}

function rulesFrom(source) {
  const rules = {};
  const blocks = source.split(/^<!-- rule:([\w-]+) -->\s*$/m);
  for (let i = 1; i < blocks.length; i += 2) {
    const key = blocks[i];
    const text = blocks[i + 1].split(/^#{1,6} /m, 1)[0].trim();
    if (!text || Object.hasOwn(rules, key)) throw new Error(`Проверьте правило «${key}» в docs`);
    rules[key] = markdown.parse(text).trim();
  }
  return rules;
}

async function read(path) {
  const response = await fetch(`./docs/${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`docs/${path} — HTTP ${response.status}`);
  return path.endsWith('.json') ? response.json() : response.text();
}

export async function loadDocuments(pagePath) {
  const [source, index, roles, { palette }, colorRules, type, icons, spacing, geometry, levels, web, page] = await Promise.all([
    read('design-system-foundations.md'), read('colors/color.md'), read('colors/color-roles.json'),
    read('colors/colors.json'), read('colors/colors.rules.json'), read('typography-scale.json'),
    read('icon-scale.json'), read('spacing-scale.json'), read('geometry-scale.json'),
    read('elevation-scale.json'), read('web.json'), pagePath && read(pagePath),
  ]);

  const scheme = colorScheme(palette, roles, colorRules);
  const rules = rulesFrom(resolveValues(source, scheme, type));
  const indexTokens = markdown.lexer(index);
  const colorTitle = indexTokens[0].text;
  rules.color = markdown.parser(indexTokens.filter(token => token.type === 'paragraph'));
  const navigation = indexTokens.filter(token => token.type === 'list');
  const content = page && resolveValues(page, scheme, type);
  const themes = colorThemes(scheme);
  const steps = [...spacing.layout, ...spacing.detail];
  const distances = Object.fromEntries(steps.map(({ id, units }) => [id, units]));
  const radii = Object.fromEntries(geometry.map(({ id, units }) => [id, units]));
  const depth = Object.fromEntries(levels.map(({ id, level }) => [id, level]));
  return { rules, scheme, themes, colorTitle, navigation, content, type, icons, spacing, distances, geometry, radii, levels, depth, web };
}

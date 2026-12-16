import { Marked } from 'marked';
import { typeScale } from './typography.js';
import { parseSpacing, spacingDistances, spacingScale } from './spacing.js';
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

function resolveContrast(source, scheme) {
  return source.replace(/`contrast\.([\w-]+)`/g, (_, name) => {
    if (!Object.hasOwn(scheme.contrast, name)) throw new Error(`Нет значения contrast.${name} в docs`);
    return scheme.contrast[name].toLocaleString('ru-RU') + ':1';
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

async function read(path, parse) {
  const response = await fetch(`./docs/${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`docs/${path} — HTTP ${response.status}`);
  if (parse) return parse(await response.text());
  if (path.endsWith('.json')) return response.json();

  // Вводную для обзора начинаем с заголовка. Пропускаем пустые строки и комментарии редактора.
  const source = await response.text();
  return source.trimStart().replace(/^(?:<!--(?!\s*(?:demo|rule):).*?-->\s*)+/s, '');
}

export const typographyPage = 'typography/typography.md';
export const spacingPage = 'spacing/spacing.md';

export async function loadDocuments({ pagePath, overview } = {}) {
  const withScale = pagePath === typographyPage;
  const [source, index, roles, { palette }, colorRules, type, icons, spacingBase, spacingRoles, spacingRules,
    geometry, levels, web, page, typeRoles, typeRules, typeIntro, spacingIntro] = await Promise.all([
    read('design-system-foundations.md'), read('colors/color.md'), read('colors/color-roles.json'),
    read('colors/colors.json'), read('colors/colors.rules.json'), read('typography/typography.json'),
    read('icon-scale.json'), read('spacing/spacing.json', parseSpacing), read('spacing/spacing-roles.json'), read('spacing/spacing.rules.json'),
    read('geometry-scale.json'), read('elevation-scale.json'), read('web.json'), pagePath && read(pagePath),
    withScale && read('typography/typography-roles.json'), withScale && read('typography/typography.rules.json'),
    overview && read(typographyPage), overview && read(spacingPage),
  ]);

  const scheme = colorScheme(palette, roles, colorRules);
  const scale = withScale && typeScale(type, typeRoles, typeRules, icons);
  const rules = rulesFrom(source);
  const indexTokens = markdown.lexer(index);
  const colorTitle = indexTokens[0].text;
  const navigation = indexTokens.filter(token => token.type === 'list');
  const titles = { color: colorTitle };
  if (overview) {
    for (const [name, text] of Object.entries({ typography: typeIntro, spacing: spacingIntro })) {
      const intro = markdown.lexer(text);
      titles[name] = intro[0].text;
      rules[name] = markdown.parser(intro.filter(t => t.type === 'paragraph').slice(0, 1));
    }
    rules.color = markdown.parser(indexTokens.filter(token => token.type === 'paragraph'));
  }
  const content = page && resolveContrast(page, scheme);
  const themes = colorThemes(scheme);
  const spacing = spacingScale(spacingBase, spacingRules);
  const distances = spacingDistances(spacing, spacingRoles, pagePath === spacingPage && spacingRules);
  const radii = Object.fromEntries(geometry.map(({ id, size }) => [id, size]));
  const depth = Object.fromEntries(levels.map(({ id, level }) => [id, level]));
  return { rules, scheme, themes, colorTitle, navigation, pagePath, content, type, titles, scale,
    icons, spacing, spacingRoles, distances, geometry, radii, levels, depth, web };
}

import { Marked } from 'marked';
import { iconScale, parseIcons } from '../../core/icons/icons.js';
import { typeScale } from '../../core/typography/typography.js';
import { parseSpacing, spacingScale } from '../../core/spacing/spacing.js';
import { colorScheme, colorThemes } from '../../core/colors/color-palette.js';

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
    if (!Object.hasOwn(scheme.contrast, name)) throw new Error(`Нет значения contrast.${name} в правилах`);
    return scheme.contrast[name].toLocaleString('ru-RU') + ':1';
  });
}

function rulesFrom(source) {
  const rules = {};
  const blocks = source.split(/^<!-- rule:([\w-]+) -->\s*$/m);
  for (let i = 1; i < blocks.length; i += 2) {
    const key = blocks[i];
    const text = blocks[i + 1].split(/^#{1,6} /m, 1)[0].trim();
    if (!text || Object.hasOwn(rules, key)) throw new Error(`Проверьте правило «${key}» в design-system-foundations.md`);
    rules[key] = markdown.parse(text).trim();
  }
  return rules;
}

async function read(path, parse) {
  const response = await fetch(`./${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${path} — HTTP ${response.status}`);
  if (parse) return parse(await response.text());
  if (path.endsWith('.json')) return response.json();

  // Вводную для обзора начинаем с заголовка. Пропускаем пустые строки и комментарии редактора.
  const source = await response.text();
  return source.trimStart().replace(/^(?:<!--(?!\s*(?:demo|rule):).*?-->\s*)+/s, '');
}

export const iconsPage = 'core/icons/icons.md';
export const typographyPage = 'core/typography/typography.md';
export const spacingPage = 'core/spacing/spacing.md';
export const designFiles = {
  color: 'example/design/colors.json',
  icons: 'example/design/icons.json',
  typography: 'example/design/typography.json',
  spacing: 'example/design/spacing.json',
};

export async function loadDocuments({ pagePath, overview } = {}) {
  const withScale = pagePath === typographyPage || pagePath === iconsPage;
  const [source, index, roles, { palette }, colorRules, type, iconTokens, iconRoles, iconRules, spacingBase, spacingRules,
    geometry, levels, web, page, typeRoles, typeRules, typeIntro, spacingIntro, iconsIntro] = await Promise.all([
    read('docs/design-system-foundations.md'), read('core/colors/color.md'), read('core/colors/color-roles.json'),
    read(designFiles.color), read('core/colors/colors.rules.json'), read(designFiles.typography),
    withScale && read(designFiles.icons, parseIcons), withScale && read('core/icons/icon-roles.json'),
    withScale && read('core/icons/icons.rules.json'), read(designFiles.spacing, parseSpacing), read('core/spacing/spacing.rules.json'),
    read('docs/geometry-scale.json'), read('docs/elevation-scale.json'), read('docs/web.json'), pagePath && read(pagePath),
    withScale && read('core/typography/typography-roles.json'), withScale && read('core/typography/typography.rules.json'),
    overview && read(typographyPage), overview && read(spacingPage), overview && read(iconsPage),
  ]);

  const scheme = colorScheme(palette, roles, colorRules);
  const icons = withScale && iconScale(iconTokens, iconRoles, iconRules);
  const scale = withScale && typeScale(type, typeRoles, typeRules, icons);
  const rules = rulesFrom(source);
  const indexTokens = markdown.lexer(index);
  const colorTitle = indexTokens[0].text;
  const navigation = indexTokens.filter(token => token.type === 'list');
  const titles = { color: colorTitle };
  if (overview) {
    for (const [name, text] of Object.entries({ typography: typeIntro, spacing: spacingIntro, icons: iconsIntro })) {
      const intro = markdown.lexer(text);
      titles[name] = intro[0].text;
      rules[name] = markdown.parser(intro.filter(t => t.type === 'paragraph').slice(0, 1));
    }
    rules.color = markdown.parser(indexTokens.filter(token => token.type === 'paragraph'));
  }
  const content = page && resolveContrast(page, scheme);
  const themes = colorThemes(scheme);
  const spacing = spacingScale(spacingBase, spacingRules);
  const radii = Object.fromEntries(geometry.map(({ id, size }) => [id, size]));
  const depth = Object.fromEntries(levels.map(({ id, level }) => [id, level]));
  return { rules, scheme, themes, colorTitle, navigation, pagePath, content, type, titles, scale,
    icons, spacing, geometry, radii, levels, depth, web };
}

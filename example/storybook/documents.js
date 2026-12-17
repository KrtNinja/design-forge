import { Marked } from 'marked';
import { elevationScale, parseElevation } from '../../core/elevation/elevation.js';
import { parseShape, shapeScale } from '../../core/shape/shape.js';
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
export const elevationPage = 'core/elevation/elevation.md';
export const spacingPage = 'core/spacing/spacing.md';
export const shapePage = 'core/shape/shape.md';
export const designFiles = {
  color: 'example/design/colors.json',
  typography: 'example/design/typography.json',
  spacing: 'example/design/spacing.json',
  shape: 'example/design/shape.json',
  elevation: 'example/design/elevation.json',
};

async function readElevation() {
  const [elevation, rules] = await Promise.all([
    read(designFiles.elevation, parseElevation), read('core/elevation/elevation.rules.json'),
  ]);
  return { elevation, levels: rules.levels, depth: elevationScale(elevation, rules) };
}

export async function loadDocuments({ pagePath, overview } = {}) {
  const withScale = pagePath === typographyPage;
  const withElevation = pagePath === elevationPage || pagePath === 'core/colors/color-roles.md';
  const [source, index, roles, { palette }, colorRules, type, spacingBase, spacingRules,
    shape, shapeRules, shadows, web, page, typeRoles, typeRules, typeIntro, spacingIntro, shapeIntro, iconsIntro, elevationIntro] = await Promise.all([
    read('docs/design-system-foundations.md'), read('core/colors/color.md'), read('core/colors/color-roles.json'),
    read(designFiles.color), read('core/colors/colors.rules.json'), read(designFiles.typography),
    read(designFiles.spacing, parseSpacing), read('core/spacing/spacing.rules.json'),
    read(designFiles.shape, parseShape), read('core/shape/shape.rules.json'),
    withElevation && readElevation(), read('docs/web.json'), pagePath && read(pagePath),
    withScale && read('core/typography/typography-roles.json'), withScale && read('core/typography/typography.rules.json'),
    overview && read(typographyPage), overview && read(spacingPage), overview && read(shapePage), overview && read(iconsPage),
    overview && read(elevationPage),
  ]);

  const scheme = colorScheme(palette, roles, colorRules);
  const scale = withScale && typeScale(type, typeRoles, typeRules);
  const rules = rulesFrom(source);
  const indexTokens = markdown.lexer(index);
  const colorTitle = indexTokens[0].text;
  const navigation = indexTokens.filter(token => token.type === 'list');
  const titles = { color: colorTitle };
  if (overview) {
    for (const [name, text] of Object.entries({ typography: typeIntro, spacing: spacingIntro, shape: shapeIntro, icons: iconsIntro, elevation: elevationIntro })) {
      const intro = markdown.lexer(text);
      titles[name] = intro[0].text;
      rules[name] = markdown.parser(intro.filter(t => t.type === 'paragraph').slice(0, 1));
    }
    rules.color = markdown.parser(indexTokens.filter(token => token.type === 'paragraph'));
  }
  const content = page && resolveContrast(page, scheme);
  const themes = colorThemes(scheme);
  const spacing = spacingScale(spacingBase, spacingRules);
  const corners = shapeScale(shape, shapeRules);
  const radii = Object.fromEntries(Object.entries(corners).map(([id, size]) => [id.slice(shapeRules.prefix.length), size]));
  return { rules, scheme, themes, colorTitle, navigation, pagePath, content, type, titles, scale,
    spacing, radii, ...shadows, web };
}

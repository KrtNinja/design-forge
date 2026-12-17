import { Marked } from 'marked';
import { topics } from './styles.js';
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

async function read(path, parse) {
  const response = await fetch(`./${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${path} — HTTP ${response.status}`);
  if (parse) return parse(await response.text());
  if (path.endsWith('.json')) return response.json();

  // Вводную для обзора начинаем с заголовка. Пропускаем пустые строки и комментарии редактора.
  const source = await response.text();
  return source.trimStart().replace(/^(?:<!--(?!\s*demo:).*?-->\s*)+/s, '');
}

async function readOverview() {
  return Promise.all(Object.values(topics).map(async topic => {
    const tokens = markdown.lexer(await read(topic.page));
    const paragraph = tokens.find(token => token.type === 'paragraph');
    if (tokens[0]?.type !== 'heading' || !paragraph) {
      throw new Error(`Для карточки в ${topic.page} нужны заголовок и вводный абзац`);
    }
    return { ...topic, title: tokens[0].text, intro: markdown.parser([paragraph]) };
  }));
}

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
  const withScale = pagePath === topics.typography.page;
  const withElevation = pagePath === topics.elevation.page || pagePath === 'core/colors/color-roles.md';
  const [cards, index, roles, { palette }, colorRules, type, spacingBase, spacingRules,
    shape, shapeRules, shadows, web, page, typeRoles, typeRules] = await Promise.all([
    overview && readOverview(), pagePath?.startsWith('core/colors/') && read(topics.color.page),
    read('core/colors/color-roles.json'),
    read(designFiles.color), read('core/colors/colors.rules.json'), read(designFiles.typography),
    read(designFiles.spacing, parseSpacing), read('core/spacing/spacing.rules.json'),
    read(designFiles.shape, parseShape), read('core/shape/shape.rules.json'),
    withElevation && readElevation(), read('example/config/web.json'), pagePath && read(pagePath),
    withScale && read('core/typography/typography-roles.json'), withScale && read('core/typography/typography.rules.json'),
  ]);

  const scheme = colorScheme(palette, roles, colorRules);
  const scale = withScale && typeScale(type, typeRoles, typeRules);
  const indexTokens = index ? markdown.lexer(index) : [];
  const colorTitle = indexTokens[0]?.text;
  const navigation = indexTokens.filter(token => token.type === 'list');
  const content = page && resolveContrast(page, scheme);
  const themes = colorThemes(scheme);
  const spacing = spacingScale(spacingBase, spacingRules);
  const corners = shapeScale(shape, shapeRules);
  const radii = Object.fromEntries(Object.entries(corners).map(([id, size]) => [id.slice(shapeRules.prefix.length), size]));
  return { cards, scheme, themes, colorTitle, navigation, pagePath, content, type, scale,
    spacing, radii, ...shadows, web };
}

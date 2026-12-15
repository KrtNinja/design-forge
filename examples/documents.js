import { Marked } from 'marked';
import { colorThemes } from './color-palette.js';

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

function rulesFrom(source, scheme, type) {
  const values = {
    roleNames: scheme.roleNames,
    contrast: Object.fromEntries(Object.entries(scheme.contrast)
      .map(([key, ratio]) => [key, ratio.toLocaleString('ru-RU') + ':1'])),
    type: Object.fromEntries(Object.entries(type)
      .map(([key, { size, line, weight }]) => [key, `с кеглем ${size}, высотой строки ${line} и насыщенностью ${weight}`])),
  };
  const rules = {};
  const blocks = source.split(/^<!-- rule:([\w-]+) -->\s*$/m);
  for (let i = 1; i < blocks.length; i += 2) {
    const key = blocks[i];
    const text = blocks[i + 1].split(/^#{1,6} /m, 1)[0].trim();
    if (!text || Object.hasOwn(rules, key)) throw new Error(`Проверьте правило «${key}» в docs`);
    const resolved = text.replace(/`([\w-]+)\.([\w-]+)`/g, (_, group, name) => {
      if (!Object.hasOwn(values[group] ?? {}, name)) throw new Error(`Нет значения ${group}.${name} в docs`);
      return values[group][name];
    });
    rules[key] = markdown.parse(resolved).trim();
  }
  return rules;
}

async function read(path) {
  const response = await fetch(`./docs/${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`docs/${path} — HTTP ${response.status}`);
  return path.endsWith('.json') ? response.json() : response.text();
}

export async function loadDocuments() {
  const [source, colorGuide, { palette }, colorRules, type, icons, spacing, geometry, levels, web] = await Promise.all([
    read('design-system-foundations.md'), read('colors/colors.md'), read('colors/colors.json'), read('colors/colors.rules.json'),
    read('typography-scale.json'),
    read('icon-scale.json'), read('spacing-scale.json'), read('geometry-scale.json'),
    read('elevation-scale.json'), read('web.json'),
  ]);

  const scheme = { ...colorRules, palette };
  const rules = rulesFrom(source + '\n' + colorGuide, scheme, type);
  const themes = colorThemes(scheme);
  const steps = [...spacing.layout, ...spacing.detail];
  const distances = Object.fromEntries(steps.map(({ id, units }) => [id, units]));
  const radii = Object.fromEntries(geometry.map(({ id, units }) => [id, units]));
  const depth = Object.fromEntries(levels.map(({ id, level }) => [id, level]));
  return { rules, scheme, themes, type, icons, spacing, distances, geometry, radii, levels, depth, web };
}

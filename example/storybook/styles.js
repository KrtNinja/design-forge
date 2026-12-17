export const topics = {
  color: {
    id: 'стили-цвет--color',
    data: 'color',
    page: 'core/colors/color.md',
    background: 'var(--art-foreground)',
    drawing: `<circle cx="140" cy="106" r="80" fill="var(--art-left)"/>
      <circle cx="340" cy="106" r="80" fill="var(--art-right)"/>
      <circle cx="240" cy="106" r="80" fill="var(--primary)"/>
      <path d="M190 44a80 80 0 0 1 0 124 80 80 0 0 1 0-124" fill="color-mix(in srgb, var(--art-left), var(--primary))"/>
      <path d="M290 44a80 80 0 0 1 0 124 80 80 0 0 1 0-124" fill="color-mix(in srgb, var(--art-right), var(--primary))"/>`,
  },
  elevation: {
    id: 'стили-тени-и-глубина--elevation',
    data: 'elevation',
    page: 'core/elevation/elevation.md',
    background: 'var(--depth-background)',
    drawing: `<g transform="translate(240 145) scale(.93 .39) rotate(45)">
      <rect x="-110" y="-110" width="220" height="220" rx="28" fill="var(--art-foreground)"/>
      <rect x="-169" y="-169" width="200" height="200" rx="28" fill="var(--art-accent)"/>
      <rect x="-227" y="-227" width="180" height="180" rx="28" fill="var(--guide-background)"/>
    </g>`,
  },
  icons: {
    id: 'стили-иконки--icons',
    page: 'core/icons/icons.md',
    background: 'var(--art-highlight)',
    drawing: `<g fill="none" stroke="var(--art-foreground)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="108" cy="106" r="43"/><path d="M108 80v26l18 11"/>
      <rect x="194" y="71" width="92" height="70" rx="9"/><path d="m199 78 41 30 41-30"/>
      <path d="M337 64h70v85l-35-23-35 23z" fill="var(--art-detail)"/>
    </g>`,
  },
  geometry: {
    id: 'стили-скругления--geometry',
    data: 'shape',
    page: 'core/shape/shape.md',
    background: 'color-mix(in srgb, var(--primary) 28%, var(--guide-background))',
    drawing: `<rect x="46" y="50" width="112" height="112" fill="var(--art-foreground)"/>
      <rect x="184" y="50" width="112" height="112" rx="28" fill="var(--primary)"/>
      <circle cx="378" cy="106" r="56" fill="var(--guide-background)"/>`,
  },
  typography: {
    id: 'стили-типографика--screen',
    data: 'typography',
    page: 'core/typography/typography.md',
    background: 'var(--art-contrast)',
    drawing: `<path d="M0 50h480M0 168h480" stroke="var(--art-baseline)" stroke-dasharray="6 6"/>
      <text x="240" y="168" text-anchor="middle" fill="color-mix(in srgb, var(--primary) 24%, var(--guide-background))" font-size="164" font-weight="var(--emphasis)">Аа<tspan fill="var(--art-highlight)">Бб</tspan></text>`,
  },
  spacing: {
    id: 'стили-отступы--spacing',
    data: 'spacing',
    page: 'core/spacing/spacing.md',
    background: 'var(--art-grid)',
    drawing: `<g fill="var(--art-contrast)">
      <rect x="44" y="46" width="72" height="88" rx="14"/>
      <rect x="136" y="46" width="72" height="88" rx="14"/>
    </g>
    <g fill="var(--art-accent)">
      <rect x="272" y="46" width="72" height="88" rx="14"/>
      <rect x="364" y="46" width="72" height="88" rx="14"/>
    </g>
    <path d="M116 150v18m0-9h20m0-9v18M208 150v18m0-9h64m0-9v18M344 150v18m0-9h20m0-9v18" stroke="var(--art-contrast)" stroke-width="4"/>`,
  },
};

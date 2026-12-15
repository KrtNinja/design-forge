export const topics = {
  color: {
    title: 'Цвет', id: 'стили-цвет--color',
    rule: 'color',
    background: 'var(--art-dark)',
    drawing: `<circle cx="140" cy="106" r="80" fill="var(--art-gold)"/>
      <circle cx="340" cy="106" r="80" fill="var(--art-sky)"/>
      <circle cx="240" cy="106" r="80" fill="var(--action)"/>
      <path d="M190 44a80 80 0 0 1 0 124 80 80 0 0 1 0-124" fill="color-mix(in srgb, var(--art-gold), var(--action))"/>
      <path d="M290 44a80 80 0 0 1 0 124 80 80 0 0 1 0-124" fill="color-mix(in srgb, var(--art-sky), var(--action))"/>`,
  },
  elevation: {
    title: 'Тени и глубина', id: 'стили-тени-и-глубина--elevation',
    rule: 'elevation',
    background: 'var(--art-ice)',
    drawing: `<g transform="translate(240 145) scale(.93 .39) rotate(45)">
      <rect x="-110" y="-110" width="220" height="220" rx="28" fill="var(--art-dark)"/>
      <rect x="-169" y="-169" width="200" height="200" rx="28" fill="var(--art-blue)"/>
      <rect x="-227" y="-227" width="180" height="180" rx="28" fill="var(--paper)"/>
    </g>`,
  },
  icons: {
    title: 'Иконки', id: 'стили-иконки--icons',
    rule: 'icons',
    background: 'var(--art-sand)',
    drawing: `<g fill="none" stroke="var(--art-dark)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="108" cy="106" r="43"/><path d="M108 80v26l18 11"/>
      <rect x="194" y="71" width="92" height="70" rx="9"/><path d="m199 78 41 30 41-30"/>
      <path d="M337 64h70v85l-35-23-35 23z" fill="var(--art-cream)"/>
    </g>`,
  },
  geometry: {
    title: 'Скругления', id: 'стили-скругления--geometry',
    rule: 'geometry',
    background: 'color-mix(in srgb, var(--action) 28%, var(--paper))',
    drawing: `<rect x="46" y="50" width="112" height="112" fill="var(--art-dark)"/>
      <rect x="184" y="50" width="112" height="112" rx="28" fill="var(--action)"/>
      <circle cx="378" cy="106" r="56" fill="var(--paper)"/>`,
  },
  typography: {
    title: 'Типографика', id: 'стили-типографика--screen',
    rule: 'typography',
    background: 'var(--art-sea)',
    drawing: `<path d="M0 50h480M0 168h480" stroke="var(--art-baseline)" stroke-dasharray="6 6"/>
      <text x="240" y="168" text-anchor="middle" fill="color-mix(in srgb, var(--action) 24%, var(--paper))" font-size="164" font-weight="var(--emphasis)">Аа<tspan fill="var(--art-sand)">Бб</tspan></text>`,
  },
  spacing: {
    title: 'Отступы', id: 'стили-отступы--spacing',
    rule: 'spacing',
    background: 'var(--art-grid)',
    drawing: `<g fill="var(--art-sea)">
      <rect x="44" y="46" width="72" height="88" rx="14"/>
      <rect x="136" y="46" width="72" height="88" rx="14"/>
    </g>
    <g fill="var(--art-blue)">
      <rect x="272" y="46" width="72" height="88" rx="14"/>
      <rect x="364" y="46" width="72" height="88" rx="14"/>
    </g>
    <path d="M116 150v18m0-9h20m0-9v18M208 150v18m0-9h64m0-9v18M344 150v18m0-9h20m0-9v18" stroke="var(--art-sea)" stroke-width="4"/>`,
  },
};

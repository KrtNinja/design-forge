export const topics = {
  color: {
    title: 'Цвет', id: 'стили-цвет--color',
    description: 'Подберите цвет текста, иконки или контура к фону. При смене темы сохраняйте назначение пары.',
    background: '#173e43',
    drawing: `<circle cx="140" cy="106" r="80" fill="#ffb553"/>
      <circle cx="340" cy="106" r="80" fill="#8ad2ff"/>
      <circle cx="240" cy="106" r="80" fill="#12bf79"/>
      <path d="M190 44a80 80 0 0 1 0 124 80 80 0 0 1 0-124" fill="#eaff8e"/>
      <path d="M290 44a80 80 0 0 1 0 124 80 80 0 0 1 0-124" fill="#96f3d9"/>`,
  },
  elevation: {
    title: 'Тени и глубина', id: 'стили-тени-и-глубина--elevation',
    description: 'Отделяйте соседние области фоном или линией. Тень помогает увидеть, какая поверхность находится выше.',
    background: '#d3e6ff',
    drawing: `<g transform="translate(240 145) scale(.93 .39) rotate(45)">
      <rect x="-110" y="-110" width="220" height="220" rx="28" fill="#173e43"/>
      <rect x="-169" y="-169" width="200" height="200" rx="28" fill="#4493ea"/>
      <rect x="-227" y="-227" width="180" height="180" rx="28" fill="#fff"/>
    </g>`,
  },
  icons: {
    title: 'Иконки', id: 'стили-иконки--icons',
    description: 'Выбирайте размер по роли иконки. Рядом с текстом выравнивайте её по первой строке.',
    background: '#ffcb83',
    drawing: `<g fill="none" stroke="#173e43" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="108" cy="106" r="43"/><path d="M108 80v26l18 11"/>
      <rect x="194" y="71" width="92" height="70" rx="9"/><path d="m199 78 41 30 41-30"/>
      <path d="M337 64h70v85l-35-23-35 23z" fill="#fff6da"/>
    </g>`,
  },
  geometry: {
    title: 'Скругления', id: 'стили-скругления--geometry',
    description: 'Для внешнего контура начните с радиуса 2U. На стыке частей одной группы оставьте прямые углы.',
    background: '#b9f1d8',
    drawing: `<rect x="46" y="50" width="112" height="112" fill="#173e43"/>
      <rect x="184" y="50" width="112" height="112" rx="28" fill="#10bf6a"/>
      <circle cx="378" cy="106" r="56" fill="#fff"/>`,
  },
  typography: {
    title: 'Типографика', id: 'стили-типографика--screen',
    description: 'Выбирайте стиль по роли текста. Кегль, высота строки и насыщенность помогают отличить заголовок от данных и пояснений.',
    background: '#234b60',
    drawing: `<path d="M0 50h480M0 168h480" stroke="#83a6b0" stroke-dasharray="6 6"/>
      <text x="240" y="168" text-anchor="middle" fill="#c6f7df" font-size="164" font-weight="600">Аа<tspan fill="#ffcb83">Бб</tspan></text>`,
  },
  spacing: {
    title: 'Отступы', id: 'стили-отступы--spacing',
    description: 'Располагайте элементы одной группы ближе друг к другу и оставляйте больше места между группами.',
    background: '#dce5ff',
    drawing: `<g fill="#234b60">
      <rect x="44" y="46" width="72" height="88" rx="14"/>
      <rect x="136" y="46" width="72" height="88" rx="14"/>
    </g>
    <g fill="#4493ea">
      <rect x="272" y="46" width="72" height="88" rx="14"/>
      <rect x="364" y="46" width="72" height="88" rx="14"/>
    </g>
    <path d="M116 150v18m0-9h20m0-9v18M208 150v18m0-9h64m0-9v18M344 150v18m0-9h20m0-9v18" stroke="#234b60" stroke-width="4"/>`,
  },
};

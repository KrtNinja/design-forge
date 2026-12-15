# План дополнения базовой цветовой схемы Strict

Подобрать и согласовать значения для 35 ролей в светлой и тёмной темах. Дизайнер выбирает цвета, система проверяет результат.

## Порядок работы

Начать с **Primary**. Показать новую пару `primary-container` и `on-primary-container` рядом с уже согласованной парой `primary` и `on-primary` в обеих темах.

- [ ] **Primary (2)** — `primary-container`, `on-primary-container`.
- [ ] **Secondary (4)** — `secondary`, `on-secondary`, `secondary-container`, `on-secondary-container`.
- [ ] **Tertiary (4)** — `tertiary`, `on-tertiary`, `tertiary-container`, `on-tertiary-container`.
- [ ] **Error (2)** — `error-container`, `on-error-container`.
- [ ] **Surface (6)** — `surface-container-lowest`, `surface-container-low`, `surface-container-high`, `surface-container-highest`, `surface-bright`, `surface-dim`.
- [ ] **Inverse (3)** — `inverse-surface`, `inverse-on-surface`, `inverse-primary`.
- [ ] **Shadow и Scrim (2)** — `shadow`, `scrim`.
- [ ] **Fixed (12)** — проверить, что фиксированные цвета сохраняются при смене темы.
  - [ ] `primary-fixed`, `primary-fixed-dim`, `on-primary-fixed`, `on-primary-fixed-variant`.
  - [ ] `secondary-fixed`, `secondary-fixed-dim`, `on-secondary-fixed`, `on-secondary-fixed-variant`.
  - [ ] `tertiary-fixed`, `tertiary-fixed-dim`, `on-tertiary-fixed`, `on-tertiary-fixed-variant`.

## Как согласовать каждую группу

1. Сверить назначение [ролей Strict](color-roles.json) с [Material Design 3](https://m3.material.io/styles/color/roles).
2. Сравнить цвета из макетов дизайнера и стилей разработчика. Если они расходятся между собой или с рекомендациями Material, показать различия и обосновать выбор.
3. Подобрать недостающие оттенки вручную с помощью [модели HCT](custom-brand.md#подберите-остальные-цвета).
4. Показать варианты на одном примере в обеих темах. Проверить [контраст](color-roles.md#контраст) на каждом применимом фоне и согласовать значения с владельцем.
5. Внести утверждённые значения в [colors.json](colors.json), а проверяемые сочетания — в [colors.rules.json](colors.rules.json). Запустить `node --test tests/color-contrast.test.js`, проверить обе темы в Storybook и отметить группу в плане.

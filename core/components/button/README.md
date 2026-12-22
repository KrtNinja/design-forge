# Как настроить кнопку

В корне оформления рядом с `foundations/` создайте `components/button.json` с объектом `button`. Для общих состояний подготовьте [state.json](../../foundations/state/README.md). В готовое оформление для разработчика войдут [спецификация](../../docs/components/button/README.md) и собранные токены.

**Сначала меняйте JSON.** Там задаются размеры, цвета и связи. В спецификации описывайте выбор, поведение и проверку результата. Сборка не читает и не перезаписывает Markdown.

- Укажите все оформления, роли и размеры из [правил кнопки](rules/button.rules.json). Ветки размеров и оформлений лежат рядом внутри `button`. Для каждого размера повторите поля `size` из правил. Для `motion.shape` укажите `duration-ms` и один из вариантов `easing`.
- В `button.json` заключайте полное имя токена в фигурные скобки. Например, для цвета иконки Filled укажите `"{ds.comp.button.filled.label-text.color}"`. Используйте [префикс продукта](../../tokens/README.md#как-выбрать-префикс). Сборка проверит ссылку и сохранит её в `tokens.json` без изменений.
- Для цветов выбирайте роли из `sys.color`. Прямые значения пишите без скобок, например `"transparent"` для прозрачного фона или `"#000000"` для слоя Filled. Для этого слоя допустим любой цвет в формате `#RRGGBB`.
- В `role` задавайте только замены. Цвета подписи и фона ссылаются на системные роли. Иконка повторяет цвет подписи своего оформления, у недоступной кнопки — цвет и непрозрачность недоступной подписи. Для слоя наведения и нажатия у всех оформлений кроме Filled укажите ссылку на цвет подписи.
- Для `label-text` размера укажите стиль из `sys.typescale`. Для `icon.size` добавьте `.line-height` перед закрывающей скобкой, например `"{ds.sys.typescale.label-large.line-height}"`. Отступы берите из `sys.measurement`, радиусы из `sys.shape.corner`, тени из `sys.shadow`. Минимальная высота и ширина рамки положительны. Время в миллисекундах начинается от нуля. Значения непрозрачности фона и рамки задайте в процентах строго между 0 и 100.

## Обязательные поля каждого оформления

| Ветка | Что указать |
| --- | --- |
| Корень оформления | `container.color`, `container.shadow`, `label-text.color` и `icon.color`. Для Outlined также `outline.color`. |
| Каждая роль в `role` | `label-text.color`. Только для Filled и Tonal также `container.color`. |
| `hovered` и `pressed` | `container.shadow`, `state-layer.color` и `state-layer.opacity`. Непрозрачность берите из `sys.state.hover.state-layer-opacity` или `sys.state.pressed.state-layer-opacity` соответственно. |
| `focused.focus-indicator` | `color`, а также `thickness` и `outer-offset` из одноимённых полей `sys.state.focus-indicator`. |
| `disabled` | `container.color` и `container.shadow` без тени. Для `label-text` и `icon` укажите по два поля — `color` и `opacity`. Источник непрозрачности подписи — `sys.state.disabled.state-layer-opacity`. |
| Дополнения к `disabled` | У Filled, Tonal и Elevated задайте `container.opacity`. У Outlined добавьте `outline.color` и `outline.opacity`. У Outlined и Text в обоих состояниях фона используйте `transparent` без `container.opacity`. |

У размеров проверьте равенство боковых отступов и уменьшение радиуса при нажатии. У недоступной кнопки используйте тень с пустым набором слоёв.

[Соберите токены](../../tokens/README.md#как-собрать-и-проверить-файл). Если проверка остановится, исправьте поле по указанному пути. Затем [проверьте результат на экране](../../docs/components/button/README.md#критерии-приёмки). Существование ссылок ещё не гарантирует контраст и правильные размеры.

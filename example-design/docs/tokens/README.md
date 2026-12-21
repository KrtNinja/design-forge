# Имена и формат токенов

Дизайн-токен — именованное значение, например цвет действия или стиль текста. По полному имени из [правил применения](../README.md#основы) или спецификации компонента [найдите значение](#формат-передачи-токенов) в [`tokens.json`](../../tokens.json).

## Имена токенов

В начале имени стоят префикс `ds` и уровень `sys`. Затем идут группа, при необходимости вариант и имя внутри группы. Если заимствуете токен из Material Design, замените только префикс `md.` на `ds.`.

Используйте строчные латинские буквы и цифры. Разделяйте уровни точками, слова внутри уровня — дефисами. Пишите номер слитно со словом `space` в группе `measurement` и со словом `level` в группах `elevation` и `shadow`.

| Что описываем | Полное имя |
| --- | --- |
| Фон основной кнопки | `ds.sys.color.primary` |
| Текст на этом фоне | `ds.sys.color.on-primary` |
| Текст в ячейке таблицы | `ds.sys.typescale.body-medium` |
| Выделенный текст в той же ячейке | `ds.sys.typescale.emphasized.body-medium` |
| Половина базового шага [шкалы отступов](../foundations/spacing/README.md) | `ds.sys.measurement.space50` |
| Средний радиус [скругления](../foundations/shape/README.md#шкала-радиусов) | `ds.sys.shape.corner.medium` |
| Высота поверхности на уровне +2 | `ds.sys.elevation.level2` |
| Слои тени на уровне +2 | `ds.sys.shadow.level2` |
| Непрозрачность затемнения в процентах | `ds.sys.opacity.scrim` |

## Формат передачи токенов

В одном `tokens.json` собраны все группы продукта. Полное имя задаёт путь к значению. Например, для `ds.sys.color.primary` пройдите по ключам `ds`, `sys`, `color`, `primary`. Внутри найдите нужную тему. Даже при одной светлой теме цвет хранится в поле `light`.

### Группы токенов

В таблице имена групп указаны относительно `ds.sys`. Длины заданы в [единицах макета](../README.md#единицы-и-измерение).

| Группа | Как прочитать значение |
| --- | --- |
| [`color`](../foundations/colors/README.md) | У каждой роли есть ключи доступных тем, даже если цвета совпадают. Например, `ds.sys.color.primary.light` — цвет основного действия в светлой теме. |
| [`typescale`](../foundations/typography/README.md) | Базовые стили лежат прямо в группе, усиленные — в `emphasized` под теми же именами. У каждого стиля есть `size`, `line-height`, `weight` и `tracking`. |
| [`measurement`](../foundations/spacing/README.md) | Готовые расстояния под короткими именами, например `space150`. |
| [`shape`](../foundations/shape/README.md#масштаб) | В `corner` у ступеней `small`, `medium` и `large` числовые радиусы. У `none` радиус 0. Для `full` (`null`) рассчитайте радиус по размерам элемента. |
| [`elevation`](../foundations/elevation/README.md#как-выбрать-уровень) | Относительная высота поверхности для каждого уровня от `level0` до `level5`. |
| [`shadow`](../foundations/elevation/README.md#как-применить-тень) | У `level0` пустой массив. На остальных уровнях два слоя, сначала ближний, затем рассеянный. Цвет задаёт `ds.sys.color.shadow`. |
| [`opacity`](../foundations/elevation/README.md#когда-затемнять-фон) | Непрозрачность затемнения `scrim` в процентах. Цвет задаёт `ds.sys.color.scrim`. |

[Иконки и шрифты](../README.md#темы-и-ресурсы) хранятся отдельно.

### Пример для двух тем

Фрагмент показывает вложенность ключей. Значения для своего продукта берите из [`tokens.json`](../../tokens.json).

```json
{
  "ds": {
    "sys": {
      "color": {
        "primary": { "light": "#3451B2", "dark": "#BCC3FF" },
        "on-primary": { "light": "#FFFFFF", "dark": "#152481" }
      },
      "typescale": {
        "label-large": { "size": 14, "line-height": 20, "weight": 500, "tracking": 0.1 },
        "emphasized": {
          "label-large": { "size": 14, "line-height": 20, "weight": 700, "tracking": 0.1 }
        }
      },
      "measurement": {
        "space50": 3.25,
        "space100": 6.5,
        "space150": 9.75
      },
      "shape": {
        "corner": { "none": 0, "small": 3, "medium": 5.5, "large": 12, "full": null }
      },
      "elevation": { "level0": 0, "level2": 3 },
      "shadow": {
        "level0": [],
        "level2": [
          { "offsetX": 0, "offsetY": 0.75, "blur": 1.5, "spread": 0, "opacity": 24 },
          { "offsetX": 0, "offsetY": 1.5, "blur": 4.5, "spread": 1.5, "opacity": 12 }
        ]
      },
      "opacity": { "scrim": 28 }
    }
  }
}
```

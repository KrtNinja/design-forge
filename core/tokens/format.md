# Имена и формат токенов

В описании компонента используйте полное имя токена. По нему можно [найти значение](#формат-передачи-токенов) в готовом `tokens.json`. Если файла ещё нет, [соберите его из данных продукта](README.md#как-собрать-и-проверить-файл).

## Имена токенов

После `ds.sys.` укажите группу, при необходимости вариант, затем имя внутри группы. Если заимствуете токен из Material Design, замените только префикс `md.` на `ds.`.

Используйте строчные латинские буквы и цифры. Разделяйте уровни точками, слова внутри уровня — дефисами. Пишите номер слитно со словом `space` в группе `measurement` и со словом `level` в группах `elevation` и `shadow`.

| Что описываем | Полное имя |
| --- | --- |
| Фон основной кнопки | `ds.sys.color.primary` |
| Текст на этом фоне | `ds.sys.color.on-primary` |
| Текст в ячейке таблицы | `ds.sys.typescale.body-medium` |
| Выделенный текст в той же ячейке | `ds.sys.typescale.emphasized.body-medium` |
| Половина базового шага [шкалы отступов](../foundations/spacing/README.md#своя-шкала) | `ds.sys.measurement.space50` |
| Средний радиус [скругления](../shape/README.md#шкала-радиусов) | `ds.sys.shape.corner.medium` |
| Высота поверхности на уровне +2 | `ds.sys.elevation.level2` |
| Слои тени на уровне +2 | `ds.sys.shadow.level2` |
| Непрозрачность затемнения в процентах | `ds.sys.opacity.scrim` |

## Формат передачи токенов

В одном `tokens.json` собраны все группы продукта. Полное имя задаёт путь к значению. Например, для `ds.sys.color.primary` пройдите по ключам `ds`, `sys`, `color`, `primary`. Внутри найдите нужную тему. Даже при одной светлой теме цвет хранится в поле `light`.

### Как использовать значения

У основной кнопки фон — `ds.sys.color.primary`, надпись — `ds.sys.color.on-primary`. При смене темы имена сохраняются. Например, генератор CSS может задать `color-scheme: light dark` и записать оба цвета фона как `light-dark(#3451B2, #BCC3FF)`. Браузер выберет цвет по текущей теме.

Для тени меню уровня `ds.sys.elevation.level2` возьмите `ds.sys.shadow.level2` и цвет `ds.sys.color.shadow`. Для затемнения под модальным окном соедините `ds.sys.opacity.scrim` с `ds.sys.color.scrim`. Берите цвета текущей темы. При смене темы размеры и непрозрачность сохраняются.

### Группы токенов

Сборка создаёт семь групп. Имена в таблице указаны относительно `ds.sys`.

| Группа | Источник | Что содержит группа |
| --- | --- | --- |
| `color` | [Палитра](../foundations/colors/create-palette.md) | Цвета по ролям. В каждой роли сохранены все темы продукта, даже если цвета совпадают. Например, `palette.themes.light.primary` переходит в `ds.sys.color.primary.light`. |
| `typescale` | [Шкала текста](../typography/README.md#своя-шкала) | Базовые стили без префикса `ds.sys.typescale.` и усиленные стили под теми же именами внутри `emphasized`. Для каждого стиля заданы `size`, `line-height`, `weight` и `tracking`. |
| `measurement` | [Базовый шаг](../foundations/spacing/README.md#своя-шкала) | Все рассчитанные отступы под короткими именами, например `space150`. |
| `shape` | [Радиусы](../shape/README.md#своя-шкала) | В `shape.corner` входят `small`, `medium`, `large`, а также `none` (0) и `full` (`null`) из [правил](../shape/rules/shape.rules.json). |
| `elevation` | [Шкала глубины](../elevation/rules/elevation.rules.json) | Высота `height` каждого [уровня](../elevation/README.md#как-выбрать-уровень) от `level0` до `level5`. |
| `shadow` | [Параметры теней](../elevation/README.md#своя-шкала) | У `level0` пустой массив. У `level1`…`level5` два слоя, сначала ближний, затем рассеянный. Для каждого заданы `offsetX`, `offsetY`, `blur`, `spread` и непрозрачность `opacity` в процентах. |
| `opacity` | `scrimOpacity` в `elevation.json` | Непрозрачность затемнения `scrim` в процентах. |

Значение `null` у `ds.sys.shape.corner.full` обозначает [полное скругление](../shape/README.md#шкала-радиусов). Фактический радиус и [радиус вложенного контура](../shape/README.md#вложенные-контуры) зависят от размеров на экране и в файл не входят.

### Пример для двух тем

В этом фрагменте `tokens.json` показаны [отступы с базовым шагом 6,5](../foundations/spacing/README.md#сохраните-базовый-шаг) и [тени с масштабом 0,75](../elevation/README.md#своя-шкала). Полный файл содержит все значения каждой группы.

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

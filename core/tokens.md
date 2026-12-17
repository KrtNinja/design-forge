# Системные токены

Дизайн-токен — именованное значение, например цвет основного действия или стиль текста в таблице. В описании компонента указывайте имя токена. Значение берите из оформления продукта.

## Имена токенов

После `ds.sys.` укажите группу, при необходимости вариант, затем имя внутри группы. Если заимствуете токен из Material Design, замените только префикс `md.` на `ds.`.

Используйте строчные латинские буквы и цифры. Разделяйте уровни точками, слова внутри уровня — дефисами. Пишите номер слитно со словом `space` в группе `measurement` и со словом `level` в группах `elevation` и `shadow`.

| Что описываем | Полное имя |
| --- | --- |
| Фон основной кнопки | `ds.sys.color.primary` |
| Текст на этом фоне | `ds.sys.color.on-primary` |
| Текст в ячейке таблицы | `ds.sys.typescale.body-medium` |
| Выделенный текст в той же ячейке | `ds.sys.typescale.emphasized.body-medium` |
| Половина базового шага [шкалы отступов](spacing/spacing.md#токены) | `ds.sys.measurement.space50` |
| Средний радиус [скругления](shape/shape.md#шкала-радиусов) | `ds.sys.shape.corner.medium` |
| Высота поверхности на уровне +2 | `ds.sys.elevation.level2` |
| Слои тени на уровне +2 | `ds.sys.shadow.level2` |
| Непрозрачность затемнения в процентах | `ds.sys.opacity.scrim` |

## Формат передачи токенов

Для каждого продукта предусмотрен один файл `tokens.json`. Все группы находятся внутри объекта `sys`, вложенного в `ds`.

Полное имя токена задаёт путь в итоговом JSON. Например, чтобы найти `ds.sys.color.primary`, пройдите по ключам `ds`, `sys`, `color`, `primary`. Внутри `primary` хранятся цвета по темам. Даже если продукт поддерживает только светлую тему, цвет хранится в поле `light` этого объекта.

### Как собрать группы

Изменения вносите в исходные файлы продукта. Перед сборкой проверьте их с помощью [check.js](check.js). Автоматическая сборка `tokens.json` пока не реализована.

| Группа | Исходные данные | Что записать в `ds.sys` |
| --- | --- | --- |
| `color` | [Палитра](colors/custom-brand.md#подготовьте-темы) в `colors.json` | Сгруппируйте цвета по ролям. Для каждой роли сохраните все темы продукта (`light`, `dark` или обе), даже если цвета совпадают. Так, `palette.themes.light.primary` переходит в `ds.sys.color.primary.light`. |
| `typescale` | [Шкала текста](typography/typography.md#имена-токенов) в `typography.json` | Уберите из ключей префикс `ds.sys.typescale.`. Базовые стили запишите по коротким именам, усиленные — под теми же именами внутри `emphasized`. Для каждого стиля сохраните `size`, `line-height`, `weight` и `tracking`. |
| `measurement` | [Базовый шаг](spacing/spacing.md#токены) `ds.sys.measurement.space100` в `spacing.json` | Для каждого процента из `percentages` в [правилах шкалы](spacing/spacing.rules.json) запишите рассчитанное значение `space100 × процент / 100` без округления. Имя составьте из `space` и процента. |
| `shape` | [Радиусы](shape/shape.md#своя-шкала) в `shape.json` | Внутри `shape.corner` сохраните числа `small`, `medium` и `large`. Добавьте `none` (0) и `full` (`null`) из [правил](shape/shape.rules.json). |
| `elevation` | [Уровни глубины](elevation/elevation.rules.json) | Для `level0`…`level5` запишите высоту `height` каждого уровня. |
| `shadow` | [Параметры теней](elevation/elevation.md#рассчитайте-тени) в `elevation.json` | Для `level0` запишите пустой массив. Для `level1`…`level5` запишите два рассчитанных слоя в порядке от ближнего к рассеянному. Каждый слой содержит размеры `offsetX`, `offsetY`, `blur`, `spread` и непрозрачность `opacity` в процентах. |
| `opacity` | `scrimOpacity` в `elevation.json` | В `scrim` запишите непрозрачность затемнения в процентах. |

Для `ds.sys.shape.corner.full` значение `null` означает половину меньшей стороны элемента. Вычисляйте его и [радиус вложенного контура](shape/shape.md#вложенные-контуры) по размерам на экране. Эти результаты в файл не входят.

Функция `elevationScale` из [расчёта теней](elevation/elevation.js) принимает значения продукта и правила шкалы. Полученные группы `elevation`, `shadow` и `opacity` перенесите в `ds.sys` без изменений.

### Пример для двух тем

При базовом шаге 6,5 отступ `space150` равен 9,75. Ниже показан фрагмент `tokens.json`. Параметры теней взяты из [расчёта своей шкалы](elevation/elevation.md#своя-шкала). В полный файл включите все значения каждой группы.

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

### Как использовать значения

Для фона основной кнопки используйте `ds.sys.color.primary`, для цвета надписи — `ds.sys.color.on-primary`. При смене темы имена сохраняются. В светлой теме берите фон из `primary.light`, в тёмной — из `primary.dark`.

Например, генератор CSS может задать `color-scheme: light dark` и записать оба цвета фона как `light-dark(#3451B2, #BCC3FF)`. Браузер выберет цвет по текущей теме. Все платформы получают уже рассчитанный отступ `ds.sys.measurement.space150`.

Если меню уровня `ds.sys.elevation.level2` нужна тень, возьмите `ds.sys.shadow.level2` и цвет `ds.sys.color.shadow` для текущей темы. Для затемнения под модальным окном соедините `ds.sys.opacity.scrim` с `ds.sys.color.scrim` этой темы. При смене темы размеры и непрозрачность сохраняются.

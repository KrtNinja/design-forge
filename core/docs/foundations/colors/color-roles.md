# Цветовые роли

Выберите цвет фона, затем цвет надписи или значка на нём. По имени токена [найдите значение для текущей темы](README.md#цвет-для-текущей-темы) в [`tokens.json`](../../../tokens.json).

## Акценты

| Что выделить | Фон | Текст и значки |
| --- | --- | --- |
| Основное действие | `sys.color.primary` | `sys.color.on-primary` |
| Область с важной информацией | `sys.color.primary-container` | `sys.color.on-primary-container` |
| Второстепенное действие | `sys.color.secondary` | `sys.color.on-secondary` |
| Выбранный фильтр | `sys.color.secondary-container` | `sys.color.on-secondary-container` |
| Третий акцент, например отметка «Новинка» | `sys.color.tertiary` | `sys.color.on-tertiary` |
| Область с пояснением | `sys.color.tertiary-container` | `sys.color.on-tertiary-container` |

Приставка `on-` указывает, на какой заливке разместить текст или значок. Окончание `-container` обозначает заливку области, `-variant` — менее заметный вариант роли.

## Статусы и сообщения

Если отметка сообщает о результате или риске, выберите цвет по смыслу сообщения. Для короткой отметки подойдёт цветной фон, для длинного сообщения — значок рядом с заголовком. Передайте смысл также словами или формой, чтобы он был понятен без цвета.

| Что сообщаем | Фон | Текст и значки |
| --- | --- | --- |
| Действие завершилось успешно | `sys.color.success` | `sys.color.on-success` |
| Пояснение к успешному результату | `sys.color.success-container` | `sys.color.on-success-container` |
| Есть риск, который требует внимания | `sys.color.warning` | `sys.color.on-warning` |
| Пояснение к предупреждению | `sys.color.warning-container` | `sys.color.on-warning-container` |
| Есть сведения о ходе работы или событии | `sys.color.info` | `sys.color.on-info` |
| Подробности события | `sys.color.info-container` | `sys.color.on-info-container` |
| Действие не удалось или нужно исправить данные | `sys.color.error` | `sys.color.on-error` |
| Нужно объяснить причину ошибки и подсказать, что делать дальше | `sys.color.error-container` | `sys.color.on-error-container` |

**Значок предупреждения.** Жёлтый знак может потеряться на белой странице. В палитре с жёлтым фоном `sys.color.warning` и тёмным цветом `sys.color.on-warning` можно поставить тёмный значок на жёлтый фон. Если значок стоит прямо на странице, [измерьте контраст](README.md#контраст) значимых деталей с `sys.color.surface`. Если значок лишь повторяет подпись, исключите его из озвучивания.

Даже если основная кнопка «Отправить» и отметка «Доставлено» обе зелёные, задайте кнопке `sys.color.primary`, а отметке — `sys.color.success`. Тогда при смене фирменного цвета отметка сохранит свой цвет.

## Поверхности и текст

| Назначение | Фон |
| --- | --- |
| Страница | `sys.color.surface` |
| Обычная панель | `sys.color.surface-container` |
| Менее заметная область | `sys.color.surface-container-low` или `sys.color.surface-container-lowest` |
| Более заметная область | `sys.color.surface-container-high` или `sys.color.surface-container-highest` |
| Самая светлая или самая тёмная поверхность в любой теме | `sys.color.surface-bright` или `sys.color.surface-dim` соответственно |

Например, для сводки рядом с обычной панелью попробуйте `sys.color.surface-container-high`. Если сводка теряется, сравните с `sys.color.surface-container-highest`. Для второстепенной области начните с `sys.color.surface-container-low`. Если она всё ещё отвлекает, попробуйте `sys.color.surface-container-lowest`.

На каждой из восьми поверхностей выберите роль по назначению текста.

- `sys.color.on-surface` — заголовки и значения.
- `sys.color.on-surface-variant` — пояснения.
- `sys.color.caption` — подписи, например дата обновления.
- `sys.color.link` — ссылки в тексте. Сохраняйте подчёркивание.

## Контуры и фокус

- Выберите `sys.color.outline`, если без границы трудно распознать поле ввода или если важная граница области `sys.color.surface-container-lowest` сливается с фоном страницы.
- Для декоративного разделителя строк подходит `sys.color.outline-variant`.
- При переходе клавишей Tab выделяйте фокус контуром `sys.color.focus`.

На всех восьми поверхностях используйте `sys.color.outline` и `sys.color.focus` по назначению. [Проверьте контраст](README.md#контраст) с каждым соседним фоном. Если контур фокуса вынесен за край карточки, сравните его с фоном вокруг карточки.

В палитре нет отдельных ролей для наведения, нажатия и недоступности кнопки. Цвета этих состояний определяют правила кнопки в продукте. [Проверьте результат на экране](README.md#проверка-на-экране).

## Фиксированные акценты

Когда заливка и надпись должны сохранять цвет при смене темы, используйте фиксированный акцент. У каждого акцента есть светлая заливка `-fixed` и более тёмная `-fixed-dim`.

| Заливки | Основной текст | Пояснение |
| --- | --- | --- |
| `sys.color.primary-fixed` и `sys.color.primary-fixed-dim` | `sys.color.on-primary-fixed` | `sys.color.on-primary-fixed-variant` |
| `sys.color.secondary-fixed` и `sys.color.secondary-fixed-dim` | `sys.color.on-secondary-fixed` | `sys.color.on-secondary-fixed-variant` |
| `sys.color.tertiary-fixed` и `sys.color.tertiary-fixed-dim` | `sys.color.on-tertiary-fixed` | `sys.color.on-tertiary-fixed-variant` |

Проверьте оба цвета текста на обеих заливках во всех темах.

## Инверсные цвета

Чтобы выделить короткое уведомление поверх страницы, выберите `sys.color.inverse-surface`. В светлой теме этот фон тёмный, в тёмной — светлый. Для сообщения используйте `sys.color.inverse-on-surface`, для действия — `sys.color.inverse-primary`.

## Тень и затемнение

Чтобы приглушить страницу под модальным диалогом, добавьте полупрозрачный слой цвета `sys.color.scrim`. Если граница диалога теряется, добавьте тень цвета `sys.color.shadow`. Непрозрачность затемнения возьмите из `sys.opacity.scrim`. Для тени [выберите уровень](../elevation/README.md#как-выбрать-уровень) и прочитайте поле `opacity` каждого слоя. Оба вида непрозрачности заданы в процентах.

[Проверьте результат на экране](README.md#проверка-на-экране) в каждой теме.

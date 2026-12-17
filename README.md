# Strict Design System

Strict хранит правила для создания интерфейсов в строгом минималистичном стиле. По ним можно подобрать и проверить оформление своего продукта. По сохранённым значениям и той же версии правил можно воспроизвести согласованное оформление.

[Требования к Strict](docs/product-requirements.md) · [Основы](docs/design-system-foundations.md) · [Storybook](https://krtninja.github.io/design-system-strict/)

## Как применить к продукту

1. Укажите в репозитории продукта версию правил, например ссылку на конкретный коммит.
2. Для нового оформления подберите значения по [правилам основ](docs/design-system-foundations.md) или используйте [базовый пример](example/design/). Для воспроизведения откройте сохранённые файлы продукта и указанную для них версию правил.
3. [Проверьте значения](#как-проверить-значения-продукта). Например, контраст текста можно рассчитать, а читаемость таблицы нужно оценить [на экране](docs/design-system-foundations.md#проверка-на-экране) при разной ширине.
4. Если подбирали новые значения, согласуйте их и сохраните исходные данные в репозитории продукта.

Файлы `colors.json`, `typography.json`, `spacing.json`, `shape.json` и `elevation.json` задают палитру, числовые параметры текста, базовый шаг отступов, радиусы скруглений, параметры теней и затемнения. Чтобы воспроизвести оформление целиком, понадобятся также выбранная гарнитура и исходные рисунки иконок. В [веб-примере](example/README.md#как-проверить-своё-оформление) они хранятся отдельно.

[Пример продуктов А и Б](docs/product-requirements.md#оформление-продуктов) показывает, как две команды используют одни правила и независимо меняют оформление.

## Как проверить значения продукта

Для проверки JSON достаточно Node.js 24, папки [core](core/) и ваших данных. Замените `design/` путём к своим файлам.

| Как подобрать значения | Базовый пример | Команда проверки |
| --- | --- | --- |
| [Цвета для каждой темы](core/colors/custom-brand.md) | [colors.json](example/design/colors.json) | `node core/check.js colors design/colors.json` |
| [Базовые и усиленные стили текста](core/typography/typography.md#своя-шкала) | [typography.json](example/design/typography.json) | `node core/check.js typography design/typography.json` |
| [Базовый шаг отступов](core/spacing/spacing.md#своя-шкала) | [spacing.json](example/design/spacing.json) | `node core/check.js spacing design/spacing.json` |
| [Радиусы скруглений](core/shape/shape.md#своя-шкала) | [shape.json](example/design/shape.json) | `node core/check.js shape design/shape.json` |
| [Тени и затемнение](core/elevation/elevation.md#своя-шкала) | [elevation.json](example/design/elevation.json) | `node core/check.js elevation design/elevation.json` |

По [руководству по иконкам](core/icons/icons.md) можно построить свой набор или оценить [рисунки примера](example/design/icons/). Для [проверки структуры SVG](core/icons/icons.md#проверка-svg) нужен пакет `saxes`. В этом репозитории после `npm ci` выполните `node core/check.js svg example/design/icons/*.svg`.

Для визуальной оценки можно [открыть Storybook со своими значениями](example/README.md#как-проверить-своё-оформление).

## Где искать правила и примеры

- В [core](core/) находятся правила, справочники, расчёты и проверки основ. Здесь же описаны [имена токенов](core/tokens.md#имена-токенов) и [формат файла `tokens.json`](core/tokens.md#формат-передачи-токенов). Автоматическая сборка файла пока не реализована.
- В [docs](docs/) находятся требования, общие правила измерения и настройки веб-примеров.
- В [example/design](example/design/) хранится один допустимый набор значений. Код страниц, которые показывают эти значения по общим правилам, находится в [example/storybook](example/storybook/).

Система рассчитана на веб-приложения для компьютеров и планшетов и на нативные приложения для iOS и Android. Команда продукта сама преобразует токены в стили своей платформы и реализует компоненты. CSS в этом репозитории служит для демонстраций.

[Как оценить готовность основы](docs/product-requirements.md#как-оценить-готовность) · [Как устроена документация](docs/product-requirements.md#архитектура-документации-и-токенов) · [Как запустить и опубликовать Storybook](example/README.md)

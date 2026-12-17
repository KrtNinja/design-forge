# Strict Design System

Strict хранит правила для создания интерфейсов в строгом минималистичном стиле. По ним можно подобрать и проверить оформление своего продукта. По сохранённым значениям и той же версии правил можно воспроизвести согласованное оформление.

[Требования к Strict](docs/product-requirements.md) · [Общие правила](core/README.md) · [Storybook](https://krtninja.github.io/design-system-strict/)

## Как применить к продукту

1. Укажите в репозитории продукта версию правил, например ссылку на конкретный коммит.
2. Подберите значения по [правилам основ](#как-проверить-значения-продукта) или возьмите [базовый пример](example-design/). Для воспроизведения используйте сохранённые данные продукта и указанную для них версию правил.
3. [Соберите и проверьте токены](core/tokens.md#как-собрать-и-проверить-файл) командой `node core/build.js design/ tokens.json`. Для базового примера выполните `node core/build.js example-design/ tokens.json`.
4. Отдельно проверьте SVG и [оцените результат на экране](core/README.md#проверка-на-экране). Для визуальной оценки можно [открыть Storybook со своими значениями](storybook/README.md#как-проверить-своё-оформление).
5. Согласуйте и сохраните [исходные данные](core/README.md#как-воспроизвести-оформление) в репозитории продукта.

[Пример продуктов А и Б](docs/product-requirements.md#оформление-продуктов) показывает, как две команды используют одни правила и независимо меняют оформление.

## Как проверить значения продукта

Для сборки и проверки JSON достаточно Node.js 24, папки [core](core/) и ваших данных. Сборка проверяет все исходные JSON. Команды в таблице позволяют проверить отдельный файл. Для [проверки структуры SVG](core/icons/icons.md#проверка-svg) дополнительно нужен пакет `saxes`. В этом репозитории его устанавливает `npm ci`. Замените `design/` путём к своим файлам.

| Основа | Как подобрать значения | Базовый пример | Команда проверки |
| --- | --- | --- | --- |
| [Цвет](core/colors/color.md) | [Палитра каждой темы](core/colors/custom-brand.md) | [colors.json](example-design/colors.json) | `node core/check.js colors design/colors.json` |
| [Тени и глубина](core/elevation/elevation.md) | [Тени и затемнение](core/elevation/elevation.md#своя-шкала) | [elevation.json](example-design/elevation.json) | `node core/check.js elevation design/elevation.json` |
| [Иконки](core/icons/icons.md) | [Построение набора](core/icons/icons.md#как-построить-набор) | [Рисунки SVG](example-design/icons/) | `node core/check.js svg design/icons/*.svg` |
| [Скругления](core/shape/shape.md) | [Радиусы](core/shape/shape.md#своя-шкала) | [shape.json](example-design/shape.json) | `node core/check.js shape design/shape.json` |
| [Типографика](core/typography/typography.md) | [Базовые и усиленные стили](core/typography/typography.md#своя-шкала) | [typography.json](example-design/typography.json) | `node core/check.js typography design/typography.json` |
| [Отступы](core/spacing/spacing.md) | [Базовый шаг](core/spacing/spacing.md#своя-шкала) | [spacing.json](example-design/spacing.json) | `node core/check.js spacing design/spacing.json` |

## Где искать правила и примеры

- [Ядро](core/README.md) содержит правила, справочники, расчёты и проверки. В нём описаны [имена токенов и формат передачи](core/tokens.md).
- [Требования](docs/product-requirements.md) определяют [критерии готовности](docs/product-requirements.md#как-оценить-готовность) и [архитектуру документации](docs/product-requirements.md#архитектура-документации-и-токенов).
- [Базовый пример](example-design/) содержит JSON и иконки SVG для одного варианта оформления.
- [Storybook](storybook/README.md) показывает оформление по готовому `tokens.json` и иконкам SVG из базового примера. В «Обзоре» можно сравнить темы и открыть демонстрацию каждой основы.

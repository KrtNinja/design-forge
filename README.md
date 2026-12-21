# Дизайн-система

Правила и инструменты помогают подобрать и проверить оформление продукта в строгом минималистичном стиле. [Разные команды](REQUIREMENTS.md#пример-двух-продуктов) могут использовать общие правила и выбирать свои цвета, шрифты и темы.

В [`tokens.json`](core/tokens.md) собраны цвета, стили текста, отступы, скругления, уровни глубины, тени и непрозрачность затемнения. Иконки хранятся отдельно в SVG. Компоненты команда реализует сама.

## Как посмотреть пример и собрать токены

Готовые [токены продукта](example-design/tokens.json) и [стили для веба](web/tokens.css) можно взять из репозитория без сборки. [Storybook](https://krtninja.github.io/design-forge/) показывает образцы с этими стилями, берёт исходные значения для подписей из JSON и отдельно загружает [иконки SVG](example-design/icons/). В «Обзоре» можно сравнить темы и открыть любую из шести основ.

После изменения [исходных данных примера](#как-проверить-значения-продукта) или правил расчёта обновите токены из корня репозитория. Понадобится Node.js 24 с npm.

```sh
npm run build-tokens
```

Команда проверит пять исходных файлов JSON, обновит `example-design/tokens.json` и соберёт из него `web/tokens.css`. Включите изменения обоих файлов в тот же PR. [GitHub Actions](.github/workflows/tokens.yml) сравнит каждый файл с результатом сборки побайтно.

## Как применить правила к своему продукту

Если вы воспроизводите готовое оформление, возьмите [сохранённые данные продукта](core/README.md#как-воспроизвести-оформление) и указанную для них версию правил. Подбирать значения заново не нужно.

1. Скопируйте [`core/`](core/) в проект. Укажите в репозитории продукта версию правил, например ссылку на конкретный коммит.
2. Для нового оформления подберите значения по [руководствам](#как-проверить-значения-продукта) или начните с [готового примера](example-design/). Положите пять исходных файлов JSON из таблицы в `design/`, а иконки — в `design/icons/`. В командах можно указать свои пути.
3. Из корня проекта [соберите токены](core/tokens.md#как-собрать-и-проверить-файл). Для сборки нужны только Node.js 24, папка `core/` и пять файлов JSON.

   ```sh
   node core/build.js design/ tokens.json
   ```

   Для веба можно скопировать [`web/build.js`](web/build.js), собрать CSS и [подключить стили](web/README.md#подключение).

   ```sh
   node web/build.js tokens.json tokens.css
   ```

4. Отдельно [проверьте SVG](core/icons/icons.md#проверка-svg) и [оцените оформление на экране](core/README.md#проверка-на-экране). Для сравнения можно [открыть Storybook со своими данными](storybook/README.md#как-проверить-своё-оформление).
5. Согласуйте оформление и сохраните в репозитории продукта исходные файлы JSON, шрифт с нужными начертаниями и исходные SVG или версию набора иконок.

## Как проверить значения продукта

В [ядре](core/README.md) собраны общие правила измерения и масштабирования, справочники, расчёты и проверки.

| Основа | С чего начать | Базовый пример |
| --- | --- | --- |
| [Цвет](core/colors/color.md) | [Палитра каждой темы](core/colors/create-palette.md) | [colors.json](example-design/colors.json) |
| [Тени и глубина](core/elevation/elevation.md) | [Тени и затемнение](core/elevation/elevation.md#своя-шкала) | [elevation.json](example-design/elevation.json) |
| [Иконки](core/icons/icons.md) | [Построение набора](core/icons/icons.md#как-построить-набор) | [Рисунки SVG](example-design/icons/) |
| [Скругления](core/shape/shape.md) | [Радиусы](core/shape/shape.md#своя-шкала) | [shape.json](example-design/shape.json) |
| [Типографика](core/typography/typography.md) | [Базовые и усиленные стили](core/typography/typography.md#своя-шкала) | [typography.json](example-design/typography.json) |
| [Отступы](core/spacing/spacing.md) | [Базовый шаг](core/spacing/spacing.md#своя-шкала) | [spacing.json](example-design/spacing.json) |

При сборке проверяются все пять файлов JSON. Чтобы проверить один файл отдельно, достаточно Node.js 24, папки `core/` и самого файла. Для проверки структуры SVG дополнительно нужен пакет [`saxes`](core/icons/icons.md#проверка-svg). В этом репозитории его устанавливает `npm ci`.

Выберите команду для нужной основы и замените `design/` путём к своим данным.

```sh
node core/check.js colors design/colors.json
node core/check.js elevation design/elevation.json
node core/check.js svg design/icons/*.svg
node core/check.js shape design/shape.json
node core/check.js typography design/typography.json
node core/check.js spacing design/spacing.json
```

Чтобы увидеть [все доступные отступы](core/spacing/spacing.md#проверьте-шкалу), добавьте `--show` в конец команды для `spacing`. Достаточно одного файла `spacing.json`.

## Для тех, кто развивает дизайн-систему

- [Требования к дизайн-системе](REQUIREMENTS.md) объясняют, [как оценить готовность основы](REQUIREMENTS.md#как-оценить-готовность) и [где хранить правила и данные](REQUIREMENTS.md#архитектура-документации-и-токенов).
- [Руководство по Storybook](storybook/README.md) поможет запустить и опубликовать демонстрацию.

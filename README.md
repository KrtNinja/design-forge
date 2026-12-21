# Дизайн-система

Правила и инструменты помогают подобрать и проверить оформление продукта в строгом минималистичном стиле. [Разные команды](REQUIREMENTS.md#пример-двух-продуктов) могут использовать общие правила и выбирать свои цвета, шрифты и темы.

В [`tokens.json`](example-design/tokens.json) собраны цвета, стили текста, отступы, скругления, уровни глубины, тени и непрозрачность затемнения. Иконки хранятся отдельно в SVG. Компоненты команда реализует сама.

## Как посмотреть пример и собрать токены

Готовые [материалы примера](example-design/README.md) и [стили для веба](web/tokens.css) можно взять из репозитория без сборки. [Storybook](https://krtninja.github.io/design-forge/) показывает образцы с этими стилями, берёт исходные значения для подписей из JSON и отдельно загружает [иконки SVG](example-design/resources/icons/) и [шрифт](example-design/resources/fonts/). В «Обзоре» можно сравнить темы и открыть любую из шести основ.

После изменения [исходных данных примера](#как-проверить-значения-продукта) или правил расчёта обновите токены из корня репозитория. Понадобится Node.js 24 с npm.

```sh
npm run build-tokens
```

Команда проверит пять исходных файлов JSON, обновит `example-design/tokens.json` и соберёт из него `web/tokens.css`. Включите изменения обоих файлов в тот же PR. [GitHub Actions](.github/workflows/tokens.yml) сравнит каждый файл с результатом сборки побайтно.

## Как применить правила к своему продукту

### Как применить готовое оформление

Возьмите `docs/`, `resources/` и `tokens.json` одной версии. Сохраните их рядом. Начните с [`docs/README.md`](example-design/docs/README.md). Оттуда открываются [справочник токенов](example-design/docs/tokens/README.md), правила применения шести основ, файлы иконок и шрифта. Доступ к исходным данным и ядру для этого не нужен.

Для веба [соберите CSS из готового файла](web/README.md). Дизайнеру доступны [шаблоны и порядок передачи](core/README.md#как-передать-правила-применения).

### Как воспроизвести готовое оформление

Возьмите [сохранённые данные продукта](core/README.md#как-воспроизвести-оформление) и указанную для них версию правил. [Сверьте повторную сборку с эталоном](core/tokens/README.md#как-сверить-токены-с-эталоном), сохранив переданный `tokens.json` без изменений.

Если файлы совпали, [проверьте SVG](core/foundations/icons/README.md#проверка-svg). Для веба [соберите и подключите CSS](web/README.md) из проверенного `tokens.json`. Затем [сравните оформление на экране](core/docs/README.md#проверка-на-экране).

### Новое оформление

1. Скопируйте [`core/`](core/) в проект. Укажите в репозитории продукта версию правил, например ссылку на конкретный коммит.
2. [Выберите префикс](core/tokens/README.md#как-выбрать-префикс). Подберите значения по [руководствам](#как-проверить-значения-продукта) или начните с [готового примера](example-design/). Положите пять исходных файлов JSON из таблицы в `foundations/`, иконки — в `resources/icons/`, шрифты — в `resources/fonts/`. В командах можно указать свои пути.
3. Из корня проекта [соберите токены](core/tokens/README.md#как-собрать-и-проверить-файл). Используйте Node.js 24. Устанавливать пакеты для сборки токенов не нужно.

   ```sh
   node core/scripts/build.js foundations/ tokens.json
   ```

   Для веба можно скопировать [`web/build.js`](web/build.js), собрать CSS и [подключить стили](web/README.md#подключение).

   ```sh
   node web/build.js tokens.json tokens.css
   ```

4. Отдельно [проверьте SVG](core/foundations/icons/README.md#проверка-svg) и [оцените оформление на экране](core/docs/README.md#проверка-на-экране). Для сравнения можно [открыть Storybook со своими данными](storybook/README.md#как-проверить-своё-оформление).
5. Согласуйте оформление. Сохраните в репозитории продукта эталонный `tokens.json`, пять исходных JSON, `.designconfig.json` при наличии, шрифт с нужными начертаниями, исходные SVG или версию набора и [решения по компонентам](core/README.md#как-воспроизвести-оформление). [Подготовьте документы и ресурсы к передаче](core/README.md#как-передать-правила-применения).

## Как проверить значения продукта

В [ядре](core/README.md) собраны общие правила измерения и масштабирования, справочники, расчёты и проверки.

| Основа | С чего начать | Базовый пример |
| --- | --- | --- |
| [Цвет](core/foundations/colors/README.md) | [Палитра каждой темы](core/foundations/colors/create-palette.md) | [colors.json](example-design/foundations/colors.json) |
| [Тени и глубина](core/foundations/elevation/README.md) | [Тени и затемнение](core/foundations/elevation/README.md#своя-шкала) | [elevation.json](example-design/foundations/elevation.json) |
| [Иконки](core/foundations/icons/README.md) | [Построение набора](core/foundations/icons/README.md#как-построить-набор) | [Рисунки SVG](example-design/resources/icons/) |
| [Скругления](core/foundations/shape/README.md) | [Радиусы](core/foundations/shape/README.md#своя-шкала) | [shape.json](example-design/foundations/shape.json) |
| [Типографика](core/foundations/typography/README.md) | [Базовые и усиленные стили](core/foundations/typography/README.md#своя-шкала) | [typography.json](example-design/foundations/typography.json) |
| [Отступы](core/foundations/spacing/README.md) | [Базовый шаг](core/foundations/spacing/README.md#своя-шкала) | [spacing.json](example-design/foundations/spacing.json) |

При сборке проверяются все пять файлов JSON. Для отдельной проверки нужны Node.js 24, папка `core/`, сам файл и [настройка префикса](core/tokens/README.md#как-выбрать-префикс), если вы её меняли. Для проверки структуры SVG дополнительно нужен пакет [`saxes`](core/foundations/icons/README.md#проверка-svg). В этом репозитории его устанавливает `npm ci`.

Выберите команду для нужной основы и укажите пути к своим данным.

```sh
node core/scripts/check.js colors foundations/colors.json
node core/scripts/check.js elevation foundations/elevation.json
node core/scripts/check.js svg resources/icons/*.svg
node core/scripts/check.js shape foundations/shape.json
node core/scripts/check.js typography foundations/typography.json
node core/scripts/check.js spacing foundations/spacing.json
```

Чтобы увидеть [все доступные отступы](core/foundations/spacing/README.md#проверьте-шкалу), добавьте `--show` в конец команды для `spacing`.

## Для тех, кто развивает дизайн-систему

- [Требования к дизайн-системе](REQUIREMENTS.md) объясняют, [как оценить готовность основы](REQUIREMENTS.md#как-оценить-готовность) и [где хранить правила и данные](REQUIREMENTS.md#архитектура-документации-и-токенов).
- [Руководство по Storybook](storybook/README.md) поможет запустить и опубликовать демонстрацию.

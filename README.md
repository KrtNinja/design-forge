# Дизайн-система

Правила и инструменты помогают подобрать и проверить оформление продукта в строгом минималистичном стиле. Компоненты команда реализует сама.

[<img src=".github/icons/folder.svg" alt="" align="absmiddle"> Пример дизайна](example-design/) &nbsp;/&nbsp; [<img src=".github/icons/preview.svg" alt="" align="absmiddle"> Storybook](https://krtninja.github.io/design-forge/)

## С чего начать

- [Применить готовое оформление](#как-применить-готовое-оформление)
- [Создать компонент в новом формате на примере метки](core/tokens/README.md#пример-метки)
- [Скопировать шаблоны с кнопкой или без неё](core/README.md#как-скопировать-шаблоны)
- [Перенести существующий проект](core/tokens/README.md#как-перейти-на-новый-формат)
- [Рассчитать выбранные основы без префикса](core/tokens/README.md#как-рассчитать-выбранные-основы)
- [Собрать новый формат из папки токенов](core/tokens/README.md#как-собрать-токены-из-папки)
- [Проверить отдельную основу](#как-проверить-значения-продукта)
- [Сверить сборку с эталоном](#как-воспроизвести-готовое-оформление)

**Если меняете оформление**, выберите, какие токены собрать.

- [Собрать токены продукта](#новое-оформление)
- [Обновить токены примера](#обновление-базового-примера)

## Как применить правила к своему продукту

Команды могут использовать общие правила и выбирать свои цвета, шрифты и темы. [Пример двух продуктов](REQUIREMENTS.md#пример-двух-продуктов).

### Как применить готовое оформление

Для реализации интерфейса достаточно `docs/`, `resources/` и `tokens.json` одной версии оформления. Они должны находиться рядом. Ядро, исходные данные и повторная сборка не нужны.

Откройте `docs/README.md` своего продукта. В [базовом примере](example-design/docs/README.md) с этой страницы доступны [справочник токенов](example-design/docs/tokens/README.md), правила применения семи основ, [иконки SVG и шрифт](example-design/docs/README.md#темы-и-ресурсы). Для веба [соберите CSS из файла прежнего формата](web/README.md).

В [`tokens.json`](example-design/tokens.json) собраны цвета, стили текста, отступы, скругления, уровни глубины, тени, непрозрачность затемнения, состояния и токены кнопки. Иконки хранятся отдельно в SVG.

### Как воспроизвести готовое оформление

Возьмите [сохранённые данные продукта](core/README.md#как-воспроизвести-оформление) и те же версии правил и инструментов. [Сверьте повторную сборку с эталоном](core/tokens/README.md#как-сверить-токены-с-эталоном), сохранив эталонный `tokens.json` без изменений.

Если файлы совпали, [проверьте SVG](core/foundations/icons/README.md#проверка-svg) и сверьте начертания шрифта с документацией. Для прежнего формата [соберите и подключите CSS](web/README.md) из проверенного `tokens.json`. Затем [сравните оформление на экране](core/docs/README.md#проверка-на-экране).

### Новое оформление

**Для нового формата** [подготовьте отдельный проект](core/README.md#новое-оформление). Команда `copy-docs.js` выдаёт [новые шаблоны](core/README.md#как-скопировать-шаблоны). При необходимости [рассчитайте основы](core/tokens/README.md#как-рассчитать-выбранные-основы) командой `generate.js`, затем [соберите JSON](core/tokens/README.md#как-собрать-токены-из-папки) командой `assemble.js`. Генератор CSS и Storybook пока работают только с прежним форматом.

**Для прежнего формата** используйте шаги ниже и полные имена параметров, как в базовом примере.

1. Скопируйте [`core/`](core/) в корень проекта. Для повторной сборки укажите точные версии правил и инструментов.
2. [Выберите префикс](core/tokens/README.md#как-выбрать-префикс). Подберите значения по [руководствам](#как-проверить-значения-продукта) или начните с [данных примера](example-design/). Поместите файлы JSON из таблицы в `foundations/`, иконки — в `resources/icons/`, шрифты — в `resources/fonts/`. Для копирования прежних шаблонов и создания компонентов возьмите [ядро версии `4b46667`](https://github.com/KrtNinja/design-forge/tree/4b46667386c17cbc5234170b92610ee0d5649804/core). Если в командах указываете свои пути, [проверьте расположение файла настроек](core/tokens/README.md#как-выбрать-префикс).
3. Из корня проекта [соберите токены](core/tokens/README.md#как-собрать-и-проверить-файл). Используйте Node.js 24. Устанавливать пакеты для сборки токенов не нужно.

   ```sh
   node core/scripts/build.js foundations/ tokens.json
   ```

   Для веба можно скопировать [`web/build.js`](web/build.js), [собрать CSS и подключить стили](web/README.md).

   ```sh
   node web/build.js tokens.json tokens.css
   ```

4. Отдельно [проверьте SVG](core/foundations/icons/README.md#проверка-svg) и [оцените оформление на экране](core/docs/README.md#проверка-на-экране). Для сравнения можно [открыть Storybook со своими данными](storybook/README.md#как-проверить-своё-оформление).
5. Сохраните [данные для воспроизведения оформления](core/README.md#как-воспроизвести-оформление). [Проверьте полноту материалов](core/README.md#как-проверить-полноту-материалов).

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
| [Состояния](core/foundations/state/README.md) | Непрозрачность и контур фокуса | [state.json](example-design/foundations/state.json) |

В прежнем формате сборка проверяет основы, формат и ссылки всех файлов `components/*.json`. Файл `state.json` нужен, если на его токены есть ссылки. Реализацию каждого компонента проверяйте по его спецификации. Чтобы проверить один файл или набор SVG, понадобятся Node.js 24 и папка `core/`.

- Для команд с явным именем основы нужна [настройка префикса](core/tokens/README.md#как-выбрать-префикс), если вы её меняли. [Проверка и расчёт основ по коротким ключам](core/tokens/README.md#как-рассчитать-выбранные-основы) обходятся без неё.
- Для проверки структуры SVG нужен пакет [`saxes`](core/foundations/icons/README.md#проверка-svg). В этом репозитории его устанавливает `npm ci`.

Ниже приведены команды для действующей сборки. Из корня проекта выполните команду для нужной основы. Подставьте пути к своим данным.

```sh
node core/scripts/check.js colors foundations/colors.json
node core/scripts/check.js elevation foundations/elevation.json
node core/scripts/check.js svg resources/icons/*.svg
node core/scripts/check.js shape foundations/shape.json
node core/scripts/check.js typography foundations/typography.json
node core/scripts/check.js spacing foundations/spacing.json
node core/scripts/check.js state foundations/state.json
```

Чтобы увидеть [все доступные отступы](core/foundations/spacing/README.md#проверьте-шкалу), добавьте `--show` в конец команды для `spacing`.

## Для тех, кто развивает дизайн-систему

- [Требования к дизайн-системе](REQUIREMENTS.md) объясняют, [как оценить готовность основы](REQUIREMENTS.md#как-оценить-готовность) и [где хранить правила и данные](REQUIREMENTS.md#архитектура-документации-и-токенов).
- [Руководство по Storybook](storybook/README.md) объясняет, как устроена демонстрация, как её запустить и опубликовать.

### Обновление базового примера

После изменения [основ](example-design/foundations/), [кнопки](example-design/components/button.json), правил расчёта или [генератора CSS](web/build.js) обновите токены из корня репозитория. Понадобится Node.js 24 с npm.

```sh
npm run build-tokens
```

Команда проверит исходные файлы JSON, обновит `example-design/tokens.json` и соберёт из него `web/tokens.css`. Включите изменения обоих файлов в тот же PR. [GitHub Actions](.github/workflows/tokens.yml) сравнит каждый файл с результатом сборки побайтно.

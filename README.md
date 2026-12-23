# Дизайн-система

Правила и инструменты помогают подобрать и проверить оформление продукта в строгом минималистичном стиле. Компоненты команда реализует сама.

[<img src=".github/icons/folder.svg" alt="" align="absmiddle"> Пример дизайна](example-design/) &nbsp;/&nbsp; [<img src=".github/icons/preview.svg" alt="" align="absmiddle"> Storybook](https://krtninja.github.io/design-forge/)

## С чего начать

- [Применить готовое оформление](#как-применить-готовое-оформление)
- [Создать компонент на примере метки](core/tokens/README.md#пример-метки)
- [Скопировать шаблоны с кнопкой или без неё](core/README.md#как-скопировать-шаблоны)
- [Рассчитать выбранные основы без префикса](core/tokens/README.md#как-рассчитать-выбранные-основы)
- [Собрать JSON из папки токенов](core/tokens/README.md#как-собрать-токены-из-папки)
- [Проверить отдельную основу](#как-проверить-значения-продукта)
- [Сверить сборку с эталоном](#как-воспроизвести-готовое-оформление)

**Если меняете оформление**, выберите, какие токены собрать.

- [Собрать токены продукта](#новое-оформление)
- [Обновить токены примера](#обновление-базового-примера)

## Как применить правила к своему продукту

Команды могут использовать общие правила и выбирать свои цвета, шрифты и темы. [Пример двух продуктов](REQUIREMENTS.md#пример-двух-продуктов).

### Как применить готовое оформление

Для реализации интерфейса достаточно `docs/`, `resources/` и `tokens.json` одной версии оформления. Они должны находиться рядом. Ядро, исходные данные и повторная сборка не нужны.

Откройте `docs/README.md` своего продукта. В [базовом примере](example-design/docs/README.md) с этой страницы доступны [справочник токенов](example-design/docs/tokens/README.md), правила применения семи основ, [иконки SVG и шрифт](example-design/docs/README.md#темы-и-ресурсы). Для веба [соберите CSS из готового файла](web/README.md). Все переменные находятся в `:root`. Разметку, селекторы и [выбор роли](web/README.md#переменные-компонентов) задайте в приложении.

В [`tokens.json`](example-design/tokens.json) собраны цвета, стили текста, отступы, скругления, уровни глубины, тени, непрозрачность затемнения, состояния и токены кнопки. Иконки хранятся отдельно в SVG.

### Как воспроизвести готовое оформление

Возьмите [сохранённые данные продукта](core/README.md#как-воспроизвести-оформление) и те же версии правил и инструментов. [Сверьте повторную сборку с эталоном](core/tokens/README.md#как-сверить-токены-с-эталоном), сохранив эталонный `tokens.json` без изменений.

Если файлы совпали, [проверьте SVG](core/foundations/icons/README.md#проверка-svg) и сверьте начертания шрифта с документацией. Для веба [соберите и подключите CSS](web/README.md) из проверенного `tokens.json`. Затем [сравните оформление на экране](core/docs/README.md#проверка-на-экране).

### Новое оформление

1. Скопируйте [ядро](core/README.md#новое-оформление) в корень проекта. Нужен Node.js 24. Для сборки токенов устанавливать пакеты не требуется. [Выберите префикс](core/tokens/README.md#как-выбрать-префикс), по умолчанию используется `ds`.
2. [Скопируйте шаблоны](core/README.md#как-скопировать-шаблоны) или начните с [данных примера](example-design/). Собственные токены храните в `tokens/` вне `generated/`. Подготовьте [статьи и ресурсы](core/README.md#что-указать-в-документации).
3. Если используете генераторы, подберите [параметры основ](#как-проверить-значения-продукта) в `foundations/`. Из корня проекта [рассчитайте токены основ](core/tokens/README.md#как-рассчитать-выбранные-основы). При успехе команда заменит `tokens/generated/` целиком. Если все значения уже есть в `tokens/`, пропустите этот шаг.

   ```sh
   node core/scripts/generate.js .
   ```

4. [Соберите JSON](core/tokens/README.md#как-собрать-токены-из-папки). Сборка читает все JSON в `tokens/` на любой глубине. При ошибке исправьте данные и повторите команду, прежде чем продолжать.

   ```sh
   node core/scripts/assemble.js .
   ```

5. Для веба скопируйте [генератор CSS](web/build.js), [соберите и подключите стили](web/README.md).

   ```sh
   node web/build.js tokens.json tokens.css
   ```

6. [Проверьте SVG](core/foundations/icons/README.md#проверка-svg) и [оцените оформление на экране](core/docs/README.md#проверка-на-экране). Для сравнения можно [открыть Storybook со своими данными](storybook/README.md#как-проверить-своё-оформление).
7. Сохраните [данные для воспроизведения оформления](core/README.md#как-воспроизвести-оформление). [Проверьте полноту материалов](core/README.md#как-проверить-полноту-материалов).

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

Для проверки одного файла или всех основ в `foundations/` нужны Node.js 24 и папка `core/`. Настройка префикса не нужна. Файл `state.json` нужен, если на его токены есть ссылки. Реализацию каждого компонента проверяйте по его спецификации.

Для проверки структуры SVG нужен пакет [`saxes`](core/foundations/icons/README.md#проверка-svg). В этом репозитории его устанавливает `npm ci`. Из корня проекта выполните нужную команду, подставив пути к своим данным.

```sh
node core/scripts/check.js foundations/colors.json
node core/scripts/check.js foundations/elevation.json
node core/scripts/check.js svg resources/icons/*.svg
node core/scripts/check.js foundations/shape.json
node core/scripts/check.js foundations/typography.json
node core/scripts/check.js foundations/spacing.json
node core/scripts/check.js foundations/state.json
```

Чтобы увидеть [все доступные отступы](core/foundations/spacing/README.md#проверьте-шкалу), добавьте `--show` в конец команды для `spacing.json`.

## Для тех, кто развивает дизайн-систему

- [Требования к дизайн-системе](REQUIREMENTS.md) объясняют, [как оценить готовность основы](REQUIREMENTS.md#как-оценить-готовность) и [где хранить правила и данные](REQUIREMENTS.md#архитектура-документации-и-токенов).
- [Руководство по Storybook](storybook/README.md) объясняет, как устроена демонстрация, как её запустить и опубликовать.

### Обновление базового примера

После изменения [основ](example-design/foundations/), [кнопки](example-design/tokens/comp/button.json), правил расчёта или [генератора CSS](web/build.js) обновите токены из корня репозитория. Понадобится Node.js 24 с npm.

```sh
npm run build-tokens
```

[Команда](build-tokens.js) заменит `example-design/tokens/generated/` результатами расчёта, затем соберёт `example-design/tokens.json` и `web/tokens.css`. При ошибке любого шага предыдущая пара JSON и CSS сохранится. Не правьте результаты вручную. Включите изменения обоих файлов в тот же PR. При повторной сборке [GitHub Actions](.github/workflows/tokens.yml) сверяет оба сохранённых файла побайтно. При создании CSS заново проверяет дату `updatedAt` в UTC отдельно. Все остальные байты должны совпасть.

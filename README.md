# Дизайн-система

Правила и инструменты помогают подобрать и проверить оформление продукта в строгом минималистичном стиле. Компоненты команда реализует сама.

[<img src=".github/icons/folder.svg" alt="" align="absmiddle"> Пример дизайна](example-design/) &nbsp;/&nbsp; [<img src=".github/icons/preview.svg" alt="" align="absmiddle"> Storybook](https://krtninja.github.io/design-forge/)

## С чего начать

- [Начать с нуля самостоятельно](core/tokens/README.md#как-рассчитать-выбранные-основы) — соберите первый `tokens.json`, задав только шаг отступов.
- [Создать или изменить дизайн-систему с ИИ](.agents/skills/design-forge/SKILL.md) — дайте агенту доступ к этой версии репозитория и передайте инструкцию с задачей, например «Создай дизайн-систему для календаря с нуля».
- [Применить готовое оформление](#как-применить-готовое-оформление) — повторная сборка не нужна.

**Другие задачи**

- [Проверить отдельную основу](#как-проверить-значения-продукта)
- [Создать компонент на примере метки](core/tokens/README.md#пример-метки)
- [Скопировать шаблоны с кнопкой или без неё](core/README.md#как-скопировать-шаблоны)
- [Рассчитать выбранные основы без префикса](core/tokens/README.md#расчёт-и-сборка)
- [Собрать JSON из папки токенов](core/tokens/README.md#как-собрать-токены-из-папки)
- [Проверить и собрать токены через npm](#проверка-и-сборка-через-npm) или [запустить ядро отдельно](#сборка-без-npm)
- [Сверить сборку с эталоном](#как-воспроизвести-готовое-оформление)
- [Обновить токены примера](#обновление-базового-примера)

## Как применить правила к своему продукту

Команды могут использовать общие правила и выбирать свои цвета, шрифты и темы. [Пример двух продуктов](REQUIREMENTS.md#пример-двух-продуктов).

### Как применить готовое оформление

Для реализации интерфейса достаточно `docs/`, `resources/` и `tokens.json` одной версии оформления. Они должны находиться рядом. Ядро, исходные данные и повторная сборка не нужны.

Откройте `docs/README.md` своего продукта. В [базовом примере](example-design/docs/README.md) с этой страницы доступны [справочник токенов](example-design/docs/tokens/README.md), правила применения семи основ, [иконки SVG и шрифт](example-design/docs/README.md#темы-и-ресурсы). Для веба [соберите CSS из готового файла](web/README.md). Все переменные находятся в `:root`. Разметку, селекторы и [выбор роли](web/README.md#переменные-компонентов) задайте в приложении.

В [`tokens.json`](example-design/tokens.json) собраны цвета, стили текста, отступы, скругления, уровни глубины, тени, непрозрачность затемнения, состояния и токены кнопки. Иконки хранятся отдельно в SVG.

### Как воспроизвести готовое оформление

Возьмите [сохранённые данные продукта](core/README.md#как-воспроизвести-оформление) и те же версии правил и инструментов.

- **Через npm** сохраните эталонный `tokens.json` за пределами проекта. В чистой копии проекта выполните `npm ci` и `npm run build`. Сравните полученный `tokens.json` с эталоном побайтно.
- **С отдельной копией ядра** [соберите токены в другой файл и сравните с эталоном](core/tokens/README.md#как-сверить-токены-с-эталоном).

Если файлы совпали, [проверьте SVG](core/foundations/icons/README.md#проверка-svg) и сверьте начертания шрифта с документацией. Для веба [соберите и подключите CSS](web/README.md) из проверенного `tokens.json`. Затем [сравните оформление на экране](core/docs/README.md#проверка-на-экране).

### Новое оформление

Нужен Node.js 24. Если в проекте есть `package.json`, можно [подключить две команды](#проверка-и-сборка-через-npm). Для [сборки без npm](#сборка-без-npm) достаточно копии ядра.

Начните с [собственных параметров](#как-проверить-значения-продукта), [шаблонов](core/README.md#как-скопировать-шаблоны) или [данных примера](example-design/). Храните параметры выбранных основ в `foundations/`, свои токены — в `tokens/` вне `generated/`. По умолчанию [префикс](core/tokens/README.md#как-выбрать-префикс) — `ds`.

#### Проверка и сборка через npm

Из корня проекта установите инструмент из архива GitHub. Замените `COMMIT_SHA` на полный идентификатор выбранного коммита с этими командами. Сохраните `package.json` и `package-lock.json` в Git.

```sh
npm install --save-dev https://codeload.github.com/KrtNinja/design-forge/tar.gz/COMMIT_SHA
```

Если исходники лежат в `design/`, добавьте в `scripts` своего `package.json` две команды. Для исходников в корне уберите аргумент `design` в обеих строках.

```json
{
  "scripts": {
    "build": "design-forge build design",
    "check": "design-forge check design"
  }
}
```

- `npm run check` проверяет параметры основ, рассчитывает значения в памяти и проверяет типы и ссылки вместе с вашими токенами. Работает до первой сборки и ничего не записывает.
- `npm run build` выполняет те же проверки, затем обновляет `design/tokens/generated/` для выбранных основ и записывает `design/tokens.json`. Отдельно запускать проверку перед сборкой необязательно.

Обе команды рассчитывают токены по исходникам. Сохранённые результаты прошлой сборки в расчёт не входят. Для проверки готового файла [сверьте сборку с эталоном](#как-воспроизвести-готовое-оформление).

В `foundations/` нужен хотя бы один [файл параметров](core/tokens/README.md#какие-файлы-добавить). Если все токены авторские, пропустите создание этой папки. При удалении `foundations/` следующая успешная сборка очистит `tokens/generated/`. Храните там только результаты расчёта. Добавьте в `.gitignore` строку `/design/tokens/generated/` или `/tokens/generated/` для исходников в корне.

#### Сборка без npm

Скопируйте [ядро](core/README.md#новое-оформление) в корень проекта рядом с исходниками. Если используете генераторы, сначала [рассчитайте основы](core/tokens/README.md#расчёт-и-сборка). При успехе команда заменит `tokens/generated/` целиком. При ошибке исправьте данные и повторите расчёт.

```sh
node core/scripts/generate.js .
```

[Соберите JSON](core/tokens/README.md#как-собрать-токены-из-папки) из всех файлов JSON в `tokens/`. Если все токены уже заданы в этой папке, достаточно одной команды.

```sh
node core/scripts/assemble.js .
```

#### После сборки

1. Подготовьте [статьи и ресурсы](core/README.md#что-указать-в-документации). Для веба [соберите и подключите CSS](web/README.md) отдельно.
2. [Проверьте SVG](core/foundations/icons/README.md#проверка-svg) и [оцените оформление на экране](core/docs/README.md#проверка-на-экране). Для сравнения можно [открыть Storybook со своими данными](storybook/README.md#как-проверить-своё-оформление).
3. Сохраните [данные для воспроизведения оформления](core/README.md#как-воспроизвести-оформление). [Проверьте полноту материалов](core/README.md#как-проверить-полноту-материалов).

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

После изменения [основ](example-design/foundations/), [токенов компонентов](example-design/tokens/), правил расчёта или [генератора CSS](web/build.js) обновите токены из корня репозитория. Понадобится Node.js 24 с npm.

```sh
npm run build-tokens
```

[Команда](build-tokens.js) заменит `example-design/tokens/generated/` результатами расчёта, затем соберёт `example-design/tokens.json` и `web/tokens.css`. При ошибке любого шага предыдущая пара JSON и CSS сохранится. Не правьте результаты вручную. Включите изменения обоих файлов в тот же PR. При повторной сборке [GitHub Actions](.github/workflows/tokens.yml) сверяет оба сохранённых файла побайтно.

## Лицензия

При копировании ядра или шаблонов сохраните [файл лицензии MIT](LICENSE). Для шрифта Manrope из примера действует [SIL Open Font License 1.1](example-design/resources/fonts/OFL.txt).

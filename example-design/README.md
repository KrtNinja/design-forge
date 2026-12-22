# Базовый пример оформления

Для реализации интерфейса достаточно [`docs/`](docs/README.md), [`resources/`](resources/) и [`tokens.json`](tokens.json) одной версии оформления. Они должны находиться рядом. Начните с [правил применения](docs/README.md). Для веба можно [подключить готовый CSS](../web/README.md#подключение) или [собрать его из `tokens.json`](../web/README.md).

Сравните [спецификацию кнопки](docs/components/button/README.md) с [образцом в Storybook](https://krtninja.github.io/design-forge/?path=/story/компоненты-кнопка--button).

[Значения кнопки](components/button.json) и [общие состояния](foundations/state.json) меняйте в исходных JSON. В спецификации описаны выбор и поведение. Сборка проверяет связи и сохраняет их в `tokens.json`.

## Как воспроизвести пример

Для этого примера возьмите [`core/`](../core/README.md) из того же коммита, что и исходные данные. Из корня репозитория с Node.js 24 после `npm ci` выполните команды по порядку.

```sh
node core/scripts/build.js example-design/foundations/ repeat.json
```

Только после успешной сборки сравните результат с эталоном. При ошибке в `repeat.json` может остаться прежний результат.

```sh
node -p "const fs = require('node:fs'); fs.readFileSync('repeat.json').equals(fs.readFileSync('example-design/tokens.json'))"
```

Ожидается `true`. Если файлы различаются, [сверьте исходные данные и версию правил](../core/tokens/README.md#как-сверить-токены-с-эталоном). Отдельно проверьте рисунки.

```sh
node core/scripts/check.js svg example-design/resources/icons/*.svg
```

Для обновления эталона и CSS после изменения [основ](foundations/) или [кнопки](components/button.json) выполните [`npm run build-tokens`](../README.md#обновление-базового-примера).

В примере используется [Manrope 4.505 из Google Fonts](https://github.com/google/fonts/tree/main/ofl/manrope). Файл `Manrope[wght].ttf` сохранён как [`Manrope.ttf`](resources/fonts/Manrope.ttf) вместе с [лицензией](resources/fonts/OFL.txt). [Проверьте отображение](../storybook/README.md#как-проверить-своё-оформление) во всех темах.

## Как обновить документацию

Общие статьи примера храним в Git. При изменении [шаблонов](../core/docs/) обновляйте и их копии в `docs/`. От шаблона отличается только раздел [«Темы и ресурсы»](docs/README.md#темы-и-ресурсы). В своих проектах дизайнеры редактируют копии независимо.

Из корня репозитория с Node.js 24 после `npm ci` выполните `node --test storybook/tests/*.test.js`. Команда сверяет общие статьи примера с шаблонами. В отдельной папке с `docs/`, `resources/` и `tokens.json` тесты проверяют ссылки, имена токенов, темы, наличие иконок и диапазон насыщенности шрифта. Структуру SVG они проверяют в исходном наборе.

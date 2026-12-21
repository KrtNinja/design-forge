# Базовый пример оформления

Для реализации интерфейса перенесите в пустую папку [`docs/`](docs/README.md), [`resources/`](resources/) и [`tokens.json`](tokens.json) из одного коммита. Начните с [правил применения](docs/README.md). Для веба [соберите CSS](../web/README.md) из переданного JSON.

## Как воспроизвести пример

Версия правил — [`core/`](../core/README.md) из того же коммита, что и пример. Из корня репозитория с Node.js 24 после `npm ci` выполните команды по порядку.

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

Для обновления эталона и CSS после изменения [исходных JSON](foundations/) выполните [`npm run build-tokens`](../README.md#как-посмотреть-пример-и-собрать-токены).

В примере используется [Manrope 4.505 из Google Fonts](https://github.com/google/fonts/tree/main/ofl/manrope). Файл `Manrope[wght].ttf` сохранён как [`Manrope.ttf`](resources/fonts/Manrope.ttf) вместе с [лицензией](resources/fonts/OFL.txt). [Проверьте отображение](../storybook/README.md#как-проверить-своё-оформление) во всех темах.

## Как обновить документацию

Общие статьи храним в Git. При изменении [шаблонов](../core/docs/) обновляйте и их копии в `docs/`. От шаблона отличается только раздел [«Темы и ресурсы»](docs/README.md#темы-и-ресурсы). Команда `node --test storybook/tests/*.test.js` сверяет общие материалы и проверяет передачу в пустую папку. В своих проектах дизайнеры редактируют копии независимо.

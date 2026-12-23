# Токены для веба

Для базового примера можно сразу [подключить](#подключение) готовый [tokens.css](tokens.css). Чтобы получить стили своего продукта, возьмите проверенный `tokens.json` в [формате передачи токенов](../example-design/docs/tokens/README.md#формат-передачи-токенов) и [генератор CSS](build.js). Для преобразования достаточно Node.js 24.

Выполните команду из папки с `tokens.json`. В этом примере генератор находится в `web/build.js`. Если в ближайшем к генератору `package.json` указано `"type": "commonjs"`, сохраните копию генератора как `build.mjs` и укажите это имя в команде.

```sh
node web/build.js tokens.json tokens.css
```

Первый путь ведёт к файлу продукта, второй — к отдельному файлу в существующей папке. При ошибке команда сохранит предыдущий CSS. Проверьте пути и формат файла.

Из одного и того же `tokens.json` одна версия генератора создаёт побайтно одинаковый CSS, даже если указать другой путь к результату.

После обновления `tokens.json` повторите сборку CSS. Если вы меняете исходные данные продукта, сначала [пересоберите токены](../core/tokens/README.md#как-собрать-токены-из-папки). Ручные правки в CSS при следующей сборке исчезнут.

Генератор берёт префикс из единственного корневого ключа `tokens.json`. Например, при ключе `alpha` цвет тени в CSS задаёт `var(--alpha-sys-color-shadow)`. Файл `.designconfig.json` не нужен.

## Подключение

Подключите файл один раз. В нём один блок `:root` со всеми переменными, включая варианты и роли. Селекторы, разметку и поведение выбирает разработчик. Чтобы получить имя переменной, замените точки в имени токена дефисами и добавьте в начале `--`. Например, `ds.sys.color.surface` станет `--ds-sys-color-surface`. Для стиля текста выберите [суффикс поля](#высота-строки-и-размер-иконки). Для префикса `alpha` во всех примерах ниже замените `--ds-` на `--alpha-`.

Для блока `.note` возьмём токены из [базового примера](../example-design/tokens.json).

```html
<link rel="stylesheet" href="./tokens.css">
<style>
  .note {
    background: var(--ds-sys-color-surface);
    color: var(--ds-sys-color-on-surface);
    padding: var(--ds-sys-measurement-space150);
    border-radius: var(--ds-sys-shape-corner-medium);
    box-shadow: var(--ds-sys-shadow-level1);
    font-size: var(--ds-sys-typescale-body-medium-size);
    line-height: var(--ds-sys-typescale-body-medium-line-height);
    font-weight: var(--ds-sys-typescale-body-medium-weight);
    letter-spacing: var(--ds-sys-typescale-body-medium-tracking);
  }
</style>
<p class="note">Заявка принята</p>
```

Гарнитуру и её начертания подключите в приложении. Иконки берите из отдельных файлов SVG.

## Выбор темы

При двух темах генератор задаёт `color-scheme: light dark` на корне. Браузер следует системной настройке. В `light-dark()` он выбирает цвет по теме элемента, на котором этот цвет применяется.

Для ручного выбора задайте `color-scheme` в стилях приложения. В этом примере классы подходят как для `html`, так и для вложенных областей. Подключите эти правила после `tokens.css`.

```css
.night { color-scheme: dark; }
.day { color-scheme: light; }
```

Светлая область внутри тёмной получит свою тему. Снимите класс, чтобы вернуться к унаследованной теме, а на корне — к системной.

При одной теме на корне указана только она. Цвета остаются постоянными при любой системной настройке. Если тематических цветов нет, генератор оставляет выбор схемы приложению.

## Как читать значения

Генератор обрабатывает все группы, даже если в файле есть только длительности. Единицы задаёт [тип токена](../core/docs/tokens/README.md#типы-значений) независимо от имени файла, группы или свойства. Прямое значение получает ближайший `$type`. Если токен содержит `$value`, генератор берёт значение из этого поля. У ссылки тип совпадает с типом цели.

Для [метки с префиксом `alpha`](../core/tokens/README.md#пример-метки) получатся такие переменные.

```css
:root {
  --alpha-comp-badge-fade: var(--alpha-sys-motion-duration-short);
  --alpha-comp-badge-gap: 8px;
  --alpha-sys-motion-duration-short: 100ms;
}
```

Для имени возьмите полный путь от единственного корневого ключа, включая `sys` или `comp`. Замените точки дефисами, добавьте `--` в начале. Пропустите `$type` и `$value`. Для ссылки сохраните ближайшую цель через `var()`, даже если она сама ссылается на другой токен.

### Единицы и составные значения

| Тип | Преобразование |
| --- | --- |
| `dimension` | Длина макета 8 даёт `8px` |
| `number` | Число без единиц, например `500` |
| `duration` | 100 даёт `100ms` при любом имени |
| `opacity` | 38 даёт `38%` |
| `radius` | Число в `px`, для `"full"` — `calc(infinity * 1px)` |
| `keyword` | Слово без кавычек, например `ease-out` |
| `color` | Постоянный цвет, включая `transparent`, выводится как есть. Для разных значений или разных ссылок двух тем генератор использует `light-dark(светлый, тёмный)`, для совпадающих или одной темы — один цвет |
| `shadow` | Каждый слой в порядке массива, через запятую. Смещения, размытие и расширение в `px`. У каждого слоя свой цвет с непрозрачностью в процентах. Пустой массив даёт `none` |
| `typography` | Пять переменных, включая две формы высоты строки |

Первый слой [тени уровня 2](../core/tokens/README.md#типы-значений) при префиксе `alpha` даёт `0px 1px 2px 0px color-mix(in srgb, var(--alpha-sys-color-shadow) 30%, transparent)`.

### Высота строки и размер иконки

Допишите к имени стиля суффикс поля. Для [стиля подписи и связанной с ним иконки](../core/tokens/README.md#ссылки-и-роли) сохраните две формы высоты строки.

| Суффикс | Расчёт | При кегле 14 и высоте строки 20 |
| --- | --- | --- |
| `-size` | Кегль / 16 в `rem` | `0.875rem` |
| `-line-height` | Высота строки / кегль | `calc(20 / 14)` |
| `-line-height-length` | Высота строки / 16 в `rem` | `1.25rem` |
| `-weight` | Насыщенность без единиц | `500` |
| `-tracking` | Межбуквенный интервал / кегль в `em` | `calc(0.1em / 14)` |

Ссылка на стиль передаёт поля по отдельности. Ссылка на поле сохраняет его единицы через всю цепочку. Например, размер иконки следует за высотой строки выбранной подписи.

```css
:root {
  --alpha-sys-typescale-label-large-line-height-length: 1.25rem;
  --alpha-comp-button-small-label-text-line-height-length:
    var(--alpha-sys-typescale-label-large-line-height-length);
  --alpha-comp-button-small-icon-size:
    var(--alpha-comp-button-small-label-text-line-height-length);
}
```

При увеличении размера шрифта корневого элемента с `16px` до `32px` размеры в `rem` удвоятся. Кегль вырастет с 14 до 28, высота строки и сторона иконки — с 20 до 40. Промежуток метки останется `8px`. При локальном увеличении текста примените один и тот же множитель к кеглю подписи и размеру иконки. Высота строки изменится автоматически. Учитывайте каждое увеличение один раз.

[Проверьте масштабирование](../core/docs/README.md#масштабирование) и [вид на экране](../core/docs/README.md#проверка-на-экране).

## Переменные компонентов

Для [выбора роли](../core/docs/tokens/README.md#значения-компонентов) назначьте на компоненте локальные переменные. Браузер подставляет `var()` до наследования. Например, `--ds-comp-button-outlined-icon-color` уже получил значение подписи на корне. Замена только `--ds-comp-button-outlined-label-text-color` на кнопке сама по себе цвет унаследованной иконки не изменит.

В примере из [токенов кнопки](../example-design/tokens/comp/button.json) класс `.my-button` задаёт цвета Outlined и масштаб текста размера S. Подпись, иконка и слой состояния используют один локальный цвет. Класс `.warning` меняет его, рамка сохраняет собственную связь. Это фрагмент для проверки цветов и размеров. Остальные состояния, отступы и доступность описаны в [спецификации кнопки](../example-design/docs/components/button/README.md).

```html
<style>
  .my-button {
    --label: var(--ds-comp-button-outlined-label-text-color);
    --icon: var(--label);
    --layer: var(--label);
    --scale: 1;
    display: inline-flex;
    align-items: center;
    gap: var(--ds-comp-button-small-icon-label-space);
    font-size: calc(var(--ds-comp-button-small-label-text-size) * var(--scale));
    line-height: var(--ds-comp-button-small-label-text-line-height);
    color: var(--label);
    background: var(--ds-comp-button-outlined-container-color);
    border: var(--ds-comp-button-small-outlined-outline-width) solid
      var(--ds-comp-button-outlined-outline-color);
  }
  .my-button.warning {
    --label: var(--ds-comp-button-outlined-role-warning-label-text-color);
  }
  .my-button svg {
    stroke: var(--icon);
    width: calc(var(--ds-comp-button-small-icon-size) * var(--scale));
    height: calc(var(--ds-comp-button-small-icon-size) * var(--scale));
  }
  .my-button:hover {
    background: color-mix(in srgb, var(--layer)
      var(--ds-comp-button-outlined-hovered-state-layer-opacity), transparent);
  }
  .my-button:active {
    background: color-mix(in srgb, var(--layer)
      var(--ds-comp-button-outlined-pressed-state-layer-opacity), transparent);
  }
</style>
<button class="my-button warning" type="button">
  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14"/></svg>
  Скрыть
</button>
```

[Смените тему](#выбор-темы) вокруг кнопки. Обновятся и цвета роли, и рамка. Снимите класс `warning`, чтобы вернуть исходные цвета в текущей теме. Для локальной проверки измените `--label` на кнопке, затем удалите правку. Если изменить в стилях приложения исходную переменную на `:root`, браузер пересчитает все связанные с ней переменные на корне.

Выбирайте одну роль одного варианта. Заменяйте одновременно только перечисленные в роли токены целиком. Ссылка на значение роли сама её не включает. Внутренние части наследуют оформление. На вложенном самостоятельном компоненте заново задайте его локальные связи, включая ссылки через другие компоненты.

## Ошибки преобразования

Генератор проверяет условия преобразования готового файла. Проверку исходных данных, типов, циклов и сочетаний ролей выполняет [сборщик JSON](../core/tokens/README.md#ошибки-сборки-json). При ошибке генератор CSS сообщает причину, возвращает код 1 и сохраняет исходный JSON и предыдущий CSS.

- При самостоятельном запуске с неизвестным типом, например `dimention` у `alpha.comp.badge.gap`, генератор указывает токен и тип. Исправьте тип на `dimension` и повторите сборку.
- Пути `comp.badge.icon.size` и `comp.badge.icon-size` допустимы в JSON, но дают одну переменную `--alpha-comp-badge-icon-size`. Генератор CSS сообщает об ошибке и указывает оба пути. Переименуйте один из них и обновите ссылки.
- Совпадение возможно и после раскрытия стиля. Например, стиль `brand.label` и отдельный токен `brand.label-size` претендуют на одно имя с суффиксом `-size`.
- Для стиля нужны все четыре числовых поля. При нулевом или отрицательном кегле проверьте `size` по указанному пути.
- Для `keyword` нельзя использовать служебные слова CSS `initial`, `inherit`, `unset`, `revert`, `revert-layer` и `revert-rule` в любом регистре.

## Обновление базового примера

Из корня репозитория [обновите оба файла](../README.md#обновление-базового-примера) командой `npm run build-tokens`. Включите изменения [tokens.json](../example-design/tokens.json) и [tokens.css](tokens.css) в тот же PR, что и исходные изменения.

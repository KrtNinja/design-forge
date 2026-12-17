# Основа

Возьмите базовую палитру целиком или [подберите свои цвета](custom-brand.md).

## Палитра

<!-- demo:picker -->

<div class="role-palette">

### Акценты

<!-- demo:paired primary secondary tertiary -->

### Состояния

<!-- demo:paired states error -->

### Фиксированные акценты

<!-- demo:fixed-palette -->

### Поверхности и текст

<!-- demo:surfaces surface text -->

### Контуры и фокус

<!-- demo:swatches outline focus -->

### Инверсные цвета

<!-- demo:swatches inverse -->

### Тень и затемнение

<!-- demo:swatches effects -->

</div>

<details>
<summary>Названия ролей и значения по темам</summary>

<!-- demo:palette -->

</details>

## Как применить схему

Выберите [роль](color-roles.md) по назначению элемента и возьмите её значение для нужной темы из [colors.json](../../example/design/colors.json). Даже если у главного действия и отметки об успехе совпадает цвет, сохраните разные роли `primary` и `success`. Тогда смена фирменного цвета не затронет отметку.

## Проверка схемы

Проверка сравнивает фиксированные цвета между темами и измеряет контраст [заданных пар](colors.rules.json). Дополнительно посмотрите, как выглядят надписи, ссылки и контуры фокуса на реальном экране в каждой теме.

<!-- demo:report -->

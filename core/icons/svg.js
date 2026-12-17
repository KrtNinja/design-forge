import { SaxesParser } from 'saxes';

const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const positive = s => number.test(s) && Number.isFinite(Number(s)) && Number(s) > 0;
const numbers = s => (s ?? '').trim().split(/\s*,\s*|\s+/);

function checkViewBox(value) {
  const box = numbers(value);
  if (box.length !== 4 || !box.every(s => number.test(s) && Number.isFinite(Number(s))) ||
      !positive(box[2]) || Number(box[2]) !== Number(box[3])) {
    throw new Error('В viewBox укажите четыре числа. Ширина и высота должны быть равны и больше нуля');
  }
}

function checkShape(name, attrs) {
  if (name === 'path' && !attrs.d?.value.trim()) throw new Error('Укажите d у path');
  if (name === 'polyline' || name === 'polygon') {
    const points = numbers(attrs.points?.value);
    if (points.length < 4 || points.length % 2 || !points.every(s => number.test(s) && Number.isFinite(Number(s)))) {
      throw new Error(`Укажите пары координат points у ${name}`);
    }
  }
  const dimensions = { circle: ['r'], ellipse: ['rx', 'ry'], rect: ['width', 'height'] };
  for (const key of dimensions[name] ?? []) {
    if (!positive(attrs[key]?.value.trim())) throw new Error(`У ${name} укажите ${key} числом больше нуля`);
  }
}

// Проверяем только отдельные статичные рисунки. Геометрию контуров оценивают на экране.
export function checkSvg(source, { shapes, attributes }) {
  const parser = new SaxesParser({ xmlns: true });
  const stack = [];
  let hasShape = false;
  parser.on('error', error => { throw new Error(`Ошибка XML — ${error.message}`); });
  parser.on('doctype', () => { throw new Error('Экспортируйте SVG без DOCTYPE'); });
  parser.on('processinginstruction', () => { throw new Error('Уберите инструкции обработки XML'); });
  parser.on('opentag', ({ local: name, uri, attributes: attrs }) => {
    if (uri !== 'http://www.w3.org/2000/svg') {
      throw new Error(`Для ${name} укажите пространство имён SVG — xmlns="http://www.w3.org/2000/svg"`);
    }
    const parent = stack.at(-1);
    if (!parent) {
      if (name !== 'svg') throw new Error('Корневым элементом должен быть svg');
      checkViewBox(attrs.viewBox?.value);
    } else if (['title', 'desc'].includes(parent) || (shapes.includes(parent) && !['title', 'desc'].includes(name))) {
      throw new Error(`Перенесите ${name} из ${parent} в svg или g`);
    } else if (shapes.includes(name)) {
      checkShape(name, attrs);
      hasShape = true;
    } else if (!['g', 'title', 'desc'].includes(name)) {
      throw new Error(`Проверка не поддерживает элемент ${name}. Экспортируйте рисунок простыми фигурами`);
    }
    for (const attr of Object.values(attrs)) {
      if (attr.uri === 'http://www.w3.org/2000/xmlns/') continue;
      if (!attributes.includes(attr.name)) throw new Error(`У ${name} не поддерживается атрибут ${attr.name}`);
      if (attr.name === 'stroke-width' && !positive(attr.value.trim())) {
        throw new Error(`У ${name} укажите stroke-width числом больше нуля`);
      }
      if (['fill', 'stroke'].includes(attr.name) && /url\s*\(/i.test(attr.value)) {
        throw new Error(`У ${name} задайте ${attr.name} без ссылки на другой ресурс`);
      }
    }
    stack.push(name);
  });
  parser.on('closetag', () => stack.pop());
  parser.write(source).close();
  if (!hasShape) throw new Error('В SVG нет фигур для проверки');
}

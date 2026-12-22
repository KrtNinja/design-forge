import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { foundations, projectPrefix, readData, readFoundation, readFoundations, rules } from './design.js';

async function checkDrawings(files) {
  const { checkSvg } = await import('../foundations/icons/scripts/svg.js').catch(error => {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.message.includes('saxes')) {
      throw new Error('Для проверки SVG установите saxes рядом с core/ командой npm install --no-save saxes@6.0.0');
    }
    throw error;
  });
  const { svg } = rules('foundations/icons/rules/icons.rules.json');
  for (const path of files) {
    try {
      checkSvg(readFileSync(path, 'utf8'), svg);
    } catch (error) {
      throw new Error(`${path} — ${error.message}`);
    }
  }
}

function showSpacing({ measurement }, prefix = '') {
  for (const [name, value] of Object.entries(measurement)) {
    if (name !== '$type') console.log(`${prefix}sys.measurement.${name}`, value);
  }
}

async function check(topic, files) {
  if (topic === 'svg' && files.length) {
    await checkDrawings(files);
    return files.join(', ');
  }

  // Прежний вызов с явным именем основы проверяет полные имена с префиксом проекта.
  const show = topic === 'spacing' && files.length === 2 && files[1] === '--show';
  if ((files.length === 1 || show) && Object.hasOwn(foundations, topic)) {
    const file = files[0];
    readData(file, source => {
      const prefix = projectPrefix(dirname(realpathSync.native(dirname(file))));
      const sys = foundations[topic](source, prefix);
      if (show) showSpacing(sys, prefix + '.');
    });
    return file;
  }

  if (topic && !topic.startsWith('-') && !Object.hasOwn(foundations, topic) && topic !== 'svg') {
    if (!files.length) {
      if (!/\.json$/i.test(topic) || lstatSync(topic, { throwIfNoEntry: false })?.isDirectory()) readFoundations(topic);
      else readFoundation(topic);
      return topic;
    }
    if (files.length === 1 && files[0] === '--show' && basename(topic) === 'spacing.json') {
      showSpacing(readFoundation(topic));
      return topic;
    }
  }
  throw new Error('Укажите файл или папку с основами\n' +
    'node core/scripts/check.js foundations/spacing.json [--show]\n' +
    'node core/scripts/check.js foundations/\n' +
    'node core/scripts/check.js svg clock.svg mail.svg\n' +
    'Для прежнего формата укажите основу перед файлом\n' +
    'node core/scripts/check.js colors colors.json\n' +
    'node core/scripts/check.js typography typography.json\n' +
    'node core/scripts/check.js elevation elevation.json\n' +
    'node core/scripts/check.js spacing spacing.json [--show]\n' +
    'node core/scripts/check.js state state.json\n' +
    'node core/scripts/check.js shape shape.json');
}

try {
  const [topic, ...files] = process.argv.slice(2);
  const target = await check(topic, files);
  console.log(`${target} — проверка пройдена`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

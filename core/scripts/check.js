import { lstatSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { readFoundation, readFoundations, rules } from './design.js';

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

function showSpacing({ measurement }) {
  for (const [name, value] of Object.entries(measurement)) {
    if (name !== '$type') console.log(`sys.measurement.${name}`, value);
  }
}

async function check(topic, files) {
  if (topic === 'svg' && files.length) {
    await checkDrawings(files);
    return files.join(', ');
  }

  if (topic && !topic.startsWith('-') && topic !== 'svg') {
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
    'node core/scripts/check.js svg clock.svg mail.svg');
}

try {
  const [topic, ...files] = process.argv.slice(2);
  const target = await check(topic, files);
  console.log(`${target} — проверка пройдена`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

import { readFileSync, realpathSync } from 'node:fs';
import { dirname } from 'node:path';
import { checks, projectPrefix, readData, rules } from './design.js';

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

async function check(topic, files) {
  const show = topic === 'spacing' && files.length === 2 && files[1] === '--show';
  if ((files.length === 1 || show) && Object.hasOwn(checks, topic)) {
    const result = readData(files[0], source => {
      const folder = realpathSync.native(dirname(files[0]));
      return checks[topic](source, projectPrefix(dirname(folder)));
    });
    if (show) {
      for (const [name, value] of Object.entries(result)) console.log(name, value);
    }
  } else if (topic === 'svg' && files.length) {
    await checkDrawings(files);
  } else {
    throw new Error('Укажите основу и файлы данных\n' +
      'node core/scripts/check.js colors colors.json\n' +
      'node core/scripts/check.js svg clock.svg mail.svg\n' +
      'node core/scripts/check.js typography typography.json\n' +
      'node core/scripts/check.js elevation elevation.json\n' +
      'node core/scripts/check.js spacing spacing.json [--show]\n' +
      'node core/scripts/check.js state state.json\n' +
      'node core/scripts/check.js shape shape.json');
  }
}

try {
  const [topic, ...files] = process.argv.slice(2);
  await check(topic, files);
  console.log(`${topic === 'svg' ? files.join(', ') : files[0]} — проверка пройдена`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

import { readFileSync } from 'node:fs';
import { checks, readData, rules } from './design.js';

async function checkDrawings(files) {
  const { checkSvg } = await import('./icons/scripts/svg.js').catch(error => {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.message.includes('saxes')) {
      throw new Error('Для проверки SVG установите saxes рядом с core/ командой npm install --no-save saxes@6.0.0');
    }
    throw error;
  });
  const { svg } = rules('icons/rules/icons.rules.json');
  for (const path of files) {
    try {
      checkSvg(readFileSync(path, 'utf8'), svg);
    } catch (error) {
      throw new Error(`${path} — ${error.message}`);
    }
  }
}

async function check(topic, files) {
  if (files.length === 1 && Object.hasOwn(checks, topic)) {
    readData(files[0], checks[topic]);
  } else if (topic === 'svg' && files.length) {
    await checkDrawings(files);
  } else {
    throw new Error('Укажите основу и файлы данных\n' +
      'node core/check.js colors colors.json\n' +
      'node core/check.js svg clock.svg mail.svg\n' +
      'node core/check.js typography typography.json\n' +
      'node core/check.js elevation elevation.json\n' +
      'node core/check.js spacing spacing.json\n' +
      'node core/check.js shape shape.json');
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

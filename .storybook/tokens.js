import { execFileSync } from 'node:child_process';
import { relative, sep } from 'node:path';

function affectsTokens(path) {
  if (path === 'example-design/.designconfig.json') return true;
  if (path.startsWith('example-design/tokens/')) {
    return !path.startsWith('example-design/tokens/generated/') && /\.json$/i.test(path);
  }
  if (/^example-design\/foundations\/[^/]*\.json$/i.test(path)) return true;

  if (path === 'web/build.js' || path === 'build-tokens.js') return true;
  if (path.startsWith('core/scripts/')) {
    return path.endsWith('.js') && path !== 'core/scripts/copy-docs.js' && path !== 'core/scripts/check.js';
  }
  // Построение палитры и проверка SVG запускаются отдельно.
  if (path.startsWith('core/foundations/icons/') ||
      path === 'core/foundations/colors/scripts/palette.js' ||
      path === 'core/foundations/colors/scripts/color-match.js') return false;
  return /^core\/foundations\/[^/]+\/(rules\/[^/]+\.json|scripts\/[^/]+\.js)$/.test(path);
}

export function watchTokens(server) {
  const { root, logger } = server.config;
  server.watcher.on('all', (event, file) => {
    if (!['add', 'change', 'unlink'].includes(event)) return;
    if (!affectsTokens(relative(root, file).replaceAll(sep, '/'))) return;
    try {
      execFileSync(process.execPath, ['--run', 'build-tokens'], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
      server.ws.send({ type: 'full-reload' });
    } catch (error) {
      const message = error.stderr?.trim() || error.message;
      logger.error(message);
      server.ws.send({ type: 'error', err: { message, stack: '' } });
    }
  });
}

import { execFileSync } from 'node:child_process';
import { relative, sep } from 'node:path';

export function watchTokens(server) {
  const { root, logger } = server.config;
  server.watcher.on('all', (_, file) => {
    const path = relative(root, file).replaceAll(sep, '/');
    if (path === 'example-design/tokens.json') return;
    if (!/^(example-design\/[^/]+\.json|core\/.*\.(js|json)|web\/build\.js)$/.test(path)) return;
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

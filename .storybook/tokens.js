import { execFileSync } from 'node:child_process';
import { relative, sep } from 'node:path';

export function watchTokens(server) {
  const { root, logger } = server.config;
  server.watcher.on('all', (event, file) => {
    if (!['add', 'change', 'unlink'].includes(event)) return;
    const path = relative(root, file).replaceAll(sep, '/');
    if (path.startsWith('example-design/tokens/generated/')) return;
    const author = /^example-design\/(tokens\/.+|foundations\/[^/]+|\.designconfig)\.json$/i;
    const tool = /^(core\/.*\.(js|json)|web\/build\.js|build-tokens\.js)$/;
    if (!author.test(path) && !tool.test(path)) return;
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

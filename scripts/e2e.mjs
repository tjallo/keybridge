import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { join } from 'node:path';

const projects = ['chromium', 'firefox', 'webkit', 'mobile-chrome', 'mobile-safari'];
const argumentsFromCommand = process.argv.slice(2);
const playwright = join(
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'playwright.cmd' : 'playwright',
);

// Port 3000 can be taken on a shared CI runner, so use a free port unless one is set.
process.env.E2E_PORT ??= String(await findFreePort());

if (argumentsFromCommand.some((argument) => argument.startsWith('--project'))) {
  await run(argumentsFromCommand);
} else {
  for (const project of projects) {
    await run(['--project', project, ...argumentsFromCommand]);
  }
}

async function findFreePort() {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  server.close();
  await once(server, 'close');
  return port;
}

function run(argumentsForPlaywright) {
  return new Promise((resolve, reject) => {
    const child = spawn(playwright, ['test', ...argumentsForPlaywright], {
      stdio: 'inherit',
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(
        new Error(
          signal
            ? `Playwright stopped with signal ${signal}`
            : `Playwright exited with code ${code}`,
        ),
      );
    });
  });
}

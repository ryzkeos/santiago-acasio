import { spawn, spawnSync } from 'node:child_process';

const isWindows = process.platform === 'win32';
const children = ['npm run server', 'npm run client'].map((command) =>
  spawn(command, { shell: true, stdio: 'inherit', detached: !isWindows }),
);

function stop(exitCode) {
  if (process.exitCode !== undefined) return;
  process.exitCode = exitCode;

  for (const { pid } of children) {
    if (!pid) continue;
    if (isWindows) {
      // npm starts its own child processes on Windows.
      spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    } else {
      try {
        process.kill(-pid, 'SIGTERM');
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
      }
    }
  }
}

process.on('SIGINT', () => stop(130));
process.on('SIGTERM', () => stop(143));
for (const child of children) {
  child.on('exit', (code) => stop(code ?? 1));
  child.on('error', (error) => {
    console.error(error.message);
    stop(1);
  });
}

import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const goBin = 'D:\\runenv\\go\\bin';
const PATH = existsSync(goBin) ? goBin + delimiter + process.env.PATH : process.env.PATH;
export const env = { ...process.env, PATH, Path: PATH };

/** Runs a command and resolves with its exit code and output. */
export function run(cmd, cwd, { inherit = false } = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, { cwd: join(root, cwd), env, shell: true, stdio: inherit ? 'inherit' : 'pipe' });
    let out = '';
    p.stdout?.on('data', (d) => (out += d));
    p.stderr?.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code: code ?? 1, out }));
  });
}

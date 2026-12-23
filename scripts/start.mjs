import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { root, run } from './env.mjs';

const must = async (cmd, cwd) => {
  const { code } = await run(cmd, cwd, { inherit: true });
  if (code !== 0) process.exit(code);
};
if (!existsSync(join(root, 'app/node_modules'))) await must('npm ci', 'app');
if (process.argv.includes('--build') || !existsSync(join(root, 'app/dist/index.html'))) await must('npm run build', 'app');
console.log('Sân Tập: http://localhost:8080  (Ctrl+C để dừng)');
await must('go run ./cmd/santap', 'server');

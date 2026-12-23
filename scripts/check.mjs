import { run } from './env.mjs';

const parts = {
  server: [['go vet ./...', 'server'], ['go test ./...', 'server']],
  content: [['go run ./cmd/verify', 'server']],
  app: [['npm run -s typecheck', 'app'], ['npm run -s test', 'app']],
};
const chosen = process.argv.slice(2).filter((a) => a in parts);
const jobs = (chosen.length ? chosen : Object.keys(parts)).flatMap((p) => parts[p]);
const results = await Promise.all(
  jobs.map(async ([cmd, cwd]) => {
    const t = Date.now();
    const r = await run(cmd, cwd);
    console.log(`${r.code === 0 ? 'ok  ' : 'FAIL'} ${cwd}: ${cmd} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
    return { cmd, ...r };
  }),
);
const failed = results.filter((r) => r.code !== 0);
for (const f of failed) console.log(`\n--- ${f.cmd}\n${f.out.split('\n').filter((l) => !/^(ok|✔|\s*---? PASS)/.test(l)).slice(-60).join('\n')}`);
process.exit(failed.length ? 1 : 0);

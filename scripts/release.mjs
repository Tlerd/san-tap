// Đóng gói Sân Tập thành thư mục chạy ngay, không cần cài Go hay Node.
//
//   node scripts/release.mjs                         # cho máy đang chạy
//   node scripts/release.mjs --target windows-amd64,darwin-arm64,darwin-amd64,linux-amd64
//
// Mỗi target ra một file dist/SanTap-<phiên bản>-<target>.zip, bên trong là thư mục SanTap/:
//   SanTap(.exe)    máy chủ, mở trình duyệt khi chạy
//   web/ content/   giao diện đã build và bài học
//   runtime/go      bộ Go để chấm bài Go, SQL qua Go test
//   runtime/node    Node để chấm bài JavaScript, TypeScript
// Bản cho macOS và Linux nên đóng gói trên macOS hoặc Linux (CI làm việc này), để giữ quyền chạy của file.
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { env, root, run } from './env.mjs';

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const hostOS = { win32: 'windows', darwin: 'darwin', linux: 'linux' }[process.platform];
const hostArch = { x64: 'amd64', arm64: 'arm64' }[process.arch];
const targets = (arg('--target') ?? `${hostOS}-${hostArch}`).split(',').map((t) => t.trim()).filter(Boolean);

const sh = (file, args, cwd = root, extra = {}) =>
  execFileSync(file, args, { cwd, env: { ...env, ...extra }, stdio: 'inherit' });
// Git Bash có GNU tar riêng, không đọc được zip: trên Windows gọi thẳng bsdtar của hệ thống.
const TAR = process.platform === 'win32' ? join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
const out = (file, args, cwd = root) => execFileSync(file, args, { cwd, env, encoding: 'utf8' }).trim();

const version = process.env.RELEASE_VERSION || (() => {
  try { return out('git', ['describe', '--tags', '--always']); } catch { return 'dev'; }
})();
const goVersion = out('go', ['env', 'GOVERSION'], join(root, 'server')).replace(/^go/, '');
const nodeVersion = process.versions.node;
const dist = join(root, 'dist');
const cache = join(dist, 'cache');
mkdirSync(cache, { recursive: true });

async function download(url) {
  const file = join(cache, url.split('/').pop());
  if (existsSync(file)) return file;
  console.log('tải', url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  writeFileSync(file + '.part', Buffer.from(await res.arrayBuffer()));
  renameSync(file + '.part', file);
  return file;
}

function extract(archive, into) {
  mkdirSync(into, { recursive: true });
  // GNU tar trên Linux không đọc được zip; bsdtar trên Windows và macOS thì được.
  if (archive.endsWith('.zip') && process.platform === 'linux') sh('unzip', ['-q', archive, '-d', into]);
  // Đường dẫn tương đối: bsdtar của Windows hỏng với ký tự như Đ trong đường dẫn đầy đủ.
  else sh(TAR, ['-xf', relative(into, archive)], into);
}

function zip(parent, name, file) {
  rmSync(file, { force: true });
  if (process.platform === 'linux') sh('zip', ['-qry', file, name], parent);
  else sh(TAR, ['-a', '-cf', relative(parent, file), name], parent);
}

const guide = (os) => `Sân Tập ${version}

Cách chạy
${os === 'windows'
    ? '- Nhấp đúp SanTap.exe. Windows có thể hỏi "Windows protected your PC": bấm More info, rồi Run anyway.'
    : os === 'darwin'
      ? '- Nhấp đúp "Mo San Tap.command". Lần đầu macOS có thể chặn: chuột phải vào file, chọn Open, rồi Open.'
      : '- Chạy ./SanTap trong thư mục này.'}
- Trình duyệt tự mở http://127.0.0.1:8088. Nếu không, tự mở địa chỉ đó.
- Giữ cửa sổ đen (console) mở trong lúc học. Đóng nó là tắt Sân Tập.

Tiến độ học lưu trong thư mục cấu hình của bạn (SanTap/santap.db), nên tải bản mới về thay thư mục này vẫn giữ tiến độ.
Không cần cài Go hay Node: bộ chấm bài dùng bản đi kèm trong runtime/.
`;

if (!arg('--skip-web')) {
  if (!existsSync(join(root, 'app/node_modules'))) await run('npm ci', 'app', { inherit: true });
  const { code } = await run('npm run build', 'app', { inherit: true });
  if (code !== 0) process.exit(code);
}

for (const target of targets) {
  const [os, arch] = target.split('-');
  const exe = os === 'windows' ? '.exe' : '';
  const stage = join(dist, 'stage', target);
  const app = join(stage, 'SanTap');
  console.log(`\n== ${target}`);
  rmSync(stage, { recursive: true, force: true });
  mkdirSync(join(app, 'runtime'), { recursive: true });

  sh('go', ['build', '-trimpath', '-ldflags', '-s -w', '-o', join(app, 'SanTap' + exe), './cmd/santap'],
    join(root, 'server'), { GOOS: os, GOARCH: arch, CGO_ENABLED: '0' });
  cpSync(join(root, 'app/dist'), join(app, 'web'), { recursive: true });
  cpSync(join(root, 'content'), join(app, 'content'), { recursive: true });

  // Bộ Go chính thức, bỏ các thư mục người học không cần để file nhẹ hơn.
  const goArchive = await download(`https://go.dev/dl/go${goVersion}.${os}-${arch}.${os === 'windows' ? 'zip' : 'tar.gz'}`);
  extract(goArchive, join(app, 'runtime'));
  for (const dir of ['test', 'api', 'misc', 'doc']) rmSync(join(app, 'runtime/go', dir), { recursive: true, force: true });

  // Node: chỉ giữ một file chạy.
  const plat = { windows: 'win', darwin: 'darwin', linux: 'linux' }[os];
  const narch = { amd64: 'x64', arm64: 'arm64' }[arch];
  const nodeName = `node-v${nodeVersion}-${plat}-${narch}`;
  const nodeArchive = await download(`https://nodejs.org/dist/v${nodeVersion}/${nodeName}.${os === 'windows' ? 'zip' : 'tar.gz'}`);
  const tmp = join(stage, 'node-tmp');
  extract(nodeArchive, tmp);
  const nodeDir = join(app, 'runtime/node');
  if (os === 'windows') {
    mkdirSync(nodeDir, { recursive: true });
    cpSync(join(tmp, nodeName, 'node.exe'), join(nodeDir, 'node.exe'));
  } else {
    mkdirSync(join(nodeDir, 'bin'), { recursive: true });
    cpSync(join(tmp, nodeName, 'bin/node'), join(nodeDir, 'bin/node'));
  }
  rmSync(tmp, { recursive: true, force: true });

  writeFileSync(join(app, 'HUONG-DAN.txt'), guide(os));
  if (os === 'darwin') {
    const launcher = join(app, 'Mo San Tap.command');
    writeFileSync(launcher, '#!/bin/sh\ncd "$(dirname "$0")"\nxattr -dr com.apple.quarantine . 2>/dev/null\nexec ./SanTap\n');
    chmodSync(launcher, 0o755);
  }
  if (os !== 'windows') {
    chmodSync(join(app, 'SanTap'), 0o755);
    chmodSync(join(nodeDir, 'bin/node'), 0o755);
  }

  const file = join(dist, `SanTap-${version}-${target}.zip`);
  zip(stage, 'SanTap', file);
  console.log('xong', file);
}
console.log('\nCác file trong dist/:', readdirSync(dist).filter((f) => f.endsWith('.zip')).join(', '));

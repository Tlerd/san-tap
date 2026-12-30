/**
 * Dựng các mô hình 3D từ Blender rồi nén bằng gltfpack sang app/public/models/.
 * Chạy: node scripts/models.mjs [id...]
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { root } from './env.mjs';

const scenesDir = join(root, 'app/blender/scenes');
const rawDir = join(root, 'app/blender/out');
const pubDir = join(root, 'app/public/models');
const gltfpackCli = join(root, 'app/node_modules/gltfpack/cli.js');

function findBlender() {
  if (process.env.BLENDER && existsSync(process.env.BLENDER)) return process.env.BLENDER;

  // Windows: C:\Program Files\Blender Foundation\Blender*\blender.exe (ưu tiên bản mới nhất)
  const winBase = 'C:\\Program Files\\Blender Foundation';
  if (existsSync(winBase)) {
    const dirs = readdirSync(winBase)
      .filter((d) => /^Blender/i.test(d))
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const d of dirs) {
      const exe = join(winBase, d, 'blender.exe');
      if (existsSync(exe)) return exe;
    }
  }

  // macOS
  const macExe = '/Applications/Blender.app/Contents/MacOS/Blender';
  if (existsSync(macExe)) return macExe;

  // PATH
  const probe = spawnSync('blender', ['--version'], { stdio: 'pipe', encoding: 'utf8' });
  if (!probe.error && probe.status === 0) return 'blender';

  return null;
}

/** Đọc JSON chunk của file .glb để đếm tổng số tam giác và kiểm tra cấu trúc. */
function inspectGlb(filePath) {
  const buf = readFileSync(filePath);
  if (buf.length < 20 || buf.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error(`File không phải GLB hợp lệ: ${filePath}`);
  }
  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a) throw new Error(`Thiếu JSON chunk trong ${filePath}`);
  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));

  const accessors = gltf.accessors ?? [];
  const meshes = gltf.meshes ?? [];
  const nodes = gltf.nodes ?? [];

  let triangles = 0;
  let linePrims = 0;
  for (const node of nodes) {
    if (node.mesh === undefined) continue;
    const mesh = meshes[node.mesh];
    if (!mesh) continue;
    for (const prim of mesh.primitives ?? []) {
      const mode = prim.mode ?? 4; // 4 = TRIANGLES
      if (mode === 4) {
        const count =
          prim.indices !== undefined
            ? (accessors[prim.indices]?.count ?? 0)
            : (accessors[prim.attributes?.POSITION]?.count ?? 0);
        triangles += Math.floor(count / 3);
      } else if (mode === 1 || mode === 3) {
        linePrims++;
      }
    }
  }
  return {
    bytes: statSync(filePath).size,
    triangles,
    linePrims,
    nodeCount: nodes.length,
  };
}

function fmtSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const blender = findBlender();
if (!blender) {
  console.error(
    'Không tìm thấy Blender. Cài Blender rồi chạy lại, hoặc đặt biến môi trường BLENDER trỏ tới file chạy (ví dụ: C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe).',
  );
  process.exit(1);
}

if (!existsSync(gltfpackCli)) {
  console.error('Không tìm thấy gltfpack trong app/node_modules. Chạy npm install trong app/ trước.');
  process.exit(1);
}

if (!existsSync(scenesDir)) {
  console.error(`Không thấy thư mục kịch bản cảnh: ${scenesDir}`);
  process.exit(1);
}

const requested = process.argv.slice(2).filter((a) => !a.startsWith('-'));
let ids;
if (requested.length > 0) {
  ids = requested;
  for (const id of ids) {
    const script = join(scenesDir, `${id}.py`);
    if (!existsSync(script)) {
      console.error(`Không tìm thấy script cảnh "${id}": ${script}`);
      process.exit(1);
    }
  }
} else {
  ids = readdirSync(scenesDir)
    .filter((f) => f.endsWith('.py'))
    .map((f) => basename(f, '.py'))
    .sort();
}

if (ids.length === 0) {
  console.log('Chưa có cảnh Blender nào trong app/blender/scenes/.');
  process.exit(0);
}

mkdirSync(rawDir, { recursive: true });
mkdirSync(pubDir, { recursive: true });

console.log(`Blender: ${blender}`);
let failed = false;

for (const id of ids) {
  const script = join(scenesDir, `${id}.py`);
  const rawGlb = join(rawDir, `${id}.glb`);
  const outGlb = join(pubDir, `${id}.glb`);

  console.log(`\n→ Dựng ${id}…`);
  const bRes = spawnSync(blender, ['-b', '--factory-startup', '--python', script], {
    cwd: root,
    stdio: 'pipe',
    encoding: 'utf8',
  });
  if (bRes.status !== 0 || !existsSync(rawGlb)) {
    console.error(`Lỗi khi chạy Blender cho "${id}":`);
    if (bRes.stdout) console.error(bRes.stdout);
    if (bRes.stderr) console.error(bRes.stderr);
    failed = true;
    continue;
  }

  // Nén meshopt (-cc), giữ nguyên tên node (-kn) và extras (-ke) để code điều khiển và đọc flow.
  const pRes = spawnSync(
    process.execPath,
    [gltfpackCli, '-i', rawGlb, '-o', outGlb, '-cc', '-kn', '-ke'],
    { cwd: root, stdio: 'pipe', encoding: 'utf8' },
  );
  if (pRes.status !== 0 || !existsSync(outGlb)) {
    console.error(`Lỗi khi nén gltfpack cho "${id}":`);
    if (pRes.stdout) console.error(pRes.stdout);
    if (pRes.stderr) console.error(pRes.stderr);
    failed = true;
    continue;
  }

  const rawInfo = inspectGlb(rawGlb);
  const outInfo = inspectGlb(outGlb);
  console.log(
    `  ${id}.glb: ${fmtSize(outInfo.bytes)} (gốc ${fmtSize(rawInfo.bytes)}) · ${outInfo.triangles.toLocaleString('en-US')} tam giác · ${outInfo.linePrims} đường flow · ${outInfo.nodeCount} node`,
  );
  if (outInfo.bytes > 1.5 * 1024 * 1024) {
    console.warn(`  Cảnh báo: ${id}.glb vượt quá 1,5 MB.`);
  }
}

if (failed) process.exit(1);

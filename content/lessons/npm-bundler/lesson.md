# doan

## Code không đổi mà CI đỏ

Thứ hai, bạn build app đặt sân trên máy mình: xanh. Thứ sáu, không ai sửa gì, CI build đỏ. Log báo một thư viện chọn ngày đổi tên hàm. CI chạy `npm install` và không có file khóa trong repo. Tên thư viện và số trong bài là ví dụ.

```json title="package.json"
{
  "dependencies": {
    "slot-picker": "^2.3.0"
  }
}
```

Trong tuần, tác giả phát hành `2.4.0` và lỡ đổi tên hàm.

:::predict
q: Vì sao CI cài bản khác máy bạn dù `package.json` giống hệt?
- CI luôn cài bản mới nhất và bỏ qua mọi số trong file
* `^2.3.0` là một dải, và không có lockfile để ghim bản đã chọn
- npm trên CI đổi `^` thành `*` khi không có người gõ lệnh
- Máy bạn giữ cache nên `package.json` được đọc khác đi
why: `^2.3.0` nghĩa là "từ 2.3.0 tới trước 3.0.0". Máy bạn đã cài `2.3.0` từ trước. CI cài mới nên lấy bản cao nhất trong dải. **Lockfile** ghi đúng bản đã chọn để mọi máy cài giống nhau.
:::

Lockfile còn giúp cache khi build image. Xem thứ tự các bước quyết định điều gì.

:::sim image-layers
Chọn "Mã nguồn" rồi bấm "Chạy". Bấm "Đảo hai dòng COPY" và chạy lại. Mô phỏng dùng tên của Go: hãy đọc `go.mod` như `package.json` cùng lockfile, và `go mod download` như `npm ci`. Nó không chạy npm hay bundler, và số giây là ví dụ.
:::

# hieu

## package.json khai, lockfile chốt

**package.json** khai tên gói, script và **dependencies**. `devDependencies` chỉ cần khi phát triển hay build, như bundler và công cụ test.

**Semantic versioning** đặt số `MAJOR.MINOR.PATCH`: đổi phá vỡ, thêm tính năng, sửa lỗi. Đó là lời hứa của tác giả, không phải bảo đảm.

| Viết | Cho phép |
|---|---|
| `2.3.0` | đúng bản đó |
| `~2.3.0` | từ 2.3.0, trước 2.4.0 |
| `^2.3.0` | từ 2.3.0, trước 3.0.0 |
| `^0.3.0` | từ 0.3.0, trước 0.4.0 |

`^` giữ nguyên con số **khác 0 đầu tiên**. Trước bản 1.0, mỗi minor được coi là có thể phá vỡ.

**package-lock.json** ghi cả cây thư viện, kể cả thư viện của thư viện, với bản cụ thể và mã kiểm tra nội dung. Hãy commit nó. Trong CI dùng `npm ci`: nó xóa `node_modules`, cài đúng theo lock, và báo lỗi khi lock lệch `package.json`. Nó không sửa lock. `pnpm` có cờ tương tự là `--frozen-lockfile`.

## Script, và script của người khác

`"scripts"` đặt tên cho lệnh: `npm run build`. Trong script, lệnh của gói đã cài gọi được thẳng tên. Script `pre<tên>` và `post<tên>` chạy trước và sau.

Thư viện cũng có thể khai **install script** chạy lúc cài, tức là chạy code lạ trên máy bạn. Từ npm 12, install script của dependency **bị chặn mặc định**. Bạn duyệt từng gói bằng `npm install-scripts approve`.

## Từ src tới trình duyệt

Trình duyệt không hiểu TSX hay TypeScript. **Transpile** là đổi chúng thành JavaScript. **Bundle** là gom nhiều module thành ít file.

Khi phát triển, Vite không gom code của bạn. Trình duyệt `import` từng module, và Vite chỉ biến đổi file được hỏi. Sửa một file, **HMR** (thay module nóng) đổi đúng module đó. Thư viện ngoài được gói sẵn một lần.

Khi build cho người dùng, Vite gom lại, vì hàng trăm `import` lồng nhau tốn nhiều lượt mạng. Vite chỉ xóa type, **không kiểm type**. Chạy `tsc --noEmit` riêng.

Hai môi trường khác nhau, nên hãy thử bản build trước khi phát hành.

## Tree shaking: bỏ code không ai dùng

**Tree shaking** bỏ phần export không ai import. Nó dựa vào `import` và `export` của ES module, vì chúng đọc được mà không cần chạy code.

Một module có **side effect** (làm việc ngay khi được import, như gán biến toàn cục) thì khó bỏ an toàn. Gói khai `"sideEffects": false` trong `package.json` để nói bundler được phép bỏ.

## Code splitting: tải phần cần trước

**Chunk** là một file đầu ra. `import('./AdminStats')` là **dynamic import**: bundler tách phần đó ra chunk riêng, chỉ tải khi chạy tới dòng đó. Module dùng chung giữa nhiều chunk được tách ra để không tải hai lần.

Người chơi không cần tải biểu đồ doanh thu của chủ sân. Đổi lại, lần đầu mở trang ấy phải chờ thêm một lượt mạng.

## Tên có hash và source map

File build mang tên như `index-4f3a9c.js`. Phần sau là **hash** của nội dung. Nội dung đổi thì tên đổi, nên server cho trình duyệt cache rất lâu. Còn `index.html` phải được hỏi lại, vì nó trỏ tới tên mới.

:::scene render-pipeline {"mode": "build"}
Bật “sửa một dòng ở trang quản trị”, rồi tắt tách chunk và xem khách phải tải lại gì.
:::

Một cái bẫy: khách mở trang từ trước lần deploy. Họ bấm sang trang tải lười, mà file cũ đã bị xóa. Vite phát sự kiện `vite:preloadError` để bạn bắt và tải lại trang.

**Source map** nối dòng trong file đã nén về dòng trong `src`, để đọc được stack trace. Vite mặc định không tạo. Bật `hidden` thì có file map nhưng bundle không trỏ tới nó. Đừng phục vụ file map công khai nếu không muốn lộ mã nguồn.

## Lint và format

**Formatter** (Prettier) lo cách trình bày: xuống dòng, dấu nháy. **Linter** (ESLint) tìm lỗi trong logic, như biến không dùng. Cả hai nên chạy trong CI, không chỉ trong editor.

:::key
`package.json` nói **được phép** cài gì. Lockfile nói **đã** cài gì. CI cài theo lockfile.
:::

# lam-theo

## Một package.json gọn

:::walk javascript package.mjs
export default {
  name: 'booking-web',
  type: 'module',
  scripts: {
    dev: 'vite',
    typecheck: 'tsc --noEmit',
    build: 'vite build',
    check: 'npm run typecheck && npm run build',
  },
  dependencies: { react: '19.3.1', 'slot-picker': '~2.3.0' },
  devDependencies: { vite: '^8.0.0', typescript: '^7.0.0' },
};
---
1 | Viết dạng JavaScript để chú thích được. File thật là JSON.
3 | `"type": "module"` cho Node đọc file `.js` như ES module.
5-8 | `check` gom các bước. CI chỉ cần gọi một lệnh.
10 | Ghim chặt hay `~` là lựa chọn của đội. Lockfile vẫn chốt bản thật.
11 | Công cụ build nằm ở `devDependencies`.
:::

:::parsons dockerfile
prompt: Xếp các bước để sửa code không phải cài lại thư viện.
FROM node:26-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
:::

## Trong MONSPORT

:::monsport apps/web/vite.config.ts
Cấu hình build của web rất ngắn:

```ts
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
});
```

`proxy` chỉ dùng khi phát triển: trang gọi `/api` cùng origin và Vite chuyển sang API. Không có mục `build`, nên mọi thứ theo mặc định. Trong `apps/web/src` hiện không có dynamic import, nên chưa tách trang nào ra chunk riêng. CI trong `.github/workflows/ci.yml` cài bằng `pnpm install --frozen-lockfile`.
:::

:::pitfall Sửa xung đột lockfile bằng cách xóa nó
Xóa rồi cài lại sẽ nâng hàng loạt thư viện trong một commit. Hãy lấy lock của nhánh chính, rồi chạy `npm install` để thêm lại thay đổi của bạn.
:::

:::pitfall Đưa bí mật vào biến môi trường của web
Vite chèn biến có tiền tố `VITE_` vào bundle. Ai mở trang cũng đọc được. Khóa bí mật chỉ nằm ở server.
:::

## Khi nào không cần

Một script Node chạy trong repo không cần bundler. App nhỏ có một màn hình không cần chia chunk. Hãy đo kích thước và thời gian tải trước.

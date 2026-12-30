# doan

## Trang sân trắng tinh trên xe buýt

Một khách bấm link sân trong nhóm chat khi đang ngồi xe buýt. Màn hình trắng gần 4 giây, rồi mới có tên sân (số ví dụ). Trong lúc đó chị ấy đã quay lại nhóm chat.

Trang của bạn là một SPA. **SPA** (single-page application) là app mà server chỉ gửi một file HTML gần như rỗng. Trình duyệt tải JavaScript, JavaScript gọi API, rồi mới dựng giao diện.

```html title="index.html"
<body>
  <div id="root"></div>
  <script type="module" src="/assets/app.js"></script>
</body>
```

Cách khác là **SSR** (server-side rendering): server lấy dữ liệu, dựng sẵn HTML rồi gửi.

:::predict
q: Đổi trang sang SSR. Truy vấn giờ trống ở server mất tới 3 giây. So với SPA, khách thấy gì?
- Nội dung hiện gần như ngay, vì HTML đã được dựng sẵn ở server
* Vẫn trắng hơn 3 giây, vì server chờ đủ dữ liệu rồi mới gửi byte đầu
- Tên sân hiện trước, danh sách giờ tự chảy vào sau khi truy vấn xong
- Nút đặt bấm được ngay, còn chữ thì hiện sau khi truy vấn xong
why: SSR kiểu thường dựng **cả trang** rồi mới trả lời. Truy vấn chậm làm byte đầu chậm theo. Muốn gửi tên sân trước, cần **streaming**.
:::

:::sim ssr-timeline
Đọc bốn dòng với số mặc định. Kéo "Server lấy data" lên 3000 ms và xem dòng SSR đổi ra sao so với Streaming SSR. Sau đó bấm "Làm lại" và kéo "Thời gian tải gói JS".
:::

Với số mặc định của mô phỏng, SPA cho thấy nội dung chính ở 1,65 giây. SSR cho thấy ở 0,55 giây nhưng tới 1,50 giây mới bấm được.

# hieu

## Bốn nơi và lúc tạo HTML

| Cách | HTML tạo lúc nào | Hợp với | Cái giá |
|---|---|---|---|
| SPA (CSR) | trong trình duyệt | màn hình sau đăng nhập, công cụ nội bộ | chờ JS rồi chờ API |
| SSG | lúc build | trang giới thiệu, bài viết | dữ liệu cũ tới lần build sau |
| SSR | mỗi request | trang cần dữ liệu mới hoặc theo người | server tốn việc, byte đầu có thể chậm |
| Streaming SSR | mỗi request, từng mảnh | trang có phần nhanh và phần chậm | khó hơn, phải thiết kế chỗ chờ |

**CSR** là client-side rendering, **SSG** là static site generation. Đây không phải bốn phe. Một app có thể dùng mỗi route một cách.

## Hydration: HTML thấy được chưa phải bấm được

HTML từ server chỉ là chữ và hộp. **Hydration** là lúc React ở trình duyệt chạy lại component và gắn sự kiện vào HTML có sẵn. Giống sân đã kẻ vạch nhưng chưa bật đèn. Ví dụ này hỏng ở chỗ: khách vẫn chơi được khi tối, còn nút chưa hydrate thì bấm không ăn.

:::scene render-pipeline {"mode": "load", "ssr": true}
Đổi giữa CSR và SSR, kéo “Gói JavaScript” và so hai mốc thấy nội dung và bấm được.
:::

Hydration cần HTML lần vẽ đầu ở client **giống** HTML server đã gửi. Khác nhau gọi là **mismatch**. React coi đó là bug: tốt nhất thì chậm đi, xấu nhất thì sự kiện gắn nhầm phần tử.

Nguồn mismatch thường gặp:

- `Date.now()` hay số ngẫu nhiên gọi trong lúc vẽ.
- `typeof window !== 'undefined'` để vẽ khác nhau.
- Định dạng giờ theo múi giờ của máy: server ở UTC, khách ở Việt Nam.
- Client tự gọi API lại và nhận dữ liệu mới hơn.

Cách chữa chung: server ghi **đúng dữ liệu đã dùng** vào trang, client vẽ từ dữ liệu đó. Thứ chỉ trình duyệt biết thì đổi sau khi hydrate, trong effect.

## Nhúng dữ liệu vào trang

Dữ liệu thường nằm trong một thẻ `<script type="application/json">`. Cẩn thận: trình duyệt kết thúc thẻ script ngay khi gặp `</script>`, kể cả bên trong một chuỗi JSON. Tên sân do chủ sân nhập là dữ liệu lạ. Hãy đổi mọi `<` thành `\u003c`. JSON vẫn đọc ra đúng ký tự, còn trình duyệt không thấy thẻ đóng.

## Streaming

Server gửi response thành nhiều mảnh. Khung trang và chỗ chờ đi trước. Phần nào xong thì đi sau, kèm một đoạn nhỏ để đặt vào đúng chỗ. Trong React, ranh giới chỗ chờ là `<Suspense fallback={...}>`.

Hai điều hay quên. Một: status code đã gửi cùng mảnh đầu, nên phần chậm lỗi thì không đổi được thành `500`. Phải có giao diện lỗi ngay trong trang. Hai: phần chậm cần hạn, nếu không kết nối treo mãi.

## Server Components và Next.js

**Server Component** là component chỉ chạy ở server hoặc lúc build. Mã của nó không vào gói JavaScript gửi cho trình duyệt. Nó đọc database trực tiếp được, nhưng không có `useState` hay `onClick`. File cần tương tác ghi `'use client'` ở đầu.

Next.js là một framework lấy React làm gốc. Bản mới nhất khi viết bài là 16.5 (ngày 2/12/2026). Với tùy chọn **Cache Components**, một route có thể trộn cả ba loại phần:

- phần tĩnh, dựng sẵn lúc build,
- phần cache có hạn, đánh dấu `'use cache'`,
- phần theo từng request, bọc trong `<Suspense>` và chảy vào sau.

Tài liệu gọi cách này là **Partial Prerendering**. Cache của Next.js đã đổi nhiều qua các phiên bản. Trước khi chép ví dụ trên mạng, xem nó viết cho bản nào.

## Cache theo route và SEO

Trang giống nhau cho mọi người thì cache được ở CDN. Trang chứa tên khách hay lịch của họ thì **không** được vào cache chung. Bài khóa cache và CDN đã chỉ cách đặt header.

Về tìm kiếm, Google có chạy JavaScript, nhưng việc render xếp hàng và có thể trễ. Không phải bot nào cũng chạy JavaScript, nhất là bot lấy ảnh xem trước cho link. Trang cần được tìm thấy hoặc chia sẻ nên có nội dung ngay trong HTML.

:::key
SSR và SSG đưa **nội dung** tới sớm, không làm JavaScript nhẹ đi. Muốn **bấm được** sớm thì gửi ít JavaScript hơn.
:::

# lam-theo

## Một trang sân theo ba loại phần

:::walk tsx page.tsx
export default function Page({ params }: PageProps<'/san/[id]'>) {
  return (
    <main>
      <Header />
      <Suspense fallback={<p>Đang tải sân...</p>}>
        {params.then(({ id }) => <CourtInfo id={id} />)}
      </Suspense>
      <Suspense fallback={<p>Đang tải giờ trống...</p>}>
        {params.then(({ id }) => <Slots id={id} />)}
      </Suspense>
    </main>
  );
}

async function CourtInfo({ id }: { id: string }) {
  'use cache';
  cacheLife('hours');
  const court = await getCourt(id);
  return <h1>{court.name}</h1>;
}
---
4 | Phần không phụ thuộc request: vào khung tĩnh.
5-7 | `params` chỉ biết lúc có request, nên chỗ đọc nó nằm trong `Suspense`.
8-10 | Giờ trống phải mới, không cache. Chỗ chờ đi trước, danh sách chảy sau.
15-20 | Thông tin sân đổi ít: cache theo `id`, sống theo hồ sơ `hours`.
:::

Cú pháp này cần `cacheComponents: true` trong cấu hình Next.js. Hàm `Slots` không hiện ở đây: nó là một server component đọc dữ liệu mỗi request.

:::parsons js
prompt: Xếp các bước server gửi trang có một phần chậm.
res.writeHead(200, { 'content-type': 'text/html' });
res.write('<h1>Sân 3</h1>');
res.write('<div id="slots">Đang tải...</div>');
const slots = await loadSlots(courtId);
res.write(patch('slots', renderSlots(slots)));
res.end();
:::

## MONSPORT làm gì

:::monsport apps/api/src/serve-web.ts
MONSPORT là SPA dựng bằng Vite, không dùng Next.js hay SSR. Server NestJS phục vụ file tĩnh. Mọi đường dẫn trang không phải API đều nhận cùng một `index.html`:

```ts
const page = (req.method === 'GET' || req.method === 'HEAD') && !p.startsWith('/api/') && p !== '/api';
if (page && !req.path.includes('.') && req.accepts(['html', 'json']) === 'html') {
```

Router trong trình duyệt đọc URL và chọn màn hình. Cách này đơn giản và hợp cho các màn hình sau đăng nhập. Nếu muốn trang sân xuất hiện tốt trên tìm kiếm, đó là lúc cân nhắc dựng HTML ở server.
:::

:::pitfall Sửa mismatch bằng cách tắt cảnh báo
`suppressHydrationWarning` chỉ dành cho một phần tử biết chắc sẽ khác, như giờ hiện tại. Nó chỉ tác động một cấp và React không vá lại chữ. Đừng dùng nó để giấu bug.
:::

:::pitfall SSR rồi vẫn gửi cả gói JavaScript khổng lồ
Khách thấy nút "Đặt sân" sớm, bấm, không có gì xảy ra. Hãy đo mốc bấm được, không chỉ mốc thấy chữ.
:::

## Khi nào SPA là đủ

Màn hình quản lý của chủ sân nằm sau đăng nhập, không cần tìm kiếm, người dùng mở cả ngày. SPA hợp: hạ tầng là file tĩnh và một API. Chỉ thêm SSR khi đo thấy nội dung đầu chậm, hoặc trang cần được tìm thấy và chia sẻ. SSR thêm một server phải vận hành, cache phải nghĩ, và lỗi mismatch phải canh.

# doan

## Bảng giờ trống hiện sau 2,4 giây

Trang đặt sân tải giờ trống của sáu sân. Mỗi request mất khoảng 400 ms (số ví dụ). Khách chờ gần 2,4 giây mới thấy bảng. Server vẫn rảnh và mạng vẫn tốt.

```js title="slots_v1.mjs"
const all = [];
for (const court of courts) {
  all.push(await loadSlots(court.id));
}
render(all);
```

:::predict
q: Đổi thành `Promise.all(courts.map((c) => loadSlots(c.id)))`. Với sáu request 400 ms chạy được cùng lúc, bảng hiện sau bao lâu?
- Vẫn 2,4 giây, vì JavaScript chỉ có một luồng
* Khoảng 400 ms, vì sáu request cùng chờ mạng một lúc
- Khoảng 67 ms, vì 400 ms được chia cho sáu request
- Không chạy được, vì `map` không nhận hàm `async`
why: JavaScript của bạn chạy trên **một** luồng, nhưng việc **chờ** mạng do trình duyệt làm. `await` trong vòng lặp bắt request sau đợi request trước. `Promise.all` phát cả sáu rồi mới đợi.
:::

:::sim event-loop
Chọn "Thứ tự của await". Đoán bằng các nút "Đoán", rồi bấm "Bước". Chú ý lúc phần sau `await` vào hàng microtask. Sau đó chọn "Tác vụ dài chặn cú click".
:::

# hieu

## Một stack, nhiều hàng đợi

**Call stack** là chồng các hàm đang chạy. Stack chưa trống thì không gì khác được chen vào. Một hàm đã chạy sẽ chạy tới hết hoặc tới `await`.

**Event loop** là vòng lặp của trình duyệt. Nó lấy một **task** (một việc: sự kiện click, hẹn giờ, script đầu tiên) và chạy cho stack trống. Rồi nó chạy **mọi microtask**, kể cả microtask mới sinh ra. Sau đó trình duyệt mới có dịp vẽ lại màn hình.

**Microtask** là việc ngắn được ưu tiên: callback của `then`, phần sau `await`, `queueMicrotask`. Hệ quả:

- `setTimeout(f, 0)` luôn chạy sau các microtask đang chờ.
- Một chuỗi microtask tự sinh mãi sẽ làm trang đứng, không vẽ được.
- `0` là thời gian chờ tối thiểu, không phải "chạy ngay".

:::scene event-loop {"scenario": "await"}
Bấm “Một nhịp” và nhìn phần sau `await` vào hàng microtask. Rồi chọn “Việc nặng” và bật chia khúc.
:::

## Promise có ba trạng thái

**Promise** là object đại diện cho kết quả chưa có. Nó ở một trong ba trạng thái: **pending** (đang chờ), **fulfilled** (có giá trị), **rejected** (có lỗi). Đã rời pending thì không đổi nữa. `resolve` lần hai bị bỏ qua.

`then` và `catch` trả một promise **mới**. Trả giá trị trong callback thì promise mới fulfilled. Ném lỗi thì nó rejected. Trả một promise thì nó đi theo promise đó.

`async function` luôn trả promise. `await` tạm dừng **hàm đó** và trả quyền về cho nơi gọi. Nó không chặn luồng.

## Chạy nhiều việc: bốn cách kết hợp

| Hàm | Xong khi | Lỗi một phần |
|---|---|---|
| `Promise.all` | tất cả fulfilled | rejected ngay ở lỗi đầu tiên |
| `Promise.allSettled` | tất cả đã xong | không bao giờ rejected, trả từng kết quả |
| `Promise.race` | promise đầu tiên xong | theo đúng cái đầu tiên đó |
| `Promise.any` | cái đầu tiên fulfilled | rejected khi tất cả lỗi |

Không hàm nào **hủy** các việc còn lại. `all` báo lỗi sớm, nhưng năm request kia vẫn chạy. Dùng `all` khi thiếu một phần là vô nghĩa. Dùng `allSettled` khi phần nào có thì hiện phần đó.

Phát 200 request cùng lúc cũng hại server và máy khách. Khi số việc lớn, giữ một **giới hạn đồng thời**: xong một việc mới lấy việc kế.

## Hủy bằng AbortController

`AbortController` có một `signal` và một nút `abort()`. Đưa `signal` vào `fetch`, gọi `abort()` thì promise của `fetch` rejected. Lỗi mặc định tên `AbortError`. Đó không phải lỗi mạng, nên đừng hiện cho khách.

`AbortSignal.timeout(5000)` tự hủy sau 5 giây và cho lỗi tên `TimeoutError`. `AbortSignal.any([a, b])` hủy khi một trong hai hủy.

Hủy ở trình duyệt không chắc hủy ở server. Request có thể đã tới nơi và đã ghi. Vì vậy đừng dùng abort để "rút lại" một lần đặt sân.

## Response đua nhau

Bài React Native đã bỏ response cũ bằng mã request. Hủy là bước thêm: vừa không nhận, vừa không tải tiếp. Hai việc bổ sung cho nhau, vì có việc không hủy được.

## Debounce: đợi người dùng ngừng tay

Gõ "cau long" không dấu là tám phím (kể cả dấu cách). **Debounce** đặt lại đồng hồ sau mỗi phím, và chỉ chạy khi im lặng đủ lâu. Với 300 ms (số ví dụ), tám phím nhanh thành một request.

Debounce khác **throttle**. Throttle cho chạy tối đa một lần mỗi khoảng, kể cả khi người dùng chưa ngừng.

## Lỗi không ai bắt

Promise rejected mà không có `catch` hay `await` bên trong `try` là **unhandled rejection**. Trình duyệt phát sự kiện `unhandledrejection` và in ra console. Node mặc định dừng cả tiến trình.

`try { save(); } catch {}` không bắt được lỗi của `save` bất đồng bộ. Thiếu `await` thì hàm đã rời `try` trước khi lỗi tới. `forEach` với hàm `async` cũng không đợi ai.

## Chặn luồng chính

Vòng tính dài giữ stack. Khi đó click không được xử lý và màn hình không vẽ. web.dev gọi task dài hơn 50 ms là **long task**.

`await` một promise đã xong **không** nhường cho việc vẽ, vì microtask chạy trước khi vẽ. Muốn nhường, chia việc thành nhiều task. Dùng `scheduler.yield()` nếu trình duyệt có, nếu không thì `setTimeout`. Việc tính rất nặng thì chuyển sang **Web Worker**, một luồng riêng.

:::key
Một luồng, chạy hết task, rồi hết microtask, rồi mới vẽ. `await` nhường **hàm**, không tự nhường **màn hình**.
:::

# lam-theo

## Tải có thời hạn và bỏ được

:::walk javascript loadSlots.mjs
export async function loadSlots(courtId, date, { signal, timeoutMs = 5000 } = {}) {
  const limit = AbortSignal.timeout(timeoutMs);
  const res = await fetch(`/api/courts/${courtId}/availability?date=${date}`, {
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function loadBoard(courts, date, signal) {
  const results = await Promise.allSettled(courts.map((c) => loadSlots(c.id, date, { signal })));
  return courts.map((court, i) =>
    results[i].status === 'fulfilled'
      ? { court, free: results[i].value.free }
      : { court, error: true },
  );
}
---
2-5 | Hai lý do hủy gộp làm một: người gọi đổi ý, hoặc quá hạn.
6 | `500` vẫn là response, nên tự ném lỗi.
11 | Sáu sân chạy song song. Một sân lỗi không làm mất năm sân kia.
12-16 | Sân lỗi mang cờ `error` riêng. Nó không giả làm "hết giờ".
:::

:::parsons javascript
prompt: Xếp các dòng của hàm debounce.
export function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
:::

## Trong MONSPORT

:::monsport apps/web/src/features/notifications/Notifications.tsx
Chuông thông báo tải lại nhiều lần: khi mở trang, khi quay lại tab, khi có push. Đoạn này giữ cho chỉ kết quả mới nhất được dùng:

```ts
const number = ++latest.current;
pending.current++;
startedAt.current = Date.now();
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), STALE_MS);
return api<NotificationsListResponse | NotificationItemView[]>('/api/notifications', {
  signal: controller.signal,
})
  .then((res) => {
    if (number !== latest.current) return;
```

Có đủ ba ý của bài: mã số của lần gọi, thời hạn bằng `AbortController`, và `clearTimeout` trong `finally`. Ở phần sau, khi một lần tải đang chạy thì tín hiệu mới không phát thêm request. Riêng một số tín hiệu được nhớ lại và tải một lần nữa khi xong.
:::

:::monsport apps/web/src/app/session.tsx
Đăng xuất phải tắt push trước, nhưng không được treo nếu bước đó chậm:

```ts
let timer: ReturnType<typeof setTimeout> | undefined;
await Promise.race([disablePush(), new Promise((resolve) => (timer = setTimeout(resolve, PUSH_OFF_LIMIT_MS)))]);
clearTimeout(timer);
```

`race` chỉ **thôi đợi**. `disablePush` không bị hủy và có thể xong sau đó.
:::

:::pitfall Hàm async trong forEach
`courts.forEach(async (c) => await save(c))` trả về ngay. Code phía sau chạy khi chưa lưu xong. Muốn tuần tự, dùng `for...of`. Muốn song song, dùng `await Promise.all(courts.map(save))`.
:::

:::pitfall Debounce việc bấm nút đặt sân
Debounce gom thao tác gõ thì tốt. Với nút "Đặt", nó làm chậm mọi người mà không chống được trùng. Hãy khóa nút khi đang gửi, và để server chặn trùng.
:::

## Khi nào không cần

Một request khi mở trang thì `await` là đủ. Đừng thêm hủy, hàng đợi hay worker khi chưa đo thấy vấn đề. Việc phụ thuộc nhau, như tạo đơn rồi mới trả tiền, phải chạy nối tiếp.

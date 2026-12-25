# doan

## Nút quay mãi

19:00 thứ Sáu, khách bấm "Đặt" trong thang máy. Nút quay mãi. Họ tắt app, mở lại, bấm đặt lần nữa và nhận "Khung giờ này vừa có người đặt". Người đó chính là họ, từ lần đầu.

Màn hình cũ viết thế này:

```js title="dat_v1.js"
setLoading(true);
try {
  await fetch('/api/bookings', { method: 'POST', body });
  setDone(true);
} catch {
  setError('Đặt thất bại');
}
```

Nó có ba lỗi. `fetch` không có hạn chờ do bạn đặt. `409` không làm `fetch` ném lỗi, nên màn hình báo thành công. Và `loading` không bao giờ tắt.

:::predict
q: Bạn thêm hạn chờ 10 giây. Hết hạn khi đang đợi trả lời `POST`. Nên báo khách điều gì?
- "Đặt thất bại", vì request đã bị hủy trước khi có trả lời
* "Chưa biết đã đặt được chưa", rồi kiểm lại trước khi cho đặt tiếp
- "Đã đặt", vì request đã rời máy nên server chắc nhận được
- Không báo gì, âm thầm gửi lại `POST` cho tới khi có trả lời
why: Hủy ở client không hủy việc ở server. Lệnh có thể đã ghi, chỉ câu trả lời bị mất. Báo "thất bại" khiến khách đặt lần hai.
:::

# hieu

## Ba phần, một chiều phụ thuộc

Màn đặt sân trong dự án này có ba phần:

1. **Client API**: biết HTTP. Trả dữ liệu, hoặc ném một lỗi có loại rõ ràng.
2. **Reducer**: biết màn hình đang ở bước nào. Không biết HTTP.
3. **Kho chỗ trống**: giữ danh sách giờ, tải lại khi có tín hiệu và khi nối lại.

Component chỉ vẽ theo trạng thái và gửi **action**. Đây là ý của bài MVC, áp vào phía client.

:::sim mvc-flow
Bật "JSON API + màn hình React Native" và bấm "Bước" hết lượt. Để ý dữ liệu đi qua API dạng JSON. Mô phỏng vẽ phía server, không vẽ reducer hay kho chỗ trống.
:::

## Lỗi có kiểu

`fetch` chỉ reject khi không có trả lời HTTP. `409`, `500` vẫn resolve, bạn phải xem `res.ok`. Gom mọi đường hỏng về bốn loại:

| Loại | Ví dụ | Màn hình làm gì |
|---|---|---|
| `http` | 401, 409, 422 | theo status: đăng nhập, chọn lại, sửa ô |
| `network` | rớt mạng | cho thử lại |
| `timeout` | quá hạn | với lệnh ghi: coi là **chưa biết** |
| `parse` | 200 nhưng body là trang HTML | báo lỗi hệ thống |

Hạn chờ dùng `AbortController`: hẹn `abort()` và đưa `signal` cho `fetch`. Nhớ hủy hẹn khi xong. Tự thử lại chỉ an toàn cho đọc, hoặc cho lệnh ghi có idempotency key, như bài timeout đã nói.

## Reducer cho màn đặt

Ba cờ `loading`, `error`, `done` tạo tám tổ hợp, phần lớn vô lý. Thay bằng **một** trường `status`: `idle`, `selected`, `submitting`, `booked`, `error`, `unknown`. **Reducer** là hàm `(state, action) => state` thuần: không gọi mạng, không đọc giờ.

Các luật đáng viết thành test:

- Chỉ `selected` hoặc `error` mới gửi được. Bấm hai lần không gửi hai lệnh.
- Trả lời của lượt cũ không được đè lượt mới, nên mỗi lượt gửi có một số `requestId`.
- `409` thì bỏ giờ đã chọn và yêu cầu tải lại chỗ trống.
- Timeout hay rớt mạng khi ghi thì sang `unknown`, không sang `error`.
- Chỗ trống đổi làm giờ đang chọn bị mất thì báo ngay, không đợi tới lúc bấm.

## Chỗ trống tự làm mới

Tin đẩy chỉ nên nói "có thay đổi". Client tải lại, như bài thời gian thực đã nói. Hai điều cần giữ: câu trả lời đến muộn không đè câu mới hơn, và trong lúc mất kết nối phải nói dữ liệu **có thể đã cũ**. Đừng xóa danh sách đang có chỉ vì một lần tải lỗi. Khi nối lại thì tải lại, vì tin trong lúc mất đã lỡ.

Server vẫn là người quyết định cuối. Danh sách tươi đến đâu cũng có thể cũ một giây, nên `409` luôn phải được xử lý.

:::key
Mỗi trạng thái màn hình trả lời được câu "giờ khách làm gì tiếp". `unknown` cũng là một trạng thái.
:::

# lam-theo

## Nối ba phần trong component

:::walk jsx BookingScreen.jsx
function BookingScreen({ api, store }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const slots = useSyncExternalStore(store.subscribe, store.get);
  useEffect(() => {
    dispatch({ type: 'slots', free: slots.free });
  }, [slots.free]);

  async function submit() {
    if (!['selected', 'error'].includes(state.status)) return;
    const requestId = state.requestId + 1;
    dispatch({ type: 'submit' });
    try {
      const booking = await api('/api/bookings', { method: 'POST', body: { start: state.slot } });
      dispatch({ type: 'done', requestId, booking });
    } catch (error) {
      dispatch({ type: 'failed', requestId, error });
      if (error.status === 409) store.reload();
    }
  }
  return <SlotList slots={slots} state={state} dispatch={dispatch} onSubmit={submit} />;
}
---
2 | Toàn bộ bước của màn hình nằm ở một chỗ.
3 | React đọc kho ngoài qua `subscribe` và `get`. `get` phải trả cùng một object khi chưa đổi.
4-6 | Chỗ trống đổi thì reducer được biết.
9-11 | Số lượt đi cùng cả hai kết cục.
17 | Bị giành chỗ thì tải lại ngay.
:::

:::parsons js
prompt: Xếp các dòng tạo hạn chờ cho một request.
const controller = new AbortController();
const cancel = schedule(() => controller.abort(), timeoutMs);
try {
  return await fetch(url, { signal: controller.signal });
} finally {
  cancel();
}
:::

## MONSPORT làm gì

:::monsport packages/client/src/api.ts
Một hàm `api()` chung cho mọi request, với lỗi có kiểu:

```ts
export class ApiError extends Error {
```

Lỗi mang `status`, câu báo và `retryAfter`. Hàm không đặt hạn chờ riêng.
:::

:::monsport apps/mobile/src/features/bookings/BookingSheet.tsx
Màn đặt phân nhánh theo status. `401` yêu cầu đăng nhập lại. `409` báo giờ đã có người và gọi tải lại:

```tsx
setError('Khung giờ này vừa có người đặt');
onConflict?.();
```
:::

:::monsport apps/mobile/src/features/venues/useVenueAvailability.ts
Mỗi sân có một số đếm request. Câu trả lời của ngày cũ hoặc lượt cũ bị bỏ:

```ts
if (dateRef.current !== forDate || requestRef.current[courtId] !== n) return;
```

App dùng `useState`, không dùng reducer. Với màn hiện tại đó là lựa chọn gọn. Reducer đáng dùng khi các cờ bắt đầu mâu thuẫn.
:::

:::pitfall Tắt nút rồi coi là đủ
`disabled` chặn được bấm đúp trên một màn hình. Nó không chặn được tab thứ hai hay lần gửi lại sau timeout. Luật cuối vẫn ở server.
:::

## Tự dựng trên máy bạn

Dùng một thư mục mới. Bạn cần một API nhỏ, có thể là server Go của Dự án 1, với `GET /api/slots`, `POST /api/bookings` và một luồng SSE.

1. Tạo app React bằng Vite và TypeScript. Chép ba bài tập vào, thêm kiểu cho action và lỗi.
2. Cấu hình proxy `/api` tới server Go để cùng origin.
3. Viết `SlotList`: mỗi giờ là `button`, có tên đọc đủ sân, giờ, trạng thái.
4. Báo "Đã đặt" trong `role="status"`, lỗi trong `role="alert"`.
5. Kiểm bằng bàn phím: Tab, Enter, Esc, focus nhìn thấy. Phóng to 200% và thu khung còn 320px.
6. Đổi múi giờ máy sang vùng khác: giờ sân phải giữ nguyên.
7. Test: reducer và client API bằng unit test. Một test component cho đường `409`. Một test end-to-end đặt thành công.
8. Trong DevTools, chọn Offline rồi Slow 4G. Thử đặt, thử tải lại.
9. Tắt server khi đang mở trang, bật lại: danh sách phải tự mới.
10. Trước khi triển khai: build production, chạy bản build, kiểm HTML không bị cache lâu còn file băm thì được, kiểm HTTPS, bật ghi lỗi phía client, và biết cách quay về bản trước.

## Khi nào không cần đủ bộ này

Trang chỉ đọc thì không cần reducer hay kho riêng. Thư viện dữ liệu server như TanStack Query làm sẵn phần lớn kho chỗ trống. Hãy tự viết một lần để hiểu, rồi chọn.

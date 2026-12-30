# doan

## Chọn thứ bảy, thấy giờ của thứ sáu

Màn hình "giờ trống" có hàng nút chọn ngày. Khách bấm thứ sáu, rồi bấm ngay thứ bảy. Mạng chậm. Trang hiện nút "thứ bảy" đang sáng, nhưng danh sách giờ là của thứ sáu. Khách đặt và nhận lỗi "giờ đã kín".

Code tải dữ liệu trông bình thường:

```tsx title="SlotsScreen_v1.tsx"
const [slots, setSlots] = useState<Slot[]>([]);

useEffect(() => {
  fetch(`${API}/courts/3/availability?date=${date}`)
    .then((r) => r.json())
    .then((data) => setSlots(data.free));
}, [date]);
```

:::predict
q: Request của thứ sáu mất 2 giây, request của thứ bảy mất 0,3 giây (số ví dụ). Màn hình cuối cùng hiện gì?
- Giờ của thứ bảy, vì nó được gửi sau
* Giờ của thứ sáu, vì response của nó về sau cùng và ghi đè
- Cả hai danh sách nối nhau
- Lỗi, vì React không cho hai request chạy cùng lúc
why: Response về theo thứ tự **mạng**, không theo thứ tự gửi. Ai gọi `setSlots` sau cùng thì thắng. Code này không hỏi response ấy có còn đúng ngày đang chọn không.
:::

Màn hình này là View của một JSON API. Xem đường đi của nó:

:::sim mvc-flow {"api": true}
Bật "JSON API + màn hình React Native" và bấm "Bước". Tìm chỗ JSON rời server và chỗ màn hình được vẽ.
:::

# hieu

## Component và props

**Component** là một hàm trả về mô tả giao diện. React gọi hàm đó mỗi khi cần vẽ lại.

```tsx title="SlotRow.tsx"
function SlotRow({ time, price, onPress }: { time: string; price: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Text>{time} · {price.toLocaleString('vi-VN')}đ</Text>
    </Pressable>
  );
}
```

**Props** là tham số cha truyền xuống. Component con không sửa props. Muốn báo lên cha, nó gọi hàm được truyền vào, như `onPress`.

React Native không có thẻ HTML. `View` là hộp, `Text` chứa chữ, `Pressable` bắt cú chạm, `FlatList` vẽ danh sách dài.

## State là ảnh chụp

**State** là dữ liệu component tự nhớ giữa các lần vẽ. Gọi `setSlots` không đổi biến `slots` ngay. Nó yêu cầu React gọi lại component với giá trị mới. Trong một lần vẽ, state đứng yên như một tấm ảnh.

Không sửa state tại chỗ. `slots.push(x)` giữ nguyên mảng cũ, React không thấy gì đổi. Hãy tạo mảng mới: `[...slots, x]`.

Thứ tính được từ state thì đừng lưu thêm. Số giờ trống là `slots.length`.

## Một màn hình gọi API có bốn trạng thái

| Trạng thái | Khách thấy | Khách làm được |
|---|---|---|
| đang tải | vòng quay hoặc khung mờ | chờ |
| lỗi | câu nói chuyện gì hỏng | bấm "Thử lại" |
| rỗng | "Hết giờ trống ngày này" | chọn ngày khác |
| có dữ liệu | danh sách | đặt |

Hai lỗi hay gặp: chỉ có `slots`, nên lúc đang tải hiện "hết giờ". Hoặc bắt lỗi rồi gán `[]`, nên mất mạng trông như sân kín.

`fetch` chỉ báo lỗi khi không tới được server. Server trả `500` thì `fetch` vẫn coi là xong. Bạn phải tự kiểm `response.ok`.

:::scene mvc-request {"mode":"api"}
Chạy cả bốn tình huống: nhìn màn hình điện thoại đổi trạng thái.
:::

## Reducer: ghi mọi chuyển trạng thái vào một chỗ

Ba biến `loading`, `error`, `slots` có thể mâu thuẫn: vừa đang tải vừa có lỗi. **Reducer** là hàm `(state, action) => state mới`. Một field `status` chỉ nhận một trong bốn giá trị.

```js
case 'success':
  if (action.requestId !== state.requestId) return state; // response cũ
  return { ...state, status: action.slots.length ? 'ready' : 'empty', slots: action.slots };
```

Reducer là hàm thuần: không gọi mạng, không đọc đồng hồ. Vì vậy test nó không cần điện thoại.

## Effect: đồng bộ với thế giới bên ngoài

`useEffect` chạy sau khi React đã cập nhật màn hình. Dùng nó cho việc ngoài React: gọi mạng, hẹn giờ, nghe sự kiện. Mảng phụ thuộc `[date]` nói khi nào chạy lại.

Hàm trả về là **cleanup**. React gọi nó trước lần chạy kế và khi component biến mất. Đó là chỗ đánh dấu request cũ là hết hạn.

## Từ component tới view thật

JavaScript chạy trên **Hermes**, engine mặc định của React Native. Kiến trúc hiện tại vẽ qua ba bước:

1. **Render**: React chạy component, dựng một cây bóng mô tả giao diện.
2. **Commit**: tính vị trí và kích thước bằng bộ bố cục Yoga.
3. **Mount**: tạo hoặc sửa view thật của hệ điều hành, chỉ những chỗ đã đổi.

Vậy `<Text>` thành `TextView` trên Android, không phải một trang web. Trên web, thư viện React Native Web đổi cùng component ấy thành phần tử HTML.

Trên điện thoại, `localhost` là chính điện thoại. Muốn gọi server trên máy tính, dùng địa chỉ IP của máy trong mạng nội bộ. Máy ảo Android dùng `10.0.2.2`. Android và iOS mặc định còn hạn chế `http` không mã hóa.

:::key
Một màn hình gọi API cần đủ bốn trạng thái, và chỉ nhận response của **request mới nhất**.
:::

# lam-theo

## Màn hình giờ trống

:::walk tsx SlotsScreen.tsx
export function SlotsScreen({ date }: { date: string }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const requestId = `${date}#${attempt}`;
    dispatch({ type: 'load', requestId });
    fetch(`${API}/courts/3/availability?date=${date}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => dispatch({ type: 'success', requestId, slots: data.free }))
      .catch(() => dispatch({ type: 'failure', requestId }));
  }, [date, attempt]);

  if (state.status === 'loading') return <ActivityIndicator />;
  if (state.status === 'error') return <Retry onPress={() => setAttempt((n) => n + 1)} />;
  if (state.status === 'empty') return <Text>Hết giờ trống ngày này</Text>;
  return <FlatList data={state.slots} keyExtractor={(s) => s.startAt} renderItem={renderSlot} />;
}
---
2-3 | Một reducer giữ trạng thái màn hình. `attempt` chỉ để bấm "Thử lại" chạy effect lần nữa.
6-7 | Mỗi lần tải có một mã. Reducer nhớ mã mới nhất và xóa danh sách cũ.
9-12 | Tự kiểm `r.ok`, vì `500` không làm `fetch` lỗi.
13-14 | Response mang theo mã của nó. Reducer bỏ qua mã cũ, nên không cần cờ riêng trong cleanup.
17-20 | Bốn trạng thái, bốn giao diện. `FlatList` cần `key` ổn định cho từng dòng.
:::

Cách khác mà tài liệu React hướng dẫn là cờ `ignore`: cleanup đặt `ignore = true`, và `then` kiểm cờ trước khi gọi `setSlots`. Cả hai cùng một ý. Dự án lớn thường dùng thư viện lo việc này và cả cache.

:::parsons tsx
prompt: Xếp effect tải dữ liệu dùng cờ bỏ qua response cũ.
useEffect(() => {
  let ignore = false;
  load(date).then((slots) => {
    if (!ignore) setSlots(slots);
  });
  return () => { ignore = true; };
}, [date]);
:::

## Cập nhật lạc quan

Bấm "Vào trận", số người tăng **ngay**, trước khi server trả lời. Đó là **optimistic update**. Server từ chối thì hoàn lại và nói lý do. React 19 có sẵn hook `useOptimistic` cho việc này.

Cách hoàn lại an toàn: giữ riêng số server đã xác nhận, và cộng phần "đang chờ" lúc hiển thị. Đừng chụp số cũ rồi gán đè lại. Trong lúc chờ, người khác có thể đã làm số đó đổi.

:::monsport apps/mobile/src/features/venues/useVenueAvailability.ts
Lưu ý: giao diện MONSPORT, kể cả `apps/mobile`, là **React cho web** (PWA), không phải React Native. Component, state và effect giống nhau, chỉ thẻ khác.

Hook này đếm số lần gọi cho từng sân, rồi bỏ response cũ:

```ts
const n = (requestRef.current[courtId] ?? 0) + 1;
requestRef.current[courtId] = n;
api<Availability>(`/api/courts/${courtId}/availability?date=${forDate}`).then(
  (answer) => {
    if (dateRef.current !== forDate || requestRef.current[courtId] !== n) return;
    setCourtStates((s) => ({ ...s, [courtId]: { date: forDate, status: 'ok', free: answer.free } }));
  },
```

Mỗi sân còn có `status: 'error'` riêng, nên một sân hỏng không làm cả trang trắng. Với nút vào trận, test của `LobbyScreen` đòi **không** tăng số trước khi server trả lời.
:::

:::pitfall Lạc quan với việc khó hoàn lại
Đặt sân, trả tiền: khách thấy "đã đặt" rồi một giây sau bị rút lại, họ có thể đã nhắn cả đội. Chỉ lạc quan khi thất bại hiếm và rút lại không gây hại, như đánh dấu đã đọc.
:::

:::pitfall Effect không cần thiết
Lọc danh sách hay tính tổng từ state thì tính ngay trong lúc vẽ. Việc do người dùng bấm thì đặt trong hàm `onPress`, không đặt trong effect.
:::

## Tự kiểm một màn hình

Trước khi coi màn hình là xong, hãy thử bốn việc:

1. Bật mạng chậm và xem lúc đang tải khách thấy gì.
2. Tắt server và bấm "Thử lại" sau khi bật lại.
3. Chọn một ngày không còn giờ nào.
4. Đổi ngày thật nhanh vài lần, rồi so danh sách với ngày đang chọn.

Bốn việc này tương ứng bốn lỗi mà người dùng thật sẽ gặp trước bạn, vì máy bạn thường có mạng nhanh.

## Khi nào không cần reducer

Một công tắc hay một ô nhập chỉ cần `useState`. Dùng reducer khi nhiều field phải đổi cùng nhau, hoặc khi thứ tự sự kiện quan trọng.

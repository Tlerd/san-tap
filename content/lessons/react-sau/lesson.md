# doan

## Lý do từ chối nhảy sang khách khác

Chủ sân xem danh sách yêu cầu đặt. Mỗi dòng có ô "Lý do từ chối". Anh gõ "Sân đang sửa" vào dòng của khách An. Đúng lúc đó yêu cầu mới của Bình chèn lên đầu danh sách. Chữ vừa gõ giờ nằm ở dòng của Bình.

```tsx title="Requests.tsx"
{requests.map((r, index) => (
  <RequestRow key={index} request={r} />
))}
// trong RequestRow: const [reason, setReason] = useState('');
```

:::predict
q: Vì sao chữ chuyển sang dòng của Bình?
- React chép nhầm props khi danh sách dài ra
- `useState` dùng chung một biến cho mọi dòng
* State gắn với key, mà key `0` giờ thuộc về yêu cầu của Bình
- Trình duyệt giữ chữ trong ô nhập theo thứ tự trên màn hình
why: React nhận ra một component qua **loại**, **vị trí** và **key**. Key là số thứ tự, nên dòng đầu vẫn là "key 0". State `reason` ở lại đó, chỉ props đổi sang Bình.
:::

Trang mô phỏng dưới đây cũng là một component React thật của app này.

:::sim flex-grid
Chọn "justify-content" là "center", bật "flex-wrap: wrap", rồi bấm "Làm lại". Mỗi lần bấm là một lần đổi state và render lại. Mô phỏng nói về CSS, không tái hiện lỗi key.
:::

# hieu

## Render và commit

Một lần cập nhật có ba bước:

1. **Trigger**: lần vẽ đầu, hoặc một lệnh đổi state.
2. **Render**: React gọi hàm component để tính giao diện mới. Chưa chạm DOM.
3. **Commit**: React sửa đúng những chỗ DOM khác đi.

"Render lại" không có nghĩa là vẽ lại DOM. Khi component render, mặc định mọi con của nó render theo. Render phải **thuần**: cùng đầu vào, cùng kết quả, không gọi mạng. Strict Mode gọi hai lần khi phát triển để lộ chỗ không thuần.

## Mỗi lần render là một ảnh chụp

Trong một lần render, `reason` là một hằng số. Callback tạo trong lần đó nhớ đúng giá trị đó, vì nó là closure. Gọi `setCount(count + 1)` hai lần cho cùng một kết quả. Truyền hàm `setCount(c => c + 1)` thì React xếp hàng và cộng dồn.

React **gom** các lệnh đổi trong một sự kiện rồi mới render một lần. Đặt giá trị giống cũ (theo `Object.is`) thì React bỏ qua.

## Key là danh tính

State nằm trong React, không nằm trong hàm của bạn. React giữ nó theo vị trí trong cây. Trong danh sách, **key** thay cho vị trí.

- Cùng key, cùng loại: giữ state, đổi props.
- Khác key hoặc khác loại: bỏ cây cũ, tạo mới.
- Key phải duy nhất giữa anh em và ổn định qua các lần render.

Dùng `request.id`. `Math.random()` tạo key mới mỗi lần, nên mất state liên tục. Key còn là công cụ: `<Form key={courtId} />` làm trống form khi đổi sân.

:::scene render-pipeline {"mode": "react"}
Bấm “Chạy” với key là vị trí, rồi bật key theo id và nhìn chữ đang gõ đi đâu.
:::

## State dẫn xuất

Cái gì tính được từ props hay state thì tính ngay khi render. Lưu thêm một bản là tạo hai nguồn sự thật.

```tsx
// Thừa: const [total, setTotal] = useState(0); useEffect(() => setTotal(...), [items]);
const total = items.reduce((sum, i) => sum + i.price, 0);
```

Bản dùng effect render một lần với số cũ rồi mới render lại. Với danh sách đang chọn, lưu **id**, đừng lưu cả object: `items.find(i => i.id === selectedId)` luôn mới.

## Luật của effect

Effect đồng bộ component với **hệ thống bên ngoài**. Việc do người dùng làm thì thuộc về handler.

- Mọi giá trị của component mà effect đọc phải có trong mảng phụ thuộc.
- Cleanup phải hoàn tác đúng việc effect làm.
- Effect phải chịu được chạy, dọn, chạy lại. Strict Mode làm đúng như vậy khi phát triển.

Effect cần đọc giá trị mới nhất mà không muốn chạy lại thì React có `useEffectEvent`.

## Giá của context

Context chuyển giá trị xuống sâu mà không truyền props. Khi `value` của provider đổi (so bằng `Object.is`), **mọi** component đọc context đó render lại. `memo` không chặn được.

`value={{ user, logout }}` là object mới mỗi lần provider render. Cách giảm: `useMemo`, tách context theo nhịp đổi, đặt provider sát chỗ dùng.

## memo: đo rồi mới thêm

`memo` bỏ qua render khi props giống cũ (so từng cái bằng `Object.is`). Một prop là object hay hàm mới thì vô ích. `useMemo` giữ giá trị, `useCallback` giữ hàm.

Đo bằng React DevTools Profiler trước. Nhiều trang đã đủ nhanh. **React Compiler** có thể tự thêm các bước ghi nhớ lúc build, nên đỡ viết tay.

:::key
State thuộc về **danh tính** (loại, vị trí, key). Thứ tính được thì tính, đừng lưu.
:::

# lam-theo

## Custom hook tìm sân

**Custom hook** là hàm tên bắt đầu bằng `use` và gọi các hook khác. Nó chia sẻ **logic**, không chia sẻ state: mỗi nơi gọi có state riêng.

:::walk tsx useVenueSearch.ts
export function useVenueSearch(venues: Venue[]) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const results = venues.filter((v) => v.name.toLowerCase().includes(needle));
  const selected = results.find((v) => v.id === selectedId) ?? null;

  return { query, setQuery, results, selected, select: setSelectedId };
}
---
2-3 | Chỉ hai thứ người dùng thật sự chọn là state.
5-6 | Kết quả lọc tính lại mỗi lần render. Không cần effect.
7 | Lưu id. Sân bị lọc mất thì `selected` tự thành `null`.
9 | Nơi gọi nhận dữ liệu và hành động, không biết bên trong.
:::

:::parsons tsx
prompt: Xếp effect nghe sự kiện đổi kích thước, có dọn dẹp.
useEffect(() => {
  const onResize = () => setWidth(window.innerWidth);
  onResize();
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}, []);
:::

## Trong MONSPORT

:::monsport apps/web/src/components/Toast.tsx
Hộp thông báo nhỏ dùng context. Nó giữ giá trị của context ổn định:

```tsx
const comingSoon = useCallback(() => {
  toast('Sắp ra mắt');
}, [toast]);

const value = useMemo(() => ({ toast, comingSoon }), [toast, comingSoon]);
```

Danh sách `toasts` đổi liên tục, nhưng `value` thì không, vì hai hàm trong đó ổn định. Màn hình nào gọi `useToast()` không render lại mỗi khi một toast hiện ra. Mỗi toast có key là số tăng dần giữ trong `useRef`.
:::

:::pitfall Component khai báo bên trong component
`function Row() {}` viết trong thân `List` là một **loại mới** mỗi lần render. React bỏ state cũ và dựng lại. Khai báo nó ở ngoài.
:::

:::pitfall Đồng bộ state với props bằng effect
`useEffect(() => setName(props.name), [props.name])` ghi đè chữ người dùng đang gõ và render hai lần. Hãy đặt `key` theo id, hoặc bỏ state.
:::

## Khi nào key theo index ổn

Danh sách không thêm, bớt, đổi chỗ và dòng không có state thì index chẳng gây hại. Năm hộp của mô phỏng ở trên là ví dụ. Đừng thêm `memo` hay context cho cây nhỏ.

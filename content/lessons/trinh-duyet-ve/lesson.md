# doan

## Bảng giờ cuộn giật trên điện thoại

Trang lịch sân có 300 ô giờ. Mỗi lần người dùng xoay điện thoại, code chạy một vòng lặp. Với mỗi ô, nó đọc chiều rộng của cột, rồi ghi chiều rộng cho ô.

Trên laptop của bạn không thấy gì. Trên điện thoại rẻ, màn hình đứng gần một giây (số ví dụ). Vòng lặp chỉ có 300 lượt, phép tính trong đó không đáng kể.

:::predict
q: Vòng lặp 300 lượt, mỗi lượt đọc `col.offsetWidth` rồi ghi `cell.style.width`. Thời gian đi đâu?
- Vào việc JavaScript chạy 300 vòng lặp, vốn chậm trên điện thoại
- Vào việc tải lại CSS từ server sau mỗi lần ghi
* Vào việc trình duyệt tính lại bố cục gần như ở mỗi lượt
- Vào việc card đồ hoạ vẽ lại 300 lần lên màn hình
why: Ghi làm bố cục cũ thành sai. Lượt sau đọc `offsetWidth`, trình duyệt phải tính lại bố cục **ngay** để trả số đúng. Nó không vẽ ra màn hình giữa vòng lặp, nhưng tính bố cục thì tính hàng trăm lần.
:::

:::scene browser-layers
Mở tab "Thử thay đổi". Đoán số tầng phải làm lại trước, rồi chọn lần lượt "Đổi chữ", "Đổi chiều rộng", "Đổi màu", "Đổi transform". So số "Tầng phải làm lại". Cảnh này tính một thay đổi, không mô phỏng vòng lặp đọc ghi.
:::

# hieu

## Từ chữ tới điểm ảnh

Trình duyệt đi qua một dây chuyền:

1. **Parse** (phân tích) HTML thành cây **DOM**.
2. Parse CSS thành **CSSOM**, cây chứa các luật style.
3. **Style**: ghép hai cây, chốt giá trị cuối của từng phần tử.
4. **Layout** (bố cục): tính mỗi hộp to bao nhiêu, nằm đâu.
5. **Paint** (vẽ): tạo lệnh vẽ chữ, màu, viền, bóng.
6. **Composite** (ghép lớp): xếp các lớp đã vẽ thành hình cuối.

Phần tử `display: none` không có hộp nên không tham gia layout. `visibility: hidden` thì vẫn chiếm chỗ, chỉ không nhìn thấy.

### Thứ gì chặn trang hiện ra

CSS **chặn việc vẽ**: chưa có CSSOM thì trình duyệt chưa vẽ, để bạn khỏi thấy trang trần. Thẻ `<script src>` thường thì **chặn việc parse**: trình duyệt dừng đọc HTML, tải và chạy script.

| Cách viết | Khi nào script chạy |
|---|---|
| `<script src>` | ngay tại chỗ, HTML phía sau phải đợi |
| `<script src defer>` | sau khi parse xong, theo đúng thứ tự |
| `<script src async>` | ngay khi tải xong, thứ tự không đảm bảo |
| `<script type="module">` | mặc định như `defer` |

## Layout thrashing

Trình duyệt lười một cách có ích. Bạn ghi style 300 lần liền, nó chỉ tính layout **một lần** trước khi vẽ. Nhưng khi bạn **đọc** một số đo, ví dụ `offsetWidth` hay `getBoundingClientRect()`, nó phải trả số đúng ngay.

Đọc xen kẽ ghi buộc nó tính lại liên tục. Việc này gọi là **forced synchronous layout**, và lặp lại nhiều lần thì gọi là **layout thrashing**.

```js title="Chậm và nhanh"
// Chậm: đọc, ghi, đọc, ghi
for (const cell of cells) cell.style.width = col.offsetWidth + 'px';

// Nhanh: đọc một lần, rồi ghi
const width = col.offsetWidth;
for (const cell of cells) cell.style.width = width + 'px';
```

Nhiều đoạn code độc lập thì khó tự xếp thứ tự. Cách chung là gom: mọi lệnh đọc chạy trước, mọi lệnh ghi chạy sau, trong cùng một **frame** (khung hình). `requestAnimationFrame(fn)` gọi `fn` ngay trước lần vẽ tiếp theo.

Màn hình 60 Hz cho mỗi khung khoảng 16,7ms. JavaScript, style, layout và paint phải chia nhau khoảng đó.

### Đổi gì thì tốn gì

| Đổi | Thường phải làm lại |
|---|---|
| `width`, `height`, `top`, cỡ chữ | layout, paint, composite |
| `color`, `background` | paint, composite |
| `transform`, `opacity` trên lớp riêng | chỉ composite |

**Reflow** là tên khác của việc tính lại layout. Muốn chuyển động mượt, hãy dùng `transform` thay cho `top` hay `left`.

:::key
Ghi nhiều lần thì rẻ. Ghi rồi đọc thì đắt. Đọc hết trước, ghi hết sau.
:::

## Sự kiện đi đường nào

Bạn bấm vào chữ trong một nút. Trình duyệt không chỉ báo cho chữ đó. Nó đi theo đường từ gốc xuống, rồi từ đích đi ngược lên:

1. **Capture**: `document` xuống tới **target** (phần tử bị bấm).
2. **Bubble** (nổi bọt): từ target ngược lên `document`.

`addEventListener('click', fn)` nghe ở lượt nổi bọt. Thêm `{ capture: true }` để nghe ở lượt đi xuống. Đường đi được **chốt trước** khi listener đầu tiên chạy. Vì vậy xóa phần tử giữa chừng không làm sự kiện dừng lại.

Hai biến hay bị nhầm: `event.target` là nơi sự kiện xảy ra. `event.currentTarget` là phần tử đang giữ listener.

`stopPropagation()` chặn sự kiện đi tiếp sang phần tử khác. `preventDefault()` chặn hành vi mặc định, ví dụ gửi form. Hai việc khác nhau.

### Event delegation

Thay vì gắn 300 listener cho 300 ô, gắn **một** listener ở bảng cha. Sự kiện nổi lên tới đó, bạn hỏi nó đến từ ô nào:

```js
grid.addEventListener('click', (event) => {
  const cell = event.target.closest('[data-slot]');
  if (!cell || !grid.contains(cell)) return;
  book(cell.dataset.slot);
});
```

`closest` đi từ target lên trên tới phần tử khớp đầu tiên. Ô được thêm sau này cũng tự chạy, vì listener nằm ở cha. Cách này cần sự kiện có nổi bọt. `focus` và `blur` không nổi bọt, hãy dùng `focusin`, `focusout`.

## Cất dữ liệu ở đâu

| Nơi | Sống tới khi | Gửi lên server | Hợp cho |
|---|---|---|---|
| Cookie | hết hạn đã đặt, hoặc đóng phiên trình duyệt | tự gửi kèm request | phiên đăng nhập |
| `localStorage` | bị xóa | không | tùy chọn giao diện nhỏ |
| `sessionStorage` | đóng tab | không | dữ liệu tạm của một tab |
| IndexedDB | bị xóa | không | dữ liệu lớn, dùng offline |

`localStorage` chỉ chứa chuỗi, khoảng 5 MiB mỗi origin, và **chạy đồng bộ**: đọc lớn làm đứng giao diện. **Origin** là bộ ba giao thức, tên miền, cổng. IndexedDB chạy bất đồng bộ và chứa được nhiều hơn. Trình duyệt vẫn có thể dọn dữ liệu khi thiếu chỗ.

Mọi JavaScript trên trang đọc được `localStorage`. Một lỗi **XSS** (kẻ xấu chạy được script trong trang bạn) sẽ lấy được token để ở đó. Cookie có cờ `HttpOnly` thì script không đọc được.

## Request đặt sân đang ở đâu

Người dùng bấm vào ô 19:00. Sự kiện nổi lên, listener gửi request, rồi ghi "Đang giữ chỗ" vào DOM. Trình duyệt tính style, layout, vẽ. Người dùng thấy phản hồi ở khung hình tiếp theo, miễn là JavaScript chịu nhường.

# lam-theo

## Một bảng giờ không giật

:::walk javascript grid.js
const grid = document.querySelector('#slots');

grid.addEventListener('click', (event) => {
  const cell = event.target.closest('[data-slot]');
  if (!cell || !grid.contains(cell)) return;
  cell.classList.add('picked');
});

function fit() {
  requestAnimationFrame(() => {
    const width = grid.clientWidth;
    const size = Math.floor(width / 4) + 'px';
    for (const cell of grid.children) cell.style.width = size;
  });
}
addEventListener('resize', fit);
---
3 | Một listener ở cha cho mọi ô.
4-5 | Tìm ô gần nhất chứa chỗ bấm. Bấm vào khe trống thì bỏ qua.
6 | Đổi class, để CSS lo màu sắc.
11-12 | Đọc số đo **một lần**, trước mọi lệnh ghi.
13 | Chỉ ghi. Trình duyệt tính layout một lần trước khi vẽ.
16 | Nghe `resize` để tính lại khi xoay máy.
:::

Ở ví dụ này, CSS Grid làm được cả việc chia bốn cột mà không cần JavaScript. Đó là lựa chọn tốt hơn khi làm thật. Đoạn code giữ lại để bạn thấy thứ tự đọc rồi ghi.

:::parsons javascript
prompt: Xếp listener dùng delegation để hủy một lượt đặt.
list.addEventListener('click', (event) => {
	const button = event.target.closest('button[data-cancel]');
	if (!button || !list.contains(button)) return;
	button.disabled = true;
	cancelBooking(button.dataset.cancel);
});
:::

:::monsport apps/mobile/src/features/lobby/LobbyMatchCard.tsx
Cả thẻ trận đấu bấm được để mở chi tiết, và trong thẻ còn có các nút riêng:

```tsx
<article
  data-match-id={match.id}
  onClick={() => onOpen?.(match)}
```

```tsx
onClick={(event) => {
  event.stopPropagation();
  onJoin?.(match);
}}
```

Không có `stopPropagation()`, bấm "Vào trận" sẽ nổi lên `article` và mở luôn chi tiết. Thẻ cũng có nút "Chi tiết" thật. Nhờ vậy người dùng bàn phím không phụ thuộc vào `article`, vốn không nhận `Tab`.

Một chi tiết khác: thanh tab dưới ẩn khi cuộn bằng `transform: translateY(...)` kèm `transition`, nên chuyển động không kéo theo layout. Về lưu trữ, phiên đăng nhập nằm trong cookie `HttpOnly`. `push.ts` chỉ dùng `localStorage` để nhớ mã người dùng cho thông báo đẩy.
:::

:::pitfall Chặn sự kiện khắp nơi
`stopPropagation()` rải trong code làm listener ở trên không còn thấy gì, ví dụ đo lượt bấm hay đóng menu khi bấm ra ngoài. Chỉ dùng khi cha thật sự làm việc trùng.
:::

:::pitfall `will-change` cho mọi thứ
Mỗi lớp ghép riêng tốn bộ nhớ. Gắn `will-change` cho hàng trăm phần tử có thể làm trang chậm hơn.
:::

## Khi nào đừng tối ưu

- Vài chục phần tử, đổi một lần sau cú bấm: viết cho dễ đọc.
- Dùng React hay Vue: chúng gom lệnh ghi giúp bạn, nhưng đọc số đo giữa chừng vẫn ép layout.
- Đo trước bằng tab Performance của DevTools. Chỗ bạn đoán thường không phải chỗ chậm.

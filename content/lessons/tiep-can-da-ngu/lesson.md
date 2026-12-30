# doan

## Ba lời phàn nàn trong một tuần

Một khách dùng bàn phím vì đau cổ tay: "Tôi không bấm được giờ nào." Một khách ở nước ngoài đặt sân cho bố: lịch hiện lệch một ngày. Một khách gõ `cau giay` và nhận "Không tìm thấy", trong khi sân tên "Cầu Giấy".

Ô giờ của bạn trông như nút:

```tsx title="Slot_v1.tsx"
<div className="slot" onClick={() => book('19:00')}>19:00</div>
```

:::predict
q: Ô `div` trên trông và bấm chuột y như nút. Người dùng bàn phím gặp gì?
- Bấm Tab tới được, nhưng phải nhấn Enter hai lần mới đặt
* Phím Tab nhảy qua ô này, và Enter hay phím cách không làm gì
- Trình duyệt tự coi phần tử có `onClick` là nút nên vẫn chạy
- Tab tới được, nhưng trình đọc màn hình đọc sai giờ
why: `div` không nhận focus và không nghe bàn phím. `<button>` cho sẵn cả hai, kèm vai trò "nút" để trình đọc màn hình đọc đúng.
:::

Một vấn đề khác: người phóng to chữ 200% có khung nhìn rất hẹp.

:::sim flex-grid
Kéo "Chiều rộng khung" về nhỏ nhất và nhìn các hộp. Rồi bật "flex-wrap: wrap". Mô phỏng chỉ nói về bố cục, không kiểm tra bàn phím hay tương phản.
:::

# hieu

## WCAG và bốn việc kiểm bằng tay

**WCAG** (Web Content Accessibility Guidelines) là chuẩn của W3C. Bản 2.2 thành khuyến nghị ngày 12/12/2024. Mức hay được đòi là **AA**. Các tiêu chí dễ trượt:

| Tiêu chí | Yêu cầu ở mức AA |
|---|---|
| bàn phím | mọi thao tác làm được không cần chuột |
| focus thấy được | biết mình đang đứng ở đâu |
| focus không bị che hết (mới ở 2.2) | thanh dính đáy không được phủ kín ô đang chọn |
| tương phản chữ | ít nhất 4,5:1, chữ lớn 3:1 |
| tương phản viền, biểu tượng | ít nhất 3:1 |
| cỡ đích bấm (mới ở 2.2) | ít nhất 24×24 CSS px, có vài ngoại lệ |
| reflow | khung rộng 320 CSS px không phải cuộn ngang |

Tương phản tính từ độ sáng tương đối của hai màu, từ 0 tới 1: `(L sáng + 0,05) / (L tối + 0,05)`. Đừng nhìn bằng mắt rồi đoán. Và đừng chỉ dùng màu để báo "đã kín": thêm chữ hoặc gạch chéo.

Bốn việc kiểm nhanh: rút chuột ra và dùng Tab, Enter, Esc. Phóng to 200%. Bật trình đọc màn hình. Chạy công cụ tự động. Công cụ tự động chỉ bắt được một phần lỗi, nên ba việc đầu không thay được.

## Thẻ đúng trước, ARIA sau

**ARIA** là bộ thuộc tính nói cho công nghệ trợ giúp biết phần tử là gì. Quy tắc đầu tiên của W3C: có thẻ HTML sẵn làm được thì dùng thẻ đó. ARIA chỉ đổi điều được **đọc ra**. Gắn `role="button"` cho `div` không thêm focus hay phím Enter.

:::scene render-pipeline {"mode": "a11y"}
Bấm “Chạy” với thẻ `div`, rồi bật thẻ `button` và nghe trình đọc màn hình khác đi thế nào.
:::

## Focus trong hộp thoại và lưới

Mở hộp thoại: đưa focus vào trong, giữ Tab quay vòng trong đó, Esc để đóng, đóng xong trả focus về nút đã mở. Lưới giờ có 60 ô mà Tab từng ô thì quá mệt. Mẫu lưới của WAI để cả lưới là **một** điểm Tab, rồi dùng mũi tên để đi trong lưới.

## Báo điều vừa đổi

Người sáng mắt thấy dòng "Đã đặt" hiện ra. Người dùng trình đọc màn hình không biết, vì focus không tới đó. **Live region** giải quyết: `role="status"` cho tin thường, `role="alert"` cho lỗi cần nghe ngay. Vùng này nên có sẵn trong trang, rồi mới đổi chữ bên trong.

## Đa ngôn ngữ

**i18n** (internationalization) là viết code để đổi được ngôn ngữ và vùng. Đừng ghép chuỗi `n + ' booking' + 's'`. Tiếng Anh cần "1 booking" và "2 bookings". Tiếng Việt chỉ có một dạng. Tiếng Ả Rập có tới sáu nhóm. `Intl.PluralRules` cho biết số `n` thuộc nhóm nào: `one`, `other`... Định dạng số, tiền, ngày cũng giao cho `Intl`.

## Giờ giấc

Lưu **thời điểm** bằng UTC, ví dụ `2026-12-25T17:30:00Z`. Khi hiện, đổi sang múi giờ cần xem, ở đây là `Asia/Ho_Chi_Minh`. Cùng thời điểm đó là **00:30 ngày 26/12** ở Việt Nam. Cắt mười ký tự đầu của chuỗi UTC sẽ ra ngày 25.

Múi giờ nên là tên vùng, không phải số `+7`. Nhiều nơi đổi giờ theo mùa. Với sân bóng, múi giờ của **sân** quyết định, không phải múi giờ của điện thoại khách.

## Unicode tiếng Việt

Chữ `ả` có thể được lưu là một điểm mã, hoặc `a` cộng dấu hỏi rời. Nhìn giống nhau, so sánh lại khác. `normalize('NFC')` đưa về dạng ghép, `'NFD'` tách ra. Muốn tìm không dấu: tách NFD, bỏ dấu bằng `/\p{M}/gu`, đổi `đ` thành `d`. Chữ `đ` là chữ cái riêng, NFD không tách nó.

Chuẩn hóa không gộp được mọi khác biệt. "Hoà" và "Hòa" đặt dấu ở hai chữ khác nhau, nên NFC vẫn coi là khác. Bỏ dấu thì chúng khớp.

:::key
Dùng đúng thẻ, lưu thời điểm theo UTC, chuẩn hóa chữ trước khi so. Ba việc này rẻ khi làm từ đầu và đắt khi sửa sau.
:::

# lam-theo

## Ô giờ làm đúng

:::walk tsx SlotButton.tsx
export function SlotButton({ time, court, free, onBook }: SlotProps) {
  return (
    <button
      type="button"
      aria-disabled={!free}
      aria-label={`${court}, ${time}, ${free ? 'còn trống' : 'đã kín'}`}
      onClick={() => free && onBook(time)}
    >
      {time}
      {free ? null : <span aria-hidden="true"> ✕</span>}
    </button>
  );
}
---
3-4 | Thẻ `button` cho sẵn focus, Enter, phím cách và vai trò nút.
5 | `aria-disabled` vẫn để Tab tới được, nên người nghe biết ô này tồn tại và đã kín.
6 | Tên đọc ra đủ sân, giờ và trạng thái, vì chữ "19:00" một mình không đủ.
7 | `aria-disabled` không tự chặn bấm, nên code phải tự chặn.
10 | Dấu ✕ là tín hiệu ngoài màu. Nó được giấu khỏi trình đọc vì tên đã nói rồi.
:::

:::parsons js
prompt: Xếp hàm bỏ dấu để so tên sân.
function fold(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd');
}
:::

## MONSPORT làm gì

:::monsport apps/web/src/features/venues/search.ts
Tìm sân theo tên, không phân biệt dấu:

```ts
export function normalizeName(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
}
```

Kết quả sắp theo `localeCompare(..., 'vi')`, tức theo thứ tự chữ cái tiếng Việt. Cả câu hỏi lẫn tên sân đi qua cùng một hàm.
:::

:::monsport packages/client/src/format.ts
Giờ luôn được định dạng theo múi giờ Việt Nam, bất kể máy khách đặt múi nào:

```ts
const time = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
```
:::

:::monsport apps/mobile/src/components/Sheet.tsx
Bảng trượt khai `role="dialog"` và `aria-modal="true"`. Nó đóng bằng Esc, giữ Tab quay vòng bên trong, và trả focus về phần tử đã mở nó:

```tsx
onClose();
openerRef.current?.focus();
```
:::

:::pitfall Xóa viền focus cho đẹp
`outline: none` không có gì thay thế làm người dùng bàn phím mất chỗ đứng. Dùng `:focus-visible` để vẽ viền rõ.
:::

:::pitfall Placeholder thay cho nhãn
Chữ mờ biến mất khi gõ và thường nhạt. Mỗi ô cần `label`. Bài HTML đúng nghĩa đã nói phần này.
:::

## Khi nào làm tới đâu

Chỉ có người Việt dùng thì chưa cần dịch sang tiếng khác. Nhưng vẫn để `Intl` định dạng số và giờ. Tiếp cận thì không nên hoãn: nút là `button`, ô có `label`, focus nhìn thấy gần như không tốn thêm công. Lưới phím mũi tên tốn công hơn, chỉ làm khi lưới thật sự lớn.

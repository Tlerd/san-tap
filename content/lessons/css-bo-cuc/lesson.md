# doan

## Tên sân dài đẩy giá ra ngoài màn hình

Thẻ sân có tên bên trái và giá bên phải. Trên máy bạn, mọi thứ đẹp. Một chủ sân đặt tên `SânCầuLôngTrungTâmThểDụcThểThaoQuậnBảy`, viết liền. Trên điện thoại rộng 360 px, trang kéo ngang được và giá biến mất.

```css title="card.css"
.card      { display: flex; gap: 8px; }
.card-name { flex: 1; }
.price     { white-space: nowrap; }
```

:::predict
q: Tên sân đã có `flex: 1`, nghĩa là nó được co giãn. Vì sao nó không co lại cho vừa?
- `flex: 1` chỉ cho phép hộp giãn, không cho hộp co
* Mặc định hộp flex không co nhỏ hơn từ dài nhất bên trong nó
- `white-space: nowrap` của giá lan sang tên sân
- `gap` cộng thêm vào bề rộng của hộp tên sân
why: `min-width` của một flex item mặc định là `auto`, ở đây là bề rộng nội dung nhỏ nhất. Từ viết liền không ngắt được, nên hộp không co dưới nó. Sửa bằng `min-width: 0` và cho chữ ngắt hoặc cắt.
:::

:::sim flex-grid
Đặt "Kiểu bố cục" là flex, kéo "Chiều rộng khung" xuống 160px và bật tắt "flex-wrap: wrap". Sau đó chọn grid và nút "auto-fit, 90px". Mô phỏng không có chữ dài, nên không tái hiện đúng lỗi trên.
:::

# hieu

## Cascade: ai thắng

Nhiều luật cùng đặt một thuộc tính cho một phần tử. **Cascade** là thuật toán chọn một. Nó xét theo thứ tự, tới khi phân thắng bại:

1. Nguồn và `!important`: luật `!important` thắng luật thường.
2. Thuộc tính `style` trên phần tử thắng luật thường trong stylesheet, dù có layer hay không.
3. Lớp `@layer`: với luật thường, lớp khai sau thắng, và luật **không** nằm lớp nào thắng mọi lớp. Với `!important` thì ngược lại.
4. **Specificity** của selector.
5. Cùng mọi thứ trên thì luật viết **sau** thắng.

## Specificity: ba cột, không cộng dồn

Đếm ba số: số id, số class (kể cả `[attr]` và pseudo-class), số tên thẻ (kể cả pseudo-element). So từ trái sang phải. Một id thắng mười một class, vì các cột không tràn sang nhau.

`*` tính 0. `:where(...)` tính 0. `:is()`, `:not()`, `:has()` lấy specificity của đối số **mạnh nhất**.

Luật CSS khó ghi đè thường do specificity cao. Giữ selector ngắn, chủ yếu dùng class.

## Box model

Mỗi phần tử là một hộp: **content**, **padding**, **border**, **margin**. Mặc định `width` chỉ tính content. Hộp `width: 100%` cộng padding 16 px mỗi bên sẽ rộng hơn cha 32 px. `box-sizing: border-box` cho `width` gồm cả padding và border.

## Flex: một trục

`display: flex` xếp con theo một **trục chính**. `justify-content` chia chỗ trống theo trục chính, `align-items` canh theo trục phụ.

Mỗi item có ba số trong `flex: grow shrink basis`. **basis** là kích thước xuất phát. **grow** chia chỗ thừa, **shrink** chia chỗ thiếu. `flex: 1` nghĩa là `1 1 0%`: các item chia đều từ số không. `flex: none` không giãn không co.

Cả hai việc đều bị chặn bởi `min-width: auto` như ở đầu bài. Cột trong grid cũng vậy: `1fr` không nhỏ hơn nội dung. Viết `minmax(0, 1fr)` khi muốn nó co thật.

## Grid: hai chiều, khai báo từ cha

Grid khai báo **track** (cột, hàng) ở cha, con rơi vào ô. `fr` chia phần còn lại sau khi trừ cột cố định và `gap`.

`repeat(auto-fit, minmax(min(100%, 240px), 1fr))` tạo nhiều cột nhất có thể, mỗi cột ít nhất 240 px. Hàm `min()` giữ cột không rộng hơn khung khi màn hình hẹp.

Dùng flex khi nội dung quyết định kích thước trên một hàng. Dùng grid khi bố cục quyết định trước và cần thẳng hàng cả hai chiều.

## Media query và container query

**Media query** hỏi cửa sổ trình duyệt. **Container query** hỏi hộp chứa. Một thẻ sân nằm ở cột hẹp trên màn hình rộng thì media query trả lời sai câu hỏi.

```css
.slot { container-type: inline-size; }
@container (max-width: 260px) {
  .card { flex-direction: column; }
}
```

Phần tử đặt `container-type` không tự hỏi được chính nó. Luật trong `@container` chỉ áp cho **con cháu**. Nó cũng không còn co theo nội dung theo chiều ngang.

## Biến CSS

**Custom property** `--brand: #101915;` được dùng bằng `var(--brand)`. Nó thừa kế theo cây DOM và đổi được lúc chạy, khác biến của Sass chỉ có lúc build. Đổi giao diện tối chỉ cần gán lại biến ở một phần tử gốc.

## Stacking context: vì sao z-index 9999 vẫn chìm

**Stacking context** là một nhóm được xếp lớp như một khối. `z-index` của con chỉ so với anh em **trong nhóm**. Cha nằm dưới thì con không trèo lên được.

Nhiều thứ tạo nhóm mới: `position` kèm `z-index`, `position: fixed` hay `sticky`, `opacity` nhỏ hơn 1, `transform`, `isolation: isolate`.

## Đổi CSS tốn bao nhiêu

:::scene browser-layers
Mở tab "Thử thay đổi". Chọn "Đổi chiều rộng", "Đổi màu", rồi "Đổi transform". Đọc số "Tầng phải làm lại" mỗi lần.
:::

Đổi kích thước buộc tính lại bố cục. Đổi màu thì thường chỉ vẽ lại. Bài "Trình duyệt vẽ trang" sẽ đi sâu phần này.

:::key
Hộp không co được vì **nội dung nhỏ nhất** của nó. Luật không thắng được thì xét lần lượt: important, layer, specificity, thứ tự.
:::

# lam-theo

## Thẻ sân chịu được mọi tên

:::walk css card.css
*, *::before, *::after { box-sizing: border-box; }
:root { --line: #e2dfd4; }

.board {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
}
.slot { container-type: inline-size; }
.card { display: flex; gap: 8px; border: 1px solid var(--line); }
.card-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.price { flex: none; }

@container (max-width: 260px) {
  .card { flex-direction: column; }
}
---
1 | Mọi hộp tính `width` gồm cả padding.
4-8 | Số cột tự đổi theo chỗ có. Không cần media query.
9 | Mỗi ô là một container, để thẻ hỏi bề rộng của ô.
11 | Hai dòng sửa lỗi đầu bài: cho hộp co, rồi cho chữ ngắt.
12 | Giá không bao giờ bị bóp.
14-16 | Ô hẹp thì xếp tên trên, giá dưới.
:::

:::parsons javascript
prompt: Xếp hàm so hai specificity, mỗi cái là ba số [id, class, thẻ]. Số dương nghĩa là `a` mạnh hơn.
function compare(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}
:::

## Trong MONSPORT

:::monsport apps/web/src/app/styles.css
Ba thói quen của bài có thật trong file này. Dòng đầu tiên là:

```css
* { box-sizing: border-box; }
```

Cột giữa dùng `minmax(0, 1fr)` để nội dung dài không nới cột:

```css
.feed { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; min-width: 0; }
```

Màu và kích thước chung là biến, khai ở `theme.css`. Bố cục đổi bằng media query theo cửa sổ, ví dụ `@media (max-width: 979px)`. File này không dùng `@container` hay `@layer`.
:::

:::pitfall Chữa tràn bằng overflow hidden ở body
Nó giấu thanh cuộn ngang chứ không sửa hộp bị tràn. Nội dung vẫn bị cắt. Hãy tìm hộp rộng quá bằng công cụ của trình duyệt.
:::

:::pitfall Leo thang !important
Một `!important` gọi ra cái thứ hai. Hạ specificity của luật cũ, hoặc xếp thư viện vào một `@layer` thấp.
:::

## Khi nào không cần

Một cột văn bản không cần flex hay grid: luồng block đã đúng. Trang chỉ có hai bố cục thì một media query là đủ, chưa cần container query.

# doan

## Nút đặt sân mà có người không bấm được

Bạn nhờ AI làm trang đặt sân. Trang nhìn đẹp, bạn bấm chuột thử và thấy chạy tốt. Nút "Đặt sân" là một khối màu xanh.

Một tuần sau, chị Hà nhắn: "Tôi không đặt được." Chị bị đau tay nên chỉ dùng bàn phím. Chị bấm `Tab` để đi qua các ô, và con trỏ nhảy qua nút xanh như thể nó không tồn tại.

:::predict
q: Nút được viết là `<div class="nut" onclick="datSan()">Đặt sân</div>`. Vì sao bàn phím không tới được nó?
- Vì JavaScript chỉ chạy khi người dùng bấm bằng chuột
* Vì trình duyệt chỉ thấy một khối trống nghĩa, không biết đó là nút
- Vì CSS màu xanh che mất viền chọn của bàn phím
- Vì server chưa bật hỗ trợ cho người dùng bàn phím
why: `div` không mang ý nghĩa nào. Trình duyệt không cho nó nhận tiêu điểm, không bấm nó khi gõ `Enter`, và trình đọc màn hình không gọi nó là nút. Đổi thành `<button>` là có đủ cả ba, không cần viết thêm dòng nào.
:::

Thứ bạn viết và thứ trình duyệt dựng ra không giống nhau. Hãy xem nó đi từ chữ tới hình.

:::scene browser-layers
Xem từng bước từ "Nhận HTML" tới "Dựng cây DOM". Rồi mở tab "Thử thay đổi", chọn "Đổi chữ" và xem tầng nào phải làm lại. Bài này dừng ở hai tầng đầu. Bài sau đi tiếp.
:::

# hieu

## HTML là gì

**HTML** là chữ bạn viết để mô tả nội dung trang. Nó không phải ngôn ngữ lập trình: không có vòng lặp, không có `if`. Nó chỉ nói "đây là tiêu đề", "đây là ô nhập", "đây là nút".

```html title="Một phần tử"
<a href="/courts">Danh sách sân</a>
```

- `<a ...>` là **thẻ mở**, `</a>` là **thẻ đóng**. `a` là viết tắt của anchor, tức liên kết.
- `href="/courts"` là một **thuộc tính**: tên, dấu `=`, giá trị trong dấu nháy.
- Cả cụm, từ thẻ mở tới thẻ đóng, là một **phần tử**.

Phần tử nằm lồng nhau, như sân nằm trong khu, khu nằm trong trung tâm. Trình duyệt biến cấu trúc lồng này thành cây, gọi là **DOM** (Document Object Model). Một số phần tử không có nội dung nên không có thẻ đóng, ví dụ `<input>` và `<meta>`.

Trình duyệt rất dễ tính: quên thẻ đóng thì nó tự đoán. Vì vậy trang sai vẫn hiện ra. "Hiện ra" không có nghĩa là đúng.

## Khung của một trang

```html title="khung.html"
<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Đặt sân cầu lông Quận 7</title>
    <meta name="description" content="Xem giờ trống và đặt sân.">
  </head>
  <body>
    <h1>Đặt sân</h1>
  </body>
</html>
```

Bạn có thể lưu đoạn này thành `khung.html`, bấm đúp để mở. Không cần server.

| Dòng | Nếu thiếu |
|---|---|
| `<!doctype html>` | Trình duyệt chuyển sang kiểu dựng cũ, bố cục có thể lệch |
| `lang="vi"` | Trình đọc màn hình có thể đọc tiếng Việt bằng giọng Anh |
| `charset="utf-8"` | Chữ có dấu có thể thành ký tự lạ |
| `viewport` | Điện thoại vẽ trang như màn hình rộng rồi thu nhỏ |
| `<title>` | Tab và kết quả tìm kiếm không có tên đúng |

`head` chứa thông tin **về** trang. `body` chứa thứ người dùng thấy. `description` là câu công cụ tìm kiếm **có thể** dùng làm đoạn trích. Phần này thường gọi là **SEO** (tối ưu cho tìm kiếm).

## Chọn thẻ theo ý nghĩa

**Semantic** (đúng nghĩa) là chọn thẻ theo việc nó làm, không theo vẻ ngoài. Muốn chữ to thì dùng CSS, đừng dùng `h1`.

| Ý bạn muốn nói | Thẻ |
|---|---|
| Phần đầu trang, logo, tên | `header` |
| Nhóm liên kết điều hướng | `nav` |
| Nội dung chính, chỉ một mỗi trang | `main` |
| Một mục có chủ đề riêng | `section` kèm tiêu đề |
| Phần cuối, liên hệ | `footer` |
| Danh sách | `ul`, `ol`, `li` |
| Đi tới trang khác | `a href` |
| Làm một việc | `button` |

**Tiêu đề** từ `h1` tới `h6` là mục lục của trang. Dùng một `h1`, rồi xuống từng cấp, đừng nhảy từ `h1` sang `h4`.

**Landmark** (vùng mốc) là các vùng như `header`, `nav`, `main`, `footer`. Người dùng trình đọc màn hình nhảy thẳng tới `main` bằng phím tắt. Trang toàn `div` thì họ phải nghe từ đầu tới cuối.

**Accessibility** (tiếp cận) là làm cho người khác nhau đều dùng được trang: không thấy, không dùng chuột, mắt kém. Thẻ đúng nghĩa cho bạn phần lớn miễn phí. **ARIA** là bộ thuộc tính bổ sung ý nghĩa cho phần tử. Khuyến nghị của W3C là: có thẻ HTML sẵn thì dùng thẻ đó, đừng tự vá `div` bằng ARIA.

## Form: cách trang gửi dữ liệu đi

```html
<form action="/bookings" method="post">
  <label for="phone">Số điện thoại</label>
  <input id="phone" name="phone" type="tel" required>
  <button>Đặt sân</button>
</form>
```

- `action` là địa chỉ nhận. `method` là `get` hoặc `post`. Bỏ trống thì là `get`.
- `label` là **nhãn**. `for` trỏ tới `id` của ô. Bấm vào chữ nhãn là con trỏ vào ô, và trình đọc màn hình đọc đúng tên ô.
- `name` là tên dữ liệu khi gửi. `id` dùng trong trang, `name` đi lên server.
- `button` nằm trong form mặc định là nút **gửi**. Nút không gửi phải ghi `type="button"`.

`placeholder` (chữ mờ trong ô) không thay được nhãn. Nó biến mất ngay khi bạn gõ.

Gửi form **không cần JavaScript**. Trình duyệt tự gom dữ liệu và gửi:

```text title="Request do trình duyệt tạo ra"
POST /bookings HTTP/1.1
Content-Type: application/x-www-form-urlencoded

court=2&date=2026-12-30&start=19%3A00&name=Nguy%E1%BB%85n+An
```

Đọc dòng cuối: các cặp `tên=giá trị` nối bằng `&`. Dấu cách thành `+`. Ký tự đặc biệt thành `%` và hai chữ số hex của từng byte UTF-8, ví dụ `:` thành `%3A`.

Ba luật hay làm người mới mất buổi tối:

1. Ô **không có `name`** không được gửi.
2. Ô tick **chưa tick** không được gửi. Server không thấy `consent=false`, nó chỉ không thấy `consent`.
3. Ô bị `disabled` không được gửi.

`get` đặt dữ liệu lên thanh địa chỉ. Hợp cho tìm kiếm, vì link chia sẻ được. Đặt sân và đăng nhập **thay đổi dữ liệu**, nên dùng `post`. Mật khẩu trên URL sẽ nằm lại trong lịch sử và log.

Sau một `post` thành công, server nên trả `303` kèm địa chỉ trang kết quả. Người dùng bấm tải lại thì không gửi form lần nữa.

## Kiểm dữ liệu ngay trong trình duyệt

Chỉ cần thuộc tính, trình duyệt chặn việc gửi và hiện thông báo:

| Thuộc tính | Nghĩa |
|---|---|
| `required` | không được để trống |
| `type="email"`, `type="date"` | đúng dạng, và điện thoại hiện bàn phím phù hợp |
| `pattern="0[0-9]{9}"` | cả giá trị phải khớp: số 0 và 9 chữ số |
| `min`, `max` | giới hạn số hoặc ngày |
| `minlength`, `maxlength` | giới hạn độ dài |

Đây là **tiện cho người dùng**, không phải bảo vệ. Ai cũng gửi được request mà không qua trang của bạn. Server phải kiểm lại mọi thứ.

:::key
Chọn thẻ theo việc nó làm. `button`, `a`, `label`, `form` cho bạn bàn phím, trình đọc màn hình và việc gửi dữ liệu mà không viết JavaScript.
:::

## Request đặt sân đang ở đâu

Đây là điểm xuất phát. Người dùng gõ vào ô, bấm nút, trình duyệt đóng gói thành request. Các bài HTTP và backend đã đi từ đó trở đi. Bài này lo phần trước đó: người dùng có gõ và bấm được không.

# lam-theo

## Form đặt sân đầy đủ

:::walk html booking.html
<main>
  <h1>Đặt sân</h1>
  <form action="/bookings" method="post">
    <label for="court">Sân</label>
    <select id="court" name="court" required>
      <option value="">Chọn sân</option>
      <option value="1">Sân 1</option>
    </select>
    <label for="date">Ngày chơi</label>
    <input id="date" name="date" type="date" required>
    <label for="phone">Số điện thoại</label>
    <input id="phone" name="phone" type="tel" autocomplete="tel-national" pattern="0[0-9]{9}" required>
    <label>
      <input type="checkbox" name="remind" value="yes">
      Nhắc tôi trước giờ chơi
    </label>
    <button>Đặt sân</button>
  </form>
</main>
---
1-2 | `main` là vùng chính. `h1` cho biết trang này để làm gì.
3 | Gửi bằng `post` tới `/bookings`.
4-8 | Option đầu có `value` rỗng, nên `required` bắt người dùng chọn thật.
9-10 | `type="date"` cho bộ chọn ngày. Giá trị gửi đi có dạng `2026-12-30`.
11-12 | `autocomplete` giúp trình duyệt điền sẵn. `pattern` chặn số thiếu chữ số.
13-16 | Cách nối thứ hai: ô nằm **trong** nhãn, không cần `for`.
17 | Nút gửi. Gõ `Enter` trong ô cũng gửi được.
:::

Phía server, Go đọc đúng các `name` đó:

```go title="handler.go"
func createBooking(w http.ResponseWriter, r *http.Request) {
	phone := r.PostFormValue("phone")
	if !validPhone(phone) { // kiểm lại, không tin trình duyệt
		http.Error(w, "Số điện thoại chưa đúng", http.StatusBadRequest)
		return
	}
	// ... lưu booking
	http.Redirect(w, r, "/bookings/done", http.StatusSeeOther)
}
```

:::parsons html
prompt: Xếp các dòng thành một form. Nhãn đứng trước ô của nó, nút nằm cuối.
<form action="/bookings" method="post">
	<label for="phone">Số điện thoại</label>
	<input id="phone" name="phone" type="tel" required>
	<button>Đặt sân</button>
</form>
:::

:::monsport apps/mobile/src/features/auth/LoginSheet.tsx
Màn đăng nhập của MONSPORT viết bằng React. Cú pháp trong code gần giống HTML, nhưng `for` được viết là `htmlFor`:

```tsx
<label htmlFor="login-phone" style={{ display: 'block', font: 'var(--font-label)', marginBottom: 'var(--space-xs)' }}>
  Số điện thoại
</label>
<input
  id="login-phone"
  type="tel"
  inputMode="tel"
  autoComplete="tel-national"
```

Nhãn nối đúng với ô, có `required`, và nút gửi là `button type="submit"` thật. Nút chuyển sang đăng ký ghi `type="button"`, nên bấm nó không gửi form.

Khác với ví dụ ở trên: form này không có `action`, các ô không có `name`. Code gọi `e.preventDefault()` rồi tự gửi JSON bằng JavaScript. Cả màn hình cũng do JavaScript dựng ra, nên chưa tải xong JavaScript thì chưa có form nào. Với một app phải đăng nhập, đó là lựa chọn chấp nhận được.
:::

:::pitfall Dùng `div` rồi vá lại
Muốn `div` giống nút, bạn phải thêm `role="button"`, `tabindex="0"`, xử lý `Enter` và `Space`. Quên một thứ là hỏng. `button` có sẵn tất cả.
:::

:::pitfall Liên kết và nút bị đổi vai
`a` để **đi tới** nơi khác: mở tab mới, sao chép link được. `button` để **làm** việc gì. `<a href="#" onclick>` làm người dùng mở tab mới ra trang trống.
:::

## Khi nào làm ít hơn

- Ứng dụng nhiều tương tác vẫn cần JavaScript. HTML đúng nghĩa là nền, không thay được nó.
- Trang nội bộ sau đăng nhập không cần lo SEO. Nó vẫn cần nhãn và nút đúng.
- Đừng thêm ARIA khi thẻ có sẵn đã nói đủ.

Kiểm nhanh trang của bạn: cất chuột, chỉ dùng `Tab`, `Shift+Tab`, `Enter`, `Space`. Bạn đặt được sân thì phần nền ổn.

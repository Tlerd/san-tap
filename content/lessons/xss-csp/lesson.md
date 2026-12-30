# doan

## Đánh giá một sao làm chủ sân mất phiên

Đây là một app đặt sân **giả định**. Khách viết đánh giá, trang quản trị của chủ sân hiển thị. Một trang cũ trong đó dựng HTML bằng chuỗi:

```js title="reviews_v1.js"
box.innerHTML = `<p class="review">${review.body}</p>`;
```

Một khách gửi đánh giá có chứa thẻ ảnh hỏng kèm thuộc tính `onerror`. Chủ sân mở trang lúc 9 giờ sáng. Đoạn code trong thuộc tính chạy, ngay trên trang quản trị, dưới phiên của chủ sân.

:::predict
q: Server dùng truy vấn có tham số, database lưu đúng từng ký tự khách gửi. Vì sao code lạ vẫn chạy?
- Vì truy vấn có tham số chưa lọc kỹ dấu ngoặc nhọn trước khi lưu
- Vì HTTPS không kiểm tra nội dung của đánh giá trên đường đi
* Vì lúc hiển thị, chuỗi được đưa vào chỗ trình duyệt đọc nó thành HTML
- Vì `onerror` chỉ bị chặn khi trang web bật cơ chế CORS
why: Tham số SQL bảo vệ **database**. Trình duyệt là một interpreter khác. Nó đọc chuỗi bạn đưa vào `innerHTML` thành thẻ và thuộc tính.
:::

:::sim xss-csp
Chọn "Thuộc tính sự kiện" và chỗ đặt "HTML thô (innerHTML)". Bật "CSP script-src 'self'", rồi "Mã hóa đầu ra". Sau đó thử "Phá dấu nháy" với "Trong thuộc tính".
:::

# hieu

## Ba đường vào của XSS

**XSS** (cross-site scripting) là dữ liệu của người khác chạy thành script trên trang của bạn. Script đó làm được mọi thứ người đang xem làm được.

| Loại | Dữ liệu đi đường nào |
|---|---|
| Stored (lưu sẵn) | lưu vào database, ai mở trang cũng dính |
| Reflected (phản chiếu) | nằm trong request, server in lại ngay trong trả lời |
| DOM-based | code JavaScript ở trình duyệt tự đưa dữ liệu vào chỗ nguy hiểm |

Với DOM-based, server có thể không hề thấy dữ liệu, ví dụ phần sau dấu `#` của URL. Người ta gọi nơi dữ liệu vào là **source** và nơi nó được thực thi là **sink**. Sink điển hình: `innerHTML`, `outerHTML`, `document.write`, `eval`, `setTimeout` nhận chuỗi.

## Mã hóa đầu ra theo ngữ cảnh

**Mã hóa đầu ra** là đổi ký tự đặc biệt thành dạng chỉ được đọc là chữ. Làm lúc **in ra**, vì cùng một chuỗi cần cách mã hóa khác nhau ở mỗi chỗ.

| Chỗ đặt | Cách làm |
|---|---|
| Chữ trong HTML | đổi `&`, `<`, `>`, `"`, `'` thành thực thể |
| Trong thuộc tính | mã hóa như trên, và luôn có dấu nháy bao quanh |
| Trong URL `href` | kiểm scheme trước, rồi mã hóa |
| Trong `<script>`, tên thuộc tính, handler sự kiện | đừng đặt dữ liệu vào đây |

Mã hóa HTML không cứu được `href`. URL `javascript:` không chứa dấu `<` nào, mà bấm vào là chạy code. Hãy chỉ cho phép `http:` và `https:`, bằng cách **phân tích** URL rồi xét scheme. So chuỗi bằng tay dễ sót chữ hoa và ký tự tab.

Cách nhẹ nhất là dùng sink an toàn: `textContent`, `createElement`, `setAttribute` với tên thuộc tính cố định.

## Framework giúp tới đâu

React tự mã hóa chuỗi trong `{...}`. Lỗ hổng quay lại ở **cửa thoát hiểm**: `dangerouslySetInnerHTML`, gọi thẳng `ref.current.innerHTML`, thư viện tự dựng HTML.

Khi bạn **muốn** khách dùng định dạng đậm, nghiêng, thì không mã hóa được. Lúc đó dùng **sanitizer** (bộ làm sạch HTML) được bảo trì, ví dụ DOMPurify. Nó giữ thẻ lành, bỏ phần nguy hiểm. Đừng sửa chuỗi sau khi đã làm sạch, và nhớ cập nhật thư viện. Tự viết sanitizer bằng regex là con đường dễ sót.

## CSP: lớp dự phòng

**CSP** (Content Security Policy) là header bảo trình duyệt nguồn nào được chạy. Nó không sửa lỗi XSS. Nó làm lỗi khó bị khai thác hơn.

`script-src 'self'` chỉ cho file script từ chính origin của trang. Script viết thẳng trong HTML và thuộc tính `onerror` bị chặn.

Trang cần script viết thẳng thì dùng **nonce**: một số ngẫu nhiên **mới cho mỗi response**, ghi cả ở header và ở thẻ script.

```text title="Một chính sách chặt"
Content-Security-Policy:
  script-src 'nonce-R4nd0m' 'strict-dynamic'; object-src 'none'; base-uri 'none'
```

Luật quan trọng khi đọc chính sách:

- Có nonce thì `'unsafe-inline'` bị bỏ qua cho script.
- `'strict-dynamic'` làm `'self'`, danh sách host và `'unsafe-inline'` mất tác dụng. Script đã tin được phép nạp thêm script bằng `createElement`.
- Script do trình phân tích HTML hay `document.write` chèn vào thì không được hưởng sự tin cậy đó.
- Nonce không áp cho thuộc tính sự kiện.

Nonce cố định thì vô dụng. Công cụ tự gắn nonce vào **mọi** thẻ script cũng vậy, vì thẻ bị chèn vào cũng được gắn.

Bật thử bằng `Content-Security-Policy-Report-Only`: trình duyệt báo vi phạm mà chưa chặn.

:::scene attack-paths {"mode": "xss", "sink": "innerHTML", "encode": false, "csp": true}
Thử bật và tắt mã hóa đầu ra cùng CSP cho cả `innerHTML` và `href`, rồi bấm Chạy xem script bị chặn ở lớp nào.
:::

## Trusted Types và HttpOnly

**Trusted Types** chặn XSS trong DOM từ gốc. Với `require-trusted-types-for 'script'`, gán chuỗi thường vào `innerHTML` sẽ ném lỗi. Chỉ giá trị đi qua **policy** bạn viết mới được nhận. Theo MDN, API này đạt mức Baseline mới từ tháng 2/2026, nên trình duyệt cũ chưa có.

Cookie `HttpOnly` làm script không **đọc** được cookie phiên. Script vẫn gửi được request dưới tên người dùng, vì trình duyệt tự kèm cookie. `HttpOnly` giảm thiệt hại, không chặn XSS.

:::key
Mã hóa theo đúng chỗ đặt, lúc in ra, là lớp chính. Sanitizer khi cần HTML. CSP, Trusted Types và HttpOnly là lớp dự phòng cho ngày bạn viết sót.
:::

# lam-theo

## In đánh giá trong Go

`html/template` của Go biết chỗ đang in là chữ, thuộc tính hay URL, và mã hóa tương ứng. Nonce thì sinh mới ở mỗi request.

:::walk go reviews.go
var page = template.Must(template.New("r").Parse(`
<p title="{{.Author}}">{{.Body}}</p>
<a href="{{.Website}}">Website</a>
<script nonce="{{.Nonce}}" src="/app.js"></script>`))

func (h *Handler) Reviews(w http.ResponseWriter, r *http.Request) {
	nonce := rand.Text()
	w.Header().Set("Content-Security-Policy",
		"script-src 'nonce-"+nonce+"' 'strict-dynamic'; object-src 'none'; base-uri 'none'")
	v := h.latestReview(r.Context())
	v.Nonce = nonce
	if err := page.Execute(w, v); err != nil {
		slog.Error("render", "err", err)
	}
}
---
1-4 | Template cố định trong code. `html/template` mã hóa từng chỗ theo ngữ cảnh. URL có scheme lạ bị thay bằng một giá trị vô hại.
7 | `crypto/rand`: số mới, không đoán được.
8-9 | Header phải đặt trước khi ghi body.
10-11 | Cùng một nonce cho header và thẻ script.
:::

Kiểm bằng test: cho `Body` chứa một thẻ lạ, rồi đòi trang trả về không có thẻ đó ở dạng thẻ. Chỉ thử trên code của bạn. Thử trên trang người khác cần giấy phép bằng văn bản.

:::parsons go
prompt: Xếp các bước gửi một trang có CSP dùng nonce.
nonce := rand.Text()
policy := "script-src 'nonce-" + nonce + "' 'strict-dynamic'"
w.Header().Set("Content-Security-Policy", policy)
w.WriteHeader(http.StatusOK)
err := page.Execute(w, data{Nonce: nonce})
:::

:::monsport apps/api/src/security-headers.ts
API của MONSPORT đặt CSP qua thư viện `helmet`. Ba dòng liên quan tới script:

```ts
'object-src': ["'none'"],
'script-src': ["'self'"],
'script-src-attr': ["'none'"],
```

Chỉ script từ chính origin được chạy, thuộc tính sự kiện kiểu `onerror` bị chặn. Cookie phiên có `httpOnly: true` trong `session.ts`. Tìm trong mã `apps/web` và `apps/mobile` không thấy `dangerouslySetInnerHTML`.
:::

:::pitfall Lọc đầu vào thay cho mã hóa đầu ra
Xóa chữ `<script>` lúc lưu vẫn để lọt thuộc tính sự kiện. Nó còn làm hỏng dữ liệu thật. Lưu nguyên, mã hóa lúc in.
:::

:::pitfall Thêm `'unsafe-inline'` cho hết lỗi
Trang hỏng sau khi bật CSP, và cách "sửa" nhanh là cho mọi script viết thẳng. Lúc đó CSP không còn chặn XSS. Dùng nonce hoặc chuyển script ra file.
:::

## Khi nào không cần làm thêm

App React chỉ in chuỗi trong `{...}` thì đã được mã hóa: đừng mã hóa lần hai, người dùng sẽ thấy `&amp;`. API chỉ trả JSON cần `Content-Type` đúng hơn là một CSP phức tạp. Sanitizer chỉ cần khi bạn thật sự cho phép HTML.

# doan

## Console đỏ báo lỗi CORS, mà đơn vẫn bị hủy

Đây là một app đặt sân **giả định**. API ở `https://api.santap.vn`, phiên nằm trong cookie đặt `SameSite=None`. Bạn test một trang lạ `https://trang-la.example`.

Trang đó gửi một `POST` dạng form tới `/bookings/41/cancel`, kèm cookie. Console in lỗi CORS, script không đọc được trả lời. Bạn yên tâm. Sáng hôm sau, booking 41 đã bị hủy.

:::predict
q: Trình duyệt báo lỗi CORS. Vì sao booking vẫn bị hủy?
- Vì lỗi CORS chỉ xảy ra ở lần gửi đầu, lần gửi lại thì qua
- Vì server bỏ qua cookie nên xử lý như một request ẩn danh
* Vì request đã tới server, CORS chỉ ngăn script đọc trả lời
- Vì trang lạ giả được header `Origin` thành origin của bạn
why: Loại request này được gửi **thẳng**, không hỏi trước. Server xử lý xong rồi trình duyệt mới quyết định có cho script đọc không. Đến lúc đó thì việc đã làm.
:::

:::sim cors-check
Chọn origin `https://trang-la.example`, header "Content-Type: form", cookie "None; Secure". Xem ô "Request tới server" và "Cookie". Đổi cookie sang "Lax" rồi đổi header sang "Content-Type: application/json" và so lại.
:::

# hieu

## Origin và site

**Origin** là bộ ba scheme, host, port. `https://santap.vn` và `https://api.santap.vn` là **hai origin**.

**Site** rộng hơn: scheme cộng **tên miền đăng ký**, tức phần bạn mua, như `santap.vn`. Port và subdomain không tính. Vậy hai địa chỉ trên là cùng site, khác origin.

Trình duyệt dùng hai khái niệm cho hai việc:

- **Same-origin policy** và **CORS** xét origin: script có được **đọc** trả lời không.
- Cờ cookie **SameSite** xét site: cookie có được **gửi kèm** không.

## Request đơn giản và preflight

Một số request được gửi thẳng: method `GET`, `HEAD`, `POST`, và header nằm trong danh sách an toàn. Với `Content-Type`, chỉ ba giá trị được coi là an toàn:

- `application/x-www-form-urlencoded`
- `multipart/form-data`
- `text/plain`

HTML form đã gửi được ba dạng đó từ trước khi có CORS. Ngoài ra, ví dụ `DELETE`, `application/json` hay `Authorization`, trình duyệt gửi trước một request `OPTIONS` gọi là **preflight**. Preflight không kèm cookie. Server không đồng ý thì request thật không đi.

Muốn đồng ý, preflight phải trả status 2xx cùng các header:

| Header trả lời | Ý nghĩa |
|---|---|
| `Access-Control-Allow-Origin` | origin được phép |
| `Access-Control-Allow-Methods` | method được phép |
| `Access-Control-Allow-Headers` | header được phép |
| `Access-Control-Allow-Credentials` | cho kèm cookie |
| `Access-Control-Max-Age` | nhớ kết quả bao lâu, mặc định 5 giây |

Khi `fetch` đặt `credentials: 'include'`, dấu `*` không còn hiệu lực. Server phải ghi đúng origin, và thêm `Allow-Credentials: true`.

## Cấu hình CORS an toàn

- So `Origin` **nguyên chuỗi** với danh sách cho phép. So đuôi `santap.vn` sẽ nhận cả `evilsantap.vn`.
- Đừng chép ngược mọi `Origin` nhận được vào header trả lời.
- Đừng cho phép origin `null`.
- Trả lời phụ thuộc `Origin` thì thêm `Vary: Origin`, để cache không đưa header của người này cho người khác.

**CORS không phải kiểm soát truy cập.** Nó là luật trình duyệt tự giữ. `curl`, script chạy trên server hay app điện thoại không quan tâm. Quyền vẫn phải kiểm ở server.

## CSRF và SameSite

**CSRF** là trang khác khiến trình duyệt của bạn gửi request có cookie của bạn. Bài Đăng nhập đã giới thiệu. Giờ ta xem từng lớp hở chỗ nào.

| `SameSite` | Cookie đi theo request từ site khác? |
|---|---|
| `Strict` | không |
| `Lax` | chỉ khi điều hướng cả trang bằng method an toàn, ví dụ bấm link |
| `None` kèm `Secure` | có |

Hai chỗ hở của `Lax`: route `GET` mà đổi dữ liệu, và **subdomain cùng site**. Nếu `blog.santap.vn` bị chiếm, request từ đó vẫn là cùng site. Trình duyệt còn có thể chặn cookie bên thứ ba theo cách riêng. Coi `SameSite` là lớp thêm.

## Hai lớp chính chống CSRF

**Lớp 1: kiểm nguồn gốc request.** Trình duyệt tự gắn header `Sec-Fetch-Site`, script không sửa được. Với method đổi dữ liệu, chỉ nhận `same-origin` hoặc `none` (người dùng tự gõ địa chỉ). Trình duyệt cũ không gửi nó thì so `Origin` với host của mình. Go 1.25 trở lên có sẵn `http.NewCrossOriginProtection()`. Nó luôn cho qua `GET`, `HEAD`, `OPTIONS`, nên các method này **không được** đổi dữ liệu. Nó cũng cho qua request không có cả hai header, vì đó thường là công cụ, không phải trình duyệt.

**Lớp 2: token CSRF.** Server phát một giá trị trang lạ không đọc được. Request ghi phải gửi lại nó trong header hay field ẩn. Với server không lưu phiên, dùng **signed double-submit**: token là số ngẫu nhiên kèm `HMAC` của (mã phiên, số đó). `HMAC` là chữ ký bằng khóa bí mật. Token của phiên này không dùng được cho phiên khác.

Lỗi XSS thì vô hiệu cả hai lớp, vì script chạy ngay trong origin của bạn.

:::scene attack-paths {"mode": "csrf", "reqKind": "form-post", "samesite": "none", "csrfGuard": false}
Bấm Chạy để xem form POST kèm `SameSite=None` hủy đơn dù console đỏ CORS, rồi bật `SameSite=Lax`, JSON preflight hoặc kiểm `Sec-Fetch-Site`.
:::

## Ba header nên có

- **`frame-ancestors`** trong CSP: ai được nhúng trang của bạn vào khung. Nó chặn **clickjacking**, trò che khung lên nút giả để bạn bấm nhầm.
- **`X-Content-Type-Options: nosniff`**: trình duyệt không tự đoán kiểu file khác với `Content-Type`.
- **`Referrer-Policy: strict-origin-when-cross-origin`**: sang origin khác chỉ gửi origin, không gửi đường dẫn và query.

:::key
CORS nới lỏng việc **đọc** giữa các origin. Nó không chặn việc gửi và không thay phân quyền. Request ghi phải qua kiểm nguồn gốc hoặc token.
:::

# lam-theo

## Ghép hai lớp trong Go

:::walk go server.go
var allowed = map[string]bool{"https://santap.vn": true}

func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Origin")
		if o := r.Header.Get("Origin"); allowed[o] {
			w.Header().Set("Access-Control-Allow-Origin", o)
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			if r.Method == "OPTIONS" && r.Header.Get("Access-Control-Request-Method") != "" {
				w.Header().Set("Access-Control-Allow-Methods", "GET, POST, DELETE")
				w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token")
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

func handler(mux http.Handler) (http.Handler, error) {
	p := http.NewCrossOriginProtection()
	if err := p.AddTrustedOrigin("https://santap.vn"); err != nil {
		return nil, err
	}
	return cors(p.Handler(mux)), nil
}
---
1 | Danh sách origin, so nguyên chuỗi.
5 | Báo cache rằng trả lời đổi theo `Origin`.
6-8 | Chỉ origin trong danh sách mới nhận header CORS.
9-14 | Preflight được trả lời ngay, không chạy handler thật.
20-24 | Chống CSRF cho request ghi. Origin của web app được khai là tin cậy, vì nó khác origin với API.
25 | CORS bọc ngoài, để preflight không đi qua phần còn lại.
:::

Test bằng `httptest`: gửi `Sec-Fetch-Site: cross-site` kèm một origin lạ và đòi `403`. Chỉ thử trên server của bạn.

:::parsons go
prompt: Xếp các bước kiểm một token CSRF dạng `nonce.chữ-ký`.
nonce, sig, ok := strings.Cut(r.Header.Get("X-CSRF-Token"), ".")
if !ok { return false }
mac := hmac.New(sha256.New, key)
mac.Write([]byte(sessionID + "!" + nonce))
want := hex.EncodeToString(mac.Sum(nil))
return hmac.Equal([]byte(sig), []byte(want))
:::

:::monsport apps/api/src/modules/oauth/oauth.controller.ts
Các bước đồng ý kết nối OAuth kiểm thêm `Origin`:

```ts
const origin = req.headers.origin;
if (origin !== undefined && origin !== publicOrigin()) throw new ForbiddenException('Bạn không có quyền làm việc này');
```

Cookie phiên đặt `sameSite: 'lax'` trong `session.ts`. CSP trong `security-headers.ts` có `frame-ancestors 'self'`, và đặt `Referrer-Policy` là `strict-origin-when-cross-origin`. Trong `apps/api/src` không thấy chỗ nào bật CORS.
:::

:::pitfall Bật CORS cho mọi origin để hết lỗi
Chép ngược `Origin` kèm `Allow-Credentials` cho phép **mọi** trang đọc dữ liệu của người đang đăng nhập.
:::

:::pitfall Đổi dữ liệu bằng GET
Ảnh, link và công cụ quét link đều tự gửi `GET`. Cả `SameSite=Lax` lẫn bộ lọc nguồn gốc đều để `GET` qua.
:::

## Khi nào không cần

Web và API cùng origin, ví dụ sau một reverse proxy, thì đừng bật CORS. API chỉ nhận token trong header `Authorization` do code tự gắn, không dùng cookie, thì không có CSRF. Lúc đó rủi ro chuyển sang việc giữ token.

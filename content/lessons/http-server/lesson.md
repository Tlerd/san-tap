# doan

## Một tin nhắn làm mất một sân

Bạn viết server đầu tiên cho app đặt sân. Đường dẫn `/book?court=3&hour=19` đặt sân số 3 lúc 19:00. Bạn thử trên trình duyệt, nó chạy.

Tối đó, một khách dán đường dẫn ấy vào nhóm chat để hỏi bạn bè. Ứng dụng chat tự mở đường dẫn để vẽ ảnh xem trước. Sân 3 lúc 19:00 bị đặt, dù không ai bấm gì.

Sáng hôm sau còn một lỗi nữa. Khách đặt giờ đã kín, app vẫn hiện "Đặt thành công". Server trả chữ "Sân đã có người" kèm status `200`.

```go title="server_v1.go"
http.HandleFunc("/book", func(w http.ResponseWriter, r *http.Request) {
	court := r.URL.Query().Get("court")
	if err := book(court, r.URL.Query().Get("hour")); err != nil {
		fmt.Fprintln(w, "Sân đã có người")
		return
	}
	fmt.Fprintln(w, "OK")
})
```

:::predict
q: Đoạn code trên sai ở đâu khiến ảnh xem trước cũng đặt được sân?
- Server không kiểm tra người dùng dùng trình duyệt nào
* Route nhận mọi method, nên một lần GET để đọc cũng thực hiện việc ghi
- Query string không được mã hóa nên bị đọc nhầm
- Thiếu `defer` để đóng request
why: Theo quy ước HTTP, `GET` là method **an toàn**: chỉ đọc, không đổi dữ liệu. Công cụ xem trước, bot tìm kiếm và trình duyệt tin quy ước đó và tự gọi GET. Việc ghi phải dùng `POST`.
:::

Trước khi sửa, hãy nhìn một request đi và về tốn những gì.

:::sim tcp-http-timeline
Giữ 6 request. Bấm "Tới cuối" để xem tổng thời gian. Tắt Keep-alive rồi so. Sau đó bật HTTP/2.
:::

# hieu

## Request và response

**HTTP** là cách hai chương trình nói chuyện bằng văn bản có cấu trúc. Client gửi **request**, server trả đúng một **response**.

Một request có bốn phần:

- **Method**: việc muốn làm, ví dụ `GET` hay `POST`.
- **Path**: đối tượng muốn làm, ví dụ `/bookings/41`.
- **Header**: thông tin kèm theo, ví dụ `Content-Type` nói body thuộc dạng nào.
- **Body**: dữ liệu gửi lên. `GET` thường không có.

Response có **status code**, header và body. Status code là con số client đọc **trước** body. Client tin con số, không đọc câu chữ. Đó là lý do app hiện "thành công" khi nhận `200`.

## Method nói lên lời hứa

| Method | Dùng để | Gọi lại nhiều lần |
|---|---|---|
| `GET` | đọc | không đổi gì |
| `POST` | tạo mới, làm một việc | có thể tạo thêm lần nữa |
| `PUT` | thay toàn bộ một đối tượng | kết quả như gọi một lần |
| `PATCH` | sửa một phần | tùy cách viết |
| `DELETE` | xóa | kết quả như gọi một lần |

Tính chất "gọi nhiều lần giống gọi một lần" gọi là **idempotent**. `POST` không có tính chất đó, nên gửi lại một POST là việc phải cẩn thận.

## Status code: chọn theo câu hỏi "client nên làm gì"

| Code | Nghĩa | Client nên |
|---|---|---|
| `200` | đọc hoặc làm xong | dùng kết quả |
| `201` | đã tạo mới | lấy địa chỉ ở header `Location` |
| `400` | request viết sai | sửa rồi mới gửi lại |
| `401` | chưa biết bạn là ai | đăng nhập |
| `403` | biết bạn, nhưng không cho | dừng |
| `404` | không có thứ đó | dừng |
| `405` | path có, method sai | đổi method |
| `409` | đụng với dữ liệu hiện tại | chọn giờ khác |
| `500` | server hỏng | báo lỗi, không đổ cho người dùng |

Nhóm `4xx` là lỗi phía client, nhóm `5xx` là lỗi phía server. Trả nhầm nhóm làm cảnh báo của bạn kêu sai người.

## Handler và ServeMux

Trong Go, **handler** là bất cứ thứ gì có phương thức `ServeHTTP(w, r)`. Bạn đã học interface, nên đây chỉ là một interface một phương thức. Hàm thường được bọc thành handler bằng `http.HandlerFunc`.

**ServeMux** là bảng phân việc: nhìn method và path, chọn handler. Từ Go 1.22, mẫu có thể ghi cả method và tham số:

```go title="routes.go"
mux := http.NewServeMux()
mux.HandleFunc("POST /bookings", createBooking)
mux.HandleFunc("GET /bookings/{id}", showBooking) // id lấy bằng r.PathValue("id")
```

Nếu có người gọi `DELETE /bookings`, path khớp nhưng method không khớp. ServeMux tự trả `405`. Mẫu `GET` cũng nhận `HEAD`. Bạn không phải viết `if r.Method != ...` nữa.

Server chạy mỗi request trong một goroutine riêng. Vậy mọi biến dùng chung, ví dụ một map lưu booking, phải có mutex. Bài goroutine đã dạy bạn vì sao.

:::scene mvc-request {"mode":"http"}
Chọn từng tình huống rồi bấm Chạy: xem request dừng ở trạm nào, mã gì.
:::

## Đọc JSON và viết JSON

**JSON** là dạng văn bản để gửi dữ liệu có cấu trúc. Đọc body bằng `json.NewDecoder(r.Body)`. Hai việc nên làm thêm:

- `DisallowUnknownFields()`: client gõ nhầm `"huor"` thì nhận lỗi ngay, thay vì giờ bằng 0.
- `http.MaxBytesReader`: chặn body quá lớn làm đầy RAM.

Khi viết response, thứ tự là bắt buộc: đặt header, gọi `WriteHeader(status)`, rồi mới ghi body. Ghi body trước thì Go tự gửi `200`, và status bạn đặt sau đó bị bỏ qua.

## Middleware: việc chung cho mọi route

Ghi log, chặn panic, kiểm tra đăng nhập: route nào cũng cần. **Middleware** là một hàm nhận handler và trả về handler mới bọc quanh nó:

```go
type Middleware func(http.Handler) http.Handler
```

Hãy nghĩ tới các lớp cửa vào sân: bảo vệ, rồi quầy lễ tân, rồi sân. Khách đi vào qua từng lớp và đi ra theo thứ tự ngược. Khác ở chỗ, lớp middleware có thể không cho đi tiếp mà trả lời luôn.

:::key
Status code là câu trả lời cho máy, body là lời giải thích cho người. Việc ghi dùng `POST`, và lỗi thì status phải là `4xx` hoặc `5xx`.
:::

# lam-theo

## Viết lại route đặt sân

:::walk go booking_http.go
func createBooking(store *Store) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Court int `json:"court"`
			Hour  int `json:"hour"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16))
		dec.DisallowUnknownFields()
		if err := dec.Decode(&in); err != nil {
			writeError(w, http.StatusBadRequest, "JSON không đọc được")
			return
		}
		if in.Court < 1 || in.Hour < 6 || in.Hour > 21 {
			writeError(w, http.StatusBadRequest, "Sân hoặc giờ không hợp lệ")
			return
		}
		b, err := store.Add(in.Court, in.Hour)
		if errors.Is(err, ErrTaken) {
			writeError(w, http.StatusConflict, "Giờ này đã có người đặt")
			return
		}
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Lỗi server")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Location", fmt.Sprintf("/bookings/%d", b.ID))
		w.WriteHeader(http.StatusCreated)
		json.NewEncoder(w).Encode(b)
	}
}
---
1-2 | Hàm ngoài nhận `store` và trả về handler. Cách này đưa phụ thuộc vào mà không cần biến toàn cục.
3-6 | Struct riêng cho dữ liệu đầu vào. Client chỉ gửi được đúng hai field này, không tự đặt được ID hay giá.
7-12 | Đọc tối đa 64 KB, từ chối field lạ. Sai thì trả `400` và **return** ngay.
13-16 | JSON đúng chưa chắc dữ liệu đúng. Sân và giờ được kiểm tra riêng.
17-21 | Lỗi "đã có người" là `409`, không phải `400`: request viết đúng, chỉ đụng dữ liệu hiện tại.
22-25 | Lỗi lạ trả `500` với câu chung. Chi tiết ghi vào log, không gửi cho client.
26-29 | Đúng thứ tự: header, status `201`, rồi body.
:::

`writeError` chỉ đặt header, gọi `WriteHeader` và ghi `{"error": "..."}`. Mọi lỗi cùng một hình dạng thì client viết một chỗ xử lý.

## Test mà không mở cổng

Gói `httptest` cho bạn một request giả và một nơi ghi response:

```go title="booking_http_test.go"
req := httptest.NewRequest("POST", "/bookings", strings.NewReader(`{"court":3,"hour":19}`))
rec := httptest.NewRecorder()
mux.ServeHTTP(rec, req)
if rec.Code != http.StatusCreated {
	t.Errorf("muốn 201, nhận %d: %s", rec.Code, rec.Body)
}
```

Test gọi thẳng `ServeHTTP`, nên chạy rất nhanh và đi qua cả route thật.

:::parsons go
prompt: Xếp các bước của một handler tạo booking.
dec := json.NewDecoder(r.Body)
if err := dec.Decode(&in); err != nil { trả 400 }
if in không hợp lệ { trả 400 }
b, err := store.Add(in.Court, in.Hour)
if errors.Is(err, ErrTaken) { trả 409 }
w.WriteHeader(http.StatusCreated)
json.NewEncoder(w).Encode(b)
:::

:::monsport apps/api/src/modules/bookings/bookings.controller.ts
MONSPORT viết bằng NestJS (TypeScript), nhưng làm đúng các việc trên. `@Controller('bookings')` cùng `@Post()` tương đương mẫu `POST /bookings`.

```ts
@Post()
@Roles('USER')
create(@Req() req: AuthedRequest, @Body() body: unknown): Promise<BookingView> {
  const input = CreateBookingRequest.safeParse(body);
  if (!input.success) throw new BadRequestException('Dữ liệu đặt sân không hợp lệ');
  return this.bookings.request(req.user.id, input.data);
}
```

`body` khai báo là `unknown`: chưa kiểm tra thì chưa được dùng. `@Post` của NestJS mặc định trả `201`. `@Roles('USER')` và guard đứng trước handler, giống middleware.
:::

:::pitfall Quên return sau khi trả lỗi
`writeError` không dừng hàm. Thiếu `return` thì code chạy tiếp, vẫn đặt sân, và ghi thêm một JSON nữa vào cùng response. Go chỉ ghi log "superfluous WriteHeader".
:::

:::pitfall Server không có thời hạn
`http.ListenAndServe` không đặt thời gian chờ nào. Một client gửi header rất chậm có thể giữ kết nối mãi. Khi chạy thật, hãy tạo `http.Server` và đặt ít nhất `ReadHeaderTimeout`.
:::

## Khi nào không cần thêm gì

Route ít thì `ServeMux` chuẩn là đủ, chưa cần framework. Đừng viết middleware cho việc chỉ một route dùng: gọi hàm thường trong handler dễ đọc hơn.

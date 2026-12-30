# doan

## 160 đơn "thành công" mà không có sân

Một app bán vé giải phong trào gọi API đặt sân của bạn. Ví dụ mỗi ngày họ gửi 2.000 đơn, và khoảng 8% trúng giờ đã có người. Server của bạn trả lời thế này:

```http title="Response khi sân đã có người"
HTTP/1.1 200 OK
Content-Type: application/json

{"success": false, "message": "Sân đã có người"}
```

Code của đối tác rất ngắn: `if (res.ok) luuDonThanhCong()`. Thuộc tính `ok` của `fetch` đúng với mọi status 200 tới 299. Mỗi ngày khoảng 160 đơn bị từ chối được lưu là "đã đặt". Dashboard của bạn báo gần như 100% request thành công, nên không có cảnh báo nào.

:::predict
q: Ai phát hiện ra lỗi này đầu tiên, và vì sao?
- Dashboard của bạn, vì tỉ lệ lỗi tăng rõ
* Khách của đối tác, khi tới sân và thấy người khác đang chơi
- Load balancer, vì nó đọc field success trong body
- Thư viện fetch, vì nó ném exception khi success là false
why: Load balancer, dashboard, thư viện HTTP và logic retry chỉ đọc **status line**. Không thành phần nào mở body để hiểu `success`. Với chúng, đây là request thành công.
:::

Một request đi qua mạng tốn thời gian như nhau dù kết quả là gì. Thử đo nó.

:::sim tcp-http-timeline {}
Đặt RTT 100 ms, bật 6 request, rồi bật và tắt keep-alive. Một response lỗi tốn đúng ngần ấy vòng đi về. Vậy nó phải nói rõ kết quả ngay từ dòng đầu.
:::

# hieu

## Resource và method: nói bằng danh từ và động từ có sẵn

**Resource** là một thứ có địa chỉ riêng: một sân, một đơn đặt. URL gọi tên thứ đó, method nói bạn làm gì với nó.

| Việc | Request | Safe | Idempotent |
|---|---|---|---|
| Xem đơn | `GET /bookings/42` | có | có |
| Tạo đơn | `POST /bookings` | không | không |
| Thay toàn bộ giá sân | `PUT /courts/3/price` | không | có |
| Xóa đăng ký push | `DELETE /subscriptions/9` | không | có |
| Sửa một phần | `PATCH /bookings/42` | không | không bảo đảm |

**Safe** nghĩa là request chỉ đọc. **Idempotent** nghĩa là gửi hai lần cho cùng tác dụng như gửi một lần. Response lần hai có thể khác, ví dụ `DELETE` lần hai trả 404.

Hai chữ này là lời hứa với người khác. Proxy, crawler và thư viện được phép tự gửi lại request idempotent. Nếu `GET /bookings/42/cancel` hủy đơn, một công cụ xem trước đường link sẽ hủy đơn giúp bạn.

Hành động không giống sửa dữ liệu thì tạo resource con: `POST /bookings/42/cancel`. Đừng cố ép mọi nghiệp vụ vào bốn động từ.

## Status code: client phải làm gì tiếp theo?

Đừng học thuộc bảng mã. Với mỗi kết cục, hãy hỏi: **người gọi cần làm gì bây giờ?**

| Mã | Nghĩa | Client nên làm |
|---|---|---|
| 201 | Đã tạo, kèm `Location` | Đi tiếp |
| 400 | Không đọc được, sai hình dạng | Sửa code, đừng gửi lại |
| 401 | Chưa biết bạn là ai | Đăng nhập |
| 403 | Biết bạn là ai, nhưng cấm | Dừng |
| 404 | URL trỏ tới thứ không có | Kiểm tra địa chỉ |
| 409 | Đụng trạng thái hiện tại | Đọc lại rồi chọn giờ khác |
| 422 | Đúng hình dạng, sai luật | Sửa dữ liệu nhập |
| 429 | Gọi quá nhiều | Chờ theo `Retry-After` |
| 500 | Lỗi chưa lường trước ở server | Báo lỗi |
| 503 | Tạm thời không phục vụ được | Thử lại sau |

Ba mã hay bị lẫn là 400, 422 và 409. `{"courtId": "ba"}` sai kiểu, đó là 400. Giờ kết thúc trước giờ bắt đầu là 422. Sân 3 lúc 19:00 đã có người là 409: dữ liệu không sai, chỉ thế giới đã đổi.

Ranh giới 400 và 422 là quy ước, mỗi đội chọn hơi khác. Điều quan trọng là chọn một lần, viết ra, và mọi endpoint theo cùng bảng. `Retry-After` là header nói chờ bao lâu, tính bằng giây hoặc ghi một thời điểm. Nó đi cùng 429 và 503.

:::scene api-contract {"mode": "rest", "case": "taken"}
Đổi tình huống và đi từng bước, xem mỗi mã bảo app làm gì tiếp.
:::

## Mã lỗi cho máy, câu chữ cho người

Status chỉ cho nhóm lỗi. Hai lỗi cùng là 409 có thể cần xử lý khác nhau: giờ đã có người, hay đơn đã hủy rồi. Nếu body chỉ có một câu tiếng người, client buộc phải so chuỗi. Ngày bạn sửa một dấu chấm, code của họ hỏng mà dashboard của bạn không nhúc nhích.

**Problem Details** (RFC 9457) là hình dạng chuẩn cho body lỗi:

```json title="application/problem+json"
{
  "type": "https://san.example/problems/slot-taken",
  "title": "Khung giờ này vừa có người đặt",
  "status": 409,
  "code": "SLOT_TAKEN",
  "detail": "Sân 3, 19:00 tới 20:00"
}
```

`type`, `title`, `status`, `detail`, `instance` là các field chuẩn. `code` là field mở rộng do bạn thêm. Hãy chia rõ hai loại:

- **Hợp đồng**, không được đổi tùy tiện: `type`, `code`, `status`, tên các field.
- **Chữ tự do**, sửa lúc nào cũng được: `title` khi dịch, `detail`.

## Một chỗ dịch lỗi duy nhất

Tầng nghiệp vụ trả lỗi của nghiệp vụ, ví dụ `ErrSlotTaken`. Nó không biết HTTP là gì. Một hàm ở rìa ngoài đổi lỗi đó thành status và body. Nhờ vậy bảng mã chỉ nằm ở một nơi.

Lỗi lạ thì sao? Ghi đầy đủ vào log, rồi trả 500 với câu chung chung. Chuỗi như `pq: duplicate key violates "booking_pkey"` cho người lạ biết tên bảng của bạn.

## Kiểm tra payload ở cửa vào

Body tới từ mạng là dữ liệu không đáng tin. Kiểm tra theo ba lớp, theo đúng thứ tự:

1. **Đọc được không**: đúng JSON, đúng kiểu, không quá lớn, không có field lạ.
2. **Đủ và hợp lý không**: field bắt buộc, khoảng giá trị, giờ kết thúc sau giờ bắt đầu.
3. **Đúng với dữ liệu không**: sân có tồn tại, giờ còn trống. Lớp này cần database.

Trong Go, `json.Unmarshal` bỏ qua field lạ và để field thiếu bằng zero value. Client gõ `coutrId` thì bạn nhận `courtId = 0` mà không biết. `Decoder.DisallowUnknownFields` bắt được field lạ. Field con trỏ (`*int`) phân biệt "không gửi" với "gửi số 0". `http.MaxBytesReader` chặn body khổng lồ.

Nên trả **mọi** field sai trong một lần. Trả từng lỗi một thì người dùng phải bấm gửi năm lần.

:::key
Status code là phần duy nhất mà mọi thành phần trên đường đi đều đọc. Nó phải nói thật. `code` cho chương trình rẽ nhánh, `title` và `detail` cho người đọc.
:::

# lam-theo

## Đổi lỗi nghiệp vụ thành response

:::walk go problem.go
var problems = []struct {
	err    error
	status int
	code   string
	title  string
}{
	{ErrSlotTaken, 409, "SLOT_TAKEN", "Khung giờ đã có người đặt"},
	{ErrNotOwner, 403, "NOT_OWNER", "Bạn không quản lý sân này"},
}

func writeError(w http.ResponseWriter, err error) {
	status, code, title := 500, "INTERNAL", "Lỗi hệ thống"
	for _, p := range problems {
		if errors.Is(err, p.err) {
			status, code, title = p.status, p.code, p.title
			break
		}
	}
	if status == 500 {
		slog.Error("request failed", "err", err)
	}
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]any{
		"type": "about:blank", "title": title,
		"status": status, "code": code,
	})
}
---
1-9 | Bảng mã nằm ở một chỗ. Thêm một lỗi mới là thêm một dòng, không sửa handler nào.
12 | Mặc định là 500. Lỗi nào quên khai báo sẽ rơi vào đây, không rơi vào 200.
13-18 | `errors.Is` vẫn nhận ra lỗi đã được bọc bằng `%w`. So sánh bằng `==` thì không.
19-21 | Nguyên nhân thật chỉ vào log. Body không chứa `err.Error()`.
22-23 | Đặt header **trước** `WriteHeader`. Sau lệnh đó, header không đổi được nữa.
24-27 | `about:blank` nghĩa là chưa có trang mô tả riêng. Client rẽ nhánh theo `code`.
:::

:::parsons go
prompt: Xếp các bước của handler POST /bookings theo đúng thứ tự.
giới hạn kích thước body
giải mã JSON, không nhận field lạ
kiểm tra field bắt buộc và khoảng giá trị
kiểm tra người gọi được đặt sân này
gọi service đặt sân trong transaction
trả 201 kèm header Location
:::

:::monsport packages/shared/src/booking.ts
MONSPORT viết hợp đồng bằng **Zod**, thư viện khai báo schema cho TypeScript. Một schema vừa sinh ra kiểu, vừa kiểm tra dữ liệu lúc chạy:

```ts
export const CreateBookingRequest = z.object({
  courtId: z.uuid(),
  startAt: Instant,
  endAt: Instant,
});
export type CreateBookingRequest = z.infer<typeof CreateBookingRequest>;
```

`bookings.controller.ts` gọi `safeParse(body)` trước khi đụng tới service, và trả 400 nếu sai. `z.object` mặc định bỏ field lạ đi. Schema đặt đơn qua điện thoại thêm `.strict()` để từ chối hẳn.

Đơn trùng giờ được đổi thành 409 trong `booking-sync.ts`. Body lỗi của NestJS có `message`, chưa phải Problem Details. Client trong `packages/client/src/api.ts` rẽ theo status và chỉ hiển thị `message`, nên sửa câu chữ không làm hỏng gì. Khi có đối tác ngoài, bạn sẽ cần thêm `code`.
:::

:::pitfall 500 cho mọi thứ
"Sân đã có người" mà trả 500 thì thư viện retry sẽ gửi lại nhiều lần, chắc chắn thất bại. Cảnh báo 5xx kêu dù server khỏe. Người trực sẽ quen bỏ qua cảnh báo.
:::

:::pitfall Đổi 200 thành 409 trong một đêm
Client cũ đang đọc `success`. Đổi status là thay đổi phá vỡ. Bài sau nói cách đổi mà không làm hỏng ai.
:::

## Khi nào không cần làm đủ

Problem Details và bảng mã lỗi đáng công khi có nhiều client, có đối tác ngoài, hoặc code client phải rẽ nhánh. Một màn hình nội bộ chỉ hiện câu lỗi thì `{message}` kèm status đúng là đủ. Status đúng thì lúc nào cũng cần.

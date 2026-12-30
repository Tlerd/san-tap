# doan

## Một tin "đã trả tiền" mà không ai trả tiền

Cổng thanh toán báo cho server của bạn bằng cách gọi một URL: `POST /webhooks/payment`. Đó là **webhook**: thay vì bạn hỏi liên tục, bên kia chủ động gọi bạn khi có việc.

Handler đầu tiên rất gọn:

```go title="Handler nhẹ dạ"
func handlePayment(w http.ResponseWriter, r *http.Request) {
	var ev PaymentEvent
	json.NewDecoder(r.Body).Decode(&ev)
	if ev.Status == "paid" {
		confirmBooking(ev.BookingID)
		addRevenue(ev.BookingID, ev.Amount)
	}
}
```

Cuối tháng, doanh thu lệch hai kiểu. Có đơn được xác nhận dù cổng không hề có giao dịch. Có đơn bị cộng doanh thu hai, ba lần.

:::predict
q: Vì sao một đơn bị cộng doanh thu ba lần, khi cổng thanh toán chỉ thu tiền một lần?
- Cổng thanh toán tính sai số tiền
* Cổng không nhận được câu trả lời kịp nên gửi lại, và handler làm lại từ đầu
- JSON bị giải mã thành ba object
- HTTP tự nhân request lên khi mạng chậm
why: Hết giờ chờ chỉ có nghĩa là "không có câu trả lời", không phải "chưa xử lý". Bên gửi buộc phải gửi lại. Còn đơn không có giao dịch thì do URL ai biết cũng gọi được.
:::

Mọi lời gọi giữa hai server đều đi trên kết nối mạng. Xem cái giá dựng kết nối và gửi nhiều request.

:::sim tcp-http-timeline {}
Bật 6 request, rồi bật HTTP/2 multiplexing. Đây là nền của gRPC: nhiều lời gọi đi chung một kết nối. Nó bớt vòng đi về, nhưng không làm server xử lý nhanh hơn.
:::

# hieu

## Bốn cách nói chuyện

Hỏi trước: **ai gọi ai**, và **bạn kiểm soát được bên kia tới đâu**.

| Kiểu | Hợp với | Cái giá |
|---|---|---|
| REST + JSON | Đối tác, công khai, web | Client tự ghép nhiều request |
| gRPC | Service nội bộ gọi nhau nhiều | Khó thử bằng tay, trình duyệt cần lớp trung gian |
| GraphQL | Một UI cần ghép dữ liệu nhiều kiểu | Khó cache HTTP, phải chặn query quá đắt |
| Webhook | Báo cho bên ngoài khi có việc | Bạn phải ký, gửi lại, theo dõi |

Với MONSPORT hiện tại, một API và hai client do bạn viết, REST là đủ. Đừng đổi chỉ vì nghe nói cái kia nhanh hơn. Hãy đo trước: phần nào chậm, và giao thức có chiếm phần đáng kể không. Nếu 90% thời gian là câu SQL thì đổi JSON không cứu được.

## gRPC: hợp đồng bằng số

**gRPC** là gọi hàm qua mạng. Hợp đồng viết trong file `.proto`, công cụ sinh code cho cả hai phía. Dữ liệu được mã hóa bằng **protobuf**, một định dạng nhị phân.

```protobuf title="booking.proto"
message Booking {
  int64 id = 1;
  int32 court_id = 2;
  reserved 3;            // field note cũ, không dùng lại số này
  int64 price_total = 4;
}
```

Trên đường truyền không có tên field, chỉ có **số field**. Vì vậy đổi tên thì an toàn, còn đổi số là phá vỡ. Xóa field rồi cấp số 3 cho field khác, bản cũ sẽ đọc dữ liệu mới theo nghĩa cũ, không báo gì. `reserved` để trình biên dịch chặn việc đó.

Mỗi lời gọi nên có **deadline**: thời điểm mà sau đó câu trả lời không còn ích gì. gRPC mặc định **không** đặt deadline, nên một service treo sẽ kéo người gọi treo theo. Bài sau nói kỹ về timeout.

## GraphQL: client chọn field, server trả giá

Client GraphQL gửi một truy vấn mô tả đúng dữ liệu nó cần. Một màn hình lấy đơn, sân và người chơi chỉ cần một request.

Bẫy kinh điển là **N+1**. Truy vấn 20 đơn, mỗi đơn hỏi tên sân. Server chạy 1 câu lấy đơn rồi 20 câu lấy sân, tổng 21 câu. Cách chữa là gom: đợi đủ các id rồi chạy một câu `WHERE id IN (...)`. Công cụ làm việc này thường gọi là **DataLoader**.

N+1 không riêng của GraphQL. Vòng lặp nào gọi database bên trong cũng mắc.

GraphQL cũng hay trả HTTP 200 kèm mảng `errors`. Cảnh báo chỉ đếm status code sẽ không thấy gì.

## Webhook: bên gửi phải làm gì

- Mỗi **sự kiện** có một ID. Gửi lại thì giữ **nguyên ID**.
- Mỗi **lần gửi** có timestamp và chữ ký mới.
- Chỉ 2xx là thành công. Gửi lại với khoảng cách tăng dần, công bố lịch đó.
- Không hứa thứ tự. Sự kiện "hủy" có thể tới trước "đã trả".

Giữ ID nguyên là chỗ hay sai nhất. Nếu lần gửi lại mang ID mới, bên nhận không thể biết đó là sự kiện cũ.

## Webhook: bên nhận phải làm gì

URL webhook ở ngoài Internet, ai cũng gọi được. Bên gửi và bạn chia nhau một **khóa bí mật**. Bên gửi tính chữ ký HMAC trên chuỗi `id.timestamp.body`. Đây là quy ước của đặc tả Standard Webhooks.

Bên nhận làm theo thứ tự:

1. Tính lại chữ ký trên **đúng các byte nhận được**. Giải mã JSON rồi mã hóa lại sẽ ra byte khác.
2. So bằng `hmac.Equal`.
3. Từ chối timestamp lệch quá 5 phút. Nhờ vậy ai chép được một request cũ cũng không **phát lại** (replay) được về sau.
4. ID đã xử lý xong thì trả 200 và không làm gì.
5. Xử lý, rồi **sau khi thành công** mới đánh dấu ID.
6. Trả 2xx nhanh. Việc nặng thì ghi vào database rồi làm sau.

Vì sao đánh dấu sau? Nếu đánh dấu trước rồi xử lý lỗi, lần gửi lại bị coi là trùng và sự kiện mất hẳn. Trong database, việc đánh dấu và việc xử lý nên nằm chung một transaction. Bài outbox và inbox làm đúng điều đó.

:::scene api-contract {"mode": "webhook", "case": "dup"}
Thử bốn tình huống: thật, giả, phát lại và gửi hai lần.
:::

:::key
Webhook là một request lạ từ Internet, có thể giả, cũ, lặp hoặc sai thứ tự. Ký để chống giả, timestamp để chống cũ, ID sự kiện để chống lặp.
:::

# lam-theo

## Kiểm tra chữ ký

:::walk go webhook.go
func verify(secret []byte, id, ts, header string, body []byte, now time.Time) bool {
	sec, err := strconv.ParseInt(ts, 10, 64)
	if err != nil {
		return false
	}
	if d := now.Sub(time.Unix(sec, 0)); d > 5*time.Minute || d < -5*time.Minute {
		return false
	}
	mac := hmac.New(sha256.New, secret)
	fmt.Fprintf(mac, "%s.%s.", id, ts)
	mac.Write(body)
	want := mac.Sum(nil)
	for _, part := range strings.Fields(header) {
		enc, ok := strings.CutPrefix(part, "v1,")
		got, err := base64.StdEncoding.DecodeString(enc)
		if ok && err == nil && hmac.Equal(got, want) {
			return true
		}
	}
	return false
}
---
1 | `now` được truyền vào, nên test chọn được thời điểm mà không phải chờ.
2-8 | Timestamp quá cũ hoặc quá xa trong tương lai đều bị loại. Đồng hồ hai máy lệch nhau chút ít nên mới có khoảng 5 phút.
9-12 | Ký cả ID và timestamp. Nếu chỉ ký body, kẻ chép request đổi timestamp là phát lại được.
13-19 | Header có thể chứa nhiều chữ ký, cách nhau bằng dấu cách. Khi đổi khóa bí mật, bên gửi ký bằng cả khóa cũ và mới.
:::

:::parsons go
prompt: Xếp các bước xử lý một webhook thanh toán.
đọc toàn bộ body thành bytes
kiểm tra timestamp và chữ ký, sai thì trả 401
ID sự kiện đã xử lý thì trả 200 và dừng
giải mã JSON và xử lý sự kiện
đánh dấu ID đã xử lý
trả 200
:::

:::monsport apps/api/src/modules/push/push.service.ts
MONSPORT chưa có webhook, gRPC hay GraphQL. Nó có một thứ cùng kiểu với bên **gửi** webhook: Web Push. Server POST tới một URL mà trình duyệt đã đăng ký, và đọc status code để quyết định:

```ts
if (statusCode === 404 || statusCode === 410) {
  await this.prisma.pushSubscription.deleteMany({ where: { id: subscription.id } });
} else if (statusCode < 200 || statusCode > 299) {
  this.logger.warn(`Push service answered ${statusCode}`);
}
```

404 và 410 nghĩa là địa chỉ đã chết, nên xóa luôn đăng ký. Lỗi khác chỉ ghi log, không gửi lại. Mỗi lần gửi còn có giới hạn thời gian (`withTimeout`). URL do người dùng đưa lên phải qua `isAllowedPushEndpoint`. Hàm này chỉ nhận HTTPS tới các dịch vụ push trong danh sách cho phép, để không ai bắt server gọi vào địa chỉ tùy ý.
:::

:::pitfall Coi webhook là nguồn sự thật duy nhất
Webhook có thể không bao giờ tới. Với tiền, hãy có job định kỳ hỏi cổng thanh toán trạng thái các đơn còn treo. Bài lease và reconcile làm việc này.
:::

:::pitfall Cập nhật trạng thái theo thứ tự tới
Áp sự kiện cũ đè sự kiện mới sẽ làm đơn đã hủy sống lại. Kiểm tra trạng thái hiện tại trước khi chuyển, hoặc dùng số phiên bản tăng dần trong sự kiện.
:::

## Khi nào không cần

Đừng thêm gRPC cho hai service nhỏ hiếm khi gọi nhau. Đừng thêm GraphQL khi một màn hình chỉ cần thêm một endpoint. Đừng dựng webhook khi người nhận là chính app của bạn: nó đọc API, hoặc bạn đẩy qua SSE.

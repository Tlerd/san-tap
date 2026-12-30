# doan

## Gấp đôi instance, biên nhận vẫn trễ

Cuối tuần mở đăng ký giải. App phát sự kiện `BookingConfirmed`, và service `receipt-sender` đọc để gửi biên nhận. Topic có 6 **partition** (khúc log), và service chạy 6 instance, mỗi instance là một consumer.

Số ví dụ: lúc đỉnh có 240 sự kiện mỗi giây. Một consumer xử lý lần lượt, mỗi sự kiện mất 50ms, tức 20 sự kiện mỗi giây. Sáu consumer làm được 120.

Số tin chưa xử lý, gọi là **lag**, tăng 120 mỗi giây. Sau 20 phút nó là 144.000. Bạn tăng lên 12 instance.

:::predict
q: Topic vẫn 6 partition. Tăng từ 6 lên 12 instance trong cùng consumer group thì sao?
- Tốc độ xử lý gấp đôi, lag bắt đầu giảm ngay
- Tốc độ tăng một phần, vì 12 consumer chia nhau 6 partition
* Tốc độ không đổi, vì 6 consumer mới không được giao partition nào
- Tốc độ giảm một nửa, vì mỗi tin giờ được giao cho hai consumer
why: Trong một consumer group thông thường, mỗi partition thuộc đúng một consumer tại một thời điểm. Sáu consumer mới ngồi không. Bài hàng đợi đã nói trần này. Bài này tính xem trần nên đặt ở đâu.
:::

:::sim queue-latency
Coi mỗi "worker" là một consumer có partition riêng. Đặt "Tốc độ đến (λ)" 200, "Thời gian xử lý trung bình" 50ms, "Số worker" 6, bấm "Chạy" và nhìn "Đang chờ". Rồi đổi "Số worker" thành 10 và 14. Sim dùng một hàng chung, nên nó chưa cho thấy partition nóng.
:::

# hieu

## Số partition tính từ tải đỉnh

Hãy đi từ câu hỏi: lúc đỉnh, bao nhiêu consumer phải bận cùng lúc? Little's Law trả lời: tốc độ đến nhân thời gian xử lý.

```text title="Số partition tối thiểu (số ví dụ)"
consumer bận  = 240 tin/s × 0,05 s = 12
dự phòng 1,5  = 12 × 1,5           = 18
chọn          = 24
```

**Dự phòng** (headroom) là phần thừa để xả hàng tồn và chịu đỉnh cao hơn dự đoán. Nếu đặt đúng 12, hệ thống chạy ở 100% tải và hàng tồn không bao giờ giảm. Con số 1,5 là lựa chọn của ví dụ, không phải luật.

Vì sao chọn 24 thay vì 18? 24 chia đều cho 2, 3, 4, 6, 8 và 12 consumer, nên đổi số instance không làm ai gánh lệch.

Công thức này giả định mỗi partition được xử lý **lần lượt**. Nó cũng giả định tải chia đều. Một key quá đông làm nóng một partition, và thêm partition không chia được key đó.

Ngoại lệ về trần: Kafka 4.x có **share group**, cho phép số consumer vượt số partition. Đổi lại, bạn mất đảm bảo thứ tự mà consumer group thường cho.

:::scene message-queue {"mode": "load", "consumers": 1}
Kéo số consumer từ 1 lên 4, xem lag và xem consumer thứ tư có việc không.
:::

## Thêm partition làm key đổi chỗ

Partition được chọn bằng `hash(key) % số_partition`. Đổi mẫu số thì kết quả đổi.

| Key có hash | Khi có 6 partition | Khi có 12 partition |
|---|---|---|
| 14 | P2 | P2 |
| 20 | P2 | P8 |

Tài liệu Kafka nói rõ: thêm partition không phân lại dữ liệu cũ, và cùng key có thể sang partition khác. Kafka cũng không cho giảm số partition.

Với key có hash 20, tin "đã đặt" còn nằm chờ ở P2. Tin "đã hủy" mới vào P8 và có thể được xử lý trước. Hàng tồn cũ cũng không được san sang partition mới.

Vì vậy, hãy chọn dư từ đầu. Nếu buộc phải tăng khi thứ tự quan trọng, hãy xả hết hàng tồn trước, với producer tạm dừng gửi.

## Bao lâu thì xả hết

Hàng tồn chỉ giảm bằng phần **năng lực thừa**:

```text title="Thời gian xả"
thời gian = hàng tồn / (tốc độ xử lý − tốc độ đến)
          = 144.000 / (120 − 40) = 1.800 s = 30 phút
```

Ở đây tải đã hạ còn 40 tin mỗi giây. Nếu tốc độ đến bằng hoặc hơn tốc độ xử lý, bạn **không bao giờ** xả hết. Khi hàng tồn dồn vào một partition, hãy tính riêng consumer giữ nó. Cả group xong khi consumer chậm nhất xong.

## Giữ tin lâu hơn lần dừng dài nhất

**Retention** là thời gian hoặc dung lượng broker giữ tin. Kafka mặc định `retention.ms` bằng 7 ngày, còn `retention.bytes` không giới hạn và tính theo từng partition. Kafka xóa tin cũ theo cả khúc file, **dù đã có ai đọc hay chưa**.

Số ví dụ: consumer chết từ 18h thứ Sáu tới 8h thứ Hai, tức 62 giờ. Nếu retention là 48 giờ, khoảng 14 giờ sự kiện đầu tiên đã bị xóa.

Lúc bật lại, **offset** (vị trí đã đọc tới) mà nó lưu không còn trên server. Cấu hình `auto.offset.reset` quyết định nhảy đi đâu, và mặc định là `latest`, tức bỏ qua mọi tin còn lại. Không có exception nào bắt bạn để ý. Đặt `none` thì consumer báo lỗi.

Cách đặt:

- Lấy lần dừng dài nhất chấp nhận được, rồi nhân dự phòng. Ví dụ 62 × 2 = 124 giờ, nên giữ 7 ngày.
- Tính dung lượng. Ví dụ trung bình 40 tin/s, mỗi tin 1KB, 7 ngày: khoảng 24 GB một bản, 73 GB với ba bản.
- Cảnh báo theo **thời gian còn lại**: retention trừ tuổi của tin cũ nhất chưa đọc.

Vì sao không chỉ cảnh báo lag? 100.000 tin có thể là mười phút dữ liệu, cũng có thể là ba ngày. Chỉ thời gian còn lại nói cho bạn biết hạn chót.

## Tin khẩn cần làn riêng và hạn dùng

Số ví dụ: 100.000 tin nhắc lịch được đẩy vào topic thông báo. Nhà cung cấp cho gửi 200 tin mỗi giây. Một OTP vào sau phải đợi 100.000 / 200 = 500 giây. Mã chỉ sống 300 giây, nên nó tới nơi là vô dụng.

Trong một partition, tin được đọc theo thứ tự ghi. Gắn cờ "ưu tiên" không giúp nó chen lên. Hãy tách **làn**:

- Topic riêng, consumer group riêng và worker riêng cho tin khẩn.
- Phần hạn mức gọi nhà cung cấp dành riêng, để tin hàng loạt không ăn hết.
- Mỗi tin khẩn mang `expiresAt`. Quá hạn thì bỏ, đếm lại, và **không gửi**.

Retention của Kafka đặt theo topic, không theo từng tin, nên consumer phải tự xét hạn. RabbitMQ có TTL cho từng tin, nhưng tin hết hạn chỉ bị bỏ khi lên tới đầu hàng.

Làn riêng giống cửa riêng cho người đã đặt sân trước. Phép so sánh hỏng ở chỗ: cửa vẫn chung một sân, còn hai làn chỉ độc lập khi không chung worker hay hạn mức.

## Chọn broker theo cách đọc

**Broker** là phần mềm giữ và giao tin. **Ack** là lời consumer báo đã xử lý xong. Đừng bắt đầu từ tên sản phẩm. Ghi mỗi consumer cần gì, loại broker không đáp ứng, rồi xem ai trực.

| Cách đọc cần | Lựa chọn hợp |
|---|---|
| Vài consumer, vài chục tin mỗi giây | Bảng làm hàng đợi trong PostgreSQL |
| Chia việc, ack từng tin, TTL từng tin | Queue của RabbitMQ |
| Đọc lại nhiều ngày, thứ tự theo key, nhiều group | Kafka |
| Đọc lại, nhưng đội đã quen RabbitMQ | RabbitMQ streams |
| Đọc lại với NATS | JetStream, chính sách `Limits` |

Ở JetStream, chính sách `WorkQueue` và `Interest` xóa tin sau khi ack, nên không đọc lại được. Bảng trên là điểm bắt đầu, hãy kiểm tra lại tài liệu của phiên bản bạn dùng.

Sau khi lọc, chọn thứ **có người trực** và ít việc vận hành nhất. Cụm Kafka không ai biết sửa lúc 2 giờ sáng tệ hơn một bảng Postgres chạy chậm.

:::key
Partition tính từ **tải đỉnh × thời gian xử lý × dự phòng**. Retention dài hơn lần dừng dài nhất. Tin có hạn đi làn riêng.
:::

# lam-theo

## Còn bao lâu thì mất tin

:::walk go retention.go
type Partition struct {
	ID        int
	Committed int64     // offset sẽ đọc tiếp
	Oldest    int64     // offset cũ nhất broker còn giữ
	End       int64     // offset của tin sắp ghi
	NextAt    time.Time // giờ ghi của tin tại Committed
}

func TimeLeft(parts []Partition, retention time.Duration, now time.Time) (time.Duration, error) {
	left := retention
	for _, p := range parts {
		if p.Committed < p.Oldest {
			return 0, fmt.Errorf("partition %d: đã mất %d tin", p.ID, p.Oldest-p.Committed)
		}
		if p.Committed == p.End {
			continue
		}
		if d := retention - now.Sub(p.NextAt); d < left {
			left = d
		}
	}
	return left, nil
}
---
1-7 | Ba offset cho mỗi partition, cộng tuổi của tin đang chờ.
10 | Không có gì tồn thì còn nguyên cả retention.
12-14 | Đã mất tin. Trả lỗi to, đừng lặng lẽ nhảy tới.
15-17 | Đã đọc hết thì partition này không có gì để mất.
18-20 | Lấy partition **gấp nhất**, không lấy trung bình.
:::

:::parsons go
prompt: Xếp các bước một worker ở làn khẩn. Xét hạn sát lúc gửi nhất có thể.
for msg := range urgent {
	limiter.Wait(ctx)
	if !msg.ExpiresAt.IsZero() && !now().Before(msg.ExpiresAt) {
		expired.Add(msg.ID)
		continue
	}
	send(msg)
}
:::

:::monsport apps/api/src/modules/push/push.service.ts
MONSPORT không chạy broker, nên không có partition hay retention để chỉnh. Ý "tin có hạn" vẫn xuất hiện khi gửi Web Push:

```ts
{ ttl: TTL_SECONDS, urgency: 'high', timeoutMs: timeoutMs() },
```

`TTL_SECONDS` là 3600. Theo RFC 8030, TTL nói cho dịch vụ push biết giữ tin bao lâu khi thiết bị chưa nhận được. OTP thì không đi qua đường thông báo này: `otp.service.ts` gọi thẳng `this.sender.send` sau khi transaction commit. Vì không có hàng đợi chung, thông báo đẩy không xếp trước OTP.
:::

:::pitfall Cộng lag của mọi partition
Tổng lag đẹp có thể che một partition đứng yên. Theo dõi partition chậm nhất và tuổi tin cũ nhất của nó.
:::

:::pitfall Thêm partition để chữa consumer chậm
Nếu nghẽn ở database hay API phía sau, thêm partition và consumer chỉ ép chỗ nghẽn mạnh hơn. Đo thời gian mỗi tin trước.
:::

## Khi nào không cần

Một instance theo kịp tải đỉnh với dư nhiều lần: vài partition là đủ, đừng tính sâu. Không có đợt gửi hàng loạt nào chiếm hàng đợi quá vài giây: chưa cần làn riêng. Việc chạy nền ít: bảng Postgres là đủ, và bạn không phải vận hành broker.

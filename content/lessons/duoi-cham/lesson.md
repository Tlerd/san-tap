# doan

## Đối tác chỉ chậm 5%, mà trang đặt sân đứng

Mỗi lần đặt sân, app của bạn hỏi một dịch vụ ngoài để xuất phiếu thu. Bình thường dịch vụ trả lời trong 50ms. Tối nay, 5% lượt gọi mất 10 giây. Không lượt nào báo lỗi (số ví dụ).

Handler mở transaction, ghi booking, gọi dịch vụ, rồi mới commit. Pool có 20 kết nối database. Mỗi giây có 40 lượt đặt sân.

Dashboard cho thấy CPU database 15%, tỉ lệ lỗi gần 0. Nhưng trang xem lịch, vốn không gọi dịch vụ kia, cũng treo.

:::predict
q: Chỉ 5% lượt gọi chậm và không lượt nào lỗi. Vì sao cả trang xem lịch cũng treo?
- Vì 5% lượt chậm làm CPU database đầy trong những lúc cao điểm
- Vì dịch vụ ngoài giữ khóa trên bảng lịch sân trong suốt lúc trả lời
* Vì các lượt chậm giữ kết nối quá lâu, pool 20 kết nối bị dùng hết
- Vì Go chỉ chạy được một request mỗi lúc trên một kết nối HTTP
why: Thời gian giữ trung bình là 0,95 × 0,05 + 0,05 × 10 ≈ 0,55 giây. Theo Little, số kết nối bận trung bình là 40 × 0,55 = **22**, nhiều hơn 20. Trang xem lịch cần một kết nối, và nó phải xếp hàng sau các lượt đang chờ đối tác.
:::

:::sim queue-latency
Coi mỗi "worker" là một kết nối. Để "Số worker" 10, "Tốc độ đến (λ)" 80, "Thời gian xử lý trung bình" 50ms, bấm "Chạy" và xem p99. Đổi thời gian thành 150ms rồi chạy lại: xem "Đang chờ" và "Goodput (kịp timeout)".
:::

# hieu

## Gọi nhiều nơi thì gặp cái chậm thường xuyên hơn

**Fan-out** là một request gọi nhiều nơi và chờ tất cả. **p99** là mốc mà 99% lượt nhanh hơn. Giả sử mỗi lời gọi chậm với xác suất `p`, độc lập nhau, và có `n` lời gọi:

```text title="Xác suất gặp ít nhất một lời gọi chậm"
1 − (1 − p)^n

p = 1%, n = 8    ->  1 − 0,99^8  ≈  7,7%
p = 1%, n = 20   ->  1 − 0,99^20 ≈ 18%
p = 5%, n = 6    ->  1 − 0,95^6  ≈ 26%
```

Mỗi dịch vụ đều có p99 đẹp, nhưng API gọi 20 dịch vụ lại chậm ở 18% lượt. Đừng lấy trung bình các p99 của nhiều máy: con số đó không phải percentile của cái gì cả. Hãy gộp dữ liệu đo trước, rồi mới tính percentile.

## Nối tiếp hay song song

Bốn lời gọi, mỗi cái 100ms. Gọi **nối tiếp** mất 400ms, vì thời gian cộng lại. Gọi **song song** mất 100ms, bằng cái lâu nhất.

Song song không làm đuôi biến mất. Xác suất gặp cái chậm vẫn như công thức trên. Nó chỉ không cộng các thời gian chậm vào nhau. Lời gọi nối tiếp chỉ cần thiết khi bước sau cần kết quả bước trước.

## Vì sao số trung bình và CPU không báo gì

**Little's Law**: số đang dở = tốc độ đến × thời gian ở lại. Thứ làm cạn pool là **thời gian giữ**, không phải số lỗi.

| Chỉ số | Giá trị trong ví dụ | Vì sao không báo động |
|---|---|---|
| p50 của lời gọi đối tác | 50ms | 95% lượt gọi vẫn nhanh |
| Tỉ lệ lỗi | 0% | chậm không phải lỗi |
| CPU | thấp | kết nối đang **chờ**, không tính toán |
| Trung bình của lời gọi đối tác | khoảng 550ms | một con số gộp hai nhóm rất khác nhau |

Trung bình ở đây không ai trải qua: người ta gặp 50ms hoặc 10 giây. Hãy đo hai thứ:

- **Thời gian giữ** kết nối, tính theo percentile cao.
- **Thời gian chờ lấy** kết nối từ pool. Nó tăng là dấu hiệu sớm nhất, trước khi người dùng thấy lỗi. Go có `db.Stats().WaitDuration`.

Khi chẩn đoán, hãy xem một endpoint **không liên quan**. Nếu nó cũng chậm và thời gian nằm ở chỗ chờ kết nối, thủ phạm là thứ đang giữ pool.

:::scene traffic-guard {"mode": "breaker", "partner": "slow"}
Bấm Chạy, xem lời gọi chậm giữ hết worker làm việc khác cũng đứng.
:::

## Ba cách xử lý lời gọi chậm

### Bỏ nó khỏi đường chính

Hỏi: người dùng có cần kết quả này để đi tiếp không? Phiếu thu gửi sau được. Đánh giá sân tải bằng request thứ hai được. Việc bỏ được thì không còn đuôi.

### Gọi dự phòng (hedging)

Nếu sau một mốc, ví dụ p95, chưa có trả lời, gửi **một bản nữa** tới máy khác, lấy bản về trước, hủy bản kia. Chỉ chậm khi cả hai cùng chậm: `5% × 5% = 0,25%`, nếu hai bản độc lập. Tải tăng khoảng 5%.

Hai điều kiện. Một: chỉ dùng cho lệnh **đọc** hoặc lệnh lặp lại được. Trừ tiền hai lần không phải hedging. Hai: đặt **ngân sách**, ví dụ tối đa 10% lượt. Khi cả hệ thống cùng chậm, hedging không giúp gì mà còn nhân đôi tải.

### Chặn thời gian và số chỗ

Đặt **timeout** ngắn hơn ngân sách của request. Giới hạn số lời gọi đang dở tới đối tác, ví dụ tối đa 5 trên 20 kết nối. Cách này gọi là bulkhead, bài circuit breaker đã nói. Hết chỗ thì dùng phương án dự phòng ngay, đừng xếp hàng.

## Đừng giữ transaction khi gọi ra ngoài

Lỗi gốc của ví dụ đầu bài: kết nối bị giữ trong lúc chờ mạng. Transaction còn giữ cả khóa dòng. Sửa bằng cách chia làm ba bước:

1. Transaction ngắn: ghi booking, trạng thái phiếu thu `pending`, commit.
2. Gọi đối tác, **không** giữ kết nối nào.
3. Transaction ngắn: ghi kết quả.

Đổi lại, có khoảng thời gian dữ liệu ở trạng thái `pending`. App phải hiển thị được trạng thái đó. Một job phải dọn những dòng kẹt, vì process có thể chết giữa bước 1 và bước 3.

:::key
Khi fan-out, đuôi chậm xuất hiện thường hơn bạn nghĩ. Khi giữ tài nguyên qua mạng, đuôi chậm của người khác thành sự cố của bạn. Hãy **bỏ, dự phòng hoặc chặn**.
:::

# lam-theo

## Gọi song song, phần phụ được phép thiếu

:::walk go venue.go
func (s *Service) VenuePage(ctx context.Context, id int) (Page, error) {
	ctx, cancel := context.WithTimeout(ctx, 800*time.Millisecond)
	defer cancel()

	reviews := make(chan []Review, 1)
	go func() {
		c, stop := context.WithTimeout(ctx, 150*time.Millisecond)
		defer stop()
		r, err := s.reviews(c, id)
		if err != nil {
			r = nil
		}
		reviews <- r
	}()

	slots, err := s.slots(ctx, id)
	if err != nil {
		return Page{}, fmt.Errorf("lịch sân: %w", err)
	}

	page := Page{Slots: slots}
	select {
	case page.Reviews = <-reviews:
	case <-ctx.Done():
	}
	return page, nil
}
---
2-3 | Hạn chung cho cả trang.
5 | Channel có buffer 1. Goroutine gửi được dù không còn ai nhận, nên không bị kẹt.
7-12 | Phần phụ có hạn riêng ngắn hơn. Lỗi của nó thành danh sách rỗng.
16-19 | Phần bắt buộc lỗi thì cả trang lỗi. `defer cancel()` dừng luôn phần phụ.
22-25 | Chờ phần phụ, nhưng không quá hạn chung.
:::

Lưu ý: `context` chỉ **báo** hủy. Hàm được gọi phải nghe lời báo đó. Bài tập 1 yêu cầu bạn chịu được cả hàm phớt lờ nó.

:::parsons go
prompt: Xếp các bước đặt sân sao cho không giữ kết nối khi chờ đối tác.
tx := db.Begin()
chèn booking với receipt = 'pending'
tx.Commit()
ctx, cancel := context.WithTimeout(ctx, 800*time.Millisecond)
receipt, err := partner.Issue(ctx, booking)
if err != nil { return booking, nil }
UPDATE booking SET receipt = $1 WHERE id = $2
:::

:::monsport apps/api/src/modules/otp/otp.service.ts
Hàm gửi mã OTP ghi database trong một transaction, commit, **rồi mới** gọi dịch vụ SMS:

```ts
try {
  await this.sender.send(phone, code, channel);
} catch {
```

Lời gọi nằm ngoài transaction, nên nhà mạng chậm không giữ kết nối database. Nếu gửi lỗi, một transaction thứ hai xóa mã và hoàn lại bộ đếm. Thông báo đẩy đi theo cùng ý: request chỉ ghi dòng `Notification`. `push.service.ts` nghe tín hiệu `NOTIFY` của Postgres và gửi sau. PostgreSQL chỉ phát tín hiệu khi transaction commit.
:::

:::pitfall Gọi bên ngoài trong transaction
Code đọc rất tự nhiên và mọi test đều xanh, vì dịch vụ giả trả lời ngay. Hãy test bằng một dịch vụ giả **bị treo** và một pool chỉ có một kết nối.
:::

:::pitfall Cảnh báo chỉ theo 5xx và CPU
Cả hai đứng yên trong sự cố này. Cảnh báo theo p99 so với mức thường, và theo thời gian chờ pool.
:::

## Khi nào không cần

Một hoặc hai lời gọi phụ thuộc, p99 đang đạt mục tiêu: chỉ cần timeout. Đừng hedging khi chưa đo được đuôi. Nếu lời gọi không nằm trên đường người dùng chờ, hàng đợi nền là đủ.

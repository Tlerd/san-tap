# doan

## "Mình cần Kafka để gửi email nhắc lịch"

App đặt sân cần gửi email nhắc trước giờ đá. Mỗi ngày khoảng 300 email. Bạn đang có một app Go và một PostgreSQL. Một người trong nhóm đề xuất thêm Kafka, "để sau này scale" (tình huống ví dụ).

300 email một ngày là khoảng 0,0035 email mỗi giây. Dù cả 300 dồn vào một giờ, vẫn chỉ khoảng 0,08 mỗi giây.

:::predict
q: Với tải này, cái giá lớn nhất của việc thêm Kafka nằm ở đâu?
- Ở độ trễ, vì gửi qua Kafka chậm hơn ghi database rất nhiều
- Ở tiền thuê máy, vì mọi thứ khác gần như miễn phí
* Ở việc nhóm phải vận hành, theo dõi, nâng cấp và học thêm một hệ thống nữa
- Ở code, vì Go không có thư viện nói chuyện với Kafka
why: Viết code gửi vào Kafka mất một buổi. Giữ nó sống thì không bao giờ xong: ai trực, sao lưu ra sao, nâng phiên bản thế nào, lỗi lạ tra ở đâu.
:::

Trước khi nghĩ tới hệ thống mới, hãy xem vài worker đơn giản gánh được bao nhiêu.

:::sim queue-latency
Coi mỗi "worker" là một goroutine lấy việc từ bảng. Đặt "Tốc độ đến (λ)" 40, "Số worker" 3, "Thời gian xử lý trung bình" 50ms, bấm "Chạy" và xem p99 cùng "Đang chờ". Hạ "Số worker" còn 2 rồi chạy lại.
:::

Ba worker chạy ở khoảng 67% tải. Hai worker chạy sát 100%, hàng đợi không còn dịu lại kịp. Con số trong mô phỏng là ví dụ, và nó không đo PostgreSQL.

# hieu

## Zerodha là ai, và họ nói gì

Zerodha là công ty môi giới chứng khoán ở Ấn Độ. Blog của CTO Kailash Nadh tháng 4/2020 cho biết đội công nghệ có 30 người. Khoảng 1 triệu người dùng hoạt động mỗi ngày, hơn 1 tỷ giao dịch khớp trong năm tài chính trước đó.

Vài nguyên tắc họ viết ra:

- Nhóm nhỏ, hợp nhau, quan trọng hơn nhóm lớn.
- Chọn đúng công cụ cho việc, để bộ công cụ tiến hóa dần.
- Giữ code và stack đơn giản: nặng về lẽ thường, nhẹ về vẻ ngầu.
- Ưu tiên phần mềm nguồn mở, và tự vận hành khi làm được.

Trong bài "Scaling with common sense" (6/2020), Nadh viết thẳng rằng nhàm chán hơn ngầu. Lý do: thứ nhàm chán thường đã được thử nhiều và được hiểu rõ.

Đừng đọc thành "chỉ dùng Postgres". Stack 2020 của họ có Go, Python, Postgres, MySQL, Redis, Kafka, HAProxy, Nginx. Kafka không phải thứ cấm. Nó có mặt ở nơi tải cần tới.

## Postgres đi được xa

Bài 4/2021 về PostgreSQL kể: cơ sở dữ liệu báo cáo của họ có hàng trăm tỷ dòng, gần 20 TB, chia trên bốn node. Họ tự chạy trên máy ảo EC2 và dùng Postgres từ 2013.

Họ cũng phải trả công: tự tắt autovacuum và chạy `VACUUM` theo lịch đêm, tự chỉnh tham số, bỏ bớt khóa ngoại để nạp dữ liệu nhanh, chia dữ liệu khi một máy hết sức. Đây là lựa chọn hợp với tải ghi dồn vào ban đêm của họ. Đừng chép nguyên vào app đặt sân.

## Thẻ đổi mới

Dan McKinley (2015) đưa ra phép ẩn dụ: mỗi công ty có khoảng ba **thẻ đổi mới** (*innovation token*). Dùng một công nghệ lạ là tiêu một thẻ. Con số ba là cách nói cho dễ nhớ, không phải định luật.

Ông tách hai loại mù mờ:

- **Điều biết là mình chưa biết**: ví dụ "database đầy CPU thì sao?". Bạn biết mà đi thử.
- **Điều không biết là mình chưa biết**: lỗi mà bạn còn chưa nghĩ tới để hỏi.

Công nghệ nào cũng có cả hai. Công nghệ mới có loại thứ hai nhiều hơn hẳn. Công nghệ cũ đã có người khác vấp hộ và viết lại.

Ông cũng khuyên tối ưu cho cả hệ thống, không cho từng việc. Công cụ tốt nhất cho một tính năng có thể là gánh nặng cho cả nhóm.

## Giá của một công cụ

| Phải trả | Câu hỏi cụ thể |
|---|---|
| Vận hành | Ai dậy lúc 2 giờ sáng khi nó chết? |
| Dữ liệu | Sao lưu ra sao, đã thử khôi phục chưa? |
| Quan sát | Theo dõi số gì, cảnh báo lúc nào? |
| Con người | Mấy người trong nhóm sửa được nó? |
| Đường lui | Bỏ nó thì chuyển dữ liệu thế nào? |

## Không phải là không bao giờ dùng đồ mới

Chính Zerodha cũng chọn đồ mới. Bài 2021 kể họ dùng Flutter từ 2018 khi còn bản alpha, sau hai tuần làm thử. Bài 2024 kể họ tạo hơn 1,5 triệu file PDF trong khoảng 25 phút. Họ dùng Typst, một công cụ dàn trang mới hơn LaTeX, và thư viện job Tasqueue do họ tự viết. Redis làm broker, không phải Postgres. Việc cũ mất 7 đến 8 giờ.

Điểm chung: có bài toán cụ thể, có đo, và đội đủ sức sở hữu thứ mình chọn.

:::key
Mỗi công cụ mới là một cam kết vận hành lâu dài. Chỉ tiêu thẻ khi viết ra được vì sao thứ đang có không làm nổi.
:::

# lam-theo

## Hàng đợi ngay trong PostgreSQL

Với app đặt sân, "nhàm chán" nghĩa là một bảng `job`. Bài `queue-event` đã nói khi nào cần broker. Ở đây ta làm phần giành việc.

Nhiều worker cùng lấy dòng cũ nhất thì đụng nhau. `FOR UPDATE` làm họ xếp hàng chờ một dòng. Thêm `SKIP LOCKED` thì dòng đang bị khóa được **bỏ qua**, worker lấy dòng kế. Tài liệu PostgreSQL cảnh báo: cách này cho cái nhìn không nhất quán, không dùng cho truy vấn thường, nhưng hợp với bảng kiểu hàng đợi.

:::walk go worker.go
func work(ctx context.Context, db *sql.DB) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var id int64
	var email string
	err = tx.QueryRowContext(ctx, `
		SELECT id, email FROM job
		WHERE done_at IS NULL AND run_at <= now()
		ORDER BY run_at, id
		LIMIT 1
		FOR UPDATE SKIP LOCKED`).Scan(&id, &email)
	if err != nil {
		return err
	}
	if err := sendReminder(ctx, email); err != nil {
		return err // rollback: việc trở lại hàng đợi
	}
	_, err = tx.ExecContext(ctx, `UPDATE job SET done_at = now() WHERE id = $1`, id)
	if err != nil {
		return err
	}
	return tx.Commit()
}
---
10-15 | Giành một việc đến hạn. Dòng worker khác đang giữ bị bỏ qua. Hết việc thì `Scan` trả `sql.ErrNoRows`.
19-21 | Lỗi thì `Rollback` nhả khóa. Cần đếm số lần thử và giới hạn, nếu không một việc hỏng quay mãi.
22-26 | Đánh dấu xong rồi commit. Nếu process chết sau khi gửi mà trước commit, email sẽ được gửi lần nữa.
:::

Đây là **at-least-once**: ít nhất một lần. Việc gửi phải chịu được lặp, xem bài `idempotency`. Code này giữ transaction và một kết nối suốt lúc gọi mạng. Với vài trăm email một ngày thì ổn. Tải cao hơn hoặc việc lâu thì đánh dấu "đang làm" kèm hạn, commit ngay, rồi mới gửi.

:::parsons go
prompt: Xếp các bước của một worker lấy việc từ bảng job.
tx := db.Begin()
chọn một việc đến hạn (FOR UPDATE SKIP LOCKED)
nếu không có việc: rollback rồi nghỉ một lúc
gửi email nhắc lịch
nếu gửi lỗi: rollback để việc được lấy lại
đánh dấu việc đã xong
tx.Commit()
:::

:::monsport docs/en/adr/2026/10/2026-10-18-0004-su-kien-phong-cho-qua-postgres-notify.md
MONSPORT gặp đúng câu hỏi này với phòng chờ. Bản ghi quyết định cân ba hướng: sự kiện trong bộ nhớ, `LISTEN`/`NOTIFY` của PostgreSQL, hoặc Redis hay Pub/Sub. Hướng đầu hỏng khi chạy hai instance. Hướng ba thêm dịch vụ, chi phí và cấu hình mạng.

Họ chọn `NOTIFY`, vì database đã có sẵn và tin chỉ phát sau khi commit:

```sql
CREATE TRIGGER "Match_notify_lobby"
  AFTER INSERT OR UPDATE OF "status", "joinedCount" ON "Match"
  FOR EACH ROW
  EXECUTE FUNCTION match_notify_lobby();
```

Giá ghi trong bản quyết định: mỗi instance giữ thêm một kết nối database và phải tự nối lại. `NOTIFY` chỉ là tín hiệu, không phải hàng đợi bền.
:::

## Danh sách trước khi thêm công nghệ

1. Bài toán là gì, đo được bằng số nào?
2. Thứ đang chạy có làm được không, dù hơi xấu?
3. Ai vận hành, ai trực, sao lưu thế nào?
4. Thử nhỏ trong bao lâu, tiêu chí nào thì bỏ?
5. Nếu nó thay thứ cũ, khi nào tắt thứ cũ?

:::pitfall Chọn vì muốn học
Muốn học là lý do tốt cho dự án thử, không phải cho đường đặt sân thật. McKinley khuyên: nếu lý do thật là "ai đó muốn dùng nó", hãy dừng.
:::

:::pitfall Nhét mọi thứ vào database
Bảng job bị sửa liên tục sinh nhiều dòng chết, cần vacuum. Nếu hàng đợi làm chậm luồng đặt sân, đó là tín hiệu để tách. Hãy đo, đừng đoán.
:::

## Khi nào không làm theo

- Thứ đang có không làm nổi, và bạn đã đo: tìm kiếm toàn văn rất lớn, hàng triệu sự kiện cho nhiều bên đọc lại, video. Lúc đó công cụ chuyên dụng đáng một thẻ.
- Đội không có ai vận hành: dịch vụ được quản lý sẵn có thể "nhàm chán" hơn tự dựng, dù đắt hơn. Zerodha tự vận hành vì họ có người làm việc đó.
- Sản phẩm của bạn chính là công nghệ mới: thử nghiệm là việc chính, không phải rủi ro phụ.

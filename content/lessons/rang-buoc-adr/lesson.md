# doan

## Báo cáo chạy đúng, còn khách không đặt được sân

Chuyện giả định, số là ví dụ. Chủ 6 cụm sân muốn xem doanh thu theo sân trong 12 tháng. Bạn viết một câu `SUM ... GROUP BY`. Test xanh, số khớp.

19:00 thứ sáu, ba chủ sân cùng mở báo cáo. Câu query quét 2 GB dữ liệu. API đặt sân từ 150 ms lên 4 giây, nhiều khách bỏ đi. Không có lỗi nào trong log.

Họp xong, ba người đề xuất: "dùng cache", "thêm read replica", "đẩy dữ liệu qua Kafka sang kho phân tích".

:::predict
q: Việc nên làm **đầu tiên** trong cuộc họp này là gì?
* Ghi các ràng buộc và ngưỡng phải đạt, kèm người hoặc tài liệu đặt ra chúng
- Liệt kê ưu và nhược điểm của cả ba đề xuất rồi bỏ phiếu
- Dựng thử cả ba rồi giữ cái chạy nhanh nhất trên máy dev
- Chọn kho phân tích, vì dữ liệu sẽ lớn lên
why: Chưa biết "đủ tốt" là gì thì mọi phương án đều nghe hợp lý. Ràng buộc loại bớt phương án trước khi tốn công so sánh.
:::

Trước hết hãy tự thấy vì sao query chậm kéo cả hệ thống chậm theo.

:::sim queue-latency
Đặt "Tốc độ đến (λ)" 60, "Số worker" 10, "Thời gian xử lý trung bình" 50 ms, bấm "Chạy" và đọc "p99". Đổi thời gian xử lý thành 150 ms rồi 180 ms.
:::

Request nhanh và request chậm dùng chung một hàng chờ. Báo cáo chiếm chỗ thì đặt sân phải đợi.

# hieu

## Hai loại yêu cầu

- **Yêu cầu chức năng**: hệ thống **làm gì**. "Chủ sân xem doanh thu theo sân theo tháng."
- **Yêu cầu phi chức năng**: nó phải làm **tốt tới đâu**. "Báo cáo hiện trong 3 giây, và đặt sân vẫn dưới 300 ms."

Ticket thường chỉ có loại đầu, nên test cũng chỉ kiểm loại đầu. Hãy rà tám nhóm: độ trễ, tải, độ sẵn sàng, độ đúng và độ mới của dữ liệu, độ bền, bảo mật, chi phí, vận hành. Nhóm nào không cần thì ghi "không cần" và lý do.

Một yêu cầu dùng được phải đo được: "p99 đặt sân dưới 300 ms vào giờ cao điểm", tức 99% request nhanh hơn 300 ms. "Phải nhanh" thì không đo được.

## Ràng buộc viết trước, rồi mới gạch

**Ràng buộc** là giới hạn bạn không được vượt: ngân sách, số người trực, hạn giao, luật. Mỗi dòng cần một nguồn, để có người trả lời khi ai đó muốn nới nó.

| Ràng buộc (ví dụ) | Nguồn |
|---|---|
| Thêm không quá 500.000đ mỗi tháng | Chủ sản phẩm |
| Không thêm hệ thống phải trực đêm | Đội có 2 người |
| Số doanh thu được cũ tối đa 1 giờ | Chủ sân đồng ý |
| Xong trong 2 tuần | Lịch mở mùa giải |

Giờ gạch. Kafka cộng kho phân tích vi phạm ba dòng: tiền, người trực, hạn giao. Hãy ghi **mọi** vi phạm, không chỉ cái đầu. Nếu sau này tiền được nới mà người trực thì chưa, bạn không phải tranh luận lại từ đầu.

Ràng buộc là đầu vào, không phải ý thích. "Tôi muốn dùng Kafka" không phải ràng buộc. Ràng buộc đoán mò thì ghi là giả định và đi hỏi.

## Hai phương án thật

Một phương án dựng lên chỉ để bị loại không giúp gì. Phương án **thật** qua được hết ràng buộc, và đội bạn chịu làm nó nếu nó thắng. Còn lại hai cái:

- **A. Bảng tổng hợp**: một job mỗi 15 phút cộng sẵn doanh thu theo sân theo ngày, trong cùng database.
- **B. Read replica**: chạy query cũ trên bản sao chỉ đọc.

Với mỗi cái, viết ba dòng: nó sửa được gì, nó làm tệ đi gì, hỏng thì thấy ở đâu.

A đọc vài nghìn dòng thay vì hàng triệu. Đổi lại phải sửa job khi báo cáo đổi, và job có thể chết âm thầm. B không đụng tới query. Đổi lại phải trả tiền cho một database thứ hai, và số liệu trễ theo độ trễ sao chép. Trên PostgreSQL, query dài ở replica còn có thể bị hủy vì xung đột với dữ liệu mới đang áp vào.

## So bằng con số, không bằng cột ưu nhược

"Nhanh hơn" và "đơn giản hơn" không cộng trừ được. Hãy đổi thành số, ghi rõ đo ở đâu.

Ước tính trước khi đo: quét 2 GB từ đĩa đọc 200 MB mỗi giây mất khoảng 10 giây. Đĩa bận suốt thời gian đó. Dữ liệu nằm sẵn trong bộ nhớ thì nhanh hơn, nhưng vẫn tốn CPU. Dùng `EXPLAIN (ANALYZE, BUFFERS)` để thay ước tính bằng số đo.

| Số đo trên dữ liệu giả 12 tháng (ví dụ) | A | B | Ngưỡng |
|---|---|---|---|
| p99 đặt sân khi 3 báo cáo chạy | 190 ms | 170 ms | ≤ 300 ms |
| Thời gian mở báo cáo | 0,4 s | 9 s | ≤ 3 s |
| Tiền thêm mỗi tháng | 0đ | 450.000đ | ≤ 500.000đ |
| Độ cũ tối đa | 15 phút | vài giây | ≤ 60 phút |

Đọc theo hai bước. Bước một là **cổng**: trượt một ngưỡng là loại. B trượt thời gian mở báo cáo. Bước hai, nếu còn nhiều phương án, so theo **thứ tự ưu tiên** đã chốt trước khi đo, ví dụ chi phí rồi độ đơn giản. Vượt ngưỡng nhiều hơn không được thưởng: 170 ms không đáng giá hơn 190 ms.

Cộng điểm có trọng số che mất việc một phương án trượt ngưỡng.

## ADR: để lý do còn sống

**ADR** (Architecture Decision Record, bản ghi quyết định kiến trúc) là một file ngắn trong repo. Nó có bối cảnh, các phương án, quyết định, hệ quả và trạng thái.

```md title="0007-bang-tong-hop-doanh-thu.md"
Status: Accepted
Context: p99 đặt sân 4 s khi chạy báo cáo. Ràng buộc: ...
Options: A bảng tổng hợp; B read replica; loại: kho + Kafka (tiền, trực, hạn)
Decision: A. B trượt ngưỡng 3 s.
Consequences: số cũ tối đa 15 phút; phải theo dõi job tổng hợp.
Revisit when: chủ sân cần số cũ dưới 1 phút,
  hoặc job chạy quá 5 phút trong 3 ngày liền.
```

Dòng cuối là **điều kiện đảo ngược**: sự kiện đo được làm quyết định hết đúng. Nó khác **giả định**. Giả định là điều bạn đang tin: "dưới 200 sân trong một năm". Điều kiện đảo ngược là lúc bạn kiểm tra thấy niềm tin đó sai: "vượt 200 sân".

Không sửa ADR đã chấp nhận để đổi ý. Viết ADR mới và đánh dấu bản cũ là `Superseded` (đã bị thay).

:::key
Ràng buộc có nguồn trước, phương án sau. Qua hết **ngưỡng** rồi mới so theo ưu tiên. Mỗi quyết định ghi luôn điều gì sẽ khiến bạn mở lại nó.
:::

# lam-theo

## Đo phương án A trước khi tin nó

:::walk go bench_test.go
func measure(n int, call func() error) (p99 time.Duration, err error) {
	took := make([]time.Duration, 0, n)
	for range n {
		start := time.Now()
		if err := call(); err != nil {
			return 0, err
		}
		took = append(took, time.Since(start))
	}
	slices.Sort(took)
	return took[(len(took)*99-1)/100], nil
}

func TestBookingWhileReporting(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	for range 3 {
		go func() {
			for ctx.Err() == nil {
				runReport(ctx)
			}
		}()
	}
	p99, err := measure(500, func() error { return bookOnce(ctx) })
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("p99 đặt sân khi có báo cáo: %v", p99)
}
---
11 | p99 là mức mà 99% số lần gọi không chậm hơn. Trung bình che mất đuôi chậm.
17-23 | Ba báo cáo chạy liên tục, đúng tình huống đã gây sự cố.
24 | Đo **đặt sân**, thứ bị hại, không chỉ đo báo cáo.
:::

Chạy nó hai lần: trước và sau thay đổi, cùng máy, cùng dữ liệu. Số trên máy dev chỉ dùng để so hai phương án, không phải lời hứa cho production.

:::parsons go
prompt: Xếp các bước đi từ câu yêu cầu tới ADR.
viết yêu cầu chức năng và ngưỡng phi chức năng đo được
ghi ràng buộc kèm nguồn
gạch phương án vi phạm, ghi mọi vi phạm
chốt thứ tự ưu tiên giữa các phương án còn lại
đo hai phương án trên cùng điều kiện
loại phương án trượt ngưỡng rồi chọn theo ưu tiên
ghi ADR kèm điều kiện đảo ngược
:::

:::monsport docs/en/adr/2026/10/2026-10-18-0004-su-kien-phong-cho-qua-postgres-notify.md
ADR 0004 của MONSPORT là một ví dụ ngắn đúng hình dạng này. Bối cảnh có con số: phòng chờ phải cập nhật trong 2 giây, Cloud Run chạy tối đa 2 instance.

Ba phương án được ghi:

- Bộ phát sự kiện trong bộ nhớ: hỏng khi có 2 instance.
- `LISTEN/NOTIFY` của Postgres, gọi từ trigger.
- Redis hoặc Cloud Pub/Sub: thêm dịch vụ và chi phí.

Quyết định là phương án hai. `NOTIFY` chỉ phát sau khi commit, tới được cả hai instance, không thêm hạ tầng.
:::

:::pitfall Chọn công nghệ rồi viết ràng buộc cho khớp
Ràng buộc viết sau sẽ luôn ủng hộ thứ bạn đã thích. Chốt chúng và thứ tự ưu tiên trước khi đo.
:::

:::pitfall ADR không nói khi nào xem lại
"Chọn A vì đơn giản" đúng tới lúc nào? Không ai biết, nên không ai dám đổi, hoặc đổi mà không biết mình đang bỏ lý do gì.
:::

## Khi nào không cần

- Quyết định đảo lại trong một buổi: cứ làm, ghi một dòng trong PR.
- Chỉ một cách qua được ràng buộc: ghi ràng buộc, không cần bịa phương án hai.
- Chưa có dữ liệu để đo và thử rất rẻ: thử trước, ghi ADR sau khi có số.

Viết ADR cho mọi thay đổi nhỏ làm không ai đọc nữa. Dành nó cho thứ tốn kém khi đảo: nơi lưu dữ liệu, ranh giới dịch vụ, giao thức giữa các bên.

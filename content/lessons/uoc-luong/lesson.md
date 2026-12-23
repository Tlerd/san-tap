# doan

## 20:00 chủ nhật, biểu đồ nói "rảnh" mà khách nói "sập"

App đặt sân của bạn mở lịch tuần mới đúng 20:00 mỗi chủ nhật. Câu lạc bộ nào cũng canh giờ đó. Tuần này có 40 tin nhắn than app quay mãi rồi báo lỗi.

Bạn mở dashboard. Cả ngày có 518.400 request, tức trung bình 6 request mỗi giây (số ví dụ). Server của bạn từng chịu được 100 request mỗi giây khi thử tải. Trên giấy thì dư hơn mười lần.

Bạn đếm lại access log theo từng phút. Phút 20:00 có 18.000 request.

:::predict
q: Phút đó server nhận trung bình bao nhiêu request mỗi giây, so với sức chịu 100 request mỗi giây?
- Khoảng 6 request mỗi giây, vì dashboard đã tính đủ mọi request trong ngày
- Khoảng 100 request mỗi giây, vì server không thể nhận nhiều hơn sức của nó
* Khoảng 300 request mỗi giây, gấp ba sức chịu, nên hàng chờ dài ra
- Khoảng 18.000 request mỗi giây, vì mọi người bấm cùng một lúc
why: 18.000 chia cho 60 giây là **300 req/s**. Trung bình cả ngày trộn một phút cháy máy với hàng nghìn phút vắng, nên đỉnh biến mất. Server không quyết định được có bao nhiêu request đến. Phần làm không kịp thì xếp hàng.
:::

Hãy xem hàng chờ lớn lên thế nào khi request đến nhanh hơn sức làm.

:::sim queue-latency
Giữ 10 worker và 100ms, tức sức làm 100 req/s. Chạy ở λ = 60, rồi kéo lên 150. So sánh "Đang chờ" và p99. Ở λ = 80, đọc ô "L đo trực tiếp" và "λ × W".
:::

# hieu

## Bắt đầu bằng cửa sổ đủ ngắn

Một con số trung bình luôn đi kèm một **cửa sổ** (window): khoảng thời gian bạn gộp lại để chia. Cửa sổ dài hơn đợt dồn thì đợt dồn bị san phẳng.

| Cửa sổ (số ví dụ) | Cách tính | Kết quả |
|---|---|---|
| Cả ngày | 518.400 / 86.400 giây | 6 req/s |
| Giờ 20:00 | (18.000 + 59 × 600) / 3.600 giây | khoảng 15 req/s |
| Phút 20:00 | 18.000 / 60 giây | 300 req/s |

Cùng một lượng khách, ba câu chuyện khác nhau. Với app web, đếm theo phút là điểm bắt đầu hợp lý. Đợt dồn chỉ kéo vài giây thì đếm theo giây.

Đỉnh có **nguyên nhân**: giờ mở lịch, một tin đẩy thông báo, một giải đấu. Hãy dự báo đỉnh theo nguyên nhân đó. Số thành viên tăng gấp đôi thì đỉnh 20:00 có thể gấp đôi, dù đường trung bình gần như không nhúc nhích.

Một bản mô tả tải dùng được cần ít nhất sáu dòng:

- Lượng request mỗi ngày.
- Đỉnh theo phút.
- Đợt dồn: cao bao nhiêu, kéo bao lâu, lặp lại khi nào.
- Tỉ lệ đọc và ghi **ở lúc đỉnh**.
- Kích thước request và response.
- Thứ làm tải tăng trong sáu tháng tới.

## Little's Law: từ "mỗi giây" sang "cùng lúc"

Server không hết sức vì "300 request mỗi giây". Nó hết sức khi có quá nhiều request **đang dở cùng lúc** (in-flight). Mỗi request dở giữ một goroutine, bộ nhớ, và thường một kết nối database.

**Little's Law** nối hai con số đó:

```text title="Little's Law"
L = λ × W
L: số request trung bình đang ở trong hệ thống
λ: tốc độ request đến (mỗi giây)
W: thời gian trung bình một request ở lại (giây)
```

Nghĩ tới quầy nhận vợt: mỗi phút có 6 người tới, mỗi người đứng 2 phút, thì quầy luôn có khoảng 12 người. Phép so sánh này hỏng khi hàng cứ dài mãi: luật chỉ đúng khi hệ thống ổn định, số ra đuổi kịp số vào.

Với app của bạn: λ = 300, W = 80ms = 0,08 giây. Vậy L = 300 × 0,08 = **24** request đang dở.

Chú ý ba điểm:

- W là **trung bình**, không phải p99. (p99 là mốc mà 99% request nhanh hơn nó.)
- W là thời gian của request thật, gồm cả lúc chờ database. Đo `GET /health` thì W chỉ vài mili giây và mọi phép tính sau đó sai.
- W thay đổi theo tải. Database chậm làm W từ 80ms lên 400ms thì L nhảy từ 24 lên 120, dù λ không đổi.

## Từ L ra số instance

Một **instance** là một bản chạy của app. Bạn cần biết một instance giữ được bao nhiêu request cùng lúc mà vẫn đủ nhanh. Số này phải đo bằng load test (bắn tải giả) với đúng hỗn hợp request thật. Ví dụ đo được 10.

Bạn không dùng hết 10. Bạn chừa **headroom**, phần dự phòng cho đợt dồn, cho sai số, cho lúc deploy. Đặt mức dùng mục tiêu 60%, tức mỗi instance gánh 6.

```text title="Số instance (số ví dụ)"
cần = làm_tròn_lên( L / (10 × 0,6) ) = làm_tròn_lên( 24 / 6 ) = 4
thêm 1 bản dự phòng (N+1)          = 5
```

**N+1** nghĩa là chết một bản thì số còn lại vẫn đủ. Con số 60% là lựa chọn của đội, không phải chuẩn. Tải càng thất thường thì càng nên chừa nhiều.

## Dung lượng và băng thông

**Dung lượng** (storage) tính từ tốc độ ghi:

```text title="Dung lượng một năm (số ví dụ)"
3.000 đơn/ngày × 600 byte × 2 (index) × 365 = khoảng 1,3 GB
```

Hệ số 2 là phần index và phụ phí của database. Hãy lấy nó từ một bảng thật đang chạy: chia tổng kích thước bảng cho số dòng. Con số trên chưa gồm backup, replica và log, thường lớn hơn chính bảng.

**Băng thông** (bandwidth) có hai câu hỏi khác nhau:

- Đường truyền lúc đỉnh có đủ không? Lấy đỉnh: 300 × 20 KB = 6 MB/s.
- Cuối tháng trả bao nhiêu tiền? Lấy **tổng**: 518.400 × 20 KB × 30 ngày = khoảng 310 GB.

Lấy đỉnh nhân cho cả tháng sẽ ra gần 16 TB, sai hơn năm mươi lần.

## Bảng giả định và ràng buộc

Mọi số ở trên đều dựa vào giả định. Hãy viết chúng ra:

| Giả định | Giá trị (ví dụ) | Nguồn | Cách kiểm tra |
|---|---|---|---|
| Đỉnh theo phút | 300 req/s | access log | đếm mỗi tuần |
| W trung bình | 80ms | đo ở giờ đỉnh | dashboard |
| Mỗi instance | 10 cùng lúc | load test | thử lại khi code đổi nhiều |
| Byte mỗi đơn | 600, hệ số 2 | đo bảng | truy vấn kích thước bảng |

**Ràng buộc** (constraint) là thứ không được vượt, ví dụ ngân sách hoặc số kết nối của database. Phương án vi phạm ràng buộc bị loại, dù nó nhanh.

:::key
Tải không phải là một con số trung bình. Hãy lấy **đỉnh theo phút**, rồi dùng **L = λ × W** để biết bao nhiêu request dở dang cùng lúc.
:::

# lam-theo

## Đếm đỉnh từ log bằng Go

:::walk go peak.go
// times: thời điểm của từng request, lấy từ access log.
func PeakPerMinute(times []time.Time) (time.Time, float64) {
	counts := map[time.Time]int{}
	for _, t := range times {
		counts[t.Truncate(time.Minute)]++
	}

	var at time.Time
	best := 0
	for minute, n := range counts {
		if n > best || (n == best && minute.Before(at)) {
			at, best = minute, n
		}
	}
	return at, float64(best) / 60
}
---
3-6 | `Truncate` cắt giờ xuống đầu phút. Mọi request cùng phút rơi vào cùng một khóa.
8-14 | Tìm phút đông nhất. Thứ tự duyệt map trong Go không cố định, nên hòa thì chọn phút sớm hơn.
15 | Chia cho 60 để có req/s. Đây là trung bình **trong** phút đó, giây đông nhất còn có thể cao hơn.
:::

:::parsons go
prompt: Xếp các bước ước lượng theo đúng thứ tự, từ log tới số instance.
đếm request theo từng phút
lambda := phútĐôngNhất / 60
W := thời gian xử lý trung bình đo lúc đông
L := lambda * W
n := làm_tròn_lên(L / (sức_mỗi_instance * mức_mục_tiêu))
n := n + 1 // dự phòng một bản chết
load test để kiểm tra lại giả định
:::

:::monsport docs/en/van-hanh/2026/10/2026-10-17-deploy-gcp.md
MONSPORT deploy lên Cloud Run với các giới hạn viết rõ:

```bash
gcloud run deploy monsport --source . --region=$Region --memory=512Mi --max-instances=2 --concurrency=60
```

(Lệnh đã lược bớt vài cờ.) Mỗi instance giữ tối đa 60 request, cả app tối đa 2 × 60 = 120. Mỗi instance có pool 6 kết nối database (`prisma.service.ts`), tức 12 kết nối.

Thử tính theo Little: nếu một request giữ kết nối 20ms (giả định), 12 kết nối phục vụ được khoảng 600 request mỗi giây. Tài liệu deploy cũng ghi rõ con số 60 là ước đoán, **chưa qua load test**.
:::

:::pitfall Đo nhầm thứ dễ đo
Bắn tải vào `GET /health` được 2.000 req/s không nói gì về API đặt sân. API đó chờ database hàng chục mili giây. Sức của một máy phụ thuộc request nó làm.
:::

:::pitfall Thêm instance khi nghẽn ở database
Nếu W tăng vì database chậm, thêm instance chỉ gửi thêm câu query vào chỗ đang nghẽn. Trước khi thêm máy, hãy hỏi: W tăng ở đâu?
:::

## Khi nào không cần ước lượng kỹ

- Công cụ nội bộ vài chục người dùng: một instance và một database nhỏ là đủ, đo sau.
- Tính năng thử nghiệm sẽ bỏ sau hai tuần.
- Bạn đã có số đo thật của đúng luồng đó. Số đo thắng ước lượng.

Ước lượng chỉ cần đúng **bậc độ lớn**: 5 instance hay 50. Đừng tốn một ngày để phân biệt 5 và 6. Sau tuần chạy đầu tiên, so số thật với bảng giả định và sửa dòng sai.

# doan

## Chuyển database xong, trang lịch mất 6 giây

Chuyện giả định, mọi số là ví dụ. Trang "Lịch hôm nay" hiện 20 sân. Code lấy danh sách sân, rồi với mỗi sân hỏi thêm hai lần: giá và các lượt đã đặt.

Tổng là 1 + 20 × 2 = **41** câu query, chạy nối tiếp. Trước đây app và database ở cùng datacenter, trang nhanh. Sau một lần tạo lại database, nó nằm ở châu lục khác. Code không đổi một dòng.

**Round trip** (vòng đi-về) là thời gian gửi một câu hỏi và nhận câu trả lời.

:::predict
q: Trong cùng datacenter một vòng mất cỡ 0,5 ms, xuyên lục địa cỡ 150 ms. Trang giờ mất cỡ bao lâu chỉ riêng cho các vòng?
- Khoảng 150 ms, vì mạng chỉ tốn một lần lúc mở kết nối
- Khoảng 600 ms, vì database chạy nhiều query cùng lúc
* Khoảng 6 giây, vì 41 vòng nối tiếp, vòng sau chờ vòng trước
- Khoảng 20 ms, vì query đơn giản thì khoảng cách không đáng kể
why: 41 × 150 ms = **6,15 giây**. Cùng datacenter thì 41 × 0,5 ms = 20,5 ms. Câu query có nhanh tới đâu cũng vẫn phải trả đủ quãng đường, 41 lần.
:::

Muốn đoán được chuyện này trước khi nó xảy ra, bạn cần vài con số trong đầu.

:::sim latency-ladder
Kéo "Bạn đoán" rồi bấm "Mở đáp án". Ở "Ghép một request", ban đầu vòng trong datacenter chiếm phần lớn nhất. Bấm + một lần ở "Đọc ngẫu nhiên SSD" và xem ngôi sao chuyển chỗ. Số trong mô hình là ví dụ.
:::

# hieu

## Bảng gốc và ai viết ra nó

Peter Norvig đưa một bảng thời gian xấp xỉ trên máy PC vào bài "Teach Yourself Programming in Ten Years". Jeff Dean, kỹ sư Google, trình chiếu bản quen thuộc "Numbers Everyone Should Know" ở hội nghị LADIS 2009.

| Thao tác (Dean, 2009) | Thời gian |
|---|---|
| Đọc cache L1 | 0,5 ns |
| Đọc RAM | 100 ns |
| Gửi 2 KB qua mạng 1 Gbps | 20.000 ns = 20 µs |
| Đọc 1 MB liên tiếp từ RAM | 250 µs |
| Một vòng trong cùng datacenter | 500 µs |
| Disk seek (đầu đọc đĩa quay tìm chỗ) | 10 ms |
| Đọc 1 MB liên tiếp từ đĩa quay | 20 ms |
| Gói tin California, Hà Lan và về | 150 ms |

1 ms là 1.000 µs, 1 µs là 1.000 ns. Bảng 2009 này không có SSD.

## Nhớ bậc, đừng nhớ số

**Bậc độ lớn** là nấc gấp 10. Điều đáng nhớ là các thứ cách nhau mấy bậc:

- RAM chậm hơn L1 **hàng trăm lần**. Bài bộ nhớ đã giải thích cache.
- Một vòng trong datacenter bằng khoảng **5.000 lần** đọc RAM: 500.000 / 100.
- Một vòng xuyên lục địa bằng **300 vòng** trong datacenter: 150 / 0,5.
- Disk seek bằng **20 vòng** trong datacenter.

Máy bạn đo ra 80 ns hay 120 ns cho RAM cũng không đổi quyết định nào. Sai một bậc thì có.

:::scene memory-tower
Mở tab "Thử thay đổi". Ở "Chọn thí nghiệm" chọn "Đọc ở từng tầng". Lần lượt chọn "RAM", "SSD", "Datacenter", "Lục địa khác" ở "Tầng cần đọc", bấm "Đọc dữ liệu" và đọc ô "So với L1". Cảnh dùng L1 = 1 ns, gấp đôi số của Dean, nên tỷ lệ chỉ bằng một nửa.
:::

## Con số đã đổi thế nào

Colin Scott làm một bảng tương tác, kéo thanh để xem từng năm tới 2020. Đây là **mô hình** nội suy xu hướng, không phải số đo.

| Thứ | Theo mô hình |
|---|---|
| Đọc RAM | đứng ở khoảng 100 ns từ năm 2000 |
| Đọc ngẫu nhiên SSD | khoảng 16 µs từ khoảng 2014 |
| Băng thông mạng và ổ đĩa | tiếp tục tăng gấp đôi sau vài năm |
| Vòng datacenter, vòng xuyên lục địa | giữ cố định 0,5 ms và 150 ms |

Sim và scene dùng 100 µs cho SSD, còn mô hình này ghi 16 µs. Cả hai đều chậm hơn RAM hơn trăm lần, nên lời khuyên giữ nguyên.

Bài học: **độ trễ** (chờ bao lâu cho byte đầu) giảm chậm. **Băng thông** (mỗi giây chuyển được bao nhiêu) tăng nhanh hơn nhiều. Vì vậy gộp nhiều thứ vào một chuyến ngày càng lời. Khoảng cách địa lý thì không mua được: tín hiệu có tốc độ giới hạn.

## Ước lượng bằng ba bước

1. Liệt kê thao tác của một request: bao nhiêu lần, loại gì.
2. Cộng phần **nối tiếp**. Phần **song song** (gửi cùng lúc) chỉ tính cái lâu nhất.
3. Tìm phần lớn nhất. Sửa nó trước.

Dean cho ví dụ trang 30 ảnh thu nhỏ, mỗi ảnh đọc từ 256 KB trên đĩa 30 MB/s.

```text title="Theo slide của Dean, 2009"
Đọc lần lượt:  30 × 10 ms seek + 30 × 256 KB / (30 MB/s) = khoảng 560 ms
Đọc song song: 10 ms seek + 256 KB / (30 MB/s)           = khoảng 18 ms
```

Ông ghi thêm rằng con số song song bỏ qua độ dao động, thực tế chừng 30 tới 60 ms. Chờ 30 việc nghĩa là chờ việc **chậm nhất**.

Áp vào trang lịch, với vòng 0,5 ms:

| Thiết kế | Vòng nối tiếp | Cùng datacenter | Xuyên lục địa |
|---|---|---|---|
| 41 query lần lượt | 41 | 20,5 ms | 6,15 s |
| Hỏi sân, rồi 40 query cùng lúc | 2 | 1 ms | 300 ms |
| Một query gộp | 1 | 0,5 ms | 150 ms |

Bảng chỉ tính mạng, chưa tính thời gian database làm việc. Hàng giữa còn giả định có đủ 40 kết nối. Pool 6 kết nối thì phải đi 7 đợt, cộng đợt đầu là 8 vòng. Bài ước lượng đã dạy số request dở dang và pool.

Kiểu "1 query rồi N query" này có tên **N+1**.

## Chỗ bảng số không giúp

Bảng cho **sàn** thời gian của trường hợp thuận lợi. Nó không tính hàng chờ, khóa, hay query quét cả bảng. Một query thiếu index có thể tốn hơn mọi vòng mạng cộng lại. Dùng bảng để loại thiết kế tệ sớm, rồi **đo** thiết kế còn lại.

:::key
Đếm số **vòng đi-về nối tiếp** trước khi tối ưu bất cứ thứ gì trong CPU. Một vòng mạng đắt bằng hàng nghìn lần đọc RAM.
:::

# lam-theo

## Trang lịch còn hai vòng

:::walk go calendar.go
func loadBusy(ctx context.Context, db *sql.DB, courtIDs []int64, day time.Time) (map[int64][]Slot, error) {
	const q = `SELECT court_id, start_at, end_at FROM booking
		WHERE court_id = ANY($1) AND start_at >= $2 AND start_at < $3`
	rows, err := db.QueryContext(ctx, q, courtIDs, day, day.AddDate(0, 0, 1))
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	busy := make(map[int64][]Slot)
	for rows.Next() {
		var id int64
		var s Slot
		if err := rows.Scan(&id, &s.Start, &s.End); err != nil {
			return nil, err
		}
		busy[id] = append(busy[id], s)
	}
	return busy, rows.Err()
}
---
2-4 | Một query cho **mọi** sân. `ANY($1)` nhận cả danh sách id (driver pgx chuyển slice thành mảng PostgreSQL).
10-18 | Chia kết quả theo sân trong RAM. Vài trăm thao tác map rẻ hơn rất nhiều so với một vòng mạng.
19 | Kiểm tra `rows.Err()`: vòng lặp có thể dừng vì lỗi mạng chứ không phải hết dòng.
:::

Giá của sân lấy cùng query danh sách sân bằng `JOIN`. Vậy còn 2 vòng thay vì 41. Bản đơn giản này bỏ qua trạng thái đơn đã hủy.

:::parsons go
prompt: Xếp các bước khi một trang bị báo chậm và bạn nghi do đi lại quá nhiều.
ghi log mọi query của một request
đếm số vòng phải chờ nối tiếp
nhân số vòng với độ trễ mạng đo được
so kết quả với tổng thời gian của request
gộp hoặc chạy song song phần chiếm nhiều nhất
đo lại cùng request để xác nhận
:::

:::monsport apps/api-rs/src/modules/venues/availability_service.rs
Để tính giờ trống của một sân, MONSPORT chỉ gửi **một** query. Câu đó lấy giờ mở cửa và các lượt đang giữ chỗ cùng lúc. Phần đầu của nó:

```sql
SELECT c.id::text, v."opensAt", v."closesAt", b."startAt", b."endAt"
FROM "Court" c JOIN "Venue" v ON v.id = c."venueId"
LEFT JOIN LATERAL (...)
```

`LEFT JOIN LATERAL` là phép nối mà truy vấn con được dùng cột của dòng bên trái. `LEFT` giữ lại sân chưa có ai đặt. Nhờ vậy code phân biệt được "sân trống" với "không có sân". Phần tính khoảng trống làm trong RAM của app.
:::

:::pitfall Gộp mọi thứ thành một câu khổng lồ
Nối nhiều bảng một-nhiều trong một câu làm số dòng nhân lên nhau. Bạn đổi vài vòng mạng lấy hàng nghìn dòng thừa. Hai ba query rõ ràng thường đủ tốt.
:::

:::pitfall Đo trên máy mình rồi tin
Trên laptop, app và database nói chuyện qua loopback, gần như không mất thời gian. N+1 chỉ lộ ra khi có mạng thật ở giữa.
:::

## Khi nào chưa cần bận tâm

- Trang nội bộ, ít người, đang nhanh đủ dùng: đừng viết lại cho đẹp số.
- Số vòng nhỏ và database là chỗ chậm: hãy xem index trước.
- Gọi song song làm cạn pool kết nối, khiến request khác phải chờ.

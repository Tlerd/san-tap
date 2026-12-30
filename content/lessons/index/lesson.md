# doan

## Trang lịch sân chậm dần theo tháng

Tháng đầu, trang "giờ trống" mở trong 30 mili giây. Một năm sau, nó mất 3 giây (số ví dụ). Code không đổi. Thứ đổi là bảng `booking`: từ 1.000 dòng lên 2.000.000 dòng.

Trang chỉ cần booking của một sân trong một ngày, khoảng 15 dòng. Câu truy vấn là:

```sql
SELECT start_at, end_at FROM booking
WHERE court_id = 3 AND start_at >= '2026-11-20' AND start_at < '2026-11-21';
```

:::predict
q: Bảng không có index nào ngoài khóa chính. Để tìm ra 15 dòng đó, database làm gì?
- Nhảy thẳng tới 15 dòng nhờ khóa chính
- Đọc các dòng mới nhất rồi dừng khi đủ 15
* Đọc cả 2.000.000 dòng và thử điều kiện trên từng dòng
- Hỏi ứng dụng xem dòng nằm ở đâu
why: Khóa chính chỉ giúp tìm theo `id`. Không có gì sắp theo `court_id` hay `start_at`, nên database phải xem mọi dòng. Đó là lý do thời gian tăng cùng kích thước bảng.
:::

:::sim btree-lookup
Kéo "Số dòng trong bảng booking" từ 10 lên 10 triệu và so hai thanh. Rồi bấm "Bước" để tìm một khóa trong cây nhỏ.
:::

# hieu

## Đĩa đọc theo trang, không theo dòng

Database không đọc từng dòng từ đĩa. Nó đọc từng **trang** (page), một khối có kích thước cố định. PostgreSQL dùng 8 kB. SQLite mặc định 4 kB. Một trang chứa nhiều dòng.

Vì vậy chi phí của một truy vấn gần như là **số trang phải đọc**. Đọc cả bảng gọi là **full scan** (PostgreSQL gọi là *Seq Scan*). Giả sử một trang chứa 100 dòng, 2.000.000 dòng là 20.000 trang.

## B-tree: mục lục nhiều tầng

**Index** là cấu trúc riêng, sắp xếp theo một hay vài cột, trỏ về dòng thật. Loại phổ biến nhất là **B-tree**, một cây cân bằng.

Hãy nghĩ tới bảng chỉ dẫn ở một khu thể thao lớn: biển tầng một chỉ tới dãy, biển dãy chỉ tới sân. Khác ở chỗ, cây tự chia lại khi đầy, còn biển thì phải sơn lại bằng tay.

Cách cây hoạt động:

1. **Gốc** giữ vài mốc, mỗi mốc ngăn hai nhánh.
2. **Nút trong** làm tiếp việc đó, hẹp dần.
3. **Lá** giữ khóa đã sắp xếp, kèm địa chỉ dòng. Các lá nối nhau theo thứ tự.

Mỗi trang index giữ hàng trăm khóa, nên cây rất thấp. Với ví dụ 200 khóa một trang, 2.000.000 dòng chỉ cần 3 tầng. Tìm một dòng đọc 3 trang index và 1 trang bảng, thay vì 20.000 trang.

Vì lá nối nhau theo thứ tự, B-tree giỏi cả truy vấn **khoảng**: tìm điểm đầu, rồi đi ngang tới điểm cuối. Nó cũng giúp `ORDER BY` khỏi phải sắp xếp lại.

## Index ghép: thứ tự cột là tất cả

`CREATE INDEX ON booking (court_id, start_at)` sắp theo sân trước. Trong cùng một sân, mới sắp theo giờ. Giống danh bạ sắp theo họ rồi theo tên.

| Điều kiện | Index `(court_id, start_at)` |
|---|---|
| `court_id = 3` | dùng được: một đoạn liền nhau |
| `court_id = 3 AND start_at >= ...` | dùng cả hai cột, đoạn rất hẹp |
| `start_at >= ...` | gần như không: giờ rải khắp các sân |
| `court_id > 3 AND start_at = ...` | chỉ cột đầu thu hẹp được |

Quy tắc: các cột so **bằng** đứng trước, cột so **khoảng** đứng sau. Sau cột khoảng đầu tiên, các cột tiếp theo không thu hẹp đoạn đọc nữa.

PostgreSQL 18 có **skip scan**, đôi khi dùng được cột sau khi cột trước có ít giá trị. Đừng dựa vào nó khi thiết kế.

:::scene btree-index {"index":"court","query":"courtTime"}
Đổi "Index đang có" giữa "sân rồi giờ" và "giờ rồi sân", xem số trang phải đọc đổi theo.
:::

## Đừng bọc cột trong phép tính

Index sắp theo giá trị `start_at`, không theo `date(start_at)`. Viết `WHERE date(start_at) = '2026-11-20'` thì database phải tính `date` cho từng dòng.

Hãy để cột đứng một mình, và biến đổi phía giá trị:

```sql
WHERE start_at >= '2026-11-20' AND start_at < '2026-11-21'
```

Cũng vậy với `price / 1000 > 100`: viết `price > 100000`. Nếu buộc phải tính, database cho phép tạo index trên chính biểu thức đó.

## Index phủ kín

Bình thường, tìm trong index xong còn phải đọc dòng thật. Nếu index chứa **mọi cột** truy vấn cần, bước đó bỏ được. Đây là **covering index**, index phủ kín.

SQLite ghi `USING COVERING INDEX`. PostgreSQL gọi là *Index Only Scan*, và có `INCLUDE (end_at)` để gắn thêm cột không dùng làm khóa. PostgreSQL vẫn có thể phải đọc bảng khi trang vừa bị sửa, để biết dòng nào còn hiệu lực.

## Cái giá của index

- Mỗi `INSERT` phải ghi thêm vào **từng** index. `UPDATE` cột có index cũng vậy.
- Index chiếm đĩa và chỗ trong RAM.
- Ở PostgreSQL, `CREATE INDEX` thường chặn ghi vào bảng tới khi xong. `CREATE INDEX CONCURRENTLY` không chặn ghi, nhưng chậm hơn và không chạy trong transaction.

Cột có ít giá trị, như `status` với một nửa bảng là `CONFIRMED`, đứng một mình thì index ít giúp. Đọc nửa bảng qua index còn tốn hơn quét thẳng.

:::key
Index là dữ liệu **đã sắp sẵn**. Nó giúp khi điều kiện của bạn chọn được một đoạn liền và hẹp theo đúng thứ tự cột.
:::

# lam-theo

## Hỏi database nó định làm gì

Đừng đoán. **EXPLAIN** cho xem kế hoạch chạy. Trên SQLite là `EXPLAIN QUERY PLAN`:

:::walk go explain.go
func Plan(ctx context.Context, db *sql.DB, query string, args ...any) ([]string, error) {
	rows, err := db.QueryContext(ctx, "EXPLAIN QUERY PLAN "+query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var steps []string
	for rows.Next() {
		var id, parent, unused int
		var detail string
		if err := rows.Scan(&id, &parent, &unused, &detail); err != nil {
			return nil, err
		}
		steps = append(steps, detail)
	}
	return steps, rows.Err()
}
---
2 | `query` ghép vào chuỗi, nên chỉ truyền câu lệnh do chính bạn viết. Giá trị của người dùng vẫn đi qua `args`.
9-10 | SQLite trả bốn cột. Cột cuối, `detail`, là câu mô tả đọc được.
11-14 | Gom từng bước. `SCAN booking` là đọc cả bảng. `SEARCH booking USING INDEX ...` là đi theo index.
:::

Trong ngoặc sau tên index là các cột thật sự thu hẹp việc tìm, ví dụ `(court_id=? AND start_at>?)`. Thiếu `start_at` trong ngoặc nghĩa là cột đó chỉ được lọc sau.

Trên PostgreSQL, dùng `EXPLAIN` hoặc `EXPLAIN (ANALYZE, BUFFERS)`. Nhớ rằng `ANALYZE` **chạy thật** câu lệnh, kể cả `DELETE`. Kế hoạch còn phụ thuộc kích thước dữ liệu, nên hãy thử trên dữ liệu giống thật.

## Tìm một khóa trong B-tree

:::parsons go
prompt: Xếp các bước tìm booking theo khóa trong một B-tree.
node := root
for !node.IsLeaf() {
	node = node.ChildFor(key)
}
rowID, found := node.Lookup(key)
if !found { return ErrNotFound }
return table.Read(rowID)
:::

:::monsport apps/api/prisma/migrations/20261205100000_booking_stats_indexes/migration.sql
MONSPORT thêm index cho trang thống kê của admin:

```sql
SET LOCAL lock_timeout = '1s';
SET LOCAL statement_timeout = '5s';
CREATE INDEX "Booking_source_createdAt_idx" ON "Booking"("source", "createdAt");
CREATE INDEX "Booking_startAt_idx" ON "Booking"("startAt");
```

Cột so bằng (`source`) đứng trước cột khoảng (`createdAt`). `startAt` có index riêng vì thống kê lọc theo giờ mà không nêu sân, nên index `(courtId, startAt)` không giúp. Hai dòng `SET LOCAL` làm migration bỏ cuộc sớm thay vì chặn app lâu. Chú thích trong file ghi rõ: không dùng được `CONCURRENTLY` vì Prisma chạy trong transaction.
:::

:::pitfall Thêm index cho mọi cột
Năm index một cột không bằng một index ghép đúng thứ tự. Mỗi index thừa làm mọi lần ghi chậm thêm. Thêm index vì một truy vấn cụ thể đã đo.
:::

:::pitfall Thử trên bảng 10 dòng
Bảng nhỏ nằm gọn trong một trang, quét thẳng là rẻ nhất. Database bỏ qua index và bạn tưởng index hỏng.
:::

## Khi nào chưa cần index

- Bảng nhỏ, vài trang.
- Truy vấn trả phần lớn bảng, như báo cáo cả năm.
- Bảng ghi rất nhiều mà hiếm khi đọc, như log thô.
- Khóa chính và `UNIQUE` đã có index sẵn. Đừng tạo thêm bản trùng.

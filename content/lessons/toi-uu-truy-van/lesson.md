# doan

## Index đã có, trang vẫn mất 4 giây

Chuyện giả định, số là ví dụ. Trang "đơn của tôi" nhanh suốt nhiều tháng. Tối qua bạn nhập 500.000 đơn cũ từ file Excel. Sáng nay trang mất 4 giây.

Index trên `booking(court_id, start_at)` vẫn còn. Bạn chạy `EXPLAIN ANALYZE` và thấy một dòng:

```text
Seq Scan on booking  (rows=20) (actual rows=48000 loops=1)
```

(Dòng đã lược bớt. `rows` đầu là ước lượng, `actual rows` là số thật.)

:::predict
q: Dấu hiệu nào đáng ngờ nhất ở dòng này?
- Có chữ `Seq Scan`, vì quét cả bảng lúc nào cũng sai
* Ước lượng 20 dòng mà thật là 48.000, lệch 2.400 lần
- `loops=1`, vì một truy vấn nên lặp nhiều hơn
- Không có chữ `Index`, nên index đã bị hỏng
why: Planner chọn cách chạy dựa trên **ước lượng**. Ước lượng sai 2.400 lần thì lựa chọn dựa trên nó khó mà đúng. Quét cả bảng tự nó không phải lỗi: khi cần phần lớn bảng, đó là cách rẻ nhất.
:::

Bài index đã dạy cây B-tree và thứ tự cột. Bài này dạy cách **điều tra** khi đã có index mà vẫn chậm.

:::sim btree-lookup
Kéo "Số dòng trong bảng booking" xuống mức nhỏ nhất để thấy quét cả bảng thắng index. Sim chỉ đếm trang cho một dòng cần tìm, không mô phỏng thống kê hay join.
:::

# hieu

## Bước 0: chọn đúng câu để sửa

Đừng sửa câu bạn **nghĩ** là chậm. PostgreSQL có extension `pg_stat_statements` cộng dồn thống kê cho từng dạng câu lệnh. Muốn dùng, phải nạp nó qua `shared_preload_libraries` và khởi động lại server.

Cột đáng nhìn đầu tiên là `total_exec_time`, không phải `mean_exec_time`:

| Câu | Mỗi lần | Số lần một ngày | Tổng |
|---|---|---|---|
| Báo cáo tháng | 2.000 ms | 20 | 40 giây |
| Đọc giờ trống | 15 ms | 200.000 | 3.000 giây |

(Số ví dụ.) Câu 15 ms tốn gấp 75 lần câu 2 giây.

## Bước 1: đọc cây kế hoạch

`EXPLAIN` in ra một **cây**. Nút thụt vào sâu hơn là con, chạy để nuôi nút cha. Đọc từ trong ra ngoài.

```text
Nested Loop  (rows=5) (actual rows=4800 loops=1)
  ->  Index Scan on booking  (rows=5) (actual rows=4800 loops=1)
  ->  Index Scan on court  (rows=1) (actual time=0.004 rows=1 loops=4800)
```

Số trong nút con lặp là **trung bình mỗi lần**. Muốn tổng phải nhân `loops`: 0,004 ms × 4800 = 19,2 ms.

`EXPLAIN ANALYZE` **chạy thật** câu lệnh. Với `UPDATE` hay `DELETE`, bọc trong `BEGIN ... ROLLBACK`. Thêm `BUFFERS` để biết đọc bao nhiêu trang từ cache và từ đĩa.

## Các kiểu quét

| Nút | Làm gì | Thắng khi |
|---|---|---|
| Seq Scan | Đọc mọi trang của bảng | Cần phần lớn bảng, hoặc bảng nhỏ |
| Index Scan | Đi index, nhảy tới từng dòng | Cần rất ít dòng |
| Bitmap Heap Scan | Gom vị trí từ index, rồi đọc trang theo thứ tự | Số dòng vừa phải, rải rác |
| Index Only Scan | Lấy đủ từ index | Index đủ cột và trang đã "visible" |

**Selectivity** là phần dòng mà điều kiện giữ lại. Lọc còn 0,1% thì index thắng. Lọc còn 60% thì nhảy lung tung qua index đắt hơn đọc thẳng.

Đừng quên dòng `Filter` và `Rows Removed by Filter`. Index tìm ra nhiều dòng rồi bỏ gần hết nghĩa là index chưa khớp điều kiện.

:::scene btree-index {"index":"court","query":"court"}
Lấy một phần tư bảng: chạy "Qua index" rồi "Quét cả bảng", xem cách nào đọc ít trang hơn.
:::

## Thống kê cũ

Planner không đếm bảng mỗi lần. Nó dùng **thống kê** lấy mẫu do `ANALYZE` ghi lại. Tiến trình **autovacuum** tự chạy `ANALYZE` khi bảng đổi đủ nhiều, nhưng không ngay lập tức.

Sau khi nạp hàng loạt, hãy chạy `ANALYZE booking;`. Lệnh này rẻ hơn nhiều so với việc đi thêm index để chữa một ước lượng sai.

Ước lượng cũng có thể sai khi hai cột liên quan nhau, như `venue_id` và `court_id`. PostgreSQL có `CREATE STATISTICS` cho trường hợp đó.

## Ba cách ghép bảng

- **Nested Loop**: với mỗi dòng bên ngoài, tìm bên trong. Tốt khi bên ngoài ít dòng và bên trong có index.
- **Hash Join**: dựng bảng băm từ một bên, dò bằng bên kia. Tốt cho hai tập lớn, điều kiện bằng.
- **Merge Join**: hai bên đã sắp theo khóa, đi song song như trộn hai xấp bài.

Trong ví dụ trên, planner tưởng có 5 dòng nên chọn Nested Loop. Thật ra có 4.800, nên bên trong chạy 4.800 lần. Sửa ước lượng thì planner tự chọn lại. Đừng ép kiểu join.

## Index một phần

Job hết hạn đơn chỉ quan tâm đơn `PENDING`, giả sử 1% bảng. **Partial index** chỉ chứa dòng thỏa điều kiện:

```sql
CREATE INDEX booking_pending_deadline ON booking (confirm_deadline)
WHERE status = 'PENDING';
```

Index nhỏ, ít phải cập nhật. Đổi lại, truy vấn phải có điều kiện mà database suy ra được từ `WHERE` của index.

## Phân trang: OFFSET đọc rồi vứt

`LIMIT 20 OFFSET 100000` bắt server tính đủ 100.000 dòng rồi bỏ đi. Trang càng sâu càng chậm. Đơn mới chèn vào còn làm khách thấy lặp hoặc sót dòng.

**Keyset pagination** nhớ khóa của dòng cuối và đi tiếp từ đó:

```sql
SELECT id, start_at FROM booking
WHERE court_id = 3 AND (start_at, id) < ('2026-12-01 19:00', 812)
ORDER BY start_at DESC, id DESC
LIMIT 20;
```

`id` phá hòa khi hai đơn cùng giờ. Index `(court_id, start_at, id)` nhảy thẳng tới vị trí đó. Cái giá: không nhảy được tới "trang 57".

:::key
So **ước lượng** với **số thật** trước khi thêm bất cứ thứ gì. Lệch lớn thì sửa thống kê. Khớp mà vẫn chậm thì mới sửa index hoặc câu lệnh.
:::

# lam-theo

## Trang kế tiếp trong Go

:::walk go history.go
type Cursor struct {
	Start string
	ID    int64
}

func (r *Repo) History(ctx context.Context, courtID int, after Cursor, n int) ([]Booking, Cursor, error) {
	rows, err := r.db.QueryContext(ctx, `
		SELECT id, start_at FROM booking
		WHERE court_id = ? AND (start_at, id) < (?, ?)
		ORDER BY start_at DESC, id DESC
		LIMIT ?`, courtID, after.Start, after.ID, n)
	if err != nil {
		return nil, after, err
	}
	defer rows.Close()
	var out []Booking
	for rows.Next() {
		var b Booking
		if err := rows.Scan(&b.ID, &b.Start); err != nil {
			return nil, after, err
		}
		out = append(out, b)
		after = Cursor{b.Start, b.ID}
	}
	return out, after, rows.Err()
}
---
1-4 | Con trỏ là đúng các cột trong `ORDER BY`.
9 | So cả cặp. Viết `start_at < ? AND id < ?` là sai: nó bỏ mất đơn cũ hơn nhưng có id lớn hơn.
10 | Thứ tự phải giống chiều so sánh. Index đi ngược được, nên `DESC` không cần index riêng.
23 | Cập nhật con trỏ theo dòng vừa đọc. Trang rỗng thì con trỏ giữ nguyên.
:::

Trang đầu tiên chưa có con trỏ. Truyền một mốc lớn hơn mọi giá trị, hoặc viết câu riêng không có điều kiện cặp.

## Tìm câu tốn nhất

:::parsons sql
prompt: Xếp câu tìm 5 dạng truy vấn tốn nhiều thời gian nhất, bỏ các câu hiếm chạy.
SELECT query, calls, total_exec_time, mean_exec_time
FROM pg_stat_statements
WHERE calls > 10
ORDER BY total_exec_time DESC
LIMIT 5
:::

:::monsport apps/api/src/modules/notifications/notifications.service.ts
Danh sách thông báo lọc theo người dùng, mới nhất trước, và chỉ lấy một trang đầu. Schema khai đúng index cho hình dạng đó:

```prisma
@@index([userId, createdAt(sort: Desc)])
```

Truy vấn sắp theo `createdAt` rồi `id`, cả hai giảm dần, và có `take` để giới hạn số dòng. Cột so bằng (`userId`) đứng trước, cột sắp xếp đứng sau. Nhờ vậy database có thể dừng sớm thay vì sắp cả đống thông báo.
:::

:::pitfall Ép planner bằng cách tắt kiểu quét
`SET enable_seqscan = off` hữu ích để **thử** xem index có dùng được không. Để nó trên production là bắt mọi câu khác chịu theo.
:::

:::pitfall Đo trên máy dev ít dữ liệu
Với 100 dòng, mọi kế hoạch đều nhanh và khác hẳn production. Hãy đo trên dữ liệu có kích thước và phân bố giống thật.
:::

## Khi nào dừng tối ưu

- Câu chạy vài mili giây và hiếm. Thời gian của bạn đắt hơn.
- Chậm vì gửi quá nhiều câu. Đó là N+1, bài ORM sẽ xử lý.
- Báo cáo quét hàng chục triệu dòng. Index không cứu được, hãy tổng hợp trước.

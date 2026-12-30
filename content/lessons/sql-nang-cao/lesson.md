# doan

## Doanh thu tự nhiên tăng hơn ba lần

Chuyện giả định, số là ví dụ. Sân 1 tối nay có 3 đơn đã xác nhận, mỗi đơn 200.000đ. Chủ sân muốn thêm cột "số người chơi" vào báo cáo doanh thu.

Bạn nối thêm bảng `player`, mỗi dòng là một người trong một đơn. Ba đơn có 4, 4 và 2 người.

```sql
SELECT b.court_id, SUM(b.price) AS revenue, COUNT(*) AS players
FROM booking b
JOIN player p ON p.booking_id = b.id
GROUP BY b.court_id;
```

:::predict
q: Cột `revenue` của sân 1 ra bao nhiêu?
- 600.000đ, vì có 3 đơn mỗi đơn 200.000đ
* 2.000.000đ, vì mỗi đơn bị lặp một lần cho mỗi người chơi
- 1.800.000đ, vì mỗi đơn bị lặp đúng 3 lần
- Câu lệnh báo lỗi vì `price` bị lặp
why: `JOIN` tạo một dòng cho **mỗi cặp** đơn và người. `price` bị chép theo: 200.000 × 4 + 200.000 × 4 + 200.000 × 2 = 2.000.000đ. Không có lỗi nào được báo.
:::

Lỗi này gọi là **fan-out**: phép nối làm một dòng tách thành nhiều dòng trước khi cộng. Cách sửa là gộp bảng "nhiều" thành một dòng mỗi đơn **trước**, rồi mới nối.

```sql
WITH seats AS (
  SELECT booking_id, COUNT(*) AS n FROM player GROUP BY booking_id
)
SELECT b.court_id, SUM(b.price), SUM(COALESCE(s.n, 0))
FROM booking b LEFT JOIN seats s ON s.booking_id = b.id
GROUP BY b.court_id;
```

:::sim btree-lookup
Ở khung "Index ghép", bấm "court_id = 3 AND start_at >= :tu". Index này xếp theo sân rồi theo giờ, cũng là thứ tự mà `PARTITION BY court_id ORDER BY start_at` cần. Sim không vẽ phép sắp xếp hay window.
:::

# hieu

## Thứ tự database xử lý một câu SELECT

Bài database quan hệ đã dạy `JOIN`, `GROUP BY` và `HAVING`. Giờ cần biết chúng chạy theo thứ tự **logic** nào:

1. `FROM` và `JOIN` dựng tập dòng.
2. `WHERE` bỏ từng dòng.
3. `GROUP BY` gộp nhóm, rồi tính `COUNT`, `SUM`.
4. `HAVING` bỏ cả nhóm.
5. **Window function** tính trên các dòng còn lại.
6. `SELECT` trả cột, `ORDER BY` sắp, `LIMIT` cắt.

Vì thế `WHERE SUM(price) > 1000000` là lỗi: lúc lọc dòng chưa có tổng. Dùng `HAVING`. Cũng vì thế không lọc được thứ hạng ngay trong `WHERE`.

## Bẫy NULL khi gộp

- `COUNT(*)` đếm dòng. `COUNT(note)` chỉ đếm dòng có `note`.
- `AVG(rating)` bỏ qua `NULL`. Ba đơn chấm 5, `NULL`, 1 cho trung bình 3, không phải 2.
- `SUM` của không dòng nào là `NULL`, không phải 0. Bọc `COALESCE(..., 0)`.
- `SUM(x) FILTER (WHERE ...)` cộng có điều kiện. PostgreSQL và SQLite đều hỗ trợ.

Bẫy nặng nhất là `NOT IN`. Muốn tìm sân chưa có đơn nào:

```sql
SELECT id FROM court
WHERE id NOT IN (SELECT court_id FROM booking);
```

Chỉ cần **một** `court_id` là `NULL`, kết quả rỗng. Với `NULL` trong danh sách, database không dám khẳng định một id "không nằm trong đó". Dùng `NOT EXISTS`:

```sql
SELECT c.id FROM court c
WHERE NOT EXISTS (SELECT 1 FROM booking b WHERE b.court_id = c.id);
```

Đây là **anti join**: giữ dòng bên trái **không** có cặp bên phải.

## Window function: tính mà không gộp

`GROUP BY` biến nhiều dòng thành một. **Window function** giữ nguyên từng dòng và ghép thêm một con số tính từ các dòng "hàng xóm".

```sql
SELECT court_id, customer, price,
       SUM(price) OVER (PARTITION BY court_id) AS court_total,
       ROW_NUMBER() OVER (PARTITION BY court_id ORDER BY price DESC, id) AS rn
FROM booking;
```

`PARTITION BY` chia dòng thành từng phần, ở đây mỗi sân một phần. `ORDER BY` trong `OVER` sắp thứ tự trong phần đó.

| Hàm | Điểm 9, 9, 7 cho ra |
|---|---|
| `ROW_NUMBER()` | 1, 2, 3 (hòa thì tùy ý, trừ khi có cột phụ) |
| `RANK()` | 1, 1, 3 |
| `DENSE_RANK()` | 1, 1, 2 |

`LAG(x)` và `LEAD(x)` lấy giá trị của dòng trước và dòng sau. Ví dụ: khoảng trống giữa hai đơn liên tiếp của một sân.

**Top N mỗi nhóm** cần hai tầng. Tầng trong đánh số, tầng ngoài lọc `rn <= 2`. `LIMIT 2` không làm được, vì nó cắt cả kết quả chứ không cắt từng sân.

:::scene btree-index {"index":"court","query":"court"}
Bật "Index phủ kín" và bấm Chạy: các khóa của sân 3 nằm liền nhau, đã theo giờ.
:::

## Cộng dồn và khung cửa sổ

`SUM(price) OVER (ORDER BY paid_day)` cho tổng cộng dồn. Có một bẫy ở khung mặc định. Giả sử ngày 1 thu 200 nghìn, ngày 2 có hai khoản 150 và 100, ngày 3 thu 300.

| Ngày | Khoản | Khung mặc định | `ROWS ... CURRENT ROW` |
|---|---|---|---|
| 1 | 200 | 200 | 200 |
| 2 | 150 | 450 | 350 |
| 2 | 100 | 450 | 450 |
| 3 | 300 | 750 | 750 |

Khung mặc định là `RANGE`: nó lấy cả các dòng **hòa** với dòng hiện tại theo `ORDER BY`. Muốn cộng từng dòng, ghi rõ `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` và sắp thêm một cột duy nhất.

## CTE và CTE đệ quy

**CTE** (`WITH tên AS (...)`) đặt tên cho một kết quả trung gian. Câu dài đọc từ trên xuống. PostgreSQL thường gộp CTE chỉ được dùng một lần vào câu chính. Khi cần ép tính riêng, viết `MATERIALIZED`.

`WITH RECURSIVE` có hai nửa nối bằng `UNION ALL`. Nửa đầu là **mốc**, chạy một lần. Nửa sau đọc các dòng vừa sinh và sinh tiếp, tới khi không còn dòng mới.

```sql title="Sinh các mốc nửa tiếng từ 17:00 tới trước 19:00 (tính bằng phút)"
WITH RECURSIVE slot(m) AS (
  SELECT 1020
  UNION ALL
  SELECT m + 30 FROM slot WHERE m + 30 < 1140
)
SELECT m FROM slot;  -- 1020, 1050, 1080, 1110
```

Quên điều kiện dừng thì đệ quy chạy mãi. Với dữ liệu dạng đồ thị có vòng, PostgreSQL có mệnh đề `CYCLE` để phát hiện. SQLite không có.

## Upsert: chèn, nếu đã có thì sửa

"Đọc xem có chưa, rồi chèn hoặc sửa" lại là check-then-act như bài transaction. **Upsert** làm trong một câu:

```sql
INSERT INTO court_day (court_id, day, revenue)
VALUES (3, '2026-12-25', 200000)
ON CONFLICT (court_id, day)
DO UPDATE SET revenue = excluded.revenue;
```

`ON CONFLICT` cần một khóa duy nhất trên đúng các cột đó. `excluded` là dòng vừa bị từ chối. Ghi **đè** giá trị tính lại thì chạy hai lần vẫn đúng. Viết `revenue = court_day.revenue + excluded.revenue` thì chạy lại là cộng đôi.

Hai khác biệt cần nhớ. SQLite, khi upsert từ một câu `SELECT`, cần có `WHERE` (kể cả `WHERE true`) để khỏi nhập nhằng cú pháp. PostgreSQL không cho một lệnh upsert sửa cùng một dòng hai lần, nên hãy gộp dữ liệu vào trước.

:::key
`GROUP BY` làm mất dòng, window function thì giữ. Trước khi `SUM`, hãy tự hỏi: **mỗi dòng đang đại diện cho cái gì**?
:::

# lam-theo

## Đơn đầu tiên của mỗi sân, viết từ Go

:::walk go first.go
func (r *Repo) FirstPerCourt(ctx context.Context, day string) ([]Slot, error) {
	rows, err := r.db.QueryContext(ctx, `
		WITH ranked AS (
			SELECT court_id, customer, start_min,
			       ROW_NUMBER() OVER (PARTITION BY court_id ORDER BY start_min, id) AS rn
			FROM booking
			WHERE day = ? AND status = 'CONFIRMED'
		)
		SELECT court_id, customer, start_min FROM ranked WHERE rn = 1
		ORDER BY court_id`, day)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Slot
	for rows.Next() {
		var s Slot
		if err := rows.Scan(&s.CourtID, &s.Customer, &s.Start); err != nil {
			return nil, err
		}
		out = append(out, s)
	}
	return out, rows.Err()
}
---
3-8 | CTE đánh số đơn trong từng sân, sớm nhất là 1. `id` phá hòa, để hai lần chạy cho cùng kết quả.
7 | `WHERE` chạy trước window. Đơn hủy không chiếm số 1.
9-10 | Lọc `rn = 1` ở tầng ngoài, vì `WHERE` cùng tầng chưa thấy `rn`.
14-22 | Đọc như mọi truy vấn khác. `rows.Err()` bắt lỗi giữa chừng.
:::

:::parsons sql
prompt: Xếp câu lệnh lấy sân có doanh thu trên 1 triệu, cộng dồn theo hạng doanh thu.
WITH total AS (
  SELECT court_id, SUM(price) AS revenue FROM booking
  WHERE status = 'CONFIRMED'
  GROUP BY court_id
  HAVING SUM(price) > 1000000
)
SELECT court_id, revenue, SUM(revenue) OVER (ORDER BY revenue DESC, court_id) AS running
FROM total
ORDER BY revenue DESC, court_id
:::

:::monsport apps/api/src/modules/bookings/booking-sync.ts
Hàm `expireBookings` cho hết hạn đơn chờ và hủy trận của các đơn đó trong **một câu**:

```sql
WITH expired AS (
  UPDATE "Booking" SET status = 'EXPIRED'
  WHERE id IN (
    SELECT id FROM "Booking" WHERE ${scope} AND status = 'PENDING' AND "confirmDeadline" < ${now}
    ORDER BY id FOR UPDATE
  )
  RETURNING id
)
UPDATE "Match" SET status = 'CANCELLED'
WHERE id IN (
  SELECT m.id FROM "Match" m
  WHERE m."bookingId" IN (SELECT id FROM expired) AND m.status IN ('OPEN', 'FULL')
  ORDER BY m.id FOR UPDATE
)
```

CTE ở đây có `UPDATE ... RETURNING`: câu sau dùng đúng các dòng câu trước vừa đổi. Đây là tính năng của PostgreSQL. SQLite không cho `UPDATE` nằm trong `WITH`. `ORDER BY id FOR UPDATE` khóa dòng theo một thứ tự cố định, để tránh deadlock.
:::

:::pitfall `SELECT DISTINCT` để che fan-out
Tổng bị nhân lên, thêm `DISTINCT` cho "hết trùng". `SUM(DISTINCT price)` gộp luôn hai đơn khác nhau có cùng giá. Ba đơn 200.000đ thành 200.000đ. Sửa phép nối, đừng che.
:::

:::pitfall Top N không có cột phá hòa
`ORDER BY total DESC` với hai khách bằng tiền thì lần này ra An, lần sau ra Bình. Trang báo cáo "nhảy" mà không ai sửa gì. Luôn kết thúc bằng một cột duy nhất.
:::

## Khi nào không nên nhồi vào SQL

- Quy tắc nghiệp vụ đổi liên tục, như giảm giá nhiều tầng. Code có test dễ sửa hơn một câu 80 dòng.
- Danh sách vài chục dòng đã nằm trong bộ nhớ. Sắp xếp trong code là đủ.
- Báo cáo nặng chạy trên database đang phục vụ khách. Bài báo cáo và phân tích sẽ tách tải đó ra.

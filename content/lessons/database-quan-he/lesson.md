# doan

## Một số điện thoại, hai câu trả lời

Bạn lưu booking trong một bảng tính. Mỗi dòng ghi đủ mọi thứ:

| đơn vị | điện thoại đơn vị | sân | khách | giờ |
|---|---|---|---|---|
| Cầu Lông An Phú | 0900 111 222 | Sân 1 | Bình | 19:00 |
| Cầu Lông An Phú | 0900 111 222 | Sân 2 | Chi | 19:00 |
| Bóng Đá Tân Lập | 0900 333 444 | Sân 1 | Dũng | 20:00 |

Sau một năm, bảng có 1.200 dòng của An Phú (số ví dụ). Chủ sân đổi số điện thoại. Bạn sửa bằng tay, sót 40 dòng. Khách mở booking cũ, gọi số cũ, không ai nghe.

:::predict
q: Gốc của lỗi này là gì?
- Người sửa không cẩn thận
* Một sự thật, số điện thoại của đơn vị, bị chép vào rất nhiều dòng
- Bảng tính không đủ nhanh
- Thiếu cột "ngày sửa"
why: Cẩn thận hơn chỉ giảm số lần sai. Khi một sự thật nằm ở 1.200 chỗ, sớm muộn cũng có chỗ lệch. Cách sửa gốc là ghi nó **một** chỗ, và để các dòng khác **trỏ** tới.
:::

:::sim btree-lookup
Xem trước bài sau: kéo "Số dòng trong bảng booking" lên triệu dòng. So số trang phải đọc khi quét cả bảng và khi tìm theo khóa.
:::

Chia bảng rồi thì mỗi lần ghép là một lần tìm theo khóa. Phần này cho thấy vì sao tìm theo khóa vẫn nhanh khi bảng lớn.

# hieu

## Bảng, dòng, cột

**Database quan hệ** lưu dữ liệu trong các **bảng**. Mỗi bảng nói về một loại đối tượng. Mỗi **dòng** là một đối tượng. Mỗi **cột** là một thuộc tính, có kiểu dữ liệu.

Với app đặt sân, ta có ba loại: đơn vị (`venue`), sân (`court`), booking (`booking`). Vậy là ba bảng. Ngôn ngữ để hỏi và sửa chúng là **SQL**.

## Khóa chính và khóa ngoại

**Khóa chính** (primary key, PK) là cột định danh duy nhất một dòng. Thường là một `id` không mang ý nghĩa gì. Đừng dùng tên sân làm khóa: hai đơn vị đều có "Sân 1", và tên có thể đổi.

**Khóa ngoại** (foreign key, FK) là cột chứa khóa chính của bảng khác. `court.venue_id` nói sân này thuộc đơn vị nào.

```sql title="schema.sql"
CREATE TABLE venue (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL,
  phone TEXT NOT NULL
);
CREATE TABLE court (
  id       INTEGER PRIMARY KEY,
  venue_id INTEGER NOT NULL REFERENCES venue(id),
  name     TEXT NOT NULL,
  UNIQUE (venue_id, name)
);
CREATE TABLE booking (
  id       INTEGER PRIMARY KEY,
  court_id INTEGER NOT NULL REFERENCES court(id),
  customer TEXT NOT NULL,
  start_at TEXT NOT NULL,
  price    INTEGER NOT NULL CHECK (price > 0),
  status   TEXT NOT NULL,
  note     TEXT
);
```

Các dòng `NOT NULL`, `UNIQUE`, `CHECK`, `REFERENCES` là **ràng buộc**. Database từ chối mọi dữ liệu vi phạm, dù code nào ghi vào. `REFERENCES` chặn booking cho sân không tồn tại, và chặn xóa sân đang có booking.

Quan hệ ở đây là **một-nhiều**: một đơn vị có nhiều sân, một sân có nhiều booking. Khóa ngoại luôn nằm ở phía "nhiều". Quan hệ nhiều-nhiều, như người chơi và trận, cần thêm một bảng nối.

:::scene btree-index {"index":"id","query":"id"}
Bấm Chạy để đếm số trang khi tìm theo khóa chính, rồi chọn "Quét cả bảng" để so.
:::

## Chuẩn hóa: mỗi sự thật một chỗ

**Chuẩn hóa** (normalization) là tách bảng để mỗi sự thật chỉ ghi một lần. Ba câu hỏi đủ cho phần lớn trường hợp:

1. Mỗi ô có đúng một giá trị không? Cột `"Sân 1, Sân 2"` là sai.
2. Cột này nói về đối tượng của bảng này không? Điện thoại đơn vị không nói về booking.
3. Cột này suy ra từ cột khác không? Nếu có, hai cột có thể lệch nhau.

Có một ngoại lệ đúng. `booking.price` trông như suy ra được từ bảng giá. Nhưng nó là giá **lúc đặt**. Chủ sân tăng giá thì booking cũ không được đổi theo. Đó là một sự thật khác, nên được ghi riêng.

## JOIN: ghép lại khi đọc

Tách ra rồi thì đọc phải ghép. **JOIN** ghép dòng của hai bảng theo một điều kiện.

```sql
SELECT v.name, c.name, b.customer
FROM booking b
JOIN court c ON c.id = b.court_id
JOIN venue v ON v.id = c.venue_id;
```

`b`, `c`, `v` là tên tắt của bảng. Điều kiện sau `ON` hầu như luôn là "khóa ngoại bằng khóa chính". Quên điều kiện thì mỗi booking ghép với **mọi** sân.

Có hai kiểu bạn dùng nhiều:

- `JOIN` (inner): chỉ giữ cặp khớp. Sân chưa ai đặt biến mất.
- `LEFT JOIN`: giữ mọi dòng của bảng bên trái. Không khớp thì cột bên phải là `NULL`.

Lọc bảng bên phải của `LEFT JOIN` phải đặt trong `ON`. Đặt trong `WHERE` thì dòng `NULL` bị loại, và `LEFT JOIN` thành inner join.

## GROUP BY: gộp nhiều dòng thành một

`GROUP BY c.id` gom các dòng cùng sân thành một nhóm. Mỗi nhóm ra một dòng kết quả. Các hàm `COUNT`, `SUM`, `MAX` tính trên cả nhóm. `WHERE` lọc dòng **trước** khi gom. `HAVING` lọc nhóm **sau** khi gom.

`COUNT(*)` đếm dòng. `COUNT(b.id)` đếm giá trị khác `NULL`. Với sân không có booking, `LEFT JOIN` vẫn tạo một dòng. Nên `COUNT(*)` ra 1, còn `COUNT(b.id)` ra 0.

## NULL: "không biết"

`NULL` không phải số 0, cũng không phải chuỗi rỗng. Nó nghĩa là không có giá trị. So sánh bất cứ thứ gì với `NULL` cho kết quả "không biết", và `WHERE` chỉ giữ dòng **đúng**.

- `note = NULL` không bao giờ khớp. Viết `note IS NULL`.
- `note <> 'VIP'` bỏ luôn các dòng có `note` là `NULL`.
- `SUM` trên nhóm không có giá trị nào trả `NULL`. Dùng `COALESCE(SUM(price), 0)`.

## SQLite trên bài tập, PostgreSQL ở MONSPORT

Bài tập chạy trên SQLite. MONSPORT dùng PostgreSQL. Ý tưởng giống nhau, nhưng có chỗ khác:

| Chuyện | SQLite | PostgreSQL |
|---|---|---|
| Khóa ngoại | tắt mặc định, phải bật `PRAGMA foreign_keys = ON` | luôn kiểm tra |
| Kiểu dữ liệu | cột `INTEGER` vẫn nhận chữ, trừ bảng `STRICT` | từ chối |
| `ORDER BY` tăng dần | `NULL` đứng đầu | `NULL` đứng cuối |
| Cột ngoài `GROUP BY` | cho qua, lấy giá trị của một dòng nào đó | báo lỗi, trừ khi suy ra được từ khóa chính |

:::key
Ghi mỗi sự thật **một chỗ**, nối bằng khóa ngoại, và để ràng buộc trong database từ chối dữ liệu sai.
:::

# lam-theo

## Đọc lịch của một đơn vị từ Go

:::walk go schedule.go
func (r *Repo) Schedule(ctx context.Context, venueID int) ([]Row, error) {
	rows, err := r.db.QueryContext(ctx, `
		SELECT c.name, b.customer, b.start_at, b.note
		FROM booking b
		JOIN court c ON c.id = b.court_id
		WHERE c.venue_id = ? AND b.status = 'CONFIRMED'
		ORDER BY b.start_at, c.name`, venueID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Row
	for rows.Next() {
		var row Row
		var note sql.NullString
		if err := rows.Scan(&row.Court, &row.Customer, &row.Start, &note); err != nil {
			return nil, err
		}
		row.Note = note.String
		out = append(out, row)
	}
	return out, rows.Err()
}
---
2-7 | Một câu JOIN thay cho việc đọc booking rồi hỏi tên sân từng dòng. `?` truyền `venueID` tách khỏi câu lệnh, nên không bị **SQL injection** (người dùng chèn thêm lệnh qua dữ liệu).
11 | Đóng `rows` để trả kết nối về pool.
14-15 | `note` có thể `NULL`. Scan thẳng vào `string` sẽ lỗi, nên dùng `sql.NullString`.
18 | `note.String` là chuỗi rỗng khi giá trị là `NULL`.
22 | `rows.Err()` báo lỗi xảy ra giữa lúc đọc. Bỏ qua thì danh sách thiếu mà không ai biết.
:::

Cách viết "đọc danh sách, rồi mỗi dòng hỏi thêm một câu" gọi là **N+1**. Với 200 booking, nó gửi 201 câu lệnh thay vì một.

## Thứ tự các mệnh đề

:::parsons sql
prompt: Xếp câu lệnh đếm booking đã xác nhận của từng sân, chỉ giữ sân có từ 5 đơn.
SELECT c.name, COUNT(b.id) AS total
FROM court c
JOIN booking b ON b.court_id = c.id
WHERE b.status = 'CONFIRMED'
GROUP BY c.id, c.name
HAVING COUNT(b.id) >= 5
ORDER BY total DESC
:::

:::monsport apps/api/prisma/schema.prisma
MONSPORT khai báo bảng bằng Prisma, rồi sinh ra SQL PostgreSQL.

```prisma
model Court {
  id          String    @id @default(uuid(7)) @db.Uuid
  venueId     String    @db.Uuid
  name        String    @db.VarChar(50)
  sport       Sport
  priceNormal Int
  pricePeak   Int
  venue       Venue     @relation(fields: [venueId], references: [id])
  bookings    Booking[]

  @@unique([venueId, name])
}
```

`@id` là khóa chính, `@relation` là khóa ngoại, `@@unique` chặn trùng tên sân trong một đơn vị. `Booking` có `priceTotal`: giá được chụp lại lúc đặt, đúng ngoại lệ ở trên.
:::

:::pitfall NOT IN gặp NULL
`WHERE id NOT IN (SELECT court_id FROM ...)` trả **không dòng nào** nếu danh sách con có một `NULL`. Database không thể chắc `id` khác một giá trị "không biết". Dùng `NOT EXISTS`, hoặc lọc `NULL` trong câu con.
:::

:::pitfall Lưu danh sách trong một cột
Cột `player_ids = "3,9,12"` không có khóa ngoại, khó tìm và khó sửa. Hãy tạo bảng nối, mỗi dòng một người chơi trong một trận.
:::

## Khi nào chép dữ liệu là chấp nhận được

- Ghi lại giá trị tại một thời điểm, như giá lúc đặt hay địa chỉ trên hóa đơn.
- Bảng tổng hợp cho báo cáo, được tính lại từ dữ liệu gốc.
- Đã đo và thấy JOIN là chỗ chậm thật. Trước đó hãy thử index, bài kế tiếp.

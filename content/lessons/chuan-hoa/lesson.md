# doan

## Chủ sân tăng giá, doanh thu tháng trước đổi theo

Chuyện giả định, số là ví dụ. Bảng `court` có cột `price`. Bảng `booking` chỉ lưu `court_id`, không lưu tiền. Báo cáo tính doanh thu bằng cách nối hai bảng.

Tháng 11 sân 1 có 100 đơn, giá 200.000đ, tổng 20.000.000đ. Ngày 1/12 chủ sân đổi giá thành 250.000đ.

:::predict
q: Mở lại báo cáo tháng 11, con số là bao nhiêu?
- Vẫn 20.000.000đ, vì đơn cũ đã xong
* 25.000.000đ, vì báo cáo lấy giá hiện tại của sân
- 22.500.000đ, vì database lấy trung bình hai giá
- Báo cáo lỗi vì giá đã đổi
why: Đơn không giữ giá của mình, nên mỗi lần đọc đều lấy giá **bây giờ**: 100 × 250.000 = 25.000.000đ. Giá lúc đặt là một sự thật khác với giá hiện hành, và nó đã không được ghi.
:::

Bài database quan hệ dạy "mỗi sự thật một chỗ". Bài này trả lời câu khó hơn: cái gì thật sự là **cùng một** sự thật.

:::sim btree-lookup
Ở khung "Giá phải trả khi INSERT", kéo "Số index trên bảng" từ 0 lên 5. Mỗi `UNIQUE` và khóa chính bạn khai trong bài này là một index như thế. Sim không mô phỏng ràng buộc.
:::

# hieu

## Ba kiểu lỗi của bảng gộp

Một bảng `booking_flat(booking_id, court_name, venue_name, venue_phone, customer, start_at)` gây ba loại **anomaly**, tức bất thường khi ghi:

- **Sửa**: đổi số điện thoại đơn vị phải sửa mọi dòng. Sót một dòng là có hai "sự thật".
- **Thêm**: sân mới chưa có đơn thì không có chỗ ghi.
- **Xóa**: xóa đơn cuối cùng của một sân là mất luôn thông tin sân.

## Chuẩn hóa: từ 1NF tới BCNF

Khái niệm nền là **phụ thuộc hàm**. `court_id → venue_id` nghĩa là biết `court_id` thì biết đúng một `venue_id`. **Khóa ứng viên** là tập cột nhỏ nhất xác định được cả dòng.

| Dạng | Đòi hỏi | Ví dụ vi phạm |
|---|---|---|
| 1NF | Mỗi ô một giá trị | `players = 'An, Bình'` |
| 2NF | Cột phụ phụ thuộc **toàn bộ** khóa | bảng khóa `(match_id, user_id)` lại chứa `user_phone` |
| 3NF | Cột phụ không phụ thuộc **qua** cột phụ khác | `booking(court_id, venue_phone)` |
| BCNF | Vế trái của mọi phụ thuộc phải là khóa | xem dưới |

BCNF chặt hơn 3NF một chút. Ví dụ giả định: bảng `(court_id, hour, referee)`, mỗi trọng tài chỉ làm ở một sân. Vậy `referee → court_id`, nhưng `referee` không phải khóa. Bảng đạt 3NF mà chưa đạt BCNF, và sân của một trọng tài bị lặp mỗi giờ.

Đa số app chỉ cần tới 3NF là đủ. Dùng BCNF như câu hỏi kiểm tra: cột nào đang "quyết định" cột khác mà không phải khóa?

## Khóa: tự nhiên và thay thế

**Khóa tự nhiên** là dữ liệu có nghĩa, như số điện thoại. **Khóa thay thế** (surrogate) là `id` vô nghĩa. Số điện thoại đổi được, nên dùng `id` làm khóa chính. Vẫn khai `UNIQUE` trên khóa tự nhiên, nếu không sẽ có hai tài khoản cùng số.

:::scene btree-index {"index":"id","query":"id","indexes":3}
Kéo số index rồi bấm "Thêm một đơn", xem mỗi đơn mới phải ghi vào những đâu.
:::

## Khóa ngoại: chuyện gì xảy ra khi xóa

| Hành động | Xóa dòng cha thì | Hợp với |
|---|---|---|
| `NO ACTION` (mặc định), `RESTRICT` | Bị từ chối khi còn con | sân còn đơn |
| `CASCADE` | Con bị xóa theo | dòng người chơi của một trận |
| `SET NULL` | Cột con thành `NULL` | người duyệt đã nghỉ việc |

Hai chi tiết. `NO ACTION` có thể hoãn kiểm tra tới cuối transaction, `RESTRICT` thì không. PostgreSQL **không** tự tạo index cho cột khóa ngoại. Thiếu index thì xóa sân phải quét cả bảng đơn.

SQLite tắt kiểm tra khóa ngoại theo mặc định. Phải bật `PRAGMA foreign_keys = ON` cho mỗi kết nối.

## CHECK và NULL

`CHECK (price > 0)` chặn giá âm từ mọi đường ghi. Nhưng `CHECK` **cho qua** khi biểu thức là `NULL`. Muốn bắt buộc có giá, thêm `NOT NULL`.

`UNIQUE` cũng vậy: nhiều dòng `NULL` không tính là trùng nhau. PostgreSQL có `NULLS NOT DISTINCT` để đổi ý đó.

## Nhiều-nhiều: bảng nối

Một người chơi nhiều trận, một trận có nhiều người. Cần bảng nối:

```sql
CREATE TABLE match_player (
  match_id INTEGER NOT NULL REFERENCES match(id) ON DELETE CASCADE,
  user_id  INTEGER NOT NULL REFERENCES users(id),
  status   TEXT NOT NULL CHECK (status IN ('ACTIVE', 'LEFT')),
  PRIMARY KEY (match_id, user_id)
);
```

Khóa chính ghép chặn một người vào một trận hai lần. Cột thuộc về **cặp**, như `status`, nằm ở đây.

## Ảnh chụp lịch sử không phải trùng lặp

`booking.price` trông giống bản sao của `court.price`. Nó không phải. Một bên là "giá đã thỏa thuận lúc đặt", bên kia là "giá niêm yết hôm nay". Hai sự thật, được phép khác nhau.

Phép thử: **khi nguồn đổi, cột này có nên đổi theo không?** Không thì đó là ảnh chụp: giá, địa chỉ giao, tên gói dịch vụ. Có thì đó là bản sao, và bạn đang nhận thêm việc giữ nó đúng.

Khi cần biết giá ở một ngày bất kỳ, giữ bảng lịch sử `court_price(court_id, valid_from, price)`. Giá hiệu lực tại thời điểm `t` là dòng có `valid_from` lớn nhất mà không vượt `t`.

## Xóa mềm

**Soft delete** đánh dấu `deleted_at` thay vì `DELETE`. Được: khôi phục được, đơn cũ vẫn có người để trỏ tới. Mất: mọi truy vấn phải nhớ lọc, và `UNIQUE` thường sẽ chặn đăng ký lại bằng số cũ.

Cách xử lý phần `UNIQUE` là **unique index một phần**:

```sql
CREATE UNIQUE INDEX users_phone_live ON users(phone) WHERE deleted_at IS NULL;
```

Chỉ dòng còn sống phải khác nhau. Xóa mềm cũng **không** phải xóa dữ liệu cá nhân. Người dùng yêu cầu xóa thì phải xử lý riêng theo quy định đang áp dụng.

## Lặp dữ liệu có kiểm soát

Đôi khi bạn cố ý lưu số tính được, như `match.joined_count`, để khỏi `COUNT` mỗi lần hiện danh sách. Chỉ làm khi đủ ba điều:

1. Đã đo thấy đọc thật sự chậm.
2. Mọi đường ghi cập nhật nó trong **cùng transaction** với dữ liệu gốc.
3. Có câu lệnh đối soát, tính lại từ gốc.

:::key
Trước khi tách hay gộp, hỏi: **khi nguồn đổi, giá trị này có phải đổi theo không?** Có thì trỏ tới. Không thì chụp lại.
:::

# lam-theo

## Thêm người vào trận mà bộ đếm không lệch

:::walk go join.go
func (r *Repo) Join(ctx context.Context, matchID, userID int) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	res, err := tx.ExecContext(ctx, `
		UPDATE match SET joined_count = joined_count + 1
		WHERE id = ? AND joined_count < capacity`, matchID)
	if err != nil {
		return err
	}
	if n, err := res.RowsAffected(); err != nil || n == 0 {
		return cmp.Or(err, ErrFull)
	}
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO match_player (match_id, user_id, status) VALUES (?, ?, 'ACTIVE')`,
		matchID, userID); err != nil {
		return err
	}
	return tx.Commit()
}
---
2-6 | Bộ đếm và dòng người chơi phải cùng sống cùng chết.
8-10 | Kiểm tra "còn chỗ" và cộng là **một** câu, nên hai người không cùng lấy chỗ cuối.
14-15 | Không sửa dòng nào nghĩa là trận đầy (hoặc không tồn tại). `cmp.Or` trả lỗi thật nếu có, không thì `ErrFull`.
17-20 | Người đã ở trong trận làm `INSERT` vi phạm khóa chính. Transaction rollback, bộ đếm trở lại như cũ.
22 | Chỉ tới đây hai thay đổi mới hiện ra cùng lúc.
:::

:::parsons sql
prompt: Xếp câu đối soát tìm các trận có bộ đếm lệch với dữ liệu gốc.
SELECT m.id, m.joined_count, COUNT(p.user_id) AS real_count
FROM match m
LEFT JOIN match_player p
  ON p.match_id = m.id AND p.status = 'ACTIVE'
GROUP BY m.id, m.joined_count
HAVING m.joined_count <> COUNT(p.user_id)
ORDER BY m.id
:::

:::monsport apps/api/prisma/schema.prisma
MONSPORT có đủ ba mẫu của bài:

```prisma
model MatchPlayer {
  matchId  String            @db.Uuid
  userId   String            @db.Uuid
  status   MatchPlayerStatus
  // ...
  @@id([matchId, userId])
}
```

`MatchPlayer` là bảng nối với khóa ghép. `Booking.priceTotal` là ảnh chụp giá, được tính lúc tạo đơn trong `booking-sync.ts`. `Match.joinedCount` là bản sao có chủ đích, và migration `f011_matches` chặn nó vượt quá `capacity` bằng `CHECK`. `User` có `deletedAt` để xóa mềm.
:::

:::pitfall Cất danh sách trong một cột
`players = '3,7,9'` hay một mảng id trông gọn. Database không kiểm được id có tồn tại, không chặn được trùng, và hỏi "người 7 chơi trận nào" phải quét cả bảng. Dùng bảng nối.
:::

:::pitfall Bộ đếm cập nhật ở "gần hết" các đường ghi
Hàm tham gia có cộng, hàm rời có trừ, còn script khóa tài khoản thì quên. Bộ đếm lệch dần mà không ai hay. Hãy liệt kê mọi đường ghi và chạy câu đối soát định kỳ.
:::

## Khi nào không cần chuẩn hóa tiếp

- Bảng báo cáo được dựng lại từ nguồn. Nó được phép phẳng và lặp.
- Dữ liệu chỉ thêm, như nhật ký sự kiện, nên chụp đủ ngữ cảnh lúc xảy ra.
- Thuộc tính tự do, ít truy vấn, có thể nằm trong một cột JSON. Cột cần lọc hay ràng buộc thì tách ra.

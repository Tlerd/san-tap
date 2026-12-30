# doan

## Một migration "vài mili giây" làm app đứng 90 giây

Chuyện giả định, số là ví dụ. Bạn thêm một cột cho bảng `booking`:

```sql
ALTER TABLE booking ADD COLUMN note text;
```

Trên máy dev lệnh chạy trong 5 mili giây. Trên production, cả app đứng 90 giây. Lúc đó một script báo cáo đang đọc `booking` trong một transaction dài.

:::predict
q: Trong 90 giây đó, vì sao cả những câu `SELECT` bình thường cũng đứng?
- Vì thêm cột phải viết lại toàn bộ bảng
* Vì lệnh `ALTER` đang xếp hàng chờ khóa, và mọi câu đến sau phải xếp sau nó
- Vì script báo cáo khóa toàn database
- Vì ORM tự khởi động lại khi schema đổi
why: `ALTER TABLE` cần khóa độc quyền, nên nó chờ script đọc xong. Trong lúc chờ, các câu đến sau xung đột với yêu cầu khóa đang đứng trước, nên cũng phải đợi. Một lệnh nhanh biến thành cái chốt chặn cửa.
:::

Bài này đi qua ba lớp nằm giữa code và database: ORM, pool và migration.

:::sim queue-latency
Coi "Số worker" là cỡ pool. Đặt "Tốc độ đến (λ)" 80, "Số worker" 10, "Thời gian xử lý trung bình" 100ms rồi bấm "Chạy". Sau đó kéo thời gian lên 140ms và xem "Đang chờ". Sim không mô phỏng database chậm đi khi có nhiều kết nối.
:::

# hieu

## ORM sinh ra gì

**ORM** (Object-Relational Mapper) đổi lời gọi trên object thành SQL. Nó tiết kiệm việc gõ, nhưng che mất số câu lệnh và hình dạng của chúng. Việc đầu tiên khi dùng ORM là **bật log SQL** ở môi trường dev, rồi đọc.

Bạn sẽ thường thấy ba thứ: lấy mọi cột dù chỉ cần hai, tải quan hệ bằng thêm câu lệnh, và mở transaction quanh các lệnh ghi lồng nhau.

**N+1** đã nhắc ở bài database quan hệ: một câu lấy danh sách, rồi mỗi dòng thêm một câu. Cách nhận ra chắc nhất không phải đọc code, mà **đếm số câu cho một request**. Số câu tăng theo số dòng là N+1.

Ba cách sửa:

| Cách | SQL sinh ra | Chú ý |
|---|---|---|
| Join | 1 câu, dòng cha lặp lại | Nhiều quan hệ một-nhiều thì dòng nhân lên |
| Gom id | 2 câu, câu sau `WHERE id IN (...)` | Chia lô khi danh sách dài |
| Dataloader | gom các lời gọi lẻ lại | Tiện cho GraphQL |

Test tốt cho N+1 là test **đếm truy vấn**: 1 dòng và 100 dòng phải ra cùng số câu.

## Pool: chỗ ngồi có hạn

Mỗi kết nối PostgreSQL là một tiến trình riêng phía server, tốn bộ nhớ. **Connection pool** giữ sẵn một số kết nối và cho mượn.

Bài quá tải đã cho công thức: số kết nối bận trung bình = tốc độ đến × thời gian giữ. 80 request mỗi giây × 0,1 giây = 8 kết nối. Pool 10 còn hơi rộng. Thời gian giữ lên 0,14 giây là cần 11,2, và hàng đợi dài mãi.

Cỡ pool còn bị chặn từ phía kia: `số instance × pool + kết nối cho job, migration, admin` phải nhỏ hơn giới hạn của database. 4 instance × 10 = 40, chưa kể phần còn lại.

Go: đặt `db.SetMaxOpenConns`, và theo dõi `db.Stats()`. `WaitCount` và `WaitDuration` tăng nghĩa là người ta đang xếp hàng.

## Ai đang giữ kết nối

Trạng thái đáng sợ nhất là **idle in transaction**: transaction đã mở, không chạy câu nào, chỉ ngồi đó. Thường vì code đang gọi API ngoài, hoặc quên `Commit`/`Rollback`. Nó giữ cả chỗ trong pool lẫn khóa dòng.

- Xem `pg_stat_activity`, cột `state` và `xact_start`.
- `pg_blocking_pids(pid)` cho biết ai đang chặn ai.
- `idle_in_transaction_session_timeout` cho server tự ngắt phiên ngồi quá lâu. Mặc định là tắt.

Khi nhiều instance cần nhiều kết nối, người ta đặt **PgBouncer** ở giữa. Ở chế độ *transaction pooling*, kết nối thật chỉ được giữ trong một transaction. Đổi lại, các tính năng theo phiên như `SET` cho cả phiên hay `LISTEN` không còn dùng được.

## Migration và khóa

Phần lớn dạng `ALTER TABLE` cần khóa **ACCESS EXCLUSIVE**, xung đột cả với `SELECT`. Hai việc phải tách riêng trong đầu: **lấy được khóa** mất bao lâu, và **giữ khóa** bao lâu.

Cho phần lấy khóa, đặt `lock_timeout` ngắn rồi thử lại sau:

```sql
SET LOCAL lock_timeout = '1s';
ALTER TABLE booking ADD COLUMN note text;
```

Thất bại sau 1 giây thì tốt hơn nhiều so với chặn mọi người 90 giây.

Cho phần giữ khóa, tránh việc phải quét hay viết lại cả bảng:

| Muốn | Cách nhẹ hơn |
|---|---|
| Thêm cột có mặc định cố định | `ADD COLUMN ... DEFAULT 'x'`: không viết lại bảng |
| Thêm index | `CREATE INDEX CONCURRENTLY`, ngoài transaction. Lỗi giữa chừng để lại index `INVALID`, phải xóa |
| Thêm `CHECK` hay khóa ngoại | `ADD CONSTRAINT ... NOT VALID`, rồi `VALIDATE CONSTRAINT` sau, với khóa nhẹ hơn |
| Đặt `NOT NULL` | Thêm `CHECK (col IS NOT NULL)` và validate trước. `SET NOT NULL` sẽ bỏ qua bước quét |

Đổi tên hay đổi kiểu cột thì dùng **expand/contract** như bài chuyển dữ liệu: thêm mới, ghi cả hai, backfill theo lô, chuyển đọc, rồi mới xóa cũ. Lý do: lúc deploy, code cũ và code mới cùng chạy trên một schema.

:::scene mvcc-rows {"scenario":"alter"}
Đi từng nhịp và đếm hàng chờ, rồi bật lock_timeout và so lại.
:::

## Dọn dữ liệu trước khi thêm luật

`CREATE UNIQUE INDEX` sẽ thất bại nếu dữ liệu đã trùng. Trước đó phải quyết định **giữ dòng nào**, xóa hoặc gộp phần còn lại, rồi mới tạo index. Trong lúc đó app vẫn ghi trùng được, nên sửa code chặn trước, dọn sau.

:::key
Migration an toàn không phải lệnh chạy nhanh trên máy bạn. Nó là lệnh **bỏ cuộc sớm** khi không lấy được khóa, và **giữ khóa ngắn** khi đã lấy được.
:::

# lam-theo

## Bỏ N+1 bằng cách gom id

:::walk go names.go
func CourtNames(ctx context.Context, db *sql.DB, ids []int) (map[int]string, error) {
	names := map[int]string{}
	uniq := slices.Compact(slices.Sorted(slices.Values(ids)))
	for chunk := range slices.Chunk(uniq, 100) {
		marks := strings.TrimSuffix(strings.Repeat("?,", len(chunk)), ",")
		args := make([]any, len(chunk))
		for i, id := range chunk {
			args[i] = id
		}
		rows, err := db.QueryContext(ctx,
			"SELECT id, name FROM court WHERE id IN ("+marks+")", args...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var id int
			var name string
			if err := rows.Scan(&id, &name); err != nil {
				rows.Close()
				return nil, err
			}
			names[id] = name
		}
		if err := cmp.Or(rows.Err(), rows.Close()); err != nil {
			return nil, err
		}
	}
	return names, nil
}
---
3 | Bỏ id trùng. 200 đơn thường chỉ thuộc vài sân.
4 | Chia lô, vì số tham số của một câu có giới hạn và danh sách rất dài làm câu khó tối ưu.
5 | Chỉ nối dấu `?`. Giá trị vẫn đi qua `args`, nên không có SQL injection.
10-11 | Một câu cho mỗi lô, không phải một câu cho mỗi đơn.
24 | Đóng ngay trong vòng lặp để trả kết nối trước khi sang lô sau.
:::

## Trình tự một migration đổi tên cột

:::parsons sql
prompt: Xếp các bước thay cột phone bằng phone_e164 mà bản app cũ và mới cùng chạy được.
ALTER TABLE users ADD COLUMN phone_e164 text;
-- phát hành app ghi cả phone và phone_e164
-- backfill phone_e164 cho dòng cũ, từng lô
-- đối soát: không còn dòng nào thiếu phone_e164
-- phát hành app chỉ đọc và ghi phone_e164
ALTER TABLE users DROP COLUMN phone;
:::

:::monsport apps/api-rs/src/modules/database/pool.rs
Bản API viết lại bằng Rust trong repo tạo **hai pool riêng**: một cho request thường, một cho health check.

```rust
pub fn main_pool(url: &str, max: u32) -> Result<PgPool, Error> {
    Ok(PgPoolOptions::new()
        .max_connections(max)
        .acquire_timeout(MAIN_TIMEOUT)
        .connect_lazy_with(options(url)?))
}
```

Pool có trần (`max_connections`) và chờ có hạn (`acquire_timeout`), không xếp hàng vô tận. Health check dùng pool riêng, nên request thường chiếm hết chỗ cũng không làm nó bị tưởng là chết. Ở phía migration, các file mới đặt `SET LOCAL lock_timeout` trước khi sửa bảng, như bài index đã cho xem.
:::

:::pitfall Tăng pool để chữa chậm
Database chậm vì quá tải thì thêm kết nối chỉ thêm việc đang dở. Tìm xem thời gian giữ kết nối nằm ở đâu trước.
:::

:::pitfall Tin rằng ORM tự viết migration an toàn
Công cụ sinh ra đúng schema đích, không biết bảng bạn to cỡ nào hay ai đang đọc. Hãy đọc file SQL trước khi chạy, và chạy thử trên bản sao dữ liệu thật.
:::

## Khi nào không cần cẩn thận tới vậy

- Bảng mới tạo trong chính migration đó: chưa ai dùng.
- App nội bộ có giờ bảo trì và chặn được mọi người dùng.
- Bảng vài nghìn dòng, không có transaction dài. Vẫn nên đặt `lock_timeout`, vì nó gần như miễn phí.

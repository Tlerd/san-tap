# doan

## 19:00 thứ sáu, hai đội cùng có mặt ở sân số 3

Chủ sân gọi cho bạn: hai đội đều có tin nhắn "Đặt sân thành công", cùng sân 3, cùng 19:00. Bạn mở code. Code có kiểm tra trùng giờ đàng hoàng:

```go title="booking_v1.go"
func (s *Service) Book(ctx context.Context, b Booking) error {
	taken, err := s.repo.HasOverlap(ctx, b.CourtID, b.Start, b.End)
	if err != nil {
		return err
	}
	if taken {
		return ErrTaken
	}
	return s.repo.Insert(ctx, b)
}
```

Test đều xanh. Suốt ba tháng không ai báo lỗi. Bảng `booking` có đúng hai dòng, tạo cách nhau 4 mili giây.

:::predict
q: Hai request chạy đúng đoạn code trên, cách nhau 4 mili giây. Vì sao cả hai cùng lọt?
- Database trả sai kết quả kiểm tra trùng khi đông người
* Cả hai cùng kiểm tra trước khi có ai kịp ghi, nên cả hai cùng thấy sân trống
- Request thứ hai đọc kết quả cũ nằm trong cache của trình duyệt
- Hàm Insert ghi đè lên dòng của người trước
why: Database trả lời đúng ở **thời điểm được hỏi**. Vấn đề là câu trả lời "sân trống" đã cũ khi ta dùng nó để ghi. Khoảng hở nằm giữa *kiểm tra* và *ghi*.
:::

Giờ hãy tự tay tạo ra lỗi đó.

:::sim double-booking {"lock": false}
Bấm "Bước" cho An và Bình xen kẽ nhau. Tìm một thứ tự làm sân bị đặt trùng, rồi bật khóa và thử lại đúng thứ tự ấy.
:::

# hieu

## Khoảng hở giữa kiểm tra và ghi

Hãy viết hai request thành một timeline. Mỗi hàng là một thời điểm.

| Lúc | Request của An | Request của Bình |
|---|---|---|
| t1 | Hỏi: 19:00 có trống không? | |
| t2 | Nhận: trống | Hỏi: 19:00 có trống không? |
| t3 | Ghi booking của An | Nhận: trống |
| t4 | | Ghi booking của Bình |

Ở `t3`, câu trả lời "trống" của Bình đã sai, nhưng Bình không biết. Mẫu lỗi này tên là **check-then-act**: kiểm tra một điều, rồi hành động dựa trên điều đã cũ. Khi kết quả phụ thuộc vào việc ai chạy trước, ta gọi đó là **race condition**.

Lỗi này khó thấy vì khoảng hở rất hẹp. Giả sử từ lúc hỏi tới lúc ghi mất 5 mili giây. Cả ngày vài chục đơn thì gần như không ai trùng. Tối thứ sáu, khi nhiều người canh đúng một khung giờ, nó xảy ra.

## Transaction cho ta điều gì, và không cho điều gì

**Transaction** gom nhiều câu lệnh thành một khối. Người ta tóm tắt lời hứa của nó bằng bốn chữ ACID:

- **Atomicity**: cả khối thành công, hoặc như chưa từng xảy ra.
- **Consistency**: các ràng buộc bạn khai báo luôn đúng sau mỗi transaction.
- **Isolation**: các transaction chạy cùng lúc ít thấy việc dở dang của nhau. "Ít" tới đâu thì tùy mức cô lập.
- **Durability**: đã commit thì mất điện vẫn còn.

Nhiều người nghĩ chỉ cần bọc `Book` trong `BEGIN ... COMMIT` là xong. **Không đủ.** Mức cô lập mặc định của PostgreSQL là *Read Committed*: mỗi câu lệnh thấy những gì đã commit trước khi câu đó bắt đầu. An chưa commit thì Bình không thấy dòng của An. Vậy Bình vẫn nhận "trống", và cả hai vẫn cùng ghi.

Atomicity bảo vệ *một* request khỏi hỏng giữa chừng. Nó không xếp hàng *hai* request.

## Ba cách đóng khoảng hở

### Cách 1: khóa dòng, bắt mọi người xếp hàng

Trước khi kiểm tra, ta khóa dòng của **sân**:

```sql title="Khóa sân rồi mới kiểm tra"
BEGIN;
SELECT 1 FROM court WHERE id = 3 FOR UPDATE;
-- kiểm tra trùng giờ, rồi INSERT
COMMIT;
```

`FOR UPDATE` nghĩa là "tôi giữ dòng này tới khi commit". Request của Bình tới sau sẽ **đứng chờ** ở đúng câu này. Khi An commit, Bình mới đi tiếp. Lúc đó Bình kiểm tra và thấy dòng của An.

Vì sao khóa sân mà không khóa booking? Vì booking trùng *chưa tồn tại*. Không thể khóa một dòng chưa có. Ta cần một thứ có sẵn mà cả hai bên đều phải đi qua, và đó là dòng của sân.

Khóa theo từng sân cũng giữ cho hệ thống nhanh. Người đặt sân 5 không phải chờ người đặt sân 3.

### Cách 2: ràng buộc, để database tự từ chối

PostgreSQL có **exclusion constraint**. Nó nói thẳng luật nghiệp vụ: không có hai booking nào cùng sân mà khoảng giờ giao nhau.

```sql title="Luật nằm trong database"
ALTER TABLE booking ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist (
    court_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (status IN ('PENDING', 'CONFIRMED'));
```

Dấu `[)` nghĩa là lấy giờ bắt đầu, bỏ giờ kết thúc. Nhờ vậy 19:00–20:00 và 20:00–21:00 đứng cạnh nhau được.

Cách này không phụ thuộc code. Một script nhập liệu, một service khác, một người gõ SQL tay: ai vi phạm cũng bị từ chối. Nó là lớp phòng thủ cuối cùng.

### Cách 3: mức cô lập Serializable

Ở mức *Serializable*, database theo dõi việc đọc và ghi của các transaction. Nếu kết quả không thể giống bất kỳ thứ tự chạy lần lượt nào, nó hủy một bên với lỗi `40001`. Code của bạn phải bắt lỗi đó và chạy lại cả transaction.

| Cách | Được | Phải chịu |
|---|---|---|
| Khóa dòng | Dễ hiểu, lỗi trả về rõ | Request phải chờ nhau, có thể deadlock |
| Ràng buộc | Đúng với mọi đường ghi | Chỉ diễn đạt được một số luật |
| Serializable | Không cần nghĩ khóa cái gì | Phải tự chạy lại, tải cao thì hủy nhiều |

:::scene mvcc-rows {"scenario":"double"}
Bấm Chạy để thấy đặt trùng, rồi bật FOR UPDATE và thử từng mức cô lập.
:::

## Deadlock: khi hai bên giữ khóa chờ nhau

An khóa sân 3 rồi muốn khóa sân 5. Bình khóa sân 5 rồi muốn khóa sân 3. Không ai đi tiếp được. Đó là **deadlock**. PostgreSQL phát hiện và hủy một bên với lỗi `40P01`.

Cách tránh: mọi nơi khóa theo **cùng một thứ tự**, ví dụ id tăng dần. Và giữ transaction ngắn. Đừng gọi API bên ngoài khi đang giữ khóa: người khác sẽ chờ cả thời gian mạng của bạn.

:::key
Kiểm tra và ghi phải là **một việc không thể chen vào giữa**. Hoặc bạn khóa thứ mà mọi người cùng đi qua, hoặc để database từ chối bằng ràng buộc.
:::

# lam-theo

## Sửa hàm Book bằng khóa trong database

:::walk go booking_v2.go
func (s *Service) Book(ctx context.Context, b Booking) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	const lock = `SELECT 1 FROM court WHERE id = $1 FOR UPDATE`
	if _, err := tx.ExecContext(ctx, lock, b.CourtID); err != nil {
		return err
	}

	taken, err := hasOverlap(ctx, tx, b)
	if err != nil {
		return err
	}
	if taken {
		return ErrTaken
	}
	if err := insert(ctx, tx, b); err != nil {
		return mapExclusion(err)
	}
	return tx.Commit()
}
---
2-6 | Mở transaction. `defer tx.Rollback()` dọn dẹp mọi lối thoát sớm. Sau khi đã commit, lệnh này không làm gì.
8-11 | Khóa dòng của sân **trước** khi kiểm tra. Người tới sau dừng ở đây, không phải ở câu INSERT.
13-19 | Lúc này chỉ mình ta được xét sân này. Câu trả lời "trống" còn đúng cho tới khi ta commit.
20-22 | Vẫn đổi lỗi vi phạm ràng buộc thành `ErrTaken`. Nếu ai đó ghi mà quên khóa, database vẫn chặn.
23 | Commit vừa lưu dữ liệu vừa nhả khóa. Người đang chờ đi tiếp và thấy dòng của ta.
:::

Nhớ truyền `tx` vào `hasOverlap` và `insert`. Nếu lỡ dùng `s.db`, câu lệnh chạy trên một kết nối khác, nằm ngoài khóa. Code vẫn chạy, test đơn vẫn xanh, và lỗi quay lại.

:::parsons go
prompt: Xếp các bước thành một lần đặt sân an toàn.
tx := db.Begin()
khóa dòng của sân (FOR UPDATE)
kiểm tra khung giờ có trùng không
nếu trùng: trả ErrTaken và rollback
chèn dòng booking mới
tx.Commit()
:::

:::monsport apps/api/src/modules/bookings/booking-sync.ts
MONSPORT dùng **cả hai lớp**. Hàm `insertTransaction` khóa sân rồi mới ghi:

```ts
return prisma.$transaction(async (tx) => {
  if (scope) await lockVenueOf(tx, courtId, scope);
  await tx.$executeRaw`SELECT 1 FROM "Court" WHERE "id" = ${courtId}::uuid FOR UPDATE`;
  const court = await findCourt(tx, courtId);
```

Nó không tự kiểm tra trùng cho một đơn lẻ. Nó để ràng buộc `EXCLUDE USING gist` trong migration `f002_booking` từ chối. Hàm `takenOnOverlap` đổi lỗi đó thành 409 với câu "Khung giờ này vừa có người đặt". Còn `retryOnDeadlock` chạy lại khi gặp deadlock.
:::

:::pitfall Khóa bằng mutex trong Go khi app chạy nhiều bản
`sync.Mutex` chỉ xếp hàng các goroutine trong **một** process. Cloud Run mở thêm bản thứ hai thì mỗi bản có một mutex riêng, và lỗi quay lại. Khóa phải nằm ở nơi mọi bản cùng dùng, tức là database.
:::

:::pitfall Đọc rồi cộng trong code
Đọc `joinedCount = 9`, cộng 1 trong code, rồi ghi 10. Hai người vào trận cùng lúc thì mất một lượt. Hãy để database làm trong một câu: `UPDATE match SET joined_count = joined_count + 1 WHERE id = $1 AND joined_count < capacity`. Số dòng bị sửa bằng 0 nghĩa là trận đã đầy.
:::

## Khi nào không cần khóa

- Dữ liệu chỉ một người sửa, ví dụ tên của chính họ. Người ghi sau thắng là chấp nhận được.
- Một câu `UPDATE ... WHERE` có điều kiện đã đủ diễn đạt luật.
- Số liệu gần đúng là đủ, ví dụ lượt xem trang.

Khóa có giá của nó. Mỗi khóa là một chỗ request phải xếp hàng, và hàng dài là thứ làm hệ thống chậm lúc cao điểm.

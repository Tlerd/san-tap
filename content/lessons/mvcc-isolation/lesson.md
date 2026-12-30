# doan

## Ca tối không còn ai trực

Cụm sân có một luật: ca tối luôn còn ít nhất một nhân viên trực. Tối nay Lan và Minh cùng trực. Cả hai cùng bấm "Xin nghỉ" trên điện thoại, cách nhau chưa tới một giây.

Code của bạn mở transaction ở mức `REPEATABLE READ`, mức mà bạn nghĩ là "đủ chặt". Trong transaction, nó đếm người đang trực. Còn từ 2 người trở lên thì nó tắt ca của người xin nghỉ.

:::predict
q: Lan và Minh chạy đúng đoạn đó cùng lúc ở mức Repeatable Read của PostgreSQL. Kết quả?
- Một người được nghỉ, người kia nhận lỗi vì dữ liệu vừa đổi
- Một người phải đứng chờ người kia commit, rồi đếm lại và bị từ chối
* Cả hai được nghỉ và ca tối không còn ai trực
- Database báo deadlock và hủy một trong hai
why: Mỗi người đếm trên **bản chụp** của riêng mình, nên đều thấy 2 người. Mỗi người chỉ sửa dòng **của mình**, nên không ai đụng dòng của ai. Không có xung đột ghi, cả hai commit được. Lỗi này tên là **write skew**.
:::

:::sim isolation-levels
Ở "Tình huống", chọn "Write skew". Ở "Mức cô lập", giữ "Repeatable Read" và bấm "Bước" tới hết. Đổi sang "Serializable" rồi chạy lại. Sau đó thử "Lost update" ở cả ba mức.
:::

# hieu

## MVCC: sửa nghĩa là thêm một phiên bản

Ở bài transaction, bạn đã khóa dòng và đặt ràng buộc. Bài này hỏi câu sâu hơn: một transaction **nhìn thấy** cái gì?

PostgreSQL dùng **MVCC** (multiversion concurrency control): giữ nhiều phiên bản của cùng một dòng. `UPDATE` không ghi đè tại chỗ. Nó tạo một phiên bản mới, còn bản cũ ở lại.

Mỗi phiên bản có hai cột ẩn. `xmin` là id của transaction đã tạo ra nó. `xmax` là id của transaction đã xóa hoặc thay nó, và bằng 0 nếu chưa ai xóa. Bạn đọc được chúng: `SELECT xmin, xmax, price FROM court;`.

**Snapshot** là câu trả lời cho câu hỏi "lúc này, những transaction nào đã commit?". Một phiên bản hiện ra khi người tạo nó đã commit trước snapshot, và người xóa nó thì chưa.

Nhờ vậy người đọc lấy bản cũ trong khi người ghi tạo bản mới. Khóa dòng không chặn việc đọc thường. Chỉ người muốn **ghi hoặc khóa** cùng dòng mới phải chờ.

## Năm cách nhìn sai

| Tên | Chuyện gì xảy ra |
|---|---|
| Dirty read | Đọc được dữ liệu chưa commit của người khác |
| Nonrepeatable read | Đọc lại **một dòng**, thấy giá trị khác |
| Phantom read | Chạy lại **một điều kiện**, thấy tập dòng khác |
| Lost update | Hai người đọc, tính, ghi. Người sau đè mất người trước |
| Write skew | Hai người đọc cùng dữ liệu, ghi **dòng khác nhau**, cùng nhau phá luật |

Write skew thuộc nhóm mà tài liệu gọi là **serialization anomaly**: kết quả không khớp với bất kỳ thứ tự chạy lần lượt nào.

## Ba mức của PostgreSQL

PostgreSQL nhận đủ bốn tên trong chuẩn SQL, nhưng chỉ có ba hành vi. `READ UNCOMMITTED` chạy y như Read Committed, nên không bao giờ có dirty read.

| Mức | Snapshot chụp lúc | Còn lọt |
|---|---|---|
| Read Committed (mặc định) | đầu **mỗi câu lệnh** | đọc lại khác, phantom, lost update, write skew |
| Repeatable Read | câu lệnh đầu tiên của transaction | write skew |
| Serializable | như Repeatable Read, thêm theo dõi đọc ghi | không, nhưng có transaction bị hủy |

Ở Repeatable Read, bạn sửa một dòng đã bị người khác sửa **và commit** sau snapshot thì nhận lỗi `could not serialize access due to concurrent update`. Đó là cách mức này chặn lost update. Write skew vẫn qua, vì hai bên sửa hai dòng khác nhau.

Ở Read Committed, `UPDATE` gặp dòng đang bị sửa sẽ chờ. Sau đó nó chạy trên bản mới nhất và xét lại `WHERE`. Vì vậy `SET slots = slots - 1 WHERE slots > 0` đúng ngay ở mức mặc định. Còn đọc `slots` vào code rồi ghi lại thì không.

:::scene mvcc-rows {"scenario":"skew","level":"rr"}
Đi từng nhịp ở Repeatable Read, rồi đổi sang Serializable và xem ai bị hủy.
:::

## Khóa dòng: ba kiểu chờ

Khóa ngoài việc "xếp hàng chờ" còn hai lựa chọn khác:

| Câu | Khi dòng đang bị người khác khóa |
|---|---|
| `FOR UPDATE` | chờ tới khi họ commit hoặc rollback |
| `FOR UPDATE NOWAIT` | báo lỗi ngay |
| `FOR UPDATE SKIP LOCKED` | bỏ qua dòng đó, lấy dòng khác |

`SKIP LOCKED` hợp với bảng dùng làm **hàng đợi**, ví dụ 500 tin nhắc lịch chờ gửi và ba worker. Mỗi worker khóa vài dòng chưa ai giữ, nên không ai gửi trùng và không ai chờ ai. Đừng dùng nó cho câu hỏi cần thấy đủ dữ liệu: kết quả bỏ sót các dòng đang bị khóa.

Để chặn write skew mà không lên Serializable, bạn khóa thứ mà cả hai cùng đi qua. Ví dụ khóa mọi dòng đang trực bằng `SELECT ... WHERE on_duty ORDER BY id FOR UPDATE` rồi mới đếm.

## Deadlock và chạy lại

Deadlock xảy ra khi A giữ dòng 1 chờ dòng 2, còn B giữ dòng 2 chờ dòng 1. PostgreSQL tự phát hiện và hủy một bên với mã `40P01`. Bên nào bị hủy thì không đoán được. Cách phòng là mọi nơi khóa theo **cùng một thứ tự**.

Lỗi do Serializable và Repeatable Read mang mã `40001`. Cả hai mã đều nói cùng một điều: transaction này đã bị bỏ, hãy chạy lại **từ đầu**. Từ đầu nghĩa là cả những câu đọc, vì quyết định cũ dựa trên snapshot cũ.

Ba điều kiện để chạy lại an toàn:

- Số lần thử có giới hạn, và có nghỉ ngắn ngẫu nhiên giữa hai lần.
- Trong transaction không có việc ra ngoài, như gửi tin hay trừ tiền. Rollback không thu hồi được chúng.
- Lỗi khác, như vi phạm ràng buộc, thì trả ngay. Chạy lại chỉ cho cùng kết quả.

## VACUUM: dọn phiên bản chết

Bản cũ không còn ai thấy được gọi là **dead tuple**. `VACUUM` đánh dấu chỗ của nó để dùng lại. Tiến trình **autovacuum** làm việc này tự động.

`VACUUM` thường ít khi trả đĩa cho hệ điều hành. `VACUUM FULL` viết lại cả bảng, nhưng khóa bảng hoàn toàn trong lúc chạy.

Một transaction mở hàng giờ vẫn có thể cần các bản cũ. `VACUUM` không được xóa chúng, nên bảng phình dần. Giả sử bảng có 10.000 dòng và mỗi dòng bị sửa 100 lần trong lúc đó. Khi ấy có thể có tới một triệu phiên bản chết phải giữ lại. `VACUUM` còn chống **transaction ID wraparound**: id chỉ có 32 bit và sẽ quay vòng.

:::key
Mức cô lập quyết định bạn **thấy** bản chụp nào. Khóa quyết định ai phải **chờ**. Khi database hủy transaction, hãy chạy lại cả transaction, không chỉ câu lệnh cuối.
:::

# lam-theo

## Vòng chạy lại cho Serializable

:::walk go retry.go
var errBusy = errors.New("hệ thống đang bận, hãy thử lại")

func retryable(err error) bool {
	var pg interface{ SQLState() string }
	if !errors.As(err, &pg) {
		return false
	}
	return pg.SQLState() == "40001" || pg.SQLState() == "40P01"
}

func InTx(ctx context.Context, db *sql.DB, work func(*sql.Tx) error) error {
	opts := &sql.TxOptions{Isolation: sql.LevelSerializable}
	for attempt := 1; attempt <= 4; attempt++ {
		tx, err := db.BeginTx(ctx, opts)
		if err != nil {
			return err
		}
		err = work(tx)
		if err == nil {
			err = tx.Commit()
		}
		if err == nil {
			return nil
		}
		_ = tx.Rollback()
		if !retryable(err) {
			return err
		}
		time.Sleep(time.Duration(rand.IntN(10*attempt)) * time.Millisecond)
	}
	return errBusy
}
---
3-9 | Driver `pgx` trả lỗi có phương thức `SQLState()`. Chỉ hai mã này đáng chạy lại.
12-13 | Mức cô lập khai báo khi mở transaction. Tối đa 4 lần, là số ví dụ.
18-21 | `Commit` cũng có thể trả `40001`. Bỏ qua lỗi của nó là mất dữ liệu trong im lặng.
25-28 | Lỗi nghiệp vụ, như "hết chỗ", đi thẳng ra ngoài.
29 | Nghỉ ngẫu nhiên, dài dần, để hai bên không va lại đúng nhịp.
:::

`work` chạy lại từ đầu, nên nó phải tự đọc lại mọi thứ qua `tx`. Đừng đọc trước ở ngoài rồi truyền giá trị vào.

## Worker lấy việc bằng SKIP LOCKED

:::parsons sql
prompt: Xếp các câu để một worker lấy tối đa 10 tin nhắc chưa gửi, không trùng với worker khác.
BEGIN;
SELECT id FROM reminder
WHERE sent_at IS NULL
ORDER BY id
LIMIT 10
FOR UPDATE SKIP LOCKED;
UPDATE reminder SET sent_at = now() WHERE id = ANY($1);
COMMIT;
:::

Ví dụ này đánh dấu rồi commit ngay. Worker gửi **sau** commit và chết giữa chừng thì tin bị mất. Bài hàng đợi và idempotency xử lý chỗ đó.

:::monsport apps/api/src/modules/bookings/booking-sync.ts
MONSPORT không đặt mức cô lập, nên chạy ở mức mặc định và dựa vào khóa dòng. Khi phải khóa nhiều booking một lúc, `expireBookings` khóa theo `id`:

```ts
SELECT id FROM "Booking" WHERE ${scope} AND status = 'PENDING' AND "confirmDeadline" < ${now}
ORDER BY id FOR UPDATE
```

`lockVenueOf` khóa đơn vị bằng `FOR SHARE`: nhiều lượt đặt cùng giữ được. Code sửa thông tin đơn vị khóa `FOR UPDATE`, nên hai bên phải chờ nhau. Ở đường đặt sân, khi gặp deadlock, `retryOnDeadlock` trong `prisma.service.ts` chạy lại cả transaction một lần, rồi trả lỗi 409.
:::

:::pitfall Transaction mở trong lúc chờ người dùng
Mở transaction, hiện màn hình xác nhận, rồi đợi bấm "Đồng ý" là giữ khóa vô thời hạn. PostgreSQL chờ khóa mãi nếu không có deadlock. Hãy đọc, hiện màn hình, rồi mở transaction ngắn khi người dùng đã bấm.
:::

:::pitfall Chỉ chạy lại câu lệnh bị lỗi
Sau lỗi, transaction đã hỏng: mọi câu tiếp theo bị từ chối cho tới khi rollback. Đơn vị chạy lại là cả transaction.
:::

## Khi nào không cần mức cao hơn

- Một câu `UPDATE ... WHERE` hoặc một ràng buộc đã diễn đạt trọn luật.
- Chỗ tranh chấp rõ ràng và khóa một dòng là đủ.
- Tải ghi rất cao trên cùng vài dòng: Serializable sẽ hủy liên tục, khóa xếp hàng dễ đoán hơn.

Serializable đáng dùng khi luật trải trên nhiều dòng và bạn khó chỉ ra cần khóa gì. Khi đó **mọi** transaction liên quan phải cùng dùng mức này.

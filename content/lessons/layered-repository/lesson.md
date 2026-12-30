# doan

## "Không tìm thấy booking", dù booking nằm ngay đó

Chủ nhật, database quá tải 3 phút (số ví dụ). Khách mở đơn đặt sân và thấy "Không tìm thấy booking". Nhiều người tưởng đơn đã mất và đặt lại. Đơn vẫn nằm trong bảng. Code đọc đơn trông gọn gàng:

```go title="repo_v1.go"
func (r *Repo) Get(ctx context.Context, id int) (*Booking, error) {
	b, err := r.query(ctx, id)
	if err != nil {
		return nil, ErrNotFound
	}
	return b, nil
}
```

:::predict
q: Database hết kết nối trong 3 phút đó. Khách nhận được gì?
- Lỗi "hệ thống bận, thử lại sau" vì database đang lỗi
- Đơn cũ lấy từ bộ nhớ tạm của Go
* "Không tìm thấy booking", vì mọi lỗi đều bị đổi thành không tồn tại
- Màn hình trắng vì handler bị panic
why: Repository đã **xóa mất ý nghĩa** của lỗi. Tầng trên không còn phân biệt "không có đơn" với "không đọc được".
:::

:::sim mvc-flow
Bật "Fat controller" rồi đọc khung "Muốn test, cần gì". Tắt đi và so: test nào còn cần database?
:::

# hieu

## Ba tầng, mỗi tầng một việc

| Tầng | Biết | Không nên biết |
|---|---|---|
| **Controller** (handler) | HTTP, JSON, status code | SQL, luật giá |
| **Service** | Luật nghiệp vụ, thứ tự các bước | HTTP, tên cột |
| **Repository** | SQL, cách lưu | Status code, câu chữ cho khách |

Đây là **layered architecture** (kiến trúc phân tầng). Lời gọi đi từ trên xuống. Lý do tách không phải cho đẹp: mỗi tầng đổi vì một lý do khác nhau, và bạn test được luật mà không dựng HTTP.

:::scene mvc-request {"mode":"layers"}
So "Đơn không có" với "Database mất kết nối": nhìn mã status khác nhau.
:::

## Repository nói bằng ngôn ngữ nghiệp vụ

**Repository** là interface trông như một kho các đối tượng: lấy đơn, lưu đơn, tìm đơn trùng giờ. Nó giấu **cách** lưu, không được giấu **ý nghĩa**.

Hợp đồng phải nói rõ những điều chữ ký không nói được:

- `ErrNotFound` chỉ có nghĩa là "không có dòng nào như vậy".
- Mọi thất bại khác được trả nguyên, có thể bọc thêm ngữ cảnh bằng `%w`.
- Ghi trùng khóa hay sửa đụng nhau là lỗi có tên riêng.

Trong `database/sql`, "không có dòng" là `sql.ErrNoRows`. Chỉ đúng lỗi đó mới được đổi thành `ErrNotFound`. Dùng `errors.Is`, vì lỗi có thể đã được bọc.

Repository **rò rỉ** khi nó trả `*sql.Rows`, nhận `WHERE` dạng chuỗi, hay có `Update(id, map[string]any)`. Lúc đó service phải biết tên cột. Một `BaseRepository[T]` chung cũng hay rơi vào đây: nó nói ngôn ngữ của bảng. Hãy đặt tên theo câu hỏi: `FindOverlapping`, không phải `FindAll(filter)`.

## Dependency injection và composition root

Service cần repository, nhưng không nên tự tạo nó. Ta **truyền vào** qua hàm khởi tạo. Đó là **dependency injection** (bơm phụ thuộc):

```go title="main.go"
db := openDB()
repo := postgres.NewBookingRepo(db)
service := booking.NewService(repo, realClock{})
handler := httpapi.NewHandler(service)
```

`main` là **composition root**: chỗ duy nhất biết mọi kiểu cụ thể và lắp chúng lại. Trong test, bạn lắp bản giả vào đúng khe đó. Không cần framework. NestJS làm cùng việc này bằng container, đọc kiểu trên constructor.

## Unit of Work: một việc, một transaction

Hủy đơn gồm ba câu ghi: đổi trạng thái, trả khung giờ, ghi nhật ký. Nếu mỗi repository tự dùng kết nối riêng và tự commit, lỗi ở câu thứ hai để lại đơn đã hủy mà khung giờ vẫn bị giữ. Bấm hủy lại thì bị từ chối, vì đơn không còn ở trạng thái hủy được.

**Unit of Work** gom cả ba vào một transaction:

1. Mở transaction, tạo các repository **trên chính transaction đó**.
2. Chạy logic. Có lỗi hay `panic` thì rollback.
3. Không lỗi thì commit, đúng **một** lần, ở một chỗ.

Trong Go, cách gọn là một hàm nhận callback: `InTx(ctx, func(tx) error)`. Callback trả lỗi thì rollback. Nhờ vậy không ai quên.

## Dữ liệu cũ trên màn hình

Transaction bảo vệ lúc ghi, không bảo vệ thời gian người dùng ngồi nhìn. Lúc 9:00 khách mở đơn. 9:01 chủ sân đổi giờ. 9:03 khách bấm hủy, vẫn đang nhìn giờ cũ. Đơn vẫn hủy được, nhưng quyết định dựa trên thông tin sai.

Cách chặn là **optimistic lock**: mỗi dòng có cột `version`. Client gửi lại số nó đã thấy. Câu ghi kèm `AND version = ?`, và tăng version. Sửa 0 dòng nghĩa là có người đã đổi, trả lỗi 409 và cho xem dữ liệu mới. Lỗi thường gặp: đọc lại version ngay trước khi ghi rồi dùng số đó. Nó luôn khớp.

:::key
`ErrNotFound` chỉ dành cho "không có". Một thao tác nghiệp vụ là **một** transaction với **một** chỗ commit.
:::

# lam-theo

## Service dùng Unit of Work

:::walk go cancel.go
type Tx interface {
	Booking(id int) (Booking, error)
	Cancel(id, version int) error
	FreeSlot(id int) error
}

type Store interface {
	InTx(fn func(tx Tx) error) error
}

func (s *Service) Cancel(id, seenVersion int) error {
	return s.store.InTx(func(tx Tx) error {
		b, err := tx.Booking(id)
		if err != nil {
			return err
		}
		if b.Status != "CONFIRMED" {
			return ErrNotCancellable
		}
		if err := tx.Cancel(id, seenVersion); err != nil {
			return err
		}
		return tx.FreeSlot(id)
	})
}
---
1-5 | Mọi thao tác ghi nằm trên `Tx`. Service không có đường nào ghi ra ngoài transaction.
7-9 | Một chỗ duy nhất biết `BEGIN`, `COMMIT`, `ROLLBACK`.
13-16 | Lỗi đọc đi nguyên ra ngoài. Không đổi thành "không tìm thấy".
17-19 | Luật nghiệp vụ nằm ở service, không nằm trong SQL hay handler.
20-23 | `seenVersion` là số **client gửi lên**, không phải `b.Version` vừa đọc. Trả lỗi ở bất kỳ đâu thì cả ba cùng không xảy ra.
:::

:::parsons go
prompt: Xếp thân của hàm InTx.
tx, err := db.Begin()
nếu err thì trả về ngay
defer tx.Rollback()
chạy fn với các repository gắn vào tx
nếu fn trả lỗi thì trả lỗi đó, Rollback sẽ chạy
return tx.Commit()
:::

Sau khi đã commit, `Rollback` đến từ `defer` chỉ trả `sql.ErrTxDone` và không làm gì.

:::monsport apps/api/src/modules/bookings/booking-sync.ts
MONSPORT dùng NestJS, nên `BookingsService` nhận `PrismaService` và `Clock` qua constructor. Đó là dependency injection. Dự án **không có** tầng repository riêng: service gọi Prisma trực tiếp.

Unit of Work thì có. `cancelUnderLock` chạy trong `prisma.$transaction` và truyền `tx` cho mọi việc:

```ts
const result = await tx.booking.updateMany({
  where: { id: bookingId, ...condition },
  data: { status: 'CANCELLED', cancelledAt: now },
});
if (result.count > 0) await cancelMatchOfBooking(tx, notifications, bookingId);
```

Hủy đơn, hủy trận ghép và tạo thông báo cùng commit hoặc cùng không. `createNotification` cũng nhận `tx`.
:::

:::pitfall Repository lén dùng kết nối riêng
Trong callback mà gọi một repository đã gắn với `db`, câu ghi đó nằm ngoài transaction. Test đường đẹp vẫn xanh. Hãy test bằng cách làm bước thứ hai lỗi rồi kiểm tra bước đầu đã được hoàn lại.
:::

:::pitfall Gửi email trong transaction
Email và tiền đã gửi không rollback được, và gọi mạng khi đang giữ khóa làm người khác phải chờ. Ghi ý định vào database, gửi sau khi commit.
:::

## Khi nào không dùng

- Chỉ một câu ghi: database đã làm nó nguyên vẹn.
- CRUD mỏng không có luật và không có nguồn dữ liệu thứ hai: tầng repository chỉ chuyển tiếp.
- Người ghi sau thắng là chấp nhận được: không cần `version`.
- "Sau này có thể đổi database" một mình chưa đủ lý do. Cần luật đáng bảo vệ và test đang bị cản.

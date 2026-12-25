# doan

## Demo chạy tốt, tuần đầu hỏng bốn kiểu

Bạn viết `POST /bookings` trong một buổi tối: đọc JSON, `SELECT` xem còn trống, `INSERT`, trả `200`. Demo chạy tốt. Tuần đầu có bốn chuyện (số ví dụ):

1. Hai khách cùng được sân 3 lúc 19:00.
2. Khách mạng yếu bấm hai lần và có hai đơn.
3. Một đơn đặt lúc 3 giờ sáng, khi sân đóng cửa.
4. Khách gửi kèm `"price": 1000` và được giá đó.

:::predict
q: Cách sửa nào đóng được lỗi số 1 kể cả khi code có chỗ quên kiểm tra?
- Thêm một lần `SELECT` ngay trước `INSERT`
- Khóa nút "Đặt" trên app sau lần bấm đầu
* Một ràng buộc trong database không cho hai đơn còn hiệu lực chồng giờ
- Chạy một server duy nhất để request xếp hàng
why: Hai lần `SELECT` vẫn là kiểm tra rồi mới làm. Nút bấm không chặn được request gửi tay. Một server vẫn xử lý nhiều request cùng lúc. Chỉ ràng buộc ở nơi ghi mới đúng với mọi đường vào.
:::

:::sim double-booking
Chọn "Không khóa" rồi bấm "Bước" xen kẽ hai bên cho tới khi có đơn trùng. Chuyển "Cách bảo vệ" sang "Ràng buộc loại trừ" và thử lại. Bấm "Chạy mọi thứ tự xen kẽ" để so ba cách.
:::

# hieu

## Bốn mảnh, mỗi mảnh giữ một loại luật

Bài này ghép các bài trước: transaction, idempotency, REST API, phân lớp. Cái mới là quyết định **luật nào nằm ở đâu**.

| Mảnh | Giữ luật gì | Vì sao ở đây |
|---|---|---|
| Bảng | không chồng giờ, không trùng khóa, dữ liệu đủ | đúng với mọi người ghi |
| Luật nghiệp vụ | giờ hợp lệ, giờ mở cửa, giá | đổi thường, cần test nhanh |
| Service | thứ tự làm việc, gửi lại | nối database với luật |
| HTTP | ai gọi, đọc body, mã trả về | chỉ lo giao thức |

Mỗi mảnh chỉ biết mảnh ngay dưới. Luật nghiệp vụ không biết HTTP. Handler không biết SQL. Nhờ vậy test giá không cần server.

## Viết hợp đồng trước

Trước khi viết code, ghi ra một request và mọi kết cục của nó:

| Kết cục | Status | `code` |
|---|---|---|
| Đặt được, hoặc gửi lại đơn đã đặt | 201 | |
| Chưa đăng nhập | 401 | `UNAUTHENTICATED` |
| Thiếu `Idempotency-Key`, body hỏng hay có field lạ | 400 | `NO_KEY`, `BAD_BODY` |
| Body quá lớn | 413 | `TOO_LARGE` |
| Giờ sai luật, khóa dùng lại cho đơn khác | 422 | `INVALID_TIME`, `KEY_REUSED` |
| Giờ đã có người | 409 | `SLOT_TAKEN` |
| Lỗi lạ | 500 | `INTERNAL` |

Body request chỉ có `courtId`, `startAt`, `endAt`. **Không** có giá và không có id khách: server tự tính giá, và lấy danh tính từ phiên đăng nhập. Lỗi số 4 biến mất vì không còn field để gửi.

## Ràng buộc: lưới cuối cùng

Trong PostgreSQL, **ràng buộc loại trừ** (`EXCLUDE`) từ chối hai dòng cùng sân có khoảng giờ giao nhau. Khoảng viết dạng `[)`: tính đầu, không tính cuối, nên 19:00-20:00 và 20:00-21:00 đứng cạnh nhau được.

SQLite trong bài tập không có `EXCLUDE`. Ta dùng **trigger**, đoạn lệnh database tự chạy trước khi ghi. Trigger gọi `RAISE(IGNORE)` thì dòng đó bị bỏ qua, và service thấy 0 dòng được chèn. Đây là cách thay thế cho bài tập, không phải bản chép của PostgreSQL.

## Gửi lại: tìm khóa trước mọi thứ

Thứ tự trong service quyết định đúng sai:

1. Tìm đơn theo (khách, khóa). Có rồi thì trả đơn đó.
2. Chưa có thì kiểm luật và tính giá.
3. Chèn. Nếu bị từ chối, **tìm khóa lần nữa**.

Bước 1 phải đứng trước bước 2. Khách gửi lại sau khi giờ chơi đã qua vẫn phải nhận đơn cũ, không phải lỗi "giờ trong quá khứ". Giá cũng không được tính lại.

Bước 3 bắt một cuộc đua khó thấy. Hai request sinh đôi cùng qua bước 1. Một cái chèn được. Cái kia bị chặn, có thể vì **chồng giờ với chính đơn của mình**, trước cả khi đụng khóa trùng. Trả `SLOT_TAKEN` lúc này là báo cho khách rằng người khác đã lấy sân của họ.

## Giờ và tiền

Lưu thời điểm theo UTC, nhưng giờ mở cửa và giờ cao điểm là **giờ địa phương**. `11:00Z` là 18:00 ở Việt Nam. Đổi múi giờ trước khi hỏi "mấy giờ". Tiền là số nguyên đồng, giá tính theo từng nửa giờ để đơn vắt qua giờ cao điểm trả đúng cả hai mức.

Tính phút kết thúc bằng phút bắt đầu cộng độ dài. Nếu đọc giờ đồng hồ của thời điểm kết thúc, nửa đêm thành phút 0 và đơn 23:00-24:00 bị từ chối oan.

:::key
Database giữ luật không được phép sai. Code giữ luật hay đổi. Service lo thứ tự. Handler chỉ dịch giữa HTTP và phần còn lại.
:::

# lam-theo

## Migration và chỗ nối dây

```sql title="001_booking.sql (PostgreSQL)"
CREATE EXTENSION btree_gist;
CREATE TABLE booking (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  court_id    int NOT NULL,
  customer_id int NOT NULL,
  start_at    timestamptz NOT NULL,
  end_at      timestamptz NOT NULL CHECK (end_at > start_at),
  price       int NOT NULL CHECK (price >= 0),
  status      text NOT NULL CHECK (status IN ('PENDING','CONFIRMED','CANCELLED')),
  idem_key    text NOT NULL,
  UNIQUE (customer_id, idem_key),
  CONSTRAINT booking_no_overlap EXCLUDE USING gist
    (court_id WITH =, tstzrange(start_at, end_at) WITH &&)
    WHERE (status <> 'CANCELLED')
);
```

`btree_gist` cho phép đặt phép `=` trên số nguyên vào chung index GiST. Cột `court_id` thật cần thêm khóa ngoại tới bảng sân.

:::walk go insert.go
func (s *Store) Insert(ctx context.Context, b Booking) (Booking, error) {
	err := s.db.QueryRowContext(ctx, `
		INSERT INTO booking (court_id, customer_id, start_at, end_at, price, status, idem_key)
		VALUES ($1, $2, $3, $4, $5, 'PENDING', $6)
		RETURNING id`,
		b.CourtID, b.CustomerID, b.Start, b.End, b.Price, b.Key).Scan(&b.ID)
	var pg *pgconn.PgError
	if errors.As(err, &pg) {
		switch pg.Code {
		case "23P01":
			return Booking{}, ErrTaken
		case "23505":
			return Booking{}, ErrDuplicateKey
		}
	}
	return b, err
}
---
2-6 | Một câu chèn, không `SELECT` trước. `RETURNING` lấy id vừa sinh.
7-8 | `pgconn.PgError` của driver `pgx` mang mã lỗi của PostgreSQL.
10-11 | `23P01` là vi phạm ràng buộc loại trừ: giờ đã có người.
12-13 | `23505` là vi phạm unique: khóa này đã có đơn.
:::

:::parsons go
prompt: Xếp các bước của hàm `Book` trong service.
old, found, err := s.store.FindByKey(ctx, cust, key)
if found { return replay(old, req) }
price, err := s.quote(req)
b, err := s.store.Insert(ctx, newBooking(cust, key, req, price))
if errors.Is(err, ErrTaken) || errors.Is(err, ErrDuplicateKey) {
	if old, found, _ := s.store.FindByKey(ctx, cust, key); found { return replay(old, req) }
}
return b, false, err
:::

:::monsport apps/api/src/modules/bookings/booking-sync.ts
MONSPORT ghép cùng các mảnh. Trong một transaction, `insertTransaction` khóa dòng sân, kiểm giờ mở cửa, cho hết hạn đơn cũ, rồi chèn với giá do server tính:

```ts
await tx.$executeRaw`SELECT 1 FROM "Court" WHERE "id" = ${courtId}::uuid FOR UPDATE`;
```

```ts
priceTotal: bookingPrice(startAt, endAt, court.priceNormal, court.pricePeak),
```

Phía dưới vẫn có ràng buộc `Booking_no_overlap`. Đơn từ app không dùng idempotency key: đó là phần bạn làm thêm so với app này.
:::

:::pitfall Handler làm hết
Luật giá nằm trong handler thì muốn test phải dựng cả HTTP và database, nên ít ai test.
:::

:::pitfall Test chỉ có đường đẹp
Mỗi dòng trong bảng hợp đồng cần một test. Thêm một test gửi hai request cùng lúc vào database thật.
:::

## Khi nào không cần đủ bốn mảnh

Một công cụ nội bộ chỉ đọc dữ liệu thì handler gọi thẳng query là được. Tách khi có luật đáng test, có nhiều đường ghi, hoặc ghi nhầm gây mất tiền.

## Tự dựng trên máy bạn

Làm trong một thư mục mới, chạy PostgreSQL trên máy. Xong dòng nào thì ghi lại dòng đó:

1. Chạy migration, thử chèn tay hai đơn chồng giờ và thấy lỗi `23P01`.
2. Chép hàm tính giá từ bài tập 2, thêm test cho một đơn vắt qua giờ cao điểm.
3. Viết store với hai hàm `FindByKey` và `Insert`, đổi mã lỗi thành lỗi của bạn.
4. Ghép service từ bài tập 3 và handler từ bài tập 4.
5. Gọi bằng `curl`: một đơn mới, gửi lại cùng khóa, cùng khóa khác giờ, giờ đã có người.
6. Viết test bắn 20 request song song vào một giờ: đúng một đơn được tạo.
7. Hủy đơn đó rồi đặt lại cùng giờ.

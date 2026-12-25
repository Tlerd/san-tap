# doan

## "Chuyển sang NoSQL cho nhanh"

Chuyện giả định, số là ví dụ. Bạn đưa booking sang một kho key-value. Khóa là mã đơn, giá trị là JSON của đơn. Đọc một đơn mất 3 mili giây, rất đẹp.

Tuần sau chủ sân hỏi: "Tối mai sân 3 có những đơn nào?". Kho chỉ tìm được theo khóa. Bảng có 2 triệu đơn.

:::predict
q: Không có thêm gì ngoài khóa mã đơn, code trả lời câu hỏi đó bằng cách nào?
- Kho tự lập index theo mọi trường trong JSON
* Đọc cả 2 triệu đơn rồi lọc ra đơn của sân 3 tối mai
- Đoán mã đơn từ giờ đặt
- Hỏi bằng `WHERE court_id = 3` như SQL
why: Kho key-value chỉ biết "cho khóa, trả giá trị". Câu hỏi nào không đi qua khóa thì phải quét hết. Muốn nhanh, khóa phải được thiết kế cho câu hỏi đó **từ trước**.
:::

Đây là ý chính của cả bài: chọn mô hình từ **câu hỏi**, không từ tên sản phẩm.

:::scene hash-ring
Mở tab "Thử thay đổi". Với "Cách chia" là "Vòng băm", bấm "Thêm node E" và xem "Khoá phải chuyển". Đổi sang "Modulo" rồi làm lại. Cảnh chỉ chia đều số khóa, không mô phỏng khóa nóng.
:::

# hieu

## Access pattern trước

**Access pattern** là một câu đọc hoặc ghi cụ thể, kèm tần suất. Hãy viết ra trước khi vẽ dữ liệu:

| # | Câu hỏi | Tần suất (ví dụ) |
|---|---|---|
| 1 | Đơn của một sân trong một ngày | 200.000 lần/ngày |
| 2 | Đơn của một người, mới nhất trước | 20.000 lần/ngày |
| 3 | Giữ tạm một ô giờ trong lúc khách thanh toán | 5.000 lần/ngày |

Database quan hệ cho bạn hỏi câu mới bất kỳ lúc nào, rồi thêm index. Nhiều kho NoSQL đổi sự linh hoạt đó lấy khả năng chia dữ liệu ra nhiều máy. Câu hỏi mới ngoài thiết kế là tốn công.

## Năm họ kho dữ liệu

| Họ | Ví dụ | Mạnh ở | Yếu ở |
|---|---|---|---|
| Document | MongoDB | Đọc ghi cả một object lồng nhau | Quan hệ chéo nhiều chiều |
| Key-value | DynamoDB, Redis | Tra theo khóa, rất nhanh | Hỏi theo trường khác |
| Wide-column | Cassandra | Ghi rất nhiều, đọc theo partition | Join, hỏi tự do |
| Graph | Neo4j | Đi nhiều bước quan hệ | Tổng hợp cả tập lớn |
| Time series | TimescaleDB | Số đo theo thời gian, xóa theo khối | Sửa lẻ dữ liệu cũ |

Ví dụ cho sân: hồ sơ sân với tiện ích khác nhau hợp với document. "Bạn của bạn hay đá cùng ai" hợp với graph. Nhiệt độ phòng ghi mỗi phút hợp với time series. Redis có bài riêng.

## Partition key và sort key

Trong DynamoDB, mỗi item có **partition key** (PK) quyết định nằm ở đâu, và **sort key** (SK) sắp thứ tự trong cùng PK. Cassandra cũng có cặp tương tự. Một truy vấn rẻ là: **một PK, một đoạn SK liền nhau**.

**Single-table design** để nhiều loại item chung một bảng, khóa có tiền tố:

```text title="Khóa cho hai access pattern"
PK            SK
COURT#3       2026-12-26T19:00#b812
USER#an       2026-12-26T19:00#b812
```

SK là chuỗi, so theo từng ký tự. `9:00` đứng **sau** `10:00`, nên phải viết `09:00`. Thêm mã đơn vào cuối để hai đơn cùng giờ không đè nhau.

Dòng thứ hai là bản chép cho câu hỏi số 2. Bạn có thể tự ghi nó, hoặc khai **global secondary index** (GSI) để DynamoDB chép hộ. Đọc từ GSI luôn là *eventually consistent*: vừa ghi có thể chưa thấy.

Chọn PK kém thì một máy gánh hết. `PK = ngày` làm mọi lượt ghi tối thứ sáu dồn vào một chỗ. Đó là **hot partition**.

## Ghi bản chép thì phải giữ nó đúng

Chép dữ liệu làm đọc nhanh, và chuyển việc sang lúc ghi. Đổi tên sân đã chép vào 10.000 đơn là 10.000 lượt ghi. Vì vậy:

- Chỉ chép thứ ít đổi, hoặc thứ là ảnh chụp lịch sử.
- Ghi nhiều item cần giao dịch của kho đó, hoặc một tiến trình đồng bộ chạy lại được.
- Giới hạn kích thước: một item DynamoDB tối đa 400 KB, một document MongoDB tối đa 16 MiB. Đừng nhét danh sách lớn mãi vào một object.

## Ghi có điều kiện và TTL

Không có ràng buộc loại trừ như PostgreSQL. Cái bạn có là **ghi có điều kiện**: "chỉ ghi nếu khóa này chưa tồn tại" (`attribute_not_exists`). Database kiểm tra và ghi như một việc, nên không bị check-then-act.

**TTL** (time to live) cho item hết hạn tự bị xóa. Bẫy: xóa **không đúng giờ**. DynamoDB nói thường trong vài ngày sau hạn, và item hết hạn vẫn có thể đọc được. Code phải tự so hạn khi đọc và khi ghi.

## Mức nhất quán

DynamoDB mặc định đọc *eventually consistent*. Đọc từ bảng có thể xin *strongly consistent*, giá gấp đôi. Cassandra cho chọn theo từng lệnh: `ONE`, `QUORUM`... Với 3 bản sao, ghi `QUORUM` là 2 và đọc `QUORUM` là 2. Vì 2 + 2 > 3, hai tập luôn chung ít nhất một bản.

## Khi PostgreSQL là đủ

- Cần join, ràng buộc và transaction nhiều bảng: đặt sân, tiền.
- Một máy còn gánh được tải.
- Phần dữ liệu hình dạng tự do: cột `jsonb`, có index **GIN**.
- Số đo theo thời gian: partition theo ngày, hoặc extension TimescaleDB.

Thêm một kho là thêm một thứ phải sao lưu, giám sát, bảo mật và đồng bộ.

:::key
Viết access pattern trước. Một kho NoSQL tốt là kho mà **mọi câu hỏi nóng** đi đúng một khóa.
:::

# lam-theo

## Đọc lịch một ngày bằng khoảng sort key

:::walk go keys.go
type Item struct{ PK, SK, ID string }

type Table interface {
	Query(pk, from, to string) ([]Item, error) // from <= SK < to
}

func CourtKey(court int) string { return fmt.Sprintf("COURT#%d", court) }

func SlotKey(start time.Time, id string) string {
	return start.UTC().Format("2006-01-02T15:04") + "#" + id
}

func DayOfCourt(t Table, court int, day time.Time) ([]Item, error) {
	from := day.UTC().Format("2006-01-02")
	to := day.UTC().AddDate(0, 0, 1).Format("2006-01-02")
	return t.Query(CourtKey(court), from, to)
}
---
3-5 | Kho chỉ cho hỏi một PK và một đoạn SK. Đó là toàn bộ "ngôn ngữ truy vấn".
7 | Tiền tố nói loại item. Nhiều loại sống chung một bảng.
9-11 | Định dạng có độ dài cố định nên so chuỗi trùng với so thời gian. Luôn đổi về UTC trước.
14-16 | "Cả ngày" là đoạn từ đầu ngày này tới đầu ngày sau. `AddDate` lo cả cuối tháng.
:::

Ở đây "ngày" là ngày UTC. Lịch theo giờ Việt Nam thì tính mốc đầu ngày theo múi giờ đó rồi mới đổi sang UTC.

:::parsons go
prompt: Xếp các dòng của một lần ghi QUORUM, chỉ báo thành công khi đa số bản sao nhận.
acks := 0
for _, r := range replicas {
	if r.Write(v) == nil {
		acks++
	}
}
if acks < len(replicas)/2+1 {
	return ErrNoQuorum
}
:::

:::monsport apps/api/prisma/schema.prisma
MONSPORT không dùng kho NoSQL nào: các file khai dependency không có driver của chúng. Ngay cả bộ đếm, một việc hay giao cho key-value, cũng là một bảng PostgreSQL:

```prisma
model AuthThrottle {
  key         String   @id @db.VarChar(100)
  count       Int
  windowStart DateTime @db.Timestamptz(3)

  @@index([windowStart])
}
```

Hình dạng là key-value: một khóa, một giá trị, một mốc thời gian để dọn. Chú thích trong schema nói các instance dùng chung bảng này. Thêm một kho riêng chỉ đáng khi số đo cho thấy PostgreSQL không gánh nổi.
:::

:::pitfall Thiết kế NoSQL như bảng quan hệ
Tách `court`, `booking`, `user` thành ba collection rồi join trong code. Bạn nhận cả hai cái dở: không có join của database, lại nhiều lượt đi mạng.
:::

:::pitfall Tin TTL để hết hạn giữ chỗ
Ô giờ giữ 10 phút mà chỉ chờ TTL xóa thì có thể bị giữ nhiều ngày. Lưu `expiresAt` và so nó trong điều kiện.
:::

## Khi nào đừng dùng

- Chưa biết người dùng sẽ hỏi gì, ví dụ công cụ báo cáo tự do.
- Đội chưa vận hành được kho đó: sao lưu, khôi phục, nâng cấp.
- Lý do duy nhất là "nghe nói nhanh hơn" mà chưa đo.

# doan

## Màn "Đơn của tôi" trắng trơn, dashboard vẫn xanh

Giả sử app đặt sân của bạn dùng **GraphQL**: client gửi một truy vấn tả đúng dữ liệu nó cần, server trả đúng hình đó. Mỗi field được tính bởi một hàm gọi là **resolver**. Dấu `!` trong schema là lời hứa: field này không bao giờ `null`.

```graphql title="schema.graphql"
type Query   { myBookings: [Booking!]! }
type Booking {
  id: ID!
  court: Court!
  payment: Payment!
}
```

Một tối, An mở app. An có 20 đơn. Một đơn chọn trả tiền tại quầy, nên chưa có bản ghi `payment`.

:::predict
q: 19 đơn đủ dữ liệu, 1 đơn không có payment. Server trả gì cho truy vấn lấy cả `payment`?
- Đủ 20 đơn, đơn kia có `payment` là `null`
- Đủ 19 đơn, đơn thiếu payment bị bỏ ra
- HTTP 500, vì schema và dữ liệu không khớp
* HTTP 200, `data` là `null` và có một lỗi
why: `payment!` không được `null`, nên cả `Booking` đó thành `null`. Danh sách khai báo `Booking!` nên cả danh sách `null`. `myBookings` cũng `!`, nên lan tới `data`. Lỗi nằm trong mảng `errors`, còn status vẫn là 200.
:::

Một dòng dữ liệu làm mất cả màn hình. Cảnh báo đếm status 5xx không kêu gì. Trước khi mổ xẻ, xem vì sao người ta chọn GraphQL: bớt vòng đi về.

:::sim tcp-http-timeline {}
Bấm "Chạy" với sáu request. Rồi tắt "Gửi 6 request (tắt: 1 request)" và kéo "Server xử lý một request" lên 200 ms. Một truy vấn gộp bớt vòng mạng, nhưng việc của server dồn vào một ô. Sơ đồ không vẽ số câu SQL trong ô đó.
:::

# hieu

## Null lan lên như thế nào

Phản hồi GraphQL có hai phần chính: `data` và `errors`.

```json title="Phản hồi của An"
{
  "data": null,
  "errors": [
    { "message": "payment not found",
      "path": ["myBookings", 7, "payment"] }
  ]
}
```

Luật có ba bước:

1. Resolver lỗi, hoặc trả `null`, thì field đó thành `null` và có một mục trong `errors`.
2. Field đó khai báo `!` thì nó không được `null`. Cái `null` chuyển lên **object cha**.
3. Cứ thế đi lên tới chỗ đầu tiên được phép `null`. Không có chỗ nào thì `data` là `null`.

`path` chỉ đúng nơi gốc, dù cái `null` bạn thấy nằm cao hơn nhiều.

## Chọn nullability theo thứ màn hình chịu mất

Đừng hỏi "field này thường có không". Hãy hỏi: **nếu thiếu nó, màn hình còn dùng được không?**

| Field | Thiếu thì | Khai báo |
|---|---|---|
| `Booking.id` | Không làm gì được với đơn | `ID!` |
| `Booking.payment` | Vẫn xem được giờ và sân | `Payment` |
| `Court.rating` từ service khác | Vẫn đặt được sân | `Float` |

Field đến từ database khác, service khác hoặc bảng quan hệ tùy chọn nên để nullable. Nó có thể thiếu vì lý do ngoài tầm bạn.

Đổi từ nullable sang `!` thì client cũ vẫn chạy, nhưng bạn vừa thêm một lời hứa lúc chạy. Hãy đếm xem có bao nhiêu dòng dữ liệu vi phạm trước khi hứa. Đổi từ `!` sang nullable là phá vỡ: client đã không viết nhánh cho `null`.

Về giám sát: đọc **body**. Đếm tỉ lệ phản hồi có `errors`, chia theo tên truy vấn. Thêm mã ở `extensions.code` để phân biệt lỗi người dùng với lỗi hệ thống.

## N+1: một truy vấn, hàng chục câu SQL

An xem 20 đơn, mỗi đơn lấy `court`, mỗi sân lấy `venue`. Resolver chạy **một lần cho mỗi object cha**. Vậy có 1 câu lấy đơn, 20 câu lấy sân, 20 câu lấy cụm sân. Tổng 41.

**Loader** sửa bằng cách tách hai việc. Resolver chỉ nói "tôi cần sân số 3". Loader đợi các resolver cùng tầng nói xong, rồi chạy một câu `WHERE id = ANY($1)`. Kết quả còn 3 câu: đơn, sân, cụm sân.

Ba luật của hàm lấy theo lô:

- **Trả đúng từng key.** Database trả dòng theo thứ tự tùy ý, nên ghép theo id, không theo vị trí.
- **Key không có dòng** vẫn phải có câu trả lời: rỗng hoặc lỗi riêng cho key đó.
- **Mỗi request một loader mới.** Loader nhớ kết quả. Dùng chung thì người này thấy dữ liệu của người kia, và dữ liệu cũ sống mãi.

Với quan hệ một-nhiều có giới hạn, ví dụ 5 đơn mới nhất của mỗi sân, `LIMIT 5` chung là sai. Cần cắt theo từng sân, chẳng hạn bằng `row_number()`.

:::scene api-contract {"mode": "graphql", "case": "n1"}
Đếm số câu SQL ở N+1 rồi ở Loader.
:::

## Truy vấn quá đắt

Client viết truy vấn, nên client quyết định server làm bao nhiêu việc.

```graphql title="Chỉ sâu hai tầng, vẫn rất đắt"
{ bookings(first: 100) { players(first: 50) { name } } }
```

Truy vấn này có thể trả 100 đơn và 100 × 50 = 5.000 người chơi, tổng 5.100 object. Loader giữ số câu SQL thấp, nhưng không giảm được số dòng phải đọc và gửi.

| Hàng rào | Chặn gì | Không chặn được |
|---|---|---|
| Giới hạn độ sâu | Truy vấn lồng vòng tròn | Truy vấn nông mà rộng |
| Điểm chi phí trước khi chạy | Danh sách nhân danh sách | Field đắt bị chấm điểm thấp |
| Persisted query đăng ký trước | Mọi truy vấn lạ | Không dùng được cho bên thứ ba |

**Persisted query** (tài liệu GraphQL gọi là *trusted documents*): lúc build, app đăng ký từng truy vấn kèm một ID. Production chỉ chạy ID đã biết. Kiểu "tự động đăng ký khi gặp lần đầu" chỉ tiết kiệm băng thông, không bảo vệ gì. Muốn điểm chi phí tính được, mọi danh sách dài phải bắt buộc `first` và có trần.

## Xóa field khi nào

GraphQL biết chính xác client chọn field nào. Hãy tận dụng:

1. Đánh dấu `@deprecated(reason: "...")`.
2. Đếm số truy vấn chọn field đó, theo phiên bản app.
3. Chỉ xóa khi bằng 0 đủ lâu, ví dụ 30 ngày.

Access log của HTTP không làm được việc này: mọi request đều là `POST /graphql`.

:::key
`!` là lời hứa mà khi vỡ sẽ kéo theo object cha. Resolver chạy theo từng object, nên phải gom theo từng request. Client chọn truy vấn, nên server phải đặt trần.
:::

# lam-theo

## Loader gom theo request

:::walk go loader.go
type CourtLoader struct {
	fetch   func(ids []int) ([]Court, error)
	pending map[int]bool
	done    map[int]result
}

func (l *CourtLoader) Load(id int) func() (Court, error) {
	if _, ok := l.done[id]; !ok {
		l.pending[id] = true
	}
	return func() (Court, error) {
		if _, ok := l.done[id]; !ok {
			l.dispatch()
		}
		r := l.done[id]
		return r.court, r.err
	}
}
---
1-5 | Một loader cho một request. `done` là bộ nhớ của riêng request đó.
7-10 | `Load` chưa hỏi database. Nó chỉ ghi lại id cần lấy. Map tự bỏ id trùng.
11-17 | Trả về một hàm. Resolver gọi hàm này sau khi mọi `Load` cùng tầng đã đăng ký. Lần gọi đầu chạy cả lô.
:::

Đoạn trên chạy trong một goroutine. Nếu resolver chạy song song thì hai map cần mutex, và cần một cách biết lúc nào lô đã đủ. Thư viện DataLoader bản JavaScript gom trong một nhịp của event loop.

:::parsons go
prompt: Xếp các bước xử lý một truy vấn GraphQL từ lúc nhận tới lúc trả.
tra ID persisted query, ID lạ thì từ chối
tính điểm chi phí, vượt trần thì từ chối
tạo loader mới cho request này
chạy resolver tầng đơn đặt sân
gom id sân rồi chạy một câu lấy sân
đếm lỗi trong errors theo tên truy vấn rồi trả
:::

:::monsport apps/api/src/modules/bookings/bookings.service.ts
MONSPORT không dùng GraphQL. Màn "đơn của tôi" là một endpoint REST, và server tự quyết hình dữ liệu:

```ts
const rows = await this.prisma.booking.findMany({
  where: { createdById: userId },
  include: { court: { include: { venue: true } }, match: true },
  orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
});
```

`include` lấy sân, cụm sân và trận cùng lúc, nên code không có vòng lặp hỏi từng đơn. Đơn không có trận là chuyện bình thường. Hàm `toMyView` trả `match: null`, và hợp đồng trong `packages/shared` khai báo `MatchSummary.nullable()`. Đó đúng là câu hỏi nullability của bài này, trả lời bằng zod thay vì dấu `!`.
:::

:::pitfall Thêm `!` để app khỏi phải kiểm tra null
Bạn đổi một nhánh `if` ở client lấy rủi ro trắng cả màn hình. Nhánh `if` rẻ hơn.
:::

:::pitfall Loader tạo một lần lúc server khởi động
Test một người dùng vẫn xanh. Lên production, sân đã đổi giá vẫn hiện giá cũ. Loader theo quyền còn để lộ dữ liệu người khác.
:::

## Khi nào không cần

- Một vài truy vấn cố định, mỗi cái vài dòng: chưa cần điểm chi phí.
- Chỉ có một client do bạn viết, và endpoint REST đủ dùng: đừng thêm GraphQL.
- Quan hệ chỉ được hỏi một lần mỗi request: không cần loader.

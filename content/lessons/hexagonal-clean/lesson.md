# doan

## Chatbot mời khách tới sân đã đóng

App có API tìm sân. Luật "chỉ hiện sân đang hoạt động" nằm ngay trong câu SQL của handler. Tháng sau bạn thêm một chatbot. Người viết chép câu SQL sang, và bỏ sót một dòng `WHERE`. Chatbot mời khách tới sân đang sửa mái. Tuần đó có 6 khách (số ví dụ) đi tới nơi mới biết.

```go title="handler.go"
rows, err := db.Query(`SELECT id, name FROM court
	WHERE name LIKE ? AND active = 1
	ORDER BY rating DESC LIMIT 3`, "%"+q+"%")
```

:::predict
q: Cách sửa nào làm lỗi loại này **khó quay lại** nhất khi có kênh thứ ba, thứ tư?
- Thêm comment trong handler nhắc nhớ điều kiện `active`
* Đưa luật vào một hàm lõi mà mọi kênh phải gọi qua
- Chép câu SQL cẩn thận hơn và review kỹ
- Chuyển sang database khác hỗ trợ tìm kiếm tốt hơn
why: Luật nằm trong một kênh thì kênh mới phải **nhớ** chép. Luật nằm trong lõi thì kênh mới **không có đường** bỏ qua nó.
:::

:::scene dependency-rings
Mở tab "Thử thay đổi". Bấm "Đổi database" và đếm khối phải xem lại. Bật "Vi phạm luật" rồi bấm lại, so hai con số.
:::

# hieu

## Một đường biên, hai phía

**Hexagonal architecture**, còn gọi là **Ports and Adapters**, do Alistair Cockburn đặt. Ý chính chỉ có một đường biên. Bên trong là **lõi**: luật và các việc người dùng muốn làm. Bên ngoài là mọi công nghệ.

- **Port**: interface ở đường biên, đặt tên theo **mục đích**, ví dụ `CourtIndex`.
- **Adapter**: code bên ngoài nối một công nghệ vào port.

Sáu cạnh trong hình không có ý nghĩa gì. Đừng đếm chúng.

## Lái vào và bị lái

| | Driving (lái vào) | Driven (bị lái) |
|---|---|---|
| Ai bắt đầu cuộc nói chuyện | Bên ngoài gọi lõi | Lõi gọi bên ngoài |
| Ví dụ | HTTP handler, chatbot, cron, test | Postgres, SMS, đồng hồ |

Tiêu chí là **ai gọi trước**, không phải "người hay máy". Test cũng là một adapter lái vào: nó dùng lõi giống hệt HTTP.

## Đảo phụ thuộc

Lúc chạy, lõi gọi database. Trong mã nguồn, lõi **không được** import code database. Hai chiều này ngược nhau nhờ **Dependency Inversion**: lõi khai báo interface nó cần, adapter import lõi và cài đặt interface đó. `main` lắp hai bên lại.

Hãy đặt tên port theo việc, không theo công nghệ. `PostgresQueryPort` với method nhận SQL buộc bản giả phải giả làm Postgres.

## Clean Architecture: cùng luật, chia mịn hơn

Robert Martin vẽ các vòng tròn đồng tâm. Luật duy nhất: phụ thuộc trong mã nguồn chỉ hướng **vào trong**.

1. **Entities**: luật đúng ở mọi ứng dụng của sân, ví dụ giờ bắt đầu trước giờ kết thúc.
2. **Use cases**: luật của riêng app này, ví dụ đặt trước ít nhất 60 phút.
3. **Interface adapters**: dịch JSON, dòng database sang kiểu của lõi và ngược lại.
4. **Frameworks, drivers**: router, database, thư viện.

Không bắt buộc đúng bốn vòng, và thư mục không phải vòng.

Luật cấm cả **tên** lẫn **hình dạng dữ liệu**. Port trả về một struct có tag cột hay field `placed_at_utc` của riêng bảng thì lõi đã phụ thuộc schema, dù không import gì. Cái giá là bạn chép field qua lại giữa các kiểu gần giống nhau.

## Bản giả và contract test

Lõi không cần database nên test bằng bản giả trong bộ nhớ, chạy trong vài mili giây. Rủi ro: bản giả dễ dãi hơn thật. Nó cho đặt trùng, còn database thật thì từ chối.

**Contract test** là một bộ test viết cho **port**, chạy trên mọi bản cài đặt. Bản giả và adapter Postgres cùng phải qua. Adapter thật vẫn cần database thật để chạy bộ đó.

Port cũng phải nói được về hiệu năng. Nếu lõi lấy mọi sân về rồi mới lọc, 100.000 dòng sẽ đau. Khi đó đưa tiêu chí vào port, ví dụ `Active(q, limit)`, và contract test giữ cho ý nghĩa không lệch.

:::key
Phụ thuộc trong mã nguồn hướng **vào trong**. Lõi khai báo port, adapter đi theo lõi, không bao giờ ngược lại.
:::

# lam-theo

## Cây thư mục của một service Go

```text title="booking-service"
cmd/api/main.go              lắp ráp
internal/booking/            entity, use case, port
internal/postgres/           adapter bị lái
internal/httpapi/            adapter lái vào
```

Tên package nói về nghiệp vụ. Muốn kiểm tra, chạy `go list -f "{{.Imports}}" ./internal/booking`. Danh sách không được có `net/http` hay driver database.

## Lõi và hai adapter

:::walk go search.go
type CourtIndex interface {
	ByName(q string) ([]Court, error)
}

func ActiveCourts(idx CourtIndex, q string) ([]Court, error) {
	all, err := idx.ByName(q)
	if err != nil {
		return nil, err
	}
	var out []Court
	for _, c := range all {
		if c.Active {
			out = append(out, c)
		}
	}
	return out, nil
}

func SearchHandler(idx CourtIndex) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		courts, err := ActiveCourts(idx, r.URL.Query().Get("q"))
		if err != nil {
			http.Error(w, "thử lại sau", http.StatusServiceUnavailable)
			return
		}
		json.NewEncoder(w).Encode(courts)
	}
}
---
1-3 | Port hứa ít: mọi sân khớp tên, chưa lọc gì. Vì vậy luật chỉ nằm một chỗ.
5-17 | Lõi. Nó không biết HTTP hay SQL. Luật "đang hoạt động" nằm ở đây.
19-28 | Adapter lái vào. Chỉ đọc tham số, gọi lõi, đổi kết quả thành HTTP. Chatbot là một adapter khác gọi cùng hàm.
:::

:::parsons go
prompt: Một request đặt sân đi qua hexagonal theo thứ tự nào?
HTTP adapter đọc JSON từ request
adapter đổi JSON thành tham số của use case
use case kiểm tra luật nghiệp vụ
use case gọi method Add của port
adapter Postgres chạy INSERT
use case nhận kết quả và trả Booking hoặc lỗi nghiệp vụ
HTTP adapter đổi kết quả thành status code và JSON
:::

:::monsport apps/api/src/modules/mcp/mcp.service.ts
MONSPORT có hai cửa vào cho cùng một việc đặt sân. `BookingsController` phục vụ app. `McpService` phục vụ trợ lý AI qua MCP (Model Context Protocol). Cả hai gọi cùng một service:

```ts
run: async (input) => ({ booking: await this.bookings.cancelOwn(userId, input.bookingId) }),
```

Luật 6 giờ vì vậy áp cho cả hai kênh. `PushSender` cũng giống một port: lớp trừu tượng do app đặt, `WebPushSender` cài đặt.

Dự án **không** theo hexagonal hoàn toàn. `BookingsService` dùng thẳng Prisma và ném `BadRequestException` của NestJS, tức là lõi biết cả database lẫn HTTP. Với một database và luật vừa phải, đó là đánh đổi hợp lý.
:::

:::pitfall Có thư mục ports mà luật vẫn lọt
Thư mục `domain`, `ports`, `adapters` không chứng minh gì. Kiểm tra danh sách import của lõi, và kiểu tham số của port.
:::

:::pitfall Tưởng mục đích là đổi database
Đổi database hiếm khi xảy ra. Lợi ích hằng ngày là cùng một hành vi cho mọi kênh, và test được luật mà không cần hạ tầng.
:::

## Khi nào không dùng

- CRUD chỉ chuyển JSON vào một bảng, không có luật.
- Một kênh, dự án ngắn, một người làm.
- Framework đã ép một cấu trúc và chống lại nó tốn hơn được.

Cái giá thật: thêm interface, thêm kiểu, thêm bước dịch cho **mỗi** field mới. Có thể áp cho phần đặt sân nhiều luật, và để màn hình quản lý banner viết thẳng.

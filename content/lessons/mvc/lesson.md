# doan

## Đổi giá một dòng, hỏng ba chỗ

Tính năng cần làm rất rõ. Khách chọn sân, giờ bắt đầu, số giờ. Server kiểm tra, tính tiền, kiểm tra trùng, lưu, rồi trả trang xác nhận. Giá ví dụ: 120.000đ một giờ, từ 17:00 là 200.000đ.

Bạn viết tất cả vào một handler. Nó chạy tốt. Hai tuần sau, chủ sân muốn thêm app điện thoại, app cần JSON. Bạn chép handler sang `/api/bookings` và sửa đoạn cuối. Một tháng sau, giờ cao điểm đổi từ 17:00 sang 16:00. Bạn sửa bản web và quên bản API.

Kết quả ví dụ: 16:00 trên web giá 200.000đ, trên app giá 120.000đ. Cùng một sân, hai giá.

Đây là handler đó. Đọc lướt và đếm xem nó làm bao nhiêu loại việc.

```go title="handler_v1.go"
func bookHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		court, err1 := strconv.Atoi(r.FormValue("court"))
		start, err2 := strconv.Atoi(r.FormValue("start"))
		hours, err3 := strconv.Atoi(r.FormValue("hours"))
		if err1 != nil || err2 != nil || err3 != nil {
			http.Error(w, "Dữ liệu sai", http.StatusBadRequest)
			return
		}
		if hours < 1 || hours > 3 || start < 6 || start+hours > 22 {
			http.Error(w, "Giờ không hợp lệ", http.StatusBadRequest)
			return
		}
		price := 0
		for h := start; h < start+hours; h++ {
			if h >= 17 {
				price += 200000
			} else {
				price += 120000
			}
		}
		var n int
		err := db.QueryRow(`SELECT COUNT(*) FROM booking
			WHERE court_id = ? AND start_hour < ? AND end_hour > ?`,
			court, start+hours, start).Scan(&n)
		if err != nil {
			http.Error(w, "Lỗi server", http.StatusInternalServerError)
			return
		}
		if n > 0 {
			http.Error(w, "Sân đã có người", http.StatusConflict)
			return
		}
		if _, err := db.Exec(`INSERT INTO booking (court_id, start_hour, end_hour, price)
			VALUES (?, ?, ?, ?)`, court, start, start+hours, price); err != nil {
			http.Error(w, "Lỗi server", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		fmt.Fprintf(w, "<h1>Đã giữ sân %d</h1><p>%d đồng</p>", court, price)
	}
}
```

`?` trong câu SQL là chỗ để giá trị được truyền riêng. Câu `SELECT` đếm booking trùng giờ. SQL sẽ được dạy kỹ ở bài sau, giờ chỉ cần hiểu vậy.

:::predict
q: Bạn muốn viết test cho một luật duy nhất, "19:00 là giờ cao điểm". Với handler này, test cần gì?
- Chỉ cần gọi một hàm tính giá
* Cần một database thật, một request giả, rồi đọc giá từ HTML
- Cần một trình duyệt thật
- Không thể test bằng bất cứ cách nào
why: Luật giá nằm giữa thân handler, không có hàm riêng để gọi. Muốn chạm tới nó phải đi qua HTTP và database. Test được, nhưng chậm và vỡ mỗi khi đổi câu chữ trên trang.
:::

:::sim mvc-flow {"fat": true}
Bật "Fat controller", bấm "Bước" tới hết. Đọc hai ô "Controller phải biết" và "Muốn test, cần gì". Tắt công tắc rồi so lại.
:::

# hieu

## Vấn đề: một hàm, nhiều lý do để sửa

Handler trên làm năm loại việc:

1. Đọc HTTP: lấy field từ form.
2. Luật đặt sân: giờ mở cửa, độ dài, giá, không trùng.
3. Lưu trữ: hai câu SQL.
4. Chọn câu trả lời: status nào.
5. Trình bày: viết HTML.

Mỗi loại đổi vì một lý do khác nhau. Chủ sân đổi giá. Designer đổi trang. Bạn đổi database. Khi chúng nằm chung, sửa một loại phải đọc và có thể làm hỏng cả bốn loại kia.

## MVC chia làm ba

**MVC** viết tắt của Model, View, Controller. Đây là cách chia code theo câu hỏi "phần này đổi vì sao".

| Phần | Trả lời câu hỏi | Không được biết |
|---|---|---|
| **Model** | Việc gì hợp lệ? Dữ liệu ra sao? | HTTP, HTML, JSON |
| **View** | Kết quả trông thế nào? | Luật giá, SQL |
| **Controller** | Request này muốn gì, trả gì? | Công thức giá, câu SQL |

Hãy nghĩ tới sân bóng có lễ tân. Lễ tân (Controller) nghe khách nói và chuyển lời. Sổ lịch cùng bảng quy định (Model) quyết định được hay không. Biên nhận (View) là thứ khách cầm về. Ví dụ này hỏng ở một điểm: lễ tân thật hay tự quyết giảm giá, còn Controller thì không được.

### Model là phần lớn hơn "struct"

Nhiều người tưởng Model là `type Booking struct`. Struct chỉ là dữ liệu. Model gồm cả **luật** và cách lưu dữ liệu. Luật "không trùng giờ" là Model, dù nó cần database để trả lời.

Phép thử: nếu ngày mai app không còn web, mà chỉ nhận đặt sân qua tin nhắn, code nào vẫn phải giữ? Đó là Model.

### View chỉ trình bày

View nhận một kết quả đã xong và đổi nó thành hình dạng cho người nhận. Trên server, View là template HTML hoặc hàm đổi object thành JSON. View được phép định dạng "200000" thành "200.000đ". View không được quyết định giá là bao nhiêu.

### Controller mỏng

Controller làm bốn bước: đọc request, gọi Model, xem lỗi loại gì, chọn View và status. Controller **mỏng** khi mỗi dòng của nó chỉ liên quan tới HTTP hoặc tới việc chuyển tiếp. Controller ôm cả luật gọi là **fat controller**.

## Phụ thuộc chỉ đi một chiều

Controller gọi Model và View. View đọc dữ liệu của Model. Model không gọi ai trong hai phần kia.

Nhờ vậy bạn thay View hoặc Controller mà Model không đổi một dòng. Muốn kiểm tra, xem phần `import` của Model: không được có `net/http` hay `html/template`.

:::scene mvc-request {"mode":"mvc"}
Đi từng nhịp ba tình huống: nhìn việc nào ở Controller, Model, View.
:::

## MVC đến từ đâu, và bản web khác gì

Trygve Reenskaug nghĩ ra MVC cuối thập niên 1970 tại Xerox PARC, cho giao diện đồ họa viết bằng Smalltalk. Ở đó, View theo dõi Model. Model đổi thì màn hình tự vẽ lại. Controller nhận chuột và bàn phím.

Web khác ở một điểm lớn. Server nhận request, trả response, rồi xong. View trên server không theo dõi gì cả: nó được dựng một lần cho mỗi request. Vì vậy "MVC web" là một biến thể. Tên giống, nhưng đường đi của thông tin khác bản gốc.

## Server render và JSON API

Có hai chỗ đặt View.

- **Server render**: server dựng HTML hoàn chỉnh, trình duyệt chỉ hiện.
- **JSON API + SPA**: server trả JSON. **SPA** (single-page application) là chương trình giao diện chạy trên máy khách, tự vẽ màn hình từ JSON. App React Native cũng thuộc kiểu này.

Ở kiểu sau, "View" tách làm hai. Trên server là phần chọn field đưa vào JSON. Trên máy khách là component vẽ màn hình. Luật giá vẫn ở Model trên server, vì app trên máy khách có thể bị sửa.

## Đổi gì thì sửa đâu

| Yêu cầu mới | Sửa ở đâu |
|---|---|
| Giờ cao điểm từ 16:00 | Model |
| Trang xác nhận thêm tên sân | View |
| App điện thoại cần JSON | thêm một View, Controller chọn |
| Form đổi tên field `start` | Controller |
| Đổi SQLite sang Postgres | phần lưu trữ của Model |

:::key
Model quyết định **được hay không**, View quyết định **trông thế nào**, Controller chỉ **chuyển lời**. Model không import gì của HTTP.
:::

# lam-theo

## Tách từng bước

Tách mà không đổi hành vi gọi là **refactor**. Hãy đi ba bước, chạy test sau mỗi bước. Ba bước này giữ nguyên hành vi của web. Riêng View JSON là phần thêm mới, nay thêm được dễ dàng.

### Bước 1: kéo luật vào Model

```go title="model.go"
var (
	ErrInvalid = errors.New("giờ không hợp lệ")
	ErrTaken   = errors.New("sân đã có người")
)

type Booking struct{ Court, Start, End, Price int }

type Store interface {
	HasOverlap(court, start, end int) (bool, error)
	Insert(b Booking) error
}

type Model struct{ Store Store }

func (m Model) Book(court, start, hours int) (Booking, error) {
	if hours < 1 || hours > 3 || start < 6 || start+hours > 22 {
		return Booking{}, ErrInvalid
	}
	b := Booking{Court: court, Start: start, End: start + hours, Price: price(start, hours)}
	taken, err := m.Store.HasOverlap(court, b.Start, b.End)
	if err != nil {
		return Booking{}, err
	}
	if taken {
		return Booking{}, ErrTaken
	}
	return b, m.Store.Insert(b)
}
```

`price` là vòng lặp cũ, giờ có tên riêng. Hai câu SQL chuyển vào một struct cài đặt `Store`. Model chỉ biết interface, nên test dùng được bản giả trong bộ nhớ.

Lỗi giờ là giá trị Go (`ErrTaken`), không phải `409`. Model không biết HTTP tồn tại.

Bạn sẽ thấy "kiểm tra rồi mới chèn" còn một khoảng hở khi hai người bấm cùng lúc. Bài transaction sẽ đóng nó, và chỗ sửa chỉ nằm trong Model.

### Bước 2: tách View

```go title="view.go"
var page = template.Must(template.New("ok").Parse(
	`<h1>Đã giữ sân {{.Court}}</h1><p>{{.Price}} đồng</p>`))

func renderHTML(w http.ResponseWriter, b Booking) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	page.Execute(w, b)
}

func renderJSON(w http.ResponseWriter, b Booking) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]int{"court": b.Court, "price": b.Price})
}
```

`html/template` tự mã hóa ký tự đặc biệt. Nếu khách gõ `<script>` vào ô tên, trang hiện nó thành chữ, không chạy nó. `renderJSON` chọn từng field. Field nội bộ thêm sau này không tự lọt ra ngoài.

### Bước 3: phần còn lại là Controller

:::walk go controller.go
type Booker interface {
	Book(court, start, hours int) (Booking, error)
}

func Create(m Booker) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		court, err1 := strconv.Atoi(r.FormValue("court"))
		start, err2 := strconv.Atoi(r.FormValue("start"))
		hours, err3 := strconv.Atoi(r.FormValue("hours"))
		if err1 != nil || err2 != nil || err3 != nil {
			http.Error(w, "Dữ liệu sai", http.StatusBadRequest)
			return
		}
		b, err := m.Book(court, start, hours)
		switch {
		case errors.Is(err, ErrInvalid):
			http.Error(w, err.Error(), http.StatusBadRequest)
		case errors.Is(err, ErrTaken):
			http.Error(w, err.Error(), http.StatusConflict)
		case err != nil:
			http.Error(w, "Lỗi server", http.StatusInternalServerError)
		case r.Header.Get("Accept") == "application/json":
			renderJSON(w, b)
		default:
			renderHTML(w, b)
		}
	}
}
---
1-3 | Controller chỉ cần một việc từ Model. Interface nhỏ giúp test Controller bằng Model giả.
5 | Model được đưa vào từ ngoài. Controller không tự mở database.
7-13 | Việc của HTTP: chữ trong form thành số. Kiểm tra **hình dạng** ở đây, kiểm tra **luật** ở Model.
14 | Một dòng gọi Model. Không có giá, không có SQL.
16-21 | Dịch lỗi nghiệp vụ sang status code. Đây là chỗ duy nhất biết cả hai ngôn ngữ.
22-25 | Chọn View theo header `Accept`, là nơi client nói nó muốn dạng nào. Web và app dùng chung một Model.
:::

Một handler giờ phục vụ cả web lẫn app. Đổi giờ cao điểm chỉ sửa `price`, và hai bên cùng đổi.

:::parsons go
prompt: Xếp các việc của một Controller mỏng theo đúng thứ tự.
đọc các field từ request
nếu không đổi được sang số: trả 400 và return
b, err := model.Book(court, start, hours)
nếu err là ErrTaken: trả 409 và return
nếu err khác nil: trả 500 và return
đặt Content-Type rồi để View viết kết quả
:::

## Test bây giờ dễ ra sao

```go title="model_test.go"
func TestPeakPrice(t *testing.T) {
	m := Model{Store: &fakeStore{}}
	b, _ := m.Book(3, 16, 2)
	if b.Price != 320000 {
		t.Fatalf("muốn 320000, nhận %d", b.Price)
	}
}
```

Không server, không database, không HTML. Giờ 16 giá 120.000, giờ 17 giá 200.000, cộng lại 320.000.

## Trong NestJS thì gọi tên gì

| MVC | NestJS |
|---|---|
| Controller | class có `@Controller` |
| Model | service (một **provider**, tức class được NestJS tạo và đưa vào nơi cần) cùng database |
| View | object trả về, được đổi thành JSON |

:::monsport apps/api/src/modules/bookings/bookings.service.ts
`BookingsController.create` chỉ kiểm tra body rồi gọi `this.bookings.request`. Luật nằm trong service:

```ts
if (!isOnGrid(startAt) || !isOnGrid(endAt)) throw new BadRequestException('Giờ phải theo bước 30 phút');
if (!isLongEnough(startAt, endAt)) throw new BadRequestException('Mỗi booking dài ít nhất 1 giờ');
assertOpen(await findCourt(this.prisma, input.courtId), startAt, endAt);
```

Phần View là `toView` trong `booking-views.ts`: nó chọn từng field đưa ra ngoài.

Chú ý một chỗ khác bài này: service ném `BadRequestException`, một lỗi mang sẵn status HTTP. Code gọn hơn, nhưng Model biết về HTTP. MCP hay job muốn dùng lại service phải hiểu lỗi HTTP. Đó là một đánh đổi, không phải lỗi.
:::

## Cái giá, và khi nào không tách

Ví dụ của bài: một hàm khoảng 45 dòng thành ba file, tổng số dòng nhiều hơn. Bạn thêm một interface, vài kiểu lỗi và đoạn dịch lỗi sang status. Đọc một luồng phải mở nhiều file.

Đừng tách khi:

- Route chỉ đọc và trả, không có luật nào, ví dụ `GET /health`.
- Script chạy một lần rồi bỏ.
- Bản thử để xem ý tưởng có đáng làm không.

Hãy tách khi có luật nghiệp vụ, khi có hơn một cách gọi vào (web, app, job), hoặc khi bạn cần test luật.

:::pitfall Fat controller quay lại từ từ
Không ai cố ý viết controller 300 dòng. Mỗi lần thêm một `if` "nhỏ" về luật vào controller, lần sau người khác chép theo. Câu hỏi khi review: job nhập booking từ Excel có cần `if` này không? Nếu có, nó thuộc Model.
:::

:::pitfall Model rỗng
Tách ra mà Model chỉ có struct, luật nằm hết trong controller, thì chưa tách gì. Model đúng nghĩa phải **từ chối** được một việc sai.
:::

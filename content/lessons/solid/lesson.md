# doan

## Đổi câu tin nhắn, hỏng tiền

Hàm `Book` của bạn dài 90 dòng. Nó kiểm tra giờ, tính tiền, ghi database, rồi gửi SMS. Đồng nghiệp được giao việc nhỏ: thêm mã sân vào tin nhắn. (Con số là ví dụ.)

Họ đổi tên một biến `msg` thành `total` để dùng lại. Biến `total` cũ là tiền phải trả. Sáng hôm sau, 14 đơn có giá bằng 0.

```go title="book.go (rút gọn)"
func Book(db *sql.DB, b Booking) error {
	total := b.Hours * 80000
	if b.Plan == "member" {
		total = total * 90 / 100
	}
	// ... 30 dòng SQL dùng total
	// ... 20 dòng gửi SMS qua HTTP
}
```

:::predict
q: Điều gì trong thiết kế này làm một thay đổi ở tin nhắn chạm được tới tiền?
- Hàm dùng `int` cho tiền thay vì `float64`
* Nhiều việc đổi vì nhiều lý do khác nhau cùng nằm chung một chỗ
- Thiếu comment phân chia các đoạn
- SMS được gửi sau khi ghi database chứ không phải trước
why: Luật giá, câu SQL và câu tin nhắn do ba lý do khác nhau thúc đẩy. Chung một hàm nên chung biến, chung test, chung rủi ro.
:::

:::sim dependency-ripple
Chọn `repo.go` và "Thay bản cài đặt". Ghi lại số file. Bật interface giữa service và repo rồi so lại.
:::

# hieu

## Đọc lại sự cố

Lỗi giá 0 đồng không do người sửa cẩu thả. Hàm cho phép một biến của phần tin nhắn đụng vào biến của phần tiền. Nếu hai phần nằm ở hai hàm, tên trùng nhau cũng vô hại.

Test cũng khó hơn. Muốn kiểm luật giá trong `Book` cũ, bạn phải có database và cổng SMS. Vì khó, không ai viết test cho giá.

## SOLID là năm câu hỏi về thay đổi

SOLID là tên gộp năm nguyên tắc thiết kế. Đừng học như năm luật. Mỗi cái trả lời một câu: **khi có thay đổi, tôi phải đụng vào đâu?**

### S: một lý do để đổi

**Single Responsibility**: một đơn vị code chỉ nên có một lý do để thay đổi. "Lý do" thường là một nhóm người hay yêu cầu. Chủ sân đổi giá. Đội vận hành đổi kênh tin nhắn.

- Trước: `Book` chứa giá, SQL và SMS.
- Sau: `Price(b)`, `store.Save(b)`, `notifier.Notify(b)`. `Book` chỉ xếp thứ tự.

Nó không có nghĩa là "mỗi hàm làm đúng một dòng".

### O: thêm mà ít sửa

**Open/Closed**: thêm hành vi mới bằng cách thêm code, hạn chế sửa code đang đúng.

```go title="Trước"
if b.Plan == "member" {
	total = total * 90 / 100
} // gói mới: sửa giữa hàm Book
```

```go title="Sau"
for _, r := range s.rules { // gói mới: thêm một Rule
	total = r.Apply(total, b)
}
```

Mở rộng không có nghĩa là không bao giờ sửa. Sửa lỗi thì cứ sửa. Ý này nhắm tới loại thay đổi **lặp lại**: gói giá mới xuất hiện mỗi mùa.

### L: bản thay thế phải giữ lời hứa

**Liskov Substitution**: chỗ nào dùng interface thì mọi bản cài đặt phải dùng được, không gây bất ngờ. Trình biên dịch chỉ kiểm tra **chữ ký**. Nó không kiểm tra **lời hứa**.

Lời hứa của `Save`: trả `nil` nghĩa là đã lưu, và không đè đơn cũ.

```go title="Biên dịch được, nhưng phá lời hứa"
type ReadOnlyStore struct{}

func (ReadOnlyStore) Save(Booking) error { return nil } // không lưu gì
```

Khách nhận "đặt thành công" và không có đơn nào. Cách giữ lời hứa: viết **một** bộ test hợp đồng và chạy nó cho mọi bản cài đặt.

### I: đừng bắt người ta nhận thứ họ không dùng

**Interface Segregation**: interface nhỏ, theo nhu cầu của người dùng nó.

```go title="Trước và sau"
type Store interface { Save; Find; Delete; ListAll; Backup } // ý, không phải cú pháp
type Saver interface{ Save(Booking) error }                  // Book chỉ cần thế này
```

Bản giả để test `Book` chỉ cần một method thay vì năm.

### D: hướng phụ thuộc

**Dependency Inversion**: code nghiệp vụ không phụ thuộc trực tiếp vào chi tiết như database hay SMS. Cả hai phụ thuộc vào một interface mà **phía nghiệp vụ** khai báo.

```go title="Trước và sau"
type Service struct{ repo *PostgresRepo } // trước: dính vào Postgres
type Service struct{ store Saver }        // sau: nhận bất cứ thứ gì lưu được
```

Đưa phụ thuộc từ ngoài vào gọi là **dependency injection** (tiêm phụ thuộc). Trong Go, đó chỉ là tham số của hàm `NewService`.

## Một thay đổi đi qua thiết kế mới

Chủ sân muốn đổi tin báo từ SMS sang Zalo. Với bản tách, bạn làm ba việc:

1. Viết `ZaloNotifier` có method `Notify`.
2. Đưa nó vào ở chỗ lắp ráp trong `main`.
3. Viết test cho riêng nó.

Hàm tính giá và câu SQL không bị mở ra, nên không thể bị hỏng lây. Đó là lợi ích đo được: hãy đếm file bạn phải sửa.

Nếu yêu cầu là "đổi chữ ký `Notify` để nhận thêm mã sân", interface không cứu được. Mọi bản cài đặt đều phải sửa. Interface che **cách làm**, không che **hợp đồng**.

:::scene object-blocks {"mode":"solid"}
Chọn một yêu cầu, rồi tắt công tắc tách: so chỗ phải mở ra sửa.
:::

## Cái giá

Mỗi interface là một bước nhảy khi đọc code. "Hàm này thật ra chạy gì?" phải đi tìm chỗ lắp ráp trong `main`. Tách quá tay cho bạn 12 file để làm một việc 40 dòng.

:::key
Đừng tách vì nguyên tắc. Tách khi thấy **hai lý do thay đổi khác nhau** bị buộc chung, hoặc khi không test nổi vì dính database hay mạng.
:::

# lam-theo

## Một service đã tách

:::walk go service.go
type Saver interface {
	Save(b Booking) error
}

type Notifier interface {
	Notify(b Booking) error
}

type Service struct {
	store    Saver
	notifier Notifier
}

func NewService(store Saver, notifier Notifier) *Service {
	return &Service{store: store, notifier: notifier}
}

func (s *Service) Book(b Booking) error {
	b.Total = Price(b)
	if err := s.store.Save(b); err != nil {
		return fmt.Errorf("lưu đơn: %w", err)
	}
	if err := s.notifier.Notify(b); err != nil {
		log.Printf("đơn %s đã lưu, gửi tin lỗi: %v", b.ID, err)
	}
	return nil
}
---
1-7 | Hai interface một method, do phía service khai báo (I và D).
9-16 | Service nhận phụ thuộc qua constructor. `main` quyết định dùng database và kênh tin nào.
19 | Luật giá nằm ở hàm riêng. Đổi giá không đụng SQL hay SMS (S).
20-22 | Lưu trước. Lưu lỗi thì dừng, không báo khách.
23-25 | Đơn đã lưu rồi, nên tin nhắn lỗi không biến đơn thành thất bại. Nhưng phải ghi log, không nuốt lỗi.
:::

Lắp ráp trong `main`:

```go
svc := NewService(NewPostgresStore(db), NewSMSNotifier(key))
```

## Trình tự trong Book

:::parsons go
prompt: Xếp các dòng để khách chỉ nhận tin khi đơn đã lưu.
func (s *Service) Book(b Booking) error {
	b.Total = Price(b)
	if err := s.store.Save(b); err != nil {
		return err
	}
	s.send(b)
	return nil
}
:::

## Trong MONSPORT

:::monsport apps/api/src/modules/bookings/owner-bookings.service.ts
Service của chủ sân nhận mọi thứ nó cần qua constructor:

```ts
export class OwnerBookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly notifications?: NotificationsService,
  ) {}
```

Đây là dependency injection: NestJS tạo và đưa vào. Test `bookings.service.test.ts` đưa vào một `prisma` giả và đồng hồ cố định.

Nhìn cho đúng: service vẫn phụ thuộc thẳng vào `PrismaService`, không qua interface riêng. Đó là một lựa chọn chấp nhận được khi chỉ có một database. Dependency injection không đồng nghĩa với Dependency Inversion.
:::

## Bẫy thường gặp

:::pitfall Interface cho mọi struct
`IBookingService`, `IBookingRepo`, `IPriceCalculator`, mỗi cái đúng một bản và không có test giả. Đó là thêm file, không thêm sự linh hoạt. Trong Go, thêm interface về sau rất rẻ vì thỏa ngầm.
:::

:::pitfall Method cài đặt trả "chưa hỗ trợ"
`Delete` trả lỗi `not supported` là dấu hiệu interface quá rộng. Người gọi tin vào chữ ký và bị bất ngờ. Tách interface ra.
:::

## Tự kiểm tra trước khi làm bài

Che phần trên và trả lời bằng lời của bạn:

- Một `Saver` trả `nil` mà không lưu gì phá lời hứa nào? Test nào bắt được nó?
- `Book` của bạn cần mấy method từ nơi lưu trữ?
- Nếu đổi database, file nào phải sửa, file nào đứng yên?
- Interface nào trong dự án của bạn chỉ có đúng một bản cài đặt và không có test giả?

Câu nào chưa trả lời được thì đọc lại đúng mục đó, không đọc lại cả bài.

## Khi nào không cần

- Script hay công cụ nội bộ chạy vài lần.
- Code chưa biết sẽ đổi theo hướng nào. Viết thẳng, tách khi thay đổi thứ hai xuất hiện.
- Hàm ngắn, đọc một lần là hiểu, dù nó làm hai việc nhỏ.

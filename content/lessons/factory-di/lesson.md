# doan

## Máy thử gửi tin nhắn thật cho 310 khách

Để thử tính năng nhắc lịch, bạn chép dữ liệu mẫu lên máy staging (máy chạy thử giống thật). Đúng 7:00, 310 khách (số ví dụ) nhận tin "Bạn có lịch lúc 18:00". Không ai trong số họ đặt gì cả.

Code gửi tin được tạo ở hai nơi, mỗi nơi tự quyết định:

```go title="reminder.go"
func RemindToday() {
	var sender OtpSender = &SMSSender{Key: os.Getenv("SMS_KEY")}
	if os.Getenv("APP_ENV") == "test" {
		sender = &LogSender{}
	}
	// ... gửi cho mọi lịch hôm nay
}
```

Máy staging đặt `APP_ENV=staging`. Điều kiện chỉ kiểm tra `"test"`.

:::predict
q: Cách sửa nào khiến một môi trường mới **không thể** lặng lẽ dùng bộ gửi thật?
- Thêm `|| env == "staging"` vào mọi chỗ đang tạo sender
- Đặt `APP_ENV=test` trên máy staging cho nhanh
- Ghi vào README rằng máy mới phải kiểm tra biến môi trường
* Chọn sender ở một chỗ lúc khởi động, môi trường lạ thì dừng app
why: Thêm điều kiện chỉ chữa cho đúng một tên. Đặt tên giả là `test` làm mọi nhánh khác cũng tưởng đang chạy test. Một chỗ chọn, từ chối giá trị lạ, biến lỗi im lặng thành lỗi lúc khởi động.
:::

Hãy xem "nêu tên kiểu cụ thể" lan thế nào khi bạn thay một bản cài đặt.

:::sim dependency-ripple
Chọn "Thay bản cài đặt", bật công tắc interface. Bấm repo.go rồi notifier.go, so số file. Xem service.go còn nêu tên kiểu nào.
:::

# hieu

## Tạo object là một quyết định

Bài Adapter đã cho bạn một factory nhỏ: `NewSender`. Ở đây ta nhìn rộng hơn. Mỗi dòng `&SMSSender{}` chứa một quyết định: **dùng cái nào**, **cấu hình ra sao**. Quyết định đó nằm trong hàm nghiệp vụ thì đổi môi trường là sửa nghiệp vụ.

Câu hỏi của bài: quyết định tạo nằm ở đâu? Có vài công cụ, từ rẻ tới đắt.

| Công cụ | Dùng khi | Cái giá |
|---|---|---|
| Literal `Court{Name: "Sân 1"}` | Field nào cũng hợp lệ ở mọi giá trị | Không chặn được giá trị sai |
| Hàm `NewX(...)` | Có luật phải giữ, ít tham số | Đổi tham số là sửa mọi nơi gọi |
| Functional options | Nhiều tùy chọn, phần lớn dùng mặc định | Thêm một kiểu và nhiều hàm nhỏ |
| Builder | Lắp qua nhiều bước có điều kiện, kiểm tra ở cuối | Khai lại field, code dài |

## Zero value và cái bẫy "mặc định bật"

Go không có tham số mặc định. Field không gán nhận **zero value**: `0`, `""`, `false`, `nil`. Với field `Sound bool`, không gán nghĩa là tắt. Muốn mặc định bật thì đổi tên thành `Muted`, hoặc gán trong hàm khởi tạo.

Tham số xếp theo vị trí cũng nguy hiểm. `NewReminder(sender, 120, true, false)` không nói được `true` là gì. Hai, ba tham số khác kiểu thì ổn. Nhiều hơn thì dùng struct có tên field hoặc options.

**Functional options** là hàm sửa cấu hình:

```go title="options.go"
type Option func(*Reminder)

func WithLead(m int) Option { return func(r *Reminder) { r.lead = m } }

r, err := NewReminder(sender, WithLead(30))
```

Hàm khởi tạo đặt mặc định trước, chạy từng option, rồi kiểm tra một lần cuối. Mỗi lần gọi phải tạo một giá trị mặc định **mới**.

**Builder** đáng dùng khi việc lắp trải qua nhiều bước, ví dụ ghép câu truy vấn tìm sân theo bộ lọc người dùng bật. Một struct có tên field thì chưa cần Builder.

## Factory: một chỗ chọn kiểu

**Factory** là hàm nhận cấu hình và trả về interface. Nó biết từng kiểu cụ thể cần gì. Bên gọi chỉ biết interface. Factory không phải Strategy: các sender là strategy, factory **chọn và dựng** một cái.

Ba luật giữ factory khỏe:

- Giá trị lạ trả lỗi. Không rơi về bản thật, cũng không rơi về bản giả.
- Tổ hợp nguy hiểm bị cấm, ví dụ production dùng bản ghi log.
- Nó chỉ dựng. Factory tự đọc file, gọi mạng, dựng thứ không liên quan là quá tải.

:::scene object-blocks {"mode":"factory"}
Đổi cấu hình, kể cả giá trị gõ nhầm: nhìn factory cắm khối nào.
:::

## Cả bộ phải cùng họ

Thanh toán cần cổng thu tiền **và** số biên lai. Production dùng cổng thật và biên lai `HD-`. Sandbox dùng cổng thử và biên lai `TEST-`. Cổng thử đi với biên lai thật là sổ sách sai.

**Abstract Factory** gom những thứ phải khớp nhau thành một **bộ**, và chọn bộ **một lần**. Trong Go, khai bộ bằng interface:

```go title="kit.go"
type PaymentKit interface {
	Charge(amount int64) (txn string, err error)
	ReceiptNo(seq int) string
}
```

Thêm method `Refund` thì mọi bộ thiếu nó không build được. Nếu khai bộ bằng struct chứa các field hàm, field quên gán là `nil` và chỉ panic lúc chạy. Chỉ có một biến thể thì chưa cần bộ.

## Singleton: hai mục tiêu bị trộn

**Singleton** gộp hai ý: chỉ có **một** bản, và **ở đâu cũng lấy được**. Ý đầu thường đúng: một pool kết nối cho cả app. Ý sau gây khổ. Trong Go, nó hay mang dạng biến package:

```go title="global.go"
var store = &MemStore{}

func Book(court int) error { return store.Save(court) }
```

Chữ ký `Book(court)` không nói rằng nó cần kho dữ liệu. Hai test dùng chung `store`, nên test sau thấy đơn của test trước. Chạy riêng thì xanh, chạy chung thì đỏ. `sync.OnceValue` tạo trễ và an toàn, nhưng vẫn là truy cập toàn cục.

Cách chữa: giữ "một bản", bỏ "ở đâu cũng lấy". Tạo nó một lần lúc khởi động rồi **truyền vào** qua hàm khởi tạo. Đó là **dependency injection** (bơm phụ thuộc). Không cần framework. Thêm nhiều tham số quá thì struct đó đang làm quá nhiều việc.

## Composition root

**Composition root** là chỗ duy nhất lắp app, ngay gần `main`. Luật của nó:

1. Chỉ nó đọc biến môi trường và nêu tên kiểu cụ thể.
2. Phần lõi nhận mọi thứ qua tham số, không import phần cài đặt.
3. Cấu hình sai thì dừng ngay, trước khi nhận request.
4. Test tự lắp bản giả, không đi qua `main`.

:::key
"Chỉ có một" khác "ở đâu cũng lấy được". Tạo ở **một** chỗ lúc khởi động, rồi truyền xuống.
:::

# lam-theo

## Lắp app cho ba môi trường

:::walk go wire.go
type Config struct{ Env, SMSKey string }

func NewSender(cfg Config) (OtpSender, error) {
	switch cfg.Env {
	case "production":
		if cfg.SMSKey == "" {
			return nil, errors.New("thiếu SMS_KEY")
		}
		return &SMSSender{Key: cfg.SMSKey}, nil
	case "staging", "dev":
		return &LogSender{}, nil
	}
	return nil, fmt.Errorf("môi trường lạ %q", cfg.Env)
}

func main() {
	cfg := Config{os.Getenv("APP_ENV"), os.Getenv("SMS_KEY")}
	sender, err := NewSender(cfg)
	if err != nil {
		log.Fatal(err)
	}
	reminders := NewReminders(sender)
	serve(reminders)
}
---
1 | Cấu hình là một giá trị. Test dựng nó bằng tay, không phải đặt biến môi trường.
5-9 | Production thiếu khóa thì lỗi ngay, không đợi tới lúc gửi tin đầu tiên.
10-11 | Tên môi trường được liệt kê. Thêm môi trường mới buộc ai đó quyết định.
13 | Mặc định là **từ chối**. Gõ nhầm `prodution` không biến thành bất kỳ bộ gửi nào.
17 | Biến môi trường chỉ được đọc ở đây.
22-23 | `Reminders` nhận sender qua tham số. Nó không biết mình đang chạy ở đâu.
:::

:::parsons go
prompt: Xếp các bước khởi động app để cấu hình sai không lọt tới khách.
đọc biến môi trường vào một struct Config
kiểm tra Config, sai thì dừng app kèm lý do
theo Config, tạo một pool database cùng các bộ thanh toán, gửi tin
tạo service, truyền pool và các bộ vừa chọn vào
tạo handler từ service
bắt đầu nghe cổng HTTP
:::

:::monsport apps/api/src/main.ts
MONSPORT kiểm tra cấu hình trước khi dựng app:

```ts
assertSessionSecret();
assertOtpConfig();
assertGoogleConfig();
const app = setupApp(await NestFactory.create<NestExpressApplication>(AppModule));
```

`assertOtpConfig` ném lỗi nếu production dùng `OTP_PROVIDER=dev`, hoặc chọn `esms` mà thiếu khóa. Trong NestJS, module là chỗ khai báo lắp ráp: `push.module.ts` ghi `{ provide: PushSender, useClass: WebPushSender }`. Service chỉ xin `PushSender`. `Clock` cũng được bơm vào, nên e2e test thay nó bằng đồng hồ giả qua `overrideProvider(Clock)`.
:::

:::pitfall Tạo lại mỗi request
Bỏ singleton rồi gọi `sql.Open` trong handler là mất luôn "một bản". Mỗi request mở một pool mới. Tạo ở composition root, truyền xuống.
:::

:::pitfall Mặc định ngầm về bản toàn cục
`if store == nil { store = globalStore }` làm production và test chạy hai đường khác nhau. Quên truyền thì phải lỗi, không được mượn đồ chung.
:::

## Khi nào không cần

- Chỉ một kiểu, không đổi theo môi trường: gọi thẳng hàm khởi tạo.
- Hằng số và hàm thuần: dùng trực tiếp, không cần bơm.
- Script chạy một lần: biến package là đủ.
- Struct hai field: literal dễ đọc hơn mọi pattern.

Factory, options, Builder đều thêm một nơi phải mở khi đọc. Chỉ thêm khi quyết định tạo thật sự lặp lại hoặc thật sự rắc rối.

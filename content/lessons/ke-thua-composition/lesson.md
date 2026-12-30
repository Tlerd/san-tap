# doan

## Khách đã tắt tin nhắn vẫn nhận tin lúc 6 giờ sáng

App của bạn viết bằng TypeScript, gửi nhắc giờ chơi qua một lớp cha:

```ts title="reminder-job.ts"
class ReminderJob {
  async run() {
    const bookings = await this.fetch();
    for (const b of bookings) await this.send(b.phone, this.compose(b));
  }
}
```

Bản gửi Zalo cần gom tin theo lô. Người viết nó **ghi đè cả `run()`** và chép vòng lặp sang. Ba tháng sau, bạn thêm một dòng vào lớp cha: bỏ qua khách đã tắt nhận tin. Test của lớp cha xanh.

Khách dùng Zalo vẫn nhận tin. Diff của bạn không hề nhắc tới lớp Zalo.

Go không có kế thừa. Nhưng nó có **embedding** (nhúng): đặt một kiểu vào trong struct mà không đặt tên field. Nhìn qua rất giống kế thừa.

```go title="embed.go"
type Reminder struct{}

func (Reminder) Title() string    { return "Nhắc giờ chơi" }
func (r Reminder) Message() string { return r.Title() + ": mời bạn ra sân" }

type VIPReminder struct{ Reminder } // nhúng Reminder

func (VIPReminder) Title() string { return "Nhắc khách VIP" }
```

:::predict
q: `VIPReminder{}.Message()` trả về gì?
- "Nhắc khách VIP: mời bạn ra sân", vì `Title` đã được ghi đè
* "Nhắc giờ chơi: mời bạn ra sân", vì `Message` chỉ biết `Reminder`
- Lỗi biên dịch vì có hai method `Title`
- Panic vì `Reminder` chưa được khởi tạo
why: `Message` chạy với receiver kiểu `Reminder`. Nó không biết mình đang nằm trong `VIPReminder`, nên `r.Title()` là `Reminder.Title`.
:::

Lời gọi từ "lớp cha" không bao giờ rơi xuống "lớp con". Mô phỏng sau cho thấy vấn đề cùng họ: sửa một chỗ thì những file nào bị kéo theo.

:::sim dependency-ripple
Chọn `notifier.go` và "Đổi chữ ký hàm". Xem những file nào phải sửa theo. Phụ thuộc càng chặt, vùng lan càng rộng.
:::

# hieu

## Kế thừa cho hai thứ cùng lúc

**Inheritance** (kế thừa) trong Java hay TypeScript gộp hai việc:

1. **Dùng lại code**: lớp con có sẵn method của lớp cha.
2. **Thay thế được**: chỗ nào cần lớp cha thì nhận lớp con.

Nó còn thêm một cơ chế: **virtual dispatch** (gọi theo kiểu lúc chạy). Lớp cha gọi `this.title()` thì method của lớp con được chạy. Cơ chế này vừa mạnh, vừa làm hai lớp dính chặt.

Go tách hai việc đó ra. Thay thế được thì dùng **interface**. Dùng lại code thì dùng **composition** (ghép): struct này chứa struct kia. Không có virtual dispatch giữa chúng.

## Fragile base class

**Fragile base class** (lớp cha mong manh) là khi sửa lớp cha làm lớp con hỏng, dù chữ ký không đổi. Lớp con đã dựa vào **trình tự bên trong** của cha: hàm nào gọi hàm nào, theo thứ tự nào.

Ghi đè `run()` là ví dụ nặng nhất. Lớp con giữ một bản sao của trình tự. Cha thêm bước mới, bản sao không có.

### Vì sao test cũ không bắt được

Test của lớp cha chạy `run()` của lớp cha. Test đó xanh vì lớp cha đúng. Lớp con ghi đè nên không đi qua dòng mới. Test của lớp con thì viết trước khi có luật mới, nên nó cũng xanh. Không test nào hỏi: "kênh Zalo có bỏ qua khách đã tắt tin không?".

Khi trình tự chỉ nằm ở một hàm, một test cho hàm đó bảo vệ mọi kênh.

:::scene object-blocks {"mode":"composition"}
Chọn "Con ghi đè run()": nhìn đường đi vòng qua bước lọc.
:::

## Embedding: chuyển tiếp, không phải kế thừa

Nhúng `Reminder` vào `VIPReminder` cho bạn hai thứ:

- Field và method của `Reminder` được **đẩy lên** (promoted): gọi được `v.Message()`.
- Lời gọi đó thật ra là `v.Reminder.Message()`. Receiver vẫn là `Reminder`.

Method cùng tên ở ngoài **che** method bên trong khi bạn gọi từ ngoài. Nó không thay method bên trong đối với code của bên trong. `VIPReminder` cũng **không phải** là một `Reminder`: truyền nó vào tham số kiểu `Reminder` là lỗi biên dịch.

Kiểu nhúng cũng đẩy lên mọi method công khai, kể cả cái bạn không muốn lộ. Khi chỉ cần vài method, hãy dùng field có tên và tự viết method chuyển tiếp. Cách đó gọi là **delegation** (ủy quyền).

## Trình tự cố định nằm ở đâu

Việc gửi nhắc có ba bước: lấy đơn, soạn tin, gửi. Có một bước **bắt buộc**: bỏ đơn không nên nhắc. Ta muốn viết trình tự đó đúng **một lần**.

Cách của OOP kế thừa gọi là **Template Method**. Lớp cha giữ khung `run()`, lớp con điền `fetch()` và `compose()`. Khung không được ghi đè, nhưng TypeScript không cấm được việc đó. Java cấm được bằng `final`.

Cách của composition: khung là **một hàm**, các bước được truyền vào.

```go title="remind.go"
func Remind(
	fetch func() ([]Booking, error),
	compose func(Booking) string,
	sender Sender,
) (int, error)
```

| | Template Method | Truyền bước vào hàm |
|---|---|---|
| Ai giữ trình tự | lớp cha | một hàm |
| Thay một bước | lớp con ghi đè | truyền giá trị khác |
| Bỏ được bước bắt buộc | ghi đè nhầm khung là bỏ được | không, nó nằm trong hàm |
| Cái giá | dính vào ruột lớp cha | chỗ gọi phải đưa đủ các bước |

Composition cũng có lỗ hổng. Hai bước cùng kiểu có thể bị đưa nhầm mà vẫn biên dịch. Người đọc phải tìm chỗ gọi mới biết bước nào đang chạy.

Một nguyên tắc: bước **được phép thay** thì làm tham số. Bước **bắt buộc** (lọc khách đã tắt tin) thì nằm trong hàm, không cho chỗ gọi quyết định.

:::key
Embedding chỉ **chuyển tiếp** lời gọi vào trong. Method bên trong không bao giờ gọi ngược ra method bên ngoài. Muốn thay một bước, hãy **truyền nó vào**.
:::

# lam-theo

## Ghép hành vi bằng cách bọc

Ta muốn đếm số tin đã gửi, mà không sửa bộ gửi SMS.

:::walk go counting.go
type Sender interface {
	Send(phone, msg string) error
}

type Counting struct {
	next Sender
	Sent int
}

func (c *Counting) Send(phone, msg string) error {
	if err := c.next.Send(phone, msg); err != nil {
		return err
	}
	c.Sent++
	return nil
}

func Broadcast(s Sender, phones []string, msg string) error {
	for _, p := range phones {
		if err := s.Send(p, msg); err != nil {
			return fmt.Errorf("gửi tới %s: %w", p, err)
		}
	}
	return nil
}
---
1-3 | Hợp đồng một method.
5-8 | Field **có tên** `next`: không có gì được đẩy lên ngoài ý muốn.
10-16 | Gọi bộ gửi thật trước. Chỉ đếm khi thành công. Đây là ủy quyền.
18-25 | `Broadcast` chỉ biết `Sender`. Nó gọi `Counting.Send` vì giá trị bạn đưa vào là `*Counting`, không nhờ kế thừa.
:::

Bọc nhiều lớp cũng được: `&Counting{next: &Retrying{next: sms}}`. Mỗi lớp một việc.

## Xếp lại một lớp bọc

:::parsons go
prompt: Xếp các dòng của Send trong một lớp bọc chỉ đếm tin gửi thành công.
func (c *Counting) Send(phone, msg string) error {
	err := c.next.Send(phone, msg)
	if err == nil {
		c.Sent++
	}
	return err
}
:::

## Trong MONSPORT

:::monsport apps/api/src/modules/push/push-sender.ts
MONSPORT khai báo một lớp `abstract` chỉ có một method, không có thân:

```ts
@Injectable()
export abstract class PushSender {
  abstract send(sub: PushTarget, payload: PushPayload, vapid: PushVapid, options: PushOptions): Promise<{ statusCode: number }>;
}
```

`WebPushSender extends PushSender` gửi thật. Test `sender.e2e.test.ts` có `FakeSender extends PushSender` chỉ ghi lại lời gọi. Lớp cha không giữ code nào, nên không có gì để mong manh. Nó đóng vai một interface.

Dùng class thay `interface` vì NestJS cần một thứ **còn tồn tại lúc chạy** để làm khóa tiêm phụ thuộc. Interface của TypeScript bị xóa khi biên dịch.
:::

## Bẫy thường gặp

:::pitfall Nhúng để "kế thừa" rồi chờ ghi đè
Viết `type ZaloJob struct{ Job }` và khai lại `send`, mong `Job.Run` gọi `ZaloJob.send`. Nó không bao giờ gọi. Code biên dịch, chạy im lặng, và sai.
:::

:::pitfall Nhúng sync.Mutex vào kiểu công khai
`type Store struct{ sync.Mutex }` đẩy `Lock` và `Unlock` lên. Người ngoài khóa được mutex của bạn. Hãy dùng field có tên `mu sync.Mutex`.
:::

## Khi nào embedding hay kế thừa vẫn hợp

- Embedding tiện khi bạn **muốn** lộ toàn bộ method, ví dụ bọc một interface và chỉ sửa một method trong đó.
- Trong Java hay TypeScript, kế thừa hợp với framework bắt buộc, hoặc vài biến thể ổn định do một người giữ.
- Đừng biến mọi bước thành tham số. Bước nào chưa từng khác nhau thì cứ viết thẳng trong hàm.

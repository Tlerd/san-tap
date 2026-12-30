# doan

## Khách thành viên chơi miễn phí suốt hai ngày

Sân của bạn có hai cách tính giá: theo giờ, và giờ cao điểm. Hàm tính tiền dùng `switch` theo tên gói:

```go title="price.go"
func price(plan string, hours int) int {
	total := 0
	switch plan {
	case "normal":
		total = hours * 80000
	case "peak":
		total = hours * 120000
	}
	return total
}
```

Tuần này chủ sân bán gói `member`, giảm 10%. Đồng nghiệp thêm gói vào màn hình bán hàng và vào database. Họ quên hàm `price`. Code vẫn biên dịch. (Giá trong bài là ví dụ.)

:::predict
q: Khách mua gói `member` đặt 2 giờ. Hàm `price` trả về bao nhiêu?
- 160000, vì Go chọn nhánh đầu tiên làm mặc định
* 0, vì không nhánh nào khớp và `total` giữ zero value
- Chương trình panic vì thiếu nhánh
- Không biên dịch được vì `switch` chưa đủ
why: Không có `case` nào khớp thì `switch` không làm gì. `total` vẫn là 0. Không lỗi, không cảnh báo: chỉ có doanh thu biến mất.
:::

Vấn đề rộng hơn một nhánh thiếu. Mỗi nơi cần biết "gói này tính thế nào" lại phải tự liệt kê các gói. Ta muốn mỗi gói **tự biết** cách tính của nó.

Ý này không chỉ cho bảng giá. Mô phỏng sau dùng nó giữa `service` (code nghiệp vụ) và `repo` (code đọc ghi dữ liệu). Nó đặt một *interface* (bản liệt kê các hàm cần có) vào giữa.

:::sim dependency-ripple
Chọn `repo.go` và "Thay bản cài đặt". Đếm số file phải sửa, bật interface rồi đếm lại.
:::

# hieu

## Interface: danh sách những việc làm được

**Interface** là một kiểu liệt kê các method. Nó nói "làm được gì", không nói "là gì" và không chứa dữ liệu.

```go title="rule.go"
type Rule interface {
	Price(hours int) int
}

type Flat struct{ PerHour int }

func (f Flat) Price(hours int) int { return hours * f.PerHour }
```

`Flat` **thỏa** `Rule` chỉ vì nó có đúng method `Price`. Không có từ khóa `implements`. Đây gọi là **implicit satisfaction** (thỏa ngầm).

Java bắt lớp khai báo `implements Rule`. TypeScript so theo hình dạng, gần giống Go. Trong Go, trình biên dịch kiểm tra ngay chỗ bạn gán:

```go
var r Rule = Flat{PerHour: 80000} // thiếu method Price là lỗi biên dịch ở đây
```

Lợi ích: package định nghĩa interface không cần được kiểu kia biết tới. Bạn có thể đặt interface **ở phía người dùng nó**, kể cả cho kiểu của thư viện ngoài.

Cái giá: nhìn vào `Flat`, bạn không thấy nó đang phục vụ interface nào.

## Đa hình: một lời gọi, nhiều cách chạy

**Polymorphism** (đa hình) nghĩa là cùng một lời gọi `r.Price(2)` chạy code khác nhau tùy giá trị đang nằm trong `r`.

Một biến interface giữ hai thứ: **kiểu cụ thể** và **giá trị** của kiểu đó. Lúc chạy, Go nhìn kiểu cụ thể để chọn đúng method.

```go
func quote(rules []Rule, hours int) {
	for _, r := range rules {
		fmt.Println(r.Price(hours)) // không if, không switch
	}
}
```

Thêm gói mới là thêm một kiểu mới. `quote` không sửa một dòng nào. Việc **chọn** gói vẫn tồn tại, nhưng chỉ còn một chỗ: nơi tạo ra `Rule`.

Nếu quên viết `Price` cho gói mới, bạn không gán nó vào `Rule` được. Lỗi chuyển từ lúc chạy sang lúc biên dịch.

### Đi theo một lời gọi

Giả sử `rules` chứa `Flat{80000}` rồi `Member{...}`. Vòng lặp chạy hai lần:

1. Lần đầu, ô kiểu ghi `Flat`. Go chạy `Flat.Price`.
2. Lần sau, ô kiểu ghi `Member`. Cùng dòng code đó chạy `Member.Price`.

Người viết vòng lặp không cần biết có bao nhiêu kiểu. Đó là điểm khác với `switch`: danh sách các loại không còn nằm trong code đang dùng chúng.

:::scene object-blocks {"mode":"polymorphism"}
Đổi gói giá đang cắm: bên gọi giữ nguyên, tín hiệu và kết quả đổi.
:::

## Con trỏ hay giá trị mới thỏa interface

| Method khai báo với | `Flat{}` thỏa `Rule`? | `&Flat{}` thỏa `Rule`? |
|---|---|---|
| `(f Flat) Price` | có | có |
| `(f *Flat) Price` | **không** | có |

Method dùng pointer receiver chỉ thuộc về con trỏ. Lỗi biên dịch sẽ ghi "method has pointer receiver". Khi đó, truyền `&Flat{}`.

## Interface nhỏ

Thư viện chuẩn có nhiều interface chỉ một method: `io.Reader`, `io.Writer`, `fmt.Stringer`, `error`. Ít method thì nhiều kiểu thỏa được, và viết bản giả để test rất nhanh.

`error` chính là một interface:

```go
type error interface {
	Error() string
}
```

`any` là interface không có method nào, nên mọi giá trị đều thỏa. Dùng `any` là bỏ kiểm tra kiểu, nên chỉ dùng khi thật sự nhận mọi thứ.

### Đặt interface ở đâu

Trong Go, hãy đặt interface trong package **gọi** method. Ví dụ package `booking` cần tính giá, nên nó khai `Rule`. Package chứa các bảng giá chỉ cần có method `Price`. Nó không phải import `booking` chỉ để khai báo rằng mình thỏa interface.

## Bẫy: interface chứa con trỏ nil thì không nil

```go title="Lỗi kinh điển"
func check(hours int) error {
	var bad *HoursError // con trỏ nil
	if hours <= 0 {
		bad = &HoursError{hours}
	}
	return bad // hours = 2: vẫn KHÁC nil
}
```

Một interface chỉ bằng `nil` khi **cả hai** ô trống: kiểu và giá trị. Ở đây ô kiểu đã ghi `*HoursError`, còn ô giá trị là `nil`. Vậy `check(2) != nil` cho `true`, và khách hợp lệ bị báo lỗi.

Cách sửa: viết thẳng `return nil` ở đường thành công. Đừng khai báo biến lỗi bằng kiểu cụ thể rồi trả nó ra.

:::key
Interface trong Go là **danh sách method**, thỏa ngầm. Nó chỉ `nil` khi chưa chứa kiểu nào: đường thành công phải `return nil` thẳng.
:::

# lam-theo

## Tính giá không cần switch

:::walk go rules.go
type Rule interface {
	Price(hours int) int
}

type Flat struct{ PerHour int }

func (f Flat) Price(hours int) int { return hours * f.PerHour }

type Member struct {
	Base    Rule
	Percent int
}

func (m Member) Price(hours int) int {
	full := m.Base.Price(hours)
	return full - full*m.Percent/100
}

func Total(r Rule, hours []int) int {
	sum := 0
	for _, h := range hours {
		sum += r.Price(h)
	}
	return sum
}
---
1-3 | Hợp đồng chung: đưa số giờ, nhận số tiền.
5-7 | Gói theo giờ. Nó thỏa `Rule` mà không khai báo gì.
9-12 | `Member` **giữ một Rule khác** bên trong. Nó chưa biết đó là gói nào.
14-17 | Hỏi gói gốc, rồi trừ phần trăm. Nhân trước chia sau để ít mất phần lẻ của số nguyên.
19-25 | `Total` chỉ biết `Rule`. Gói cuối tuần, gói giải đấu đều chạy qua đây không sửa gì.
:::

Cách một kiểu bọc kiểu khác cùng interface rất hữu ích: `Member{Base: Flat{80000}, Percent: 10}`. Bạn ghép hành vi thay vì viết thêm nhánh.

## Xếp lại đường kiểm tra lỗi

:::parsons go
prompt: Xếp các dòng của hàm kiểm tra số giờ, sao cho giờ hợp lệ cho err == nil.
func check(hours int) error {
	if hours <= 0 {
		return &HoursError{Hours: hours}
	}
	return nil
}
:::

## Trong MONSPORT

:::monsport apps/api/src/modules/otp/otp-sender.ts
MONSPORT gửi mã OTP (mã dùng một lần) qua một interface khai báo trong `otp.types.ts`:

```ts
export interface OtpSender {
  send(phone: string, code: string, channel: 'sms' | 'zalo'): Promise<void>;
}
```

`DevOtpSender` ghi mã vào database để lập trình viên đọc. `EsmsOtpSender` gọi dịch vụ SMS thật. `otp.module.ts` chọn một trong hai theo biến môi trường `OTP_PROVIDER`. Code xử lý OTP chỉ biết `OtpSender`. Đó đúng là "chọn ở một chỗ, dùng ở nhiều chỗ".

Khác Go: ở đây hai lớp viết rõ `implements OtpSender`.
:::

## Bẫy thường gặp

:::pitfall Interface to và đặt trước khi cần
Viết `Repository` với 15 method ngay ngày đầu thì bản giả nào cũng phải viết đủ 15. Chỉ khai báo method mà người dùng thật sự gọi.
:::

:::pitfall Type switch thay cho đa hình
`switch r.(type) { case Flat: ... }` đưa bạn về bài toán cũ. Thêm kiểu mới là quên một nhánh. Hỏi qua method, đừng hỏi kiểu.
:::

## Tự kiểm tra trước khi làm bài

Che phần trên và trả lời bằng lời của bạn:

- Vì sao thêm gói mới không phải sửa hàm `Total`?
- Một kiểu chỉ có method với pointer receiver. Bạn đưa giá trị hay con trỏ vào interface?
- Hàm trả `error` cần viết gì ở đường thành công, và vì sao?
- Dự án của bạn có `switch` theo loại nào lặp ở nhiều nơi?

Câu nào chưa trả lời được thì đọc lại đúng mục đó.

## Khi nào `switch` là đủ

- Chỉ có hai, ba nhánh ổn định, và chỉ dùng ở một nơi.
- Các nhánh khác nhau mỗi con số. Một map `gói -> giá giờ` là đủ.
- Bạn chưa có trường hợp thứ hai. Đừng tạo interface để "phòng xa".

Nếu giữ `switch`, hãy thêm `default` trả lỗi. Gói lạ phải gây tiếng động, không được thành 0 đồng.

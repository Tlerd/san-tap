# doan

## Sửa một dòng, mọi lượt đặt đều báo lỗi

Bạn đổi hàm kiểm tra khung giờ để trả về một kiểu lỗi riêng, `*SlotError`. Code biên dịch được. Sau khi đưa lên, **mọi** lượt đặt sân đều bị từ chối, kể cả lượt hoàn toàn hợp lệ. Log ghi `lỗi đặt sân: <nil>` 300 lần trong một phút (số ví dụ).

```go title="slot.go"
type SlotError struct{ Hour int }

func (e *SlotError) Error() string { return fmt.Sprintf("giờ %d không hợp lệ", e.Hour) }

func check(hour int) *SlotError {
	if hour < 5 {
		return &SlotError{hour}
	}
	return nil
}

func Validate(hour int) error {
	return check(hour)
}
```

:::predict
q: Gọi `Validate(18)` với giờ hợp lệ. Biểu thức `Validate(18) != nil` cho ra gì?
- false, vì `check` đã trả về nil
* true, vì giá trị error giữ kiểu `*SlotError` dù con trỏ bên trong là nil
- Chương trình panic khi so sánh một con trỏ nil với nil
- Không biên dịch được vì `*SlotError` khác kiểu `error`
why: Một giá trị interface gồm **hai phần**: kiểu và giá trị. Ở đây kiểu là `*SlotError`, giá trị là nil. Interface chỉ bằng `nil` khi cả hai phần đều trống.
:::

Bài này đi sâu hơn các bài Go trước. Nó không dạy lại `%w`, mutex hay `WithTimeout`. Nó trả lời: khi nào các công cụ đó phản bội bạn.

Trước khi đọc tiếp, hãy xem goroutine chờ IO rời bộ xử lý thế nào. Đó là nơi tín hiệu hủy có giá trị.

:::sim goroutine-scheduler
Để "Số goroutine (G)" 40, "Số P (lõi CPU Go dùng)" 2, "Phần thời gian chờ IO" 80%. Bấm "Bước" nhiều lần và đọc dòng "Đang chờ IO". Mô phỏng không vẽ việc hủy: hãy tự hỏi ai sẽ bảo các goroutine đó thôi chờ.
:::

# hieu

## Interface là một cặp (kiểu, giá trị)

Lỗi ở trên là câu hỏi có riêng trong FAQ của Go. Sửa bằng cách kiểm tra trước khi đổi sang interface:

```go
func Validate(hour int) error {
	if e := check(hour); e != nil {
		return e
	}
	return nil // nil "trần": không có kiểu nào đi kèm
}
```

Luật gọn: hàm trả lỗi nên khai báo kiểu trả về là `error`, không phải kiểu lỗi cụ thể.

## Generics: viết một lần cho nhiều kiểu

**Generics** cho phép hàm hay kiểu nhận **tham số kiểu**, viết trong ngoặc vuông. **Constraint** (ràng buộc) nói kiểu đó phải làm được gì.

```go title="generic.go"
type Hours int

type Number interface{ ~int | ~int64 | ~float64 }

func Sum[T Number](xs []T) T {
	var total T // zero value của T
	for _, x := range xs {
		total += x
	}
	return total
}
```

- `any` nghĩa là kiểu nào cũng được, nhưng bạn gần như không làm gì được với nó.
- `comparable` cho phép dùng `==`, ví dụ làm khóa map.
- `cmp.Ordered` cho phép dùng `<`.
- `~int` nhận cả kiểu **dựa trên** `int`, như `Hours`. Bỏ dấu `~` thì `Sum([]Hours{1})` không biên dịch.

Từ Go 1.27, **method cũng được có tham số kiểu riêng**. Trước đó bạn phải viết hàm cấp package. Method khai báo trong interface thì vẫn không được có tham số kiểu.

Khi nào dùng? Blog của Go khuyên: viết code trước, thấy mình chép cùng một hàm cho nhiều kiểu rồi mới thêm tham số kiểu. Nếu bạn chỉ **gọi method** trên giá trị, một interface thường là đủ.

## Context là một cây

Mỗi `context.With...` tạo một nút con. Hủy một nút thì **mọi con cháu** bị hủy, trừ nhánh tạo bằng `WithoutCancel`. Cha và anh em không bị ảnh hưởng.

| Hàm | Dùng để |
|---|---|
| `WithCancel` | tự tay hủy khi không cần kết quả nữa |
| `WithTimeout` | hủy sau một khoảng thời gian |
| `WithCancelCause` | hủy kèm **lý do**, đọc lại bằng `context.Cause(ctx)` |
| `WithoutCancel` | giữ value nhưng không bị cha hủy |
| `WithValue` | gắn dữ liệu đi theo request, như mã request |

`ctx.Err()` chỉ nói `canceled` hay `deadline exceeded`. `context.Cause` nói **vì sao**, ví dụ "khách đóng app".

`WithoutCancel` dùng cho việc phải chạy tiếp sau khi trả lời khách, như ghi log kiểm toán. Nó cũng bỏ luôn hạn chót, nên hãy đặt timeout mới.

`WithValue` chỉ dành cho dữ liệu của request đi qua nhiều lớp. Đừng nhét tham số tùy chọn hay kết nối database vào đó: người đọc chữ ký hàm sẽ không biết. Khóa phải là kiểu do bạn tự định nghĩa, để package khác không đè lên.

:::scene process-threads {"cores":2}
Bấm Một nhịp hai lần rồi Hủy context, xem goroutine nào dừng.
:::

## Lỗi là một cái cây

`fmt.Errorf("...: %w", err)` bọc **một** lỗi. `errors.Join(a, b)` bọc **nhiều** lỗi, bỏ qua các giá trị nil, và trả nil nếu tất cả đều nil. Vì vậy lỗi là một cây, và các hàm sau đi khắp cây:

- `errors.Is(err, ErrClosed)`: trong cây có giá trị **đó** không.
- `errors.AsType[*SlotError](err)`: lấy lỗi đầu tiên **thuộc kiểu** đó, để đọc field. Có từ Go 1.26. Code cũ dùng `errors.As`.

Kiểu lỗi của bạn muốn cho phép đi tiếp xuống dưới thì viết method `Unwrap() error`.

Mỗi lỗi bạn để lộ qua `%w` là một **lời hứa** với người gọi. Nếu không muốn họ phụ thuộc vào lỗi của thư viện database, dịch nó sang lỗi của bạn.

## defer chạy lúc nào, với giá trị nào

Ba luật, tất cả đều hay bị nhầm:

1. Đối số của lời gọi `defer` được tính **ngay lúc** gặp dòng `defer`.
2. Các `defer` chạy theo thứ tự ngược: đăng ký sau chạy trước.
3. Hàm trong `defer` đọc và sửa được **kết quả có tên**.

```go title="defer.go"
func save(tx Tx) (err error) {
	defer func() {
		if cerr := tx.Close(); cerr != nil {
			err = errors.Join(err, cerr) // không nuốt lỗi lúc đóng
		}
	}()
	return tx.Write()
}
```

`defer` trong vòng lặp chỉ chạy khi **cả hàm** kết thúc. Mở 10.000 file trong một vòng lặp sẽ giữ 10.000 file. Hãy tách phần thân vòng lặp thành một hàm.

## Iterator: range trên một hàm

Từ Go 1.23, `for x := range f` chạy được khi `f` là hàm nhận một hàm `yield`. Kiểu chuẩn là `iter.Seq[V]` và `iter.Seq2[K, V]`.

```go
func EveryHour(from, to int) iter.Seq[int] {
	return func(yield func(int) bool) {
		for h := from; h < to; h++ {
			if !yield(h) { // người dùng đã break
				return
			}
		}
	}
}
```

Iterator **lười**: không có gì chạy cho tới khi ai đó `range` nó. Nếu `yield` trả `false` mà bạn vẫn gọi tiếp, chương trình panic.

## Chia package

Chia theo **việc**, không theo loại file. `booking`, `payment`, `notify` dễ đọc hơn `models`, `utils`, `helpers`. Tên package là một phần của tên gọi: `booking.New` đọc hay hơn `booking.NewBooking`.

```text title="Một bố cục thường gặp"
santap/
  go.mod
  cmd/api/main.go        chỉ nối dây và khởi động
  internal/booking/      luật đặt sân
  internal/payment/
```

Thư mục `internal` được công cụ Go **ép buộc**: chỉ code nằm dưới thư mục cha của `internal` mới import được. Go cũng cấm import vòng. Hai package cần nhau là dấu hiệu nên gộp, hoặc đặt interface ở phía người dùng.

:::key
Interface bằng nil khi **cả kiểu lẫn giá trị** đều trống. Lỗi nên trả ra dưới kiểu `error`, với `return nil` viết thẳng khi thành công.
:::

# lam-theo

## Một đường đi của lỗi và hủy

Trang quản lý cần giá của nhiều sân. Một sân hỏng thì không cần hỏi tiếp, và log phải biết vì sao.

:::walk go prices.go
type CourtError struct {
	Court int
	Err   error
}

func (e *CourtError) Error() string { return fmt.Sprintf("sân %d: %v", e.Court, e.Err) }
func (e *CourtError) Unwrap() error { return e.Err }

func Prices(ctx context.Context, courts []int, get func(context.Context, int) (int, error)) (map[int]int, error) {
	ctx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)

	out := make(map[int]int, len(courts))
	for _, c := range courts {
		if ctx.Err() != nil {
			return nil, context.Cause(ctx)
		}
		p, err := get(ctx, c)
		if err != nil {
			ce := &CourtError{Court: c, Err: err}
			cancel(ce)
			return nil, ce
		}
		out[c] = p
	}
	return out, nil
}
---
1-7 | Kiểu lỗi mang dữ liệu. `Unwrap` giữ đường xuống lỗi gốc, nên `errors.Is` vẫn thấy nó.
10 | Kiểu trả về là `error`, không phải `*CourtError`.
11-12 | Context con hủy được kèm lý do. `cancel(nil)` ở cuối chỉ để giải phóng.
16-18 | Bị cha hủy thì dừng và nói lý do.
20-24 | Lỗi đầu tiên hủy context, nên goroutine con nào đang dùng `ctx` cũng dừng.
:::

Ở đây các lời gọi chạy lần lượt. Muốn song song, xem bài Đuôi chậm.

:::parsons go
prompt: Xếp các dòng của một iterator trả từng giờ còn trống và dừng khi người dùng break.
func FreeHours(busy map[int]bool) iter.Seq[int] {
	return func(yield func(int) bool) {
		for h := 5; h < 22; h++ {
			if !busy[h] && !yield(h) {
				return
			}
		}
	}
}
:::

## Trong MONSPORT

MONSPORT không có code Go. Backend viết bằng TypeScript và đang chuyển dần một phần sang Rust. Ý "lỗi bọc nhiều tầng" thì giống nhau.

:::monsport apps/api/src/modules/database/prisma.service.ts
Lỗi của database đi qua thư viện ORM nên bị bọc vài lớp. Hàm `hasSqlState` lần theo chuỗi `cause` để tìm mã trạng thái SQL, tối đa 5 tầng:

```ts
for (let e: unknown = error, depth = 0; e && typeof e === 'object' && depth < 5; depth++) {
```

```ts
e = o.cause;
```

Đây là phiên bản viết tay của `errors.Is`. Nếu không tìm thấy mã, hàm còn so chuỗi thông báo. Cách đó dễ vỡ khi thư viện đổi câu chữ.
:::

`booking-sync.ts` cũng **dịch** lỗi: `takenOnOverlap` đổi lỗi trùng khung giờ của database thành lỗi 409 có câu tiếng Việt. Người gọi phía trên không cần biết database là gì.

## Bẫy thường gặp

:::pitfall Cất context vào struct
Context thuộc về **một lời gọi**, không thuộc về một đối tượng. Truyền nó làm tham số đầu tiên, tên `ctx`. Cất trong struct thì request sau dùng nhầm hạn của request trước.
:::

:::pitfall Dùng panic như exception
`recover` chỉ có tác dụng khi được gọi trong hàm `defer` của chính goroutine đang panic. Một goroutine panic mà không tự recover thì cả chương trình sập. Lỗi dự đoán được thì trả `error`.
:::

## Khi nào không cần

- Chỉ có một kiểu dùng hàm đó: đừng viết generic.
- Vài giá trị, đã nằm trong bộ nhớ: trả slice đơn giản hơn iterator.
- Project vài file: một package là đủ. Chia khi có ranh giới thật.
- Không ai cần phân biệt lỗi: một thông báo có ngữ cảnh là đủ, không cần kiểu lỗi riêng.

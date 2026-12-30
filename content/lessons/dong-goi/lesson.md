# doan

## Booking đã hủy bỗng "sống lại"

Sáng thứ bảy, khách A hủy sân 2 lúc 19:00. Khung giờ mở lại và khách B đặt được. Chiều đó, chủ sân chạy một công cụ nhỏ "xác nhận tất cả đơn hôm nay".

Công cụ viết đúng một dòng cho mỗi đơn:

```go title="admin_tool.go"
for i := range bookings {
	bookings[i].Status = "CONFIRMED"
}
```

Đơn đã hủy của A thành `CONFIRMED`. Tối đó, A và B cùng đến sân 2. Phần còn lại của app có kiểm tra "chỉ xác nhận đơn đang chờ". Công cụ này thì không gọi qua phần đó.

:::predict
q: Cách nào chặn được lỗi này cho cả những đoạn code **chưa được viết**?
- Thêm comment "chỉ xác nhận đơn PENDING" ở đầu file
- Viết thêm test cho công cụ admin
* Không cho code bên ngoài gán thẳng status, chỉ cho gọi một hàm có kiểm tra luật
- Đổi status từ chuỗi sang số để khó gõ nhầm
why: Comment và test chỉ bảo vệ đoạn code bạn đã nghĩ tới. Nếu không có đường gán thẳng, mọi đoạn code mới **buộc** phải đi qua hàm kiểm tra.
:::

:::sim booking-state-machine
Bật "Không đóng gói", hủy đơn rồi gán `status = CONFIRMED`. Sau đó tắt công tắc và thử lại bằng các nút sự kiện.
:::

# hieu

## Object: dữ liệu đi kèm luật của nó

**Object** (đối tượng) là một giá trị gồm **trạng thái** (dữ liệu) và **hành vi** (các thao tác trên dữ liệu đó). Trong Go, đó là một struct cùng các method của nó.

**Invariant** (điều luôn đúng) là luật mà object phải giữ trong suốt đời nó. Với booking:

- Giờ kết thúc sau giờ bắt đầu, và dài ít nhất 60 phút.
- Trạng thái chỉ đổi theo các bước cho phép.
- Đơn đã hủy thì không quay lại.

**Encapsulation** (đóng gói) nghĩa là giấu dữ liệu, chỉ mở ra những thao tác giữ được invariant. Mục đích không phải là "giấu cho an toàn". Mục đích là **chỉ còn một chỗ phải đúng**.

Nếu 12 nơi trong app được gán `Status`, muốn tin dữ liệu bạn phải đọc đủ 12 nơi. Nếu chỉ method `Confirm` được gán, bạn đọc một hàm. (Con số 12 là ví dụ.)

### Thử đọc một invariant ra code

Hãy lấy câu "đơn đã hủy không quay lại". Nó không nói về một dòng code nào. Nó nói về **mọi** đoạn code có thể ghi vào `Status`, kể cả đoạn sẽ viết năm sau.

Vì vậy hãy hỏi ba câu:

1. Dữ liệu nào liên quan? Ở đây là trạng thái.
2. Ai được phép ghi nó? Càng ít càng tốt.
3. Nếu ai đó ghi sai, ta biết bằng cách nào? Lý tưởng là họ không viết được dòng đó.

Công cụ admin ở đầu bài trượt ở câu 2: ai cũng được ghi.

:::scene object-blocks {"mode":"encapsulation"}
Chọn "Gán thẳng Status", rồi tắt "Giấu field": nhìn Status của đơn đã hủy.
:::

## Go đóng gói ở cấp package

Java và TypeScript có `private` ở cấp **class**. Go không có class, và đơn vị che giấu là **package** (thư mục code). Tên viết thường thì package khác không thấy.

```go title="booking/booking.go"
package booking

type Booking struct {
	status     string // chữ thường: chỉ package booking thấy
	start, end int    // phút từ 00:00, 19:00 là 1140
}

func (b *Booking) Status() string { return b.status } // getter
```

Theo thói quen Go, getter tên là `Status()`, không phải `GetStatus()`.

| Java / TypeScript | Go |
|---|---|
| `class Booking` | `type Booking struct` |
| field `private` | field chữ thường |
| chỉ class đó đọc được `private` | **mọi file cùng package** đọc và sửa được |
| constructor `new Booking(...)` | hàm thường `NewBooking(...)` |
| `this` | receiver `b`, bạn tự đặt tên |

Hàng thứ ba là chỗ khác thật. Muốn luật chặt, hãy để `Booking` trong một package nhỏ. Mọi code trong package đó vẫn phải được bạn đọc cẩn thận.

## Constructor: cửa vào duy nhất

Go không có constructor. Theo quy ước, bạn viết hàm `NewX` kiểm tra đầu vào, rồi trả object **hoặc** lỗi.

```go title="booking/new.go"
func New(start, end int) (*Booking, error) {
	if end-start < 60 {
		return nil, fmt.Errorf("ngắn hơn 60 phút: %w", ErrInvalid)
	}
	return &Booking{status: "PENDING", start: start, end: end}, nil
}
```

Object sai không bao giờ được sinh ra. Code phía sau không cần kiểm tra lại độ dài.

Có một lỗ hổng phải biết. Package khác vẫn viết được `booking.Booking{}` và nhận một struct toàn zero value. Nó không điền được field, nhưng tạo được một booking rỗng. Vì vậy method nên coi trạng thái `""` là không hợp lệ.

## Pointer receiver: sửa đúng bản gốc

Receiver giá trị nhận một **bản sao**. Method sửa bản sao thì object thật không đổi, và không có lỗi nào báo cho bạn.

| Receiver | Method nhận | Dùng khi |
|---|---|---|
| `(b Booking)` | bản sao | kiểu nhỏ, chỉ đọc, như một mốc giờ |
| `(b *Booking)` | địa chỉ bản gốc | method sửa dữ liệu, hoặc struct lớn |

Một kiểu đã có method dùng con trỏ thì nên cho **mọi** method dùng con trỏ, để khỏi lẫn lộn.

## Method nên từ chối thế nào

Một method sửa dữ liệu nên trả `error` khi bước đó không hợp lệ. Đừng lặng lẽ bỏ qua. Người gọi cần biết để báo khách.

Đừng dùng `panic` cho luật nghiệp vụ. Khách bấm hủy đơn đã hủy là chuyện bình thường, không phải lỗi của chương trình. Lỗi có tên như `ErrBadState` cho phép tầng web đổi nó thành câu thông báo phù hợp.

## Đừng để lọt dữ liệu ra cửa sau

Field là `history []string` và getter trả thẳng `b.history`. Người gọi nhận slice **chung mảng**, sửa `h[0]` là sửa lịch sử thật. Hãy trả `slices.Clone(b.history)`. Map cũng vậy, dùng `maps.Clone`.

:::key
Đóng gói là để **invariant chỉ có một chỗ phải giữ**: constructor chặn object sai ra đời, method chặn bước đổi sai, getter trả bản sao.
:::

# lam-theo

## Một booking tự giữ luật

:::walk go booking.go
type Booking struct {
	status string
	paid   bool
}

var ErrBadState = errors.New("không đổi được ở trạng thái này")

func New() *Booking { return &Booking{status: "PENDING"} }

func (b *Booking) Status() string { return b.status }

func (b *Booking) Confirm() error {
	if b.status != "PENDING" {
		return fmt.Errorf("xác nhận khi đang %q: %w", b.status, ErrBadState)
	}
	b.status = "CONFIRMED"
	return nil
}

func (b *Booking) Cancel() error {
	switch b.status {
	case "PENDING", "CONFIRMED":
		b.status = "CANCELLED"
		return nil
	}
	return fmt.Errorf("hủy khi đang %q: %w", b.status, ErrBadState)
}
---
1-4 | Cả hai field viết thường. Package khác không gán được.
6 | Một lỗi có tên, để người gọi dùng `errors.Is`.
8 | Cửa vào duy nhất đặt trạng thái đầu là `PENDING`.
10 | Cho đọc, không cho ghi.
12-18 | Kiểm tra **trước**, gán **sau**. Khi trả lỗi, object còn nguyên. `%q` in chuỗi kèm ngoặc kép.
20-27 | `switch` liệt kê các trạng thái được phép. Trạng thái lạ, kể cả `""`, rơi xuống lỗi.
:::

## Trình tự của một method sửa dữ liệu

:::parsons go
prompt: Xếp các dòng của method đổi giờ. Object không được thay đổi khi giờ mới sai.
func (b *Booking) Reschedule(start, end int) error {
	if end-start < 60 {
		return ErrInvalid
	}
	b.start, b.end = start, end
	return nil
}
:::

## Trong MONSPORT

:::monsport apps/api/src/modules/bookings/booking-sync.ts
MONSPORT viết bằng TypeScript và lưu trạng thái trong database. Ở đó, luật được gài vào chính câu cập nhật, trong `cancelUnderLock`:

```ts
const result = await tx.booking.updateMany({
  where: { id: bookingId, ...condition },
  data: { status: 'CANCELLED', cancelledAt: now },
});
if (result.count > 0) await cancelMatchOfBooking(tx, notifications, bookingId);
```

`condition` mô tả trạng thái được phép hủy. Không dòng nào khớp thì `count` bằng 0 và không có gì đổi. Ý tưởng giống method `Cancel`: kiểm tra và đổi đi cùng nhau, ở một chỗ. Đơn hủy còn kéo theo việc hủy trận ghép của nó.
:::

## Bẫy thường gặp

:::pitfall Setter cho mọi field
Viết `SetStatus(s string)` thì bạn vừa mở lại đúng cái cửa đã đóng. Method nên mang tên **việc trong đời thật**: `Confirm`, `Reject`, `Cancel`.
:::

:::pitfall Gán trước, kiểm tra sau
Gán `b.start` rồi mới phát hiện giờ sai, và trả lỗi. Người gọi tưởng không có gì xảy ra, nhưng object đã hỏng. Kiểm tra hết rồi mới gán.
:::

## Khi nào không cần đóng gói

- Struct chỉ để chở dữ liệu, ví dụ body JSON hay một dòng đọc từ database. Cứ để field viết hoa.
- Không có luật nào giữa các field. Getter và setter lúc đó chỉ làm code dài ra.
- Script chạy một lần rồi bỏ.

Dấu hiệu cần đóng gói: bạn thấy cùng một câu `if status != ...` được chép ở nhiều nơi.

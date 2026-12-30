# doan

## Đơn đã trả tiền bị giảm thêm 30%

Đơn đặt sân giá 200.000 đ (số ví dụ). Hàm áp voucher kiểm tra hai luật: đơn chưa thanh toán, và tổng giảm không quá 30%. Tháng sau, chủ sân muốn tự giảm giá cho khách quen. Người viết chép phần trừ tiền, quên phần kiểm tra.

```go title="discount.go"
func ApplyVoucher(o *Order, off int64) error {
	if o.Paid {
		return ErrPaid
	}
	if o.Discount+off > o.Price*30/100 {
		return ErrTooMuch
	}
	o.Discount += off
	return nil
}

func StaffDiscount(o *Order, off int64) {
	o.Discount += off
}
```

Một đơn đã trả đủ 200.000 đ bị giảm thêm 60.000 đ. Sổ cuối ngày lệch, không ai biết vì sao.

:::predict
q: Người viết `StaffDiscount` không hề cố phá luật. Điều gì trong thiết kế khiến lỗi gần như chắc sẽ xảy ra?
- Go không cho hai hàm dùng chung một biến lỗi
* `Order` là dữ liệu mở, nên luật nằm ngoài và mỗi hàm mới phải tự nhớ
- Hàm trả `error` thì trình biên dịch bỏ qua lỗi
- `int64` không chia phần trăm chính xác được
why: Không gì dẫn người viết hàm mới tới luật. Field `Discount` ai cũng gán được, nên luật chỉ được giữ khi mọi người cùng nhớ.
:::

Cùng kiểu lỗi đó, nhìn trên trạng thái booking:

:::sim booking-state-machine
Bật "Không đóng gói: code nào cũng gán được status", bấm "Chủ sân hủy" rồi "status = CONFIRMED". Đọc dòng "Dữ liệu mâu thuẫn".
:::

# hieu

## Hai cách tổ chức luật

**Transaction Script**: mỗi request là một thủ tục. Đọc dữ liệu, kiểm tra, ghi. Đọc từ trên xuống là hiểu hết. Đây là lựa chọn tốt cho phần CRUD mỏng.

**Domain Model**: object giữ dữ liệu **và** luật. Field bị giấu, chỉ đổi qua method. Một điều luôn phải đúng, như "tổng giảm không quá 30%", gọi là **invariant**. Method nào đổi tiền giảm cũng đi qua một hàm riêng giữ invariant đó.

Trong Go, ranh giới là **package**: field viết thường chặn được package khác, không chặn code cùng package. Vì vậy giữ package của `Booking` nhỏ.

Nên đổi từ script sang model khi có đủ ba dấu hiệu:

- Nhiều thao tác cùng đổi một trạng thái.
- Nhiều luật ràng vào trạng thái đó.
- Các luật hay đổi.

Chỉ một điều kiện bị lặp thì một hàm kiểm tra chung là đủ.

Cái bẫy ở giữa là **anemic domain model** (model thiếu máu): có class `Booking` nhưng chỉ toàn getter và setter, luật vẫn ở service. Bạn trả giá của model mà vẫn giữ các bản luật chép.

:::scene object-blocks {"mode":"domain"}
Giảm giá từ màn admin, rồi bật "Luật nằm trong Booking": nhìn đơn đã trả tiền.
:::

## Ai lưu object: Active Record hay Data Mapper

**Active Record**: object trùng với một dòng bảng và tự có `Save()`. Gọn khi object và bảng giống nhau. **Data Mapper**: `Booking` không biết database. Một mapper đọc dòng, đổi thành object, và ngược lại.

Khi cột `status` đổi từ chữ `"PENDING"` sang mã số 1, 2, 3, Data Mapper chỉ sửa mapper. Mapper phải báo lỗi khi gặp mã lạ, không được đoán. Cái giá: mỗi field mới sửa hai nơi. Đừng tách chỉ để "test được", vì method không gọi `Save` thì vốn đã test được.

## Use case, và ba thứ cùng tên "service"

**Use case** (ca sử dụng) là một việc người dùng muốn làm, ví dụ "hủy đơn". Nó giữ **thứ tự các bước**: nạp, gọi domain, lưu. Lớp gom các use case gọi là **service layer**. Handler web và trang admin cùng gọi nó, nên luật không bị chép theo kênh.

Chữ "service" chỉ ba loại việc khác nhau:

| Loại | Biết gì | Ví dụ |
|---|---|---|
| Application service | Thứ tự các bước | `CancelBooking` |
| Domain service | Luật cần dữ liệu từ nhiều nơi | Tính phụ thu ngày lễ từ đơn và bảng giá |
| Infrastructure service | Kỹ thuật, không quyết nghiệp vụ | Gọi API lịch nghỉ lễ |

Câu hỏi để đặt chỗ: **luật này cần dữ liệu nào?** Chỉ cần dữ liệu của đơn thì nằm trong `Booking`. Cần thêm bảng ngoài thì là domain service, có khi chỉ là một hàm. Dòng code nói "thế nào là đơn hợp lệ" thuộc domain. Dòng nói "làm gì trước, gì sau" thuộc use case.

## Version trong object

Hai nhân viên cùng mở đơn. Một người đổi giờ, người kia giảm giá dựa trên giờ cũ. Invariant trong bộ nhớ không thấy chuyện này. Object được nạp và lưu nguyên khối, thường gọi là **aggregate**, mang theo số `version`. Khi lưu, repository chỉ ghi nếu version trong database còn bằng số đã nạp, rồi tăng lên. Không khớp thì trả lỗi xung đột.

Nếu người dùng quyết định trên màn hình cũ, số version phải là số **họ đã thấy**. Bài Layered sẽ làm việc đó cùng transaction.

## Humble Object: cho phần khó test làm ít việc

Trang chi tiết đơn vừa lấy dữ liệu, vừa định dạng giờ và tiền, vừa gắn vào màn hình. Muốn test chữ "Miễn phí" phải dựng cả giao diện. **Humble Object** tách quyết định ra một hàm thuần, chỉ để lại phần vỏ "khiêm tốn": lấy, gọi, gắn.

Phép thử: dòng này có cần mạng, database, màn hình hay chờ đợi không? Không cần thì chuyển ra hàm thuần. Hàm đó không tự suy lại luật nghiệp vụ: "được hủy không" do use case quyết và đưa vào.

:::key
Luật chỉ cần dữ liệu của một object thì object đó giữ. Use case giữ thứ tự. Vỏ ngoài không quyết gì.
:::

# lam-theo

## Một Booking tự giữ luật

:::walk go booking.go
type Booking struct {
	price    int64
	discount int64
	paid     bool
}

// Đường ghi duy nhất vào discount.
func (b *Booking) addDiscount(off int64) error {
	if b.paid {
		return ErrPaid
	}
	if off <= 0 || b.discount+off > b.price*30/100 {
		return ErrBadDiscount
	}
	b.discount += off
	return nil
}

func (b *Booking) ApplyVoucher(v Voucher) error {
	return b.addDiscount(v.Off)
}

func (b *Booking) StaffDiscount(off int64) error {
	return b.addDiscount(off)
}
---
1-5 | Field viết thường. Package khác không gán được `discount`.
8-17 | Invariant nằm một chỗ: chưa trả tiền, số giảm dương, tổng không quá 30%.
19-21 | Thao tác công khai nói bằng ngôn ngữ nghiệp vụ, không phải `SetDiscount`.
23-25 | Thao tác mới dài một dòng và **không thể** quên luật.
:::

Use case quanh nó chỉ còn ba việc: nạp đơn, gọi method, lưu. Test luật không cần database.

:::parsons go
prompt: Xếp các bước của use case giảm giá cho khách quen.
nhận mã đơn, số tiền giảm và version khách hàng đã thấy
nạp Booking qua repository
nếu version khác thì trả lỗi xung đột
gọi booking.StaffDiscount
nếu domain từ chối thì trả lỗi đó, không lưu
lưu với điều kiện version cũ
trả kết quả cho handler đổi thành status code
:::

:::monsport packages/shared/src/booking-time.ts
MONSPORT tách quyết định "khách được hủy không" thành một hàm thuần. Nó nhận trạng thái, giờ chơi và **thời điểm hiện tại** qua tham số:

```ts
export function userCancelDecision(booking: { status: BookingStatus; startAt: Date }, now: Date): 'ALLOW' | 'CALL_OWNER' | 'NONE' {
  const untilStart = booking.startAt.getTime() - now.getTime();
  if (untilStart <= 0) return 'NONE';
  if (booking.status === 'PENDING') return 'ALLOW';
  if (booking.status !== 'CONFIRMED') return 'NONE';
  return untilStart >= USER_CANCEL_WINDOW_MS ? 'ALLOW' : 'CALL_OWNER';
}
```

Test nó không cần database hay đồng hồ thật. Trong `bookings.service.ts`, `cancelOwn` đặt cùng điều kiện vào câu ghi để an toàn khi chạy đồng thời, và khi không hủy được thì gọi hàm này để chọn thông báo. Cách tổ chức ở đây là thủ tục theo từng thao tác, gần với Transaction Script, cộng các hàm luật thuần.
:::

:::pitfall Setter mở lại cửa
Thêm `SetDiscount(n)` "cho mapper dùng" là mọi nơi lại gán được. Cho mapper dựng object qua một hàm khôi phục riêng, có kiểm tra.
:::

:::pitfall Use case chứa luật
`if b.Price()*30/100 < off` trong `CancelBooking` hay handler nghĩa là domain đang thiếu máu. Đặt hai handler cạnh nhau và đánh dấu từng dòng: vận chuyển, luật, hay thứ tự.
:::

## Khi nào không cần

- CRUD tiện ích sân, một bảng, một luật: Transaction Script.
- Một kênh, ít luật: chưa cần service layer riêng.
- Object và bảng giống nhau, luật ít: Active Record đủ dùng.

Không mặc định thêm DDD. Đổi khi luật bắt đầu bị chép, và chỉ đổi phần đó.

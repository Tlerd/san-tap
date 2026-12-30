# doan

## Đơn đã hết hạn vẫn được xác nhận

Khách A gửi yêu cầu đặt sân lúc 8:00. Chủ sân không trả lời, nên đơn chuyển sang `EXPIRED` và khung giờ được trả lại. Khách B đặt đúng khung đó và được xác nhận. Buổi chiều, chủ sân mở tab cũ, bấm "Xác nhận" đơn của A. Hệ thống đồng ý. Tối đó hai đội cùng ra sân.

```go title="confirm.go"
func (b *Booking) Confirm() error {
	if b.Status == "CANCELLED" || b.Status == "REJECTED" {
		return ErrForbidden
	}
	b.Status = "CONFIRMED"
	return nil
}
```

Đoạn code này đúng vào ngày nó được viết. Trạng thái `EXPIRED` được thêm sau, bởi một người khác, trong một file khác.

:::predict
q: Người thêm `EXPIRED` không mở file `confirm.go`. Code vẫn build và test cũ vẫn xanh. Vì sao đơn hết hạn lọt qua?
- Go tự coi trạng thái lạ là `CONFIRMED` khi so sánh chuỗi
- Hàm thiếu khóa nên hai request ghi đè trạng thái của nhau
* Hàm liệt kê thứ bị **cấm**, nên trạng thái mới mặc nhiên được phép
- Test cũ chạy trên database khác với database thật
why: Đây là **deny-list**: cái gì không nằm trong danh sách cấm thì được đi qua. Trạng thái mới không có trong danh sách, và không ai bị buộc phải nghĩ tới nó.
:::

:::sim booking-state-machine
Đưa đơn tới EXPIRED rồi bấm "Chủ sân xác nhận". Bật công tắc "Không đóng gói", thử "status = CONFIRMED" sau khi hết hạn.
:::

# hieu

## Hai câu hỏi khác nhau

Code đặt sân hay rẽ nhánh theo một "loại". Trước khi chọn pattern, hỏi xem bạn đang trả lời câu nào:

- **Tính thế nào?** Cùng câu hỏi "giá bao nhiêu", nhiều công thức. Đây là chỗ của **Strategy**.
- **Được làm gì?** Cùng một đơn, việc được phép đổi theo trạng thái đang có. Đây là chỗ của **State**.

## Khi if/else là đủ

Hãy che hết con số trong mỗi nhánh. Nếu các nhánh còn lại giống hệt nhau, chúng không phải các thuật toán khác nhau. Chúng là **dữ liệu**: một công thức và một bảng số.

```go title="deposit.go"
var depositPercent = map[string]int64{"football": 30, "badminton": 20, "tennis": 50}
```

Vài nhánh ngắn, hiếm khi đổi, nằm ở một chỗ: cứ để `if` hoặc `switch`. Một `switch` có `default` trả lỗi đã tốt hơn nhiều so với `else` nuốt mọi thứ lạ.

## Strategy: mỗi cách tính một hàm

Khi các nhánh khác nhau về **cách làm**, và danh sách còn dài ra, bạn tách ba phần:

1. **Hợp đồng**: một kiểu hàm. Đầu vào là lượt đặt, đầu ra là tiền.
2. **Các cài đặt**: mỗi công thức một hàm, không hàm nào biết hàm khác.
3. **Chỗ chọn**: một map từ mã giá tới hàm.

```go title="pricing.go"
type PriceRule func(s Slot) int64

var rules = map[string]PriceRule{
	"thuong":     flatPrice,
	"cao-diem":   peakPrice,
	"thanh-vien": memberPrice,
}
```

Việc chọn không biến mất. Nó được **gom về một chỗ**. Thêm giá giải đấu là thêm một hàm và một dòng trong map. Công thức cũ và test của chúng không bị đụng tới.

Trong Go, map trả **giá trị zero** khi thiếu khóa. Với map hàm, đó là `nil`, và gọi nó sẽ panic. Luôn viết `rule, ok := rules[code]` và trả lỗi rõ. Đừng lặng lẽ tính theo một giá mặc định.

Công thức cần cấu hình riêng hoặc trạng thái thì dùng interface và struct. Ý tưởng vẫn thế.

| Được | Phải chịu |
|---|---|
| Thêm công thức không sửa công thức cũ | Nhiều mảnh hơn |
| Test từng công thức riêng | Đứng ở chỗ gọi không thấy công thức nào đang chạy |
| Chọn lúc chạy, theo từng đơn | Công thức mới cần thêm dữ liệu thì hợp đồng phải nới |

## State: nhìn luật như một bảng ô

Luật trạng thái là một **lưới**: mỗi hàng là trạng thái, mỗi cột là hành động. Code `if` thường cắt theo cột: `Confirm`, `Cancel`, `Expire`, mỗi hàm tự nhớ danh sách trạng thái. Thêm một trạng thái là phải nhớ sửa **mọi** hàm. Quên một hàm thì compiler không kêu.

Cách sửa: viết thẳng cái lưới ra, và chỉ liệt kê ô **được phép**.

| Đang là | confirm | reject | expire | cancel (khách) | cancel (chủ) |
|---|---|---|---|---|---|
| PENDING | CONFIRMED | REJECTED | EXPIRED | CANCELLED | |
| CONFIRMED | | | | CANCELLED | CANCELLED |
| REJECTED, EXPIRED, CANCELLED | | | | | |

Ô trống nghĩa là cấm. Đây là **allow-list**, hay "từ chối theo mặc định". Thêm `NO_SHOW` mà quên khai báo hàng của nó thì mọi hành động trên nó bị từ chối. Lỗi lộ ra ngay, thay vì âm thầm cho qua.

Trong Go, cái lưới là `map[Status]map[Action]Status`. Đọc từ map trong chưa tồn tại cũng an toàn: kết quả là `ok == false`.

Bản theo sách của State pattern là mỗi trạng thái một struct, cài đặt mọi hành động. Nó đáng khi mỗi bước chuyển có **hành vi** riêng, ví dụ tính tiền hoàn. Nếu chỉ cần biết trạng thái kế tiếp, bảng ngắn hơn nhiều.

:::scene object-blocks {"mode":"state"}
Thử confirm, cancel, expire ở cả PENDING và CONFIRMED: nhìn ô nào bị cấm.
:::

## Guard: điều kiện không phải trạng thái

"Khách tự hủy đơn đã xác nhận khi còn từ 6 giờ" không phải một trạng thái mới. Nó là **guard**: một điều kiện gắn với một ô. Bảng trả lời "đi đâu", guard trả lời "lúc này có được đi không". Đừng tạo trạng thái `CONFIRMED_LOCKED` chỉ vì đồng hồ chạy.

## Bảng trong bộ nhớ chưa đủ

Hai request cùng đọc `PENDING`, một bên xác nhận, một bên hết hạn. Cả hai đều hỏi bảng và đều được. Bảng chỉ biết giá trị bạn đưa cho nó. Khi ghi, hãy đặt điều kiện vào câu lệnh:

```sql title="Ghi có điều kiện"
UPDATE booking SET status = 'CONFIRMED'
WHERE id = 7 AND status = 'PENDING';
```

Số dòng bị sửa bằng 0 nghĩa là ai đó đã đi trước. Đó chính là bài học transaction.

:::key
Strategy chọn **cách tính**. State chọn **việc được phép**. Với trạng thái, chỉ liệt kê điều được phép và cấm mọi thứ còn lại.
:::

# lam-theo

## Bảng chuyển trạng thái tối giản

:::walk go transition.go
type Status string
type Action string

var next = map[Status]map[Action]Status{
	"PENDING": {
		"confirm": "CONFIRMED",
		"reject":  "REJECTED",
		"cancel":  "CANCELLED",
	},
	"CONFIRMED": {
		"cancel": "CANCELLED",
	},
}

func Transition(from Status, a Action) (Status, error) {
	to, ok := next[from][a]
	if !ok {
		return from, ErrForbidden
	}
	return to, nil
}
---
1-2 | Kiểu riêng giúp bạn khó truyền nhầm một chuỗi bất kỳ.
4-13 | Cả máy trạng thái nằm trong một màn hình. Trạng thái cuối không có hàng nào.
16 | Đọc hai tầng. Hàng không tồn tại cho ra map `nil`, đọc từ đó vẫn an toàn.
17-19 | Không có ô thì từ chối, và trả lại trạng thái **cũ**.
20 | Hàm không tự ghi gì. Bên gọi ghi xuống database, kèm điều kiện trạng thái cũ.
:::

Bảng chỉ bảo vệ được nếu không ai đi vòng. Trong Go, để field `status` viết thường và chỉ đổi qua method. Code cùng package vẫn gán thẳng được, nên giữ package đó nhỏ.

:::parsons go
prompt: Xếp các bước đổi trạng thái một booking đã lưu trong database.
mở transaction và đọc booking kèm khóa dòng
tra bảng chuyển với trạng thái hiện tại và hành động
không có ô thì rollback và trả ErrForbidden
kiểm tra guard của ô đó, ví dụ còn đủ 6 giờ
UPDATE status mới với điều kiện status cũ
nếu 0 dòng bị sửa thì báo xung đột
tx.Commit()
:::

## Test hết mọi ô

Compiler không biết ô nào đúng. Lưới 5 trạng thái và 5 hành động chỉ có 25 ô, nên hãy test cả 25. Ô được phép kiểm tra trạng thái mới. Ô cấm kiểm tra lỗi **và** trạng thái không đổi.

:::monsport apps/api/src/modules/bookings/owner-bookings.service.ts
MONSPORT không có bảng chuyển. Mỗi method viết luật thành điều kiện của câu ghi. Hàm `decide` chỉ xác nhận hoặc từ chối đơn còn chờ:

```ts
const result = await tx.booking.updateMany({
  where: { id: bookingId, status: 'PENDING', confirmDeadline: { gte: now } },
  data: decision === 'CONFIRMED' ? { status: 'CONFIRMED', confirmedAt: now } : { status: 'REJECTED' },
});
```

Đây là allow-list ở tầng database: chỉ `PENDING` còn hạn mới bị sửa. `result.count` bằng 0 thì trả lỗi 409. Cách này an toàn khi chạy đồng thời. Cái giá là luật nằm rải ở `decide`, `cancelOwn`, `cancelAsOwner` và `expireBookings`. Luật 6 giờ có tên riêng, `userCancelDecision`, trong `packages/shared`.
:::

:::pitfall Else nuốt mọi thứ lạ
`if code == "thuong" { ... } else { giá cao điểm }`: mã mới, hay mã gõ sai, đều bị tính giá cao điểm mà không ai biết. Mã lạ phải ra lỗi.
:::

:::pitfall Sửa status trực tiếp ở một script
Một script "dọn đơn cũ" gán `status = 'CANCELLED'` cho mọi đơn sẽ đi vòng mọi luật. Mọi đường ghi phải đi qua cùng điều kiện, hoặc database phải có ràng buộc.
:::

## Khi nào không dùng

- Hai, ba trạng thái với luật đứng yên: `if` dễ đọc hơn bảng.
- Các nhánh chỉ khác con số: dùng map dữ liệu, không cần hàm.
- Một chỗ rẽ nhánh duy nhất và lịch sử git cho thấy không ai đổi nó.

Đừng gọi mọi `switch` là "thiếu pattern". Pattern đáng giá khi nó làm một thay đổi **có thật** bớt đụng code đang đúng.

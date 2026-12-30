# doan

## Test xanh, khách trả bằng ví bị thu thừa

App đặt sân thu thêm phí giữ chỗ 10.000 đ. Chủ sân ra luật mới: đơn từ 400.000 đ được miễn phí này (số ví dụ). Bạn nhờ AI sửa. Nó sửa nhánh tiền mặt và nhánh chuyển khoản, thêm test cho hai nhánh, mọi test xanh. Một tuần sau, 23 khách trả bằng ví báo bị thu thừa.

```go title="checkout.go"
switch method {
case "tien-mat":
	fee := int64(10_000)
	if subtotal >= 400_000 {
		fee = 0
	}
	return save(subtotal+fee, "CHO_THU")
case "chuyen-khoan":
	fee := int64(10_000)
	if subtotal >= 400_000 {
		fee = 0
	}
	return save(subtotal+fee, "CHO_XAC_NHAN")
case "vi":
	fee := int64(10_000)
	return save(subtotal+fee, "DA_TRA")
}
```

Mỗi dòng ở đây đều chạy đúng ý người viết nó. Không có lỗi cú pháp, không có lỗi kiểu.

:::predict
q: Vì sao lỗi này dễ xảy ra ngay từ cấu trúc, trước cả khi ai gõ sai?
- `switch` trong Go chạy chậm nên người sửa bỏ qua bớt nhánh
* Một luật không liên quan tới cách trả tiền bị chép vào từng nhánh trả tiền
- Kiểu `int64` không cho dùng chung một biến giữa các nhánh
- Test viết sau code nên trình biên dịch không kiểm tra được
why: Phí giữ chỗ phụ thuộc vào **số tiền**, không phụ thuộc cách trả. Khi nó nằm trong ba nhánh, một lần đổi luật thành ba lần sửa, và quên một lần thì không có gì báo.
:::

Trước khi học cách đọc code, hãy xem một thay đổi có thể lan qua bao nhiêu file.

:::sim dependency-ripple
Chọn "Đổi chữ ký hàm" rồi bấm repo.go, ghi số file phải đụng. Sau đó chọn "Sửa bên trong", bấm pricing.go và so hai con số.
:::

# hieu

## Vì sao yêu cầu sau luôn khó hơn yêu cầu trước

App chạy được ngay đêm đầu. Rồi tới phương thức trả mới, công thức phí mới, tin nhắn qua kênh mới. Mỗi việc đắt hơn việc trước, và bạn bắt đầu ngại mở file đó. Không dòng nào sai. Cái đau nằm ở chỗ những việc **đổi vì lý do khác nhau** bị buộc vào nhau.

Một **lý do đổi** là một người hay một sự kiện ngoài đời bắt bạn sửa code. Ở hàm thu tiền trên có ba: cách nhận tiền, luật phí giữ chỗ, và cách báo cho khách. **Áp lực thay đổi** (change pressure) là lý do đổi đang thật sự xảy ra, lặp lại, có bằng chứng.

## Code smell: chỗ cần nhìn lại, chưa phải bản án

**Code smell** là một dấu hiệu bề mặt gợi ý có thể có vấn đề sâu hơn. Fowler nhấn mạnh: smell chưa chắc là lỗi. Sáu mùi hay gặp trong app đặt sân:

| Smell | Nhìn thấy gì | Làm việc gì đắt lên |
|---|---|---|
| Long function (hàm dài) | Một hàm đọc dữ liệu, tính, lưu, gửi tin | Sửa một việc phải đọc cả bốn |
| Duplicated code (luật bị chép) | Cùng một luật ở ba chỗ | Đổi luật, quên một chỗ |
| Conditional complexity | `if` lồng `switch` nhiều tầng | Thêm một trường hợp, không biết hết đường đi |
| Primitive obsession | Giờ, tiền, số điện thoại toàn là `int` và `string` trần | Truyền nhầm thứ tự, kiểm tra lặp khắp nơi |
| Shotgun surgery | Một yêu cầu phải sửa nhiều file rải rác | Dễ sót file |
| Feature envy | Hàm đọc field của struct khác nhiều hơn của mình | Đổi struct kia phải sửa hàm ở xa |

Hai mùi cuối nói về quan hệ **giữa** các file. Bài sau đi sâu vào chúng cùng coupling. Bài này tập trung vào việc đọc một hàm.

**Primitive obsession** đáng nói kỹ. `Price(1080, 1140, 80000, 120000)` biên dịch được cả khi bạn đảo hai giá. Một kiểu `Slot` chỉ tạo được qua hàm kiểm tra thì mọi nơi nhận `Slot` khỏi kiểm tra lại.

## Đo bằng lý do, không đo bằng số dòng

Hàm 300 dòng in một mẫu hóa đơn, ba năm không ai sửa, không gây áp lực gì. Hàm 40 dòng bị sửa mỗi tuần vì ba lý do thì có. Vì vậy đừng đặt luật "hàm quá 50 dòng phải tách".

Bằng chứng nằm sẵn trong git. Lệnh này đếm file nào bị sửa nhiều nhất trong sáu tháng:

```bash
git log --since="6 months ago" --name-only --pretty=format: | grep . | sort | uniq -c | sort -rn | head
```

Lệnh này xem lịch sử của riêng một file:

```bash
git log --oneline --since="6 months ago" -- checkout.go
```

Sau đó ghép với **danh sách yêu cầu thật** đã tới và đang chờ. Kẻ bảng ba cột: yêu cầu, lý do đổi, những chỗ phải sửa. Yêu cầu "sau này biết đâu cần" không được vào bảng. Đó là đoán, và đoán sai thì tách sai chỗ.

| Yêu cầu | Lý do đổi | Hôm nay phải sửa |
|---|---|---|
| Thêm trả bằng ví | Cách nhận tiền | Thêm một nhánh |
| Miễn phí giữ chỗ từ 400.000 đ | Luật phí | Cả ba nhánh |
| Báo khách qua Zalo | Cách báo tin | Cả ba nhánh |

Dòng một sửa đúng chỗ. Dòng hai và ba cho thấy hai lý do đổi đang bị nhốt trong chỗ của lý do khác.

## Gọi tên áp lực trước, pattern sau

Pattern là lời giải đã được đặt tên cho một áp lực hay gặp. Mỗi pattern có **điều kiện áp dụng** và **cái giá**, ít nhất là thêm một lớp phải đọc. Câu hỏi đúng không phải "pattern nào hợp ở đây", mà là hai câu:

1. Phần nào sẽ đổi, theo bằng chứng nào?
2. Phần nào đang phụ thuộc vào phần đó?

Với hàm thu tiền, câu trả lời là "luật phí đổi, và ba nhánh trả tiền đang chứa nó". Lời giải là **một hàm**, không cần interface hay class nào. Giữ nguyên một `switch` vẫn đủ dùng cũng là một quyết định thiết kế thật.

:::scene object-blocks {"mode":"smell"}
Đổi yêu cầu đang chờ rồi bật tách theo lý do đổi: so số chỗ phải sửa.
:::

## Sửa mà không đổi hành vi

**Refactor** là đổi cấu trúc mà hành vi giữ nguyên. Đi theo bước nhỏ:

1. Viết test ghi lại hành vi **hiện tại**, đủ mọi nhánh, kể cả chỗ bạn thấy kỳ.
2. Commit.
3. Làm **một** phép đổi, ví dụ **Extract Function**: chuyển một đoạn thành hàm có tên.
4. Chạy test, không sửa test. Xanh thì commit.
5. Lặp lại. Khi cấu trúc đã gọn, mới làm yêu cầu mới, ở commit riêng.

Vì sao tách hai loại commit? Khi test đỏ sau một diff vừa đổi cấu trúc vừa đổi luật, bạn không biết lỗi ở đâu. Nếu test phải sửa trong bước refactor, hành vi đã đổi.

Lỗi ví trong sự cố cũng lộ ra ở đây. Khi gom phí về một hàm, bạn buộc phải hỏi: ví có được miễn không? Ba bản chép không bao giờ bắt bạn hỏi câu đó.

:::key
Smell chỉ cho bạn **chỗ nhìn**. Lịch sử yêu cầu quyết định **có sửa không**. Gọi tên áp lực thay đổi trước khi gọi tên pattern.
:::

# lam-theo

## Kéo luật phí về một chỗ

:::walk go checkout.go
const holdFee, freeFrom int64 = 10_000, 400_000

// Đổi khi luật phí giữ chỗ đổi.
func HoldFee(subtotal int64) int64 {
	if subtotal >= freeFrom {
		return 0
	}
	return holdFee
}

func Checkout(method string, subtotal int64) (Receipt, error) {
	total := subtotal + HoldFee(subtotal)
	switch method {
	case "tien-mat":
		return Receipt{total, "CHO_THU"}, nil
	case "chuyen-khoan":
		return Receipt{total, "CHO_XAC_NHAN"}, nil
	case "vi":
		return Receipt{total, "DA_TRA"}, nil
	}
	return Receipt{}, fmt.Errorf("không biết cách trả %q", method)
}
---
1 | Hai con số có tên. Người đọc biết 400_000 là gì mà không cần đoán.
3-9 | Extract Function. Luật phí chỉ còn một chỗ, và test được mà không cần cách trả tiền nào.
12 | Phí được tính **trước** khi rẽ nhánh, nên nhánh nào cũng thấy đúng tổng tiền.
13-20 | `switch` giờ chỉ còn lý do đổi của nó: cách nhận tiền. Thêm phương thức thì sửa ở đây là đúng.
21 | Phương thức lạ ra lỗi, không rơi âm thầm vào một nhánh mặc định.
:::

Số file không đổi, số hàm tăng một. Cái được: yêu cầu về phí không còn mở nhánh trả tiền nào.

:::parsons go
prompt: Một yêu cầu đổi luật phí vừa tới, mà luật đang bị chép ba chỗ. Xếp các bước cho an toàn.
tìm mọi chỗ đang chép luật phí
viết test ghi đầu ra hiện tại của từng nhánh
tách hàm HoldFee, giữ nguyên hành vi
chạy test cũ mà không sửa dòng nào trong test
commit phần refactor
đổi luật trong HoldFee và thêm test cho luật mới
:::

:::monsport packages/shared/src/booking-time.ts
MONSPORT đặt tên cho từng luật về giờ, thay vì để phép tính trần trong nơi nhận request:

```ts
export function isOnGrid(at: Date): boolean {
  return at.getTime() % SLOT === 0;
}

export function isLongEnough(startAt: Date, endAt: Date): boolean {
  return endAt.getTime() - startAt.getTime() >= HOUR;
}
```

`bookings.service.ts` và `owner-bookings.service.ts` cùng gọi hai hàm này, cho đơn đặt trong app và đơn chủ sân ghi qua điện thoại. Bước 30 phút hay độ dài tối thiểu 1 giờ được định nghĩa ở **một** chỗ. Tên hàm cũng là tài liệu: dòng `if (!isLongEnough(...))` đọc ra được luật.
:::

:::pitfall Tách theo đoán
Tạo mỗi phương thức trả tiền một file "cho dễ mở rộng" trong khi phí vẫn chép trong từng file. Bây giờ luật trùng nằm ở ba file thay vì ba nhánh. Tách theo lý do đổi, không tách theo số lượng.
:::

:::pitfall Vừa refactor vừa đổi luật
Một diff 200 dòng "dọn code và thêm miễn phí" làm test đỏ. Bạn không biết đỏ vì dọn sai hay vì luật mới. AI agent rất hay gộp hai việc này. Hãy yêu cầu hai commit.
:::

## Khi nào để yên

- Code ổn định, không có yêu cầu nào chạm tới trong lịch sử.
- Mới có **một** yêu cầu. Sửa trực tiếp, và chờ xem yêu cầu thứ hai.
- Hai đoạn giống nhau nhưng đổi vì hai lý do khác nhau. Đó là trùng hợp, gộp lại là tạo coupling mới.
- Script chạy một lần.

Đừng sửa mọi smell bạn thấy. Mỗi lần tách thêm một chỗ phải mở khi đọc. Chỉ trả giá đó khi có thay đổi thật được rẻ đi.

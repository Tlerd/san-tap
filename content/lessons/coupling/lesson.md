# doan

## Build xanh, báo cáo thiếu ba số 0

Thứ hai, chủ sân gọi: "Doanh thu tuần này chỉ còn vài nghìn đồng?". Thứ sáu trước, app đặt sân được sửa một chỗ rất nhỏ. Màn hình chọn giờ cần hiện giá gọn, nên có người cho `PriceFor` trả về **nghìn đồng** thay vì đồng.

```go title="pricing.go"
// Trước: trả về đồng. Sau: trả về nghìn đồng.
func PriceFor(s Slot) int64 {
	return s.HourPrice * int64(s.Hours) / 1000
}
```

Chữ ký không đổi: vẫn nhận `Slot`, vẫn trả `int64`. Build xanh. Người sửa tìm mọi chỗ gọi `PriceFor` và chỉ thấy `QuoteHandler`, đúng màn hình cần sửa. Nhưng báo cáo doanh thu đọc con số mà `QuoteHandler` trả ra. Một ngày 20 lượt, mỗi lượt 200.000 đ (số ví dụ), giờ hiện thành 4.000 thay vì 4.000.000.

:::predict
q: Báo cáo doanh thu không hề gọi `PriceFor`. Vì sao nó vẫn sai?
- Trình biên dịch Go build thiếu file báo cáo nên chạy bản cũ
* Nó dùng kết quả của một hàm có dùng PriceFor, nên giá trị mới chảy tới nó
- Kiểu `int64` bị tràn số khi cộng nhiều lượt đặt trong một tuần
- Database làm tròn số tiền khi lưu dòng đặt sân
why: Phụ thuộc đi theo **chuỗi**. Báo cáo dùng báo giá, báo giá dùng `PriceFor`. Trình biên dịch chỉ kiểm tra kiểu, không kiểm tra con số đó là đồng hay nghìn đồng.
:::

Trước khi đọc tiếp, hãy tự tay đổi vài file và xem thay đổi lan tới đâu.

:::sim dependency-ripple
Chọn "Thay bản cài đặt" rồi bấm repo.go, ghi số file. Bật interface và so lại. Sau đó chọn "Đổi chữ ký hàm" và thử lại: interface có còn giúp không?
:::

# hieu

## Mũi tên đi một chiều, thay đổi đi chiều ngược lại

Nếu file A gọi hoặc nêu tên thứ gì trong file B, ta nói A **phụ thuộc** vào B. Vẽ một mũi tên từ A tới B. Sửa B có thể buộc A sửa theo. Sửa A thì B không bị gì.

Vậy câu hỏi "sửa file này thì hỏng đâu?" có cách trả lời máy móc:

1. Đánh dấu file bạn sắp sửa.
2. Lần **ngược** mũi tên: ai đang dùng nó?
3. Với từng file tìm được, hỏi tiếp: ai đang dùng file đó?

Lỗi hay gặp là nhìn xuôi: mở file sắp sửa và đọc phần `import` của nó. Danh sách đó là thứ nó dùng, không phải thứ sẽ hỏng. Trong Go, dùng "Find all references" của editor.

## Hai danh sách, không phải một

Không phải ai đứng trong chuỗi cũng phải sửa code. Điều quyết định là bên gọi **dựa vào cái gì**:

| Bên gọi dựa vào | Đổi thì sao | Ai phát hiện |
|---|---|---|
| Tên hàm, tham số, kiểu trả về | Phải sửa code | Trình biên dịch |
| Hình dạng dữ liệu, ví dụ chuỗi `200.000đ` | Phải sửa code đọc nó | Test, hoặc khách hàng |
| Ý nghĩa: đơn vị, thứ tự, có tính thuế chưa | Kết quả đổi dù code không đổi | Test, hoặc khách hàng |

Vì vậy hãy lập hai danh sách trước khi sửa. **Phải sửa** gồm những file không còn biên dịch hoặc đọc sai dữ liệu. **Phải chạy lại** gồm mọi file phụ thuộc, trực tiếp hay gián tiếp. Danh sách sửa dừng ở file nào giữ nguyên được chữ ký và đầu ra của chính nó. Danh sách chạy lại thì không dừng ở đó.

Sự cố ở trên đúng là dạng này. `QuoteHandler` không cần sửa để biên dịch, nhưng đầu ra của nó đã đổi. Sửa bên trong một hàm mà kết quả y hệt thì không cần lần. Đổi kết quả thì phải lần, dù chữ ký giữ nguyên.

:::scene object-blocks {"mode":"coupling"}
Chọn ba kiểu sửa: nhìn danh sách phải sửa khác danh sách phải chạy lại.
:::

## Coupling: một thay đổi kéo theo bao nhiêu chỗ

**Coupling** (độ dính nhau) là việc một chỗ phải biết nhiều tới đâu về chỗ khác. Biết càng nhiều, càng dễ bị kéo theo.

- Dính chặt: code đặt sân đọc field `CodeResult` của riêng nhà cung cấp SMS.
- Dính lỏng: code đặt sân chỉ biết "gửi tin này cho số này, có thể lỗi".

Dính lỏng không phải là không dính. Nếu lời hứa đổi, ví dụ tin nhắn cần thêm file đính kèm, cả hai phía vẫn phải sửa. Sim đã cho thấy điều đó: interface che được việc **thay bản cài đặt**, không che được việc **đổi hợp đồng**. Với `repo.go`, đổi chữ ký khi có interface còn đụng nhiều file hơn.

Bạn không nhìn thấy coupling khi code đứng yên. Nó chỉ lộ ra khi bạn đặt một thay đổi cụ thể lên: "đổi nhà cung cấp SMS", "thêm giá thành viên". Đó là **áp lực thay đổi** (change pressure): những hướng code thật sự sẽ bị đổi. Xem lịch sử git để biết chỗ nào đổi nhiều.

## Cohesion: cùng lý do đổi thì ở cùng nhà

**Cohesion** (độ gắn kết) hỏi ngược lại: những thứ đổi cùng nhau có nằm cùng chỗ không? Hãy hỏi từng dòng: "khi nào mình sửa dòng này?".

Một hàm vừa soạn câu nhắc lịch, vừa gói JSON của nhà cung cấp có hai câu trả lời: "khi marketing đổi câu chữ" và "khi đổi nhà cung cấp". Cùng chủ đề "nhắc lịch" nhưng khác lý do đổi, nên cohesion thấp.

Parnas viết từ năm 1972: hãy giấu mỗi quyết định dễ đổi vào một module. Bên ngoài không biết quyết định đó, nên đổi nó không lan ra.

## Code smell: mùi báo trước

**Code smell** là dấu hiệu cho thấy thiết kế có thể đang sai, chưa chắc là lỗi. Ba mùi liên quan tới bài này:

- **Shotgun surgery**: một thay đổi nhỏ phải sửa rải rác nhiều file.
- **Divergent change**: một file cứ bị sửa vì những lý do chẳng liên quan.
- **Feature envy**: hàm này đọc dữ liệu của struct kia nhiều hơn của chính mình.

## Hướng phụ thuộc và seam

Mũi tên nên chỉ từ thứ **hay đổi** sang thứ **ít đổi**. Luật tính tiền ổn định hơn câu chữ trên màn hình. Nên màn hình dùng luật tính tiền, luật tính tiền không đọc chuỗi của màn hình.

**Seam** (đường may) là chỗ bạn thay được hành vi mà không sửa code ở đó. Trong Go có hai seam rẻ: truyền một hàm làm tham số, hoặc nhận một interface nhỏ. Seam giống ổ cắm điện ở sân: thay bóng đèn không phải đục tường. Chỗ ví dụ này gãy: ổ cắm có chuẩn chung, còn interface do bạn tự đặt và có thể đặt sai.

:::key
Trước khi sửa, lần **ngược** mũi tên và hỏi mỗi bên gọi dựa vào cái gì. Trình biên dịch chỉ canh kiểu, không canh ý nghĩa.
:::

# lam-theo

## Tách theo lý do đổi và mở một seam

Hàm nhắc lịch cũ vừa soạn chữ vừa gọi API của nhà cung cấp. Muốn test câu chữ, bạn phải giả cả HTTP. Đó là tín hiệu rõ nhất để tách.

:::walk go reminder.go
type Message struct{ To, Text string }

// Đổi khi muốn đổi câu chữ.
func BuildReminder(b Booking) Message {
	return Message{
		To:   b.Phone,
		Text: fmt.Sprintf("Nhắc lịch: %s lúc %s", b.Court, b.Start),
	}
}

// Seam: người cần gửi tự khai báo lời hứa.
type Sender interface {
	Send(m Message) error
}

func Remind(b Booking, s Sender) error {
	return s.Send(BuildReminder(b))
}
---
1 | `Message` không có field nào của nhà cung cấp. Nếu nó có `msisdn` hay `BrandName`, ta chưa tách được gì.
3-9 | Hàm thuần: cùng đầu vào cho cùng đầu ra, không gọi mạng. Test nó chỉ cần so chuỗi.
11-14 | Interface một method, đặt cạnh bên **dùng** nó. Code của nhà cung cấp nằm ở file khác và cài đặt interface này.
16-18 | `Remind` không đổi khi đổi nhà cung cấp. Trong test, bạn đưa vào một `Sender` giả ghi lại tin.
:::

Cái giá: thêm một kiểu, một interface và một chỗ lắp ráp. Đổi nhà cung cấp vẫn phải viết code mới. Khác biệt là việc sửa bị nhốt trong một file, và test câu chữ đứng yên để canh cho bạn.

:::parsons go
prompt: Bạn sắp đổi đầu ra của PriceFor. Xếp các bước cho đúng.
tìm những nơi gọi trực tiếp PriceFor
lần tiếp ai gọi những nơi đó, cho tới đầu chuỗi
chia chuỗi vừa tìm thành "phải sửa" và "phải chạy lại"
viết test ghi đầu ra hiện tại của danh sách "phải chạy lại"
sửa PriceFor và các file trong danh sách "phải sửa"
chạy lại test, so đầu ra mới với đầu ra đã ghi
:::

:::monsport packages/shared/src/booking-time.ts
MONSPORT để cách tính tiền ở **một** chỗ, trong package `shared`:

```ts
export function bookingPrice(startAt: Date, endAt: Date, priceNormal: number, pricePeak: number): number {
  let hourlySum = 0;
  for (let t = startAt.getTime(); t < endAt.getTime(); t += SLOT) {
    const minute = minuteOfDayVN(new Date(t));
    hourlySum += minute >= PEAK_START && minute < PEAK_END ? pricePeak : priceNormal;
  }
  return Math.round(hourlySum / 2);
}
```

Hàm trả về **số**, không trả chuỗi có chữ "đ". Việc định dạng nằm ở `formatVnd` trong `packages/client`. Giờ cao điểm đổi thì sửa một file. Nhiều nơi dựa vào hàm này, nên đổi ý nghĩa đầu ra của nó sẽ lan rất rộng. Đó là lúc cần danh sách chạy lại.
:::

:::pitfall Hai hàm nhưng vẫn một nhà cung cấp
Bạn tách `BuildReminder`, nhưng nó trả về `map` có khóa `msisdn` và `brandname`. Đổi nhà cung cấp vẫn phải sửa hàm soạn chữ. Hãy đọc kiểu trả về: còn tên riêng của nhà cung cấp là chưa tách.
:::

:::pitfall Coi mọi phụ thuộc là xấu
Code không phụ thuộc gì là code không làm gì. Mục tiêu là biết mỗi bên dựa vào điều gì, và để thứ dễ đổi không nằm dưới thứ quan trọng.
:::

## Khi nào không cần tách

- Script chạy một lần, hoặc hàm vài dòng chỉ có một bên gọi.
- Không có thay đổi nào trong tầm mắt, và test không bị buộc phải giả thư viện ngoài.
- Tách xong mà bên gọi vẫn phải biết mọi chi tiết như trước.

Tín hiệu để tách thường đã có sẵn hôm nay: muốn test một câu chữ mà phải dựng máy chủ giả. Đừng tách vì một tương lai bạn chỉ tưởng tượng.

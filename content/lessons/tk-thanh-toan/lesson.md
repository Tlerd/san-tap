# doan

## Khách bị trừ tiền, app bảo chưa trả

App đặt sân mới thêm trả trước. Khách bấm "Thanh toán", được đưa sang trang của cổng, trả 200.000đ, rồi mất sóng trong thang máy. Trình duyệt không bao giờ quay về app.

App chỉ đánh dấu đã trả khi khách quay về trang "Thành công". Mười phút sau, lượt giữ sân hết hạn và người khác đặt mất. Khách gọi tới, tay cầm tin nhắn trừ tiền. (Chuyện ví dụ.)

:::predict
q: App nên lấy tín hiệu nào làm bằng chứng khách đã trả tiền?
- Việc trình duyệt của khách mở được trang "Thành công"
- Ảnh chụp tin nhắn trừ tiền khách gửi cho chủ sân
- Lời gọi tạo phiên thanh toán trả về không lỗi
* Thông báo có chữ ký từ server của cổng, và hỏi lại cổng khi nghi ngờ
why: Trang quay về đi qua trình duyệt: khách có thể không quay lại, hoặc tự gõ địa chỉ đó. Cổng gọi thẳng server của bạn, ký thông báo, và gửi lại nếu bạn chưa nhận.
:::

Đặt sân và giữ tiền là hai bước ở hai nơi. Xem chúng hỏng nửa chừng ra sao.

:::sim saga-flow
Chọn "Orchestration". Dưới "Bước nào thất bại?" chọn "Xác nhận". Dưới "Lệnh bù nào lỗi 2 lần rồi mới được?" chọn "nhả tiền đã giữ". Bấm "Bước" tới hết. Mô phỏng coi mỗi bước trả lời ngay: nó không có webhook đến muộn, cũng không có đối soát.
:::

# hieu

## Yêu cầu và con số

Khung chín bước ở bài Khung thiết kế bắt đầu bằng câu hỏi. Ở đây, câu trả lời ví dụ là:

- 3.000 lượt trả mỗi ngày, đỉnh 5 lượt mỗi giây. Tải không phải vấn đề khó.
- **Đúng tiền** là vấn đề khó: không mất, không trừ hai lần, không hứa sân đã mất.
- Cổng thanh toán giữ phần thẻ và tiền. App giữ ý định, trạng thái và sổ.

## Ý định thanh toán là một máy trạng thái

Tạo một bản ghi **trước** khi gọi cổng: đơn nào, bao nhiêu, mã của mình. Bản ghi này gọi là **payment intent** (ý định thanh toán).

| Trạng thái | Nghĩa | Đi tiếp được tới |
|---|---|---|
| `created` | đã ghi ý định | processing, succeeded, failed, canceled |
| `processing` | cổng đang xử lý, có khi vài ngày | succeeded, failed |
| `failed` | lần thử này không thành | processing, succeeded |
| `canceled` | mình bỏ, ví dụ hết hạn giữ sân | (tiền vẫn có thể về) |
| `succeeded` | tiền đã thu | chỉ còn hoàn tiền, tranh chấp |

Gọi cổng mà hết giờ thì bạn **không biết** kết quả. Đừng ghi `failed`. Giữ nguyên trạng thái, rồi hỏi cổng bằng mã của mình. Gọi lại phải kèm **cùng** idempotency key, như bài Idempotency.

Trường hợp khó nhất: ý định đã `canceled`, sân đã cho người khác, rồi cổng báo thu được tiền. Không thể "xác nhận" được nữa. Việc đúng là tự hoàn tiền và báo khách.

## Giữ tiền rồi mới thu

Thẻ cho phép **authorize** (giữ số tiền) rồi **capture** (thu thật) sau. Nó hợp khi chủ sân phải duyệt. Duyệt thì thu, từ chối thì nhả, không tốn một vòng hoàn tiền.

Khoản giữ có hạn, thường khoảng 5 đến 7 ngày tùy mạng thẻ. Quá hạn là tự nhả. Nhiều ví và chuyển khoản không hỗ trợ kiểu này.

## Webhook là nguồn sự thật, nhưng nó lộn xộn

**Webhook** là lời gọi HTTP từ cổng tới server của bạn khi có việc xảy ra. Tài liệu Stripe nói rõ ba điều, và nhiều cổng khác cũng vậy:

- Một sự kiện có thể đến **hơn một lần**.
- Sự kiện **không** bảo đảm đúng thứ tự.
- Bạn chưa trả `2xx` thì cổng gửi lại, với Stripe là tới ba ngày.

Vòng xử lý an toàn:

1. Kiểm **chữ ký** trên nguyên văn body, và kiểm thời điểm ký không quá cũ.
2. Ghi mã sự kiện vào bảng inbox có ràng buộc duy nhất. Trùng thì trả `2xx` luôn.
3. Chỉ chuyển trạng thái theo bảng ở trên. Sự kiện cũ đến muộn thì bỏ qua.
4. So số tiền và loại tiền với ý định của mình.
5. Trong cùng transaction, ghi việc cần làm tiếp vào outbox, rồi trả `2xx`.

Bài Outbox đã dạy inbox và outbox. Thêm một job **quét**: ý định nằm ở `created` hay `processing` quá lâu thì hỏi cổng.

## Hoàn tiền

Hoàn tiền là một lệnh mới, có mã và trạng thái riêng. Nó có thể chờ hoặc thất bại, ví dụ khi số dư của bạn tại cổng không đủ.

- Được hoàn nhiều lần, nhưng **tổng** không vượt số đã thu.
- Kiểm tổng và ghi yêu cầu hoàn trong cùng một transaction, rồi mới gọi cổng.
- Phí của lần thu thường **không** được trả lại. Quyết định ai chịu trước khi viết code.

## Sổ cái và đối soát

Mỗi việc đã xảy ra ghi vào sổ cái chỉ-ghi-thêm, như bài Sổ cái. Bài đó đối soát trong database của bạn. Ở đây thêm bên thứ ba: **báo cáo của cổng** và sao kê ngân hàng.

```text title="Một ngày, số ví dụ"
thu:      1.000 lượt × 200.000 = 200.000.000
hoàn:        12 lượt × 200.000 =  -2.400.000
phí:      1,1% của số thu      =  -2.200.000
cổng phải chuyển                 195.400.000
```

Ghép từng dòng theo mã của mình. Bốn loại lệch: mình có mà cổng không, cổng có mà mình không, sai số tiền, và một mã hai lần thu. Giao dịch vừa tạo vài phút thì chưa vội kết luận, vì báo cáo đến trễ.

Đối soát **phát hiện**, con người hoặc một quy trình rõ ràng **sửa**. Sửa bằng bút toán mới, không xóa dòng cũ.

## Tranh chấp

**Tranh chấp** (dispute, chargeback) là khách khiếu nại với ngân hàng phát hành thẻ. Cổng trừ tiền của bạn ngay, kèm phí, rồi cho một hạn nộp bằng chứng. Vì vậy hãy lưu: ai đặt, lúc nào, điều khoản hủy đã hiện, và khách có tới sân không.

## Dữ liệu thẻ: đừng chạm vào

**PCI DSS** là chuẩn bảo mật cho nơi lưu, xử lý hay truyền dữ liệu thẻ. Cách giảm phạm vi nhiều nhất: **chuyển hướng** sang trang của cổng, hoặc nhúng khung (iframe) của cổng. Số thẻ không đi qua server của bạn.

Phạm vi không về 0. Với khung nhúng, bản câu hỏi tự đánh giá SAQ A của PCI DSS v4.0.1 còn đòi trang của bạn không bị script tấn công. FAQ 1588 nói điều kiện này không áp dụng cho kiểu chuyển hướng. Hỏi ngân hàng hay cổng xem bạn thuộc loại nào.

Thu tiền hộ chủ sân rồi chuyển lại là việc có quy định pháp lý riêng. Hỏi luật sư trước khi làm. Bài này không phải tư vấn pháp lý.

:::key
**Trạng thái chỉ đổi theo bằng chứng từ cổng.** Không biết thì hỏi, không đoán. Và mỗi ngày đối soát để bắt những gì đã lọt.
:::

# lam-theo

## Kiểm chữ ký webhook

Ví dụ theo dạng ký của Stripe: HMAC-SHA256 trên chuỗi `thời_điểm.body`. Cổng khác có dạng khác, hãy theo tài liệu của họ hoặc dùng thư viện của họ.

:::walk go webhook.go
func Verify(secret, body []byte, ts int64, sig string, now time.Time) bool {
	age := now.Sub(time.Unix(ts, 0))
	if age > 5*time.Minute || age < -5*time.Minute {
		return false
	}
	mac := hmac.New(sha256.New, secret)
	fmt.Fprintf(mac, "%d.", ts)
	mac.Write(body)
	got, err := hex.DecodeString(sig)
	if err != nil {
		return false
	}
	return hmac.Equal(got, mac.Sum(nil))
}
---
2-5 | Chặn phát lại thông báo cũ. Thời điểm nằm trong chuỗi được ký nên không sửa được.
6-8 | Ký đúng nguyên văn body. Đọc JSON rồi ghi lại sẽ đổi byte và hỏng chữ ký.
9-12 | `hmac.Equal` so trong thời gian cố định, không lộ dần chữ ký đúng.
:::

:::parsons go
prompt: Xếp các bước xử lý một webhook sao cho gửi trùng không làm việc hai lần.
body := readRaw(r)
if !verify(body, r.Header) { return 400 }
tx := begin()
if !tx.InsertEvent(eventID(body)) { return 200 }
tx.ApplyTransition(body)
tx.AddOutbox(body)
tx.Commit()
return 200
:::

## Trong MONSPORT

MONSPORT **không** có thanh toán trực tuyến. Khách trả tại sân, và chủ sân đánh dấu đã thu.

:::monsport apps/api/src/modules/bookings/owner-bookings.service.ts
`markPaidAtVenue` chỉ cho chủ của sân đó đổi cờ, và chỉ với booking đã xác nhận. Điều kiện nằm ngay trong câu ghi:

```ts
const updated = await tx.booking.updateMany({ where: { id: bookingId, status: 'CONFIRMED' }, data: { paidAtVenue } });
if (updated.count === 0) throw new BadRequestException('Chỉ đánh dấu thu tiền cho booking đã xác nhận');
```

`finance.service.ts` chỉ cộng doanh thu từ booking đã xác nhận **và** đã đánh dấu thu.
:::

Đó là một cờ, không phải sổ cái. Nó đủ khi tiền không đi qua app. Thêm trả trước thì cần ý định, inbox, sổ và đối soát như trên.

## Bẫy thường gặp

:::pitfall Tin số tiền từ client
Trình duyệt gửi "amount: 1000" cho sân 200.000đ. Server phải tự tính giá từ đơn, và so lại số tiền trong webhook.
:::

:::pitfall Khóa bí mật và log
Khóa API và khóa ký webhook để trong kho secret. Đừng log nguyên header hay body có dữ liệu cá nhân. Môi trường thử dùng khóa thử, không bao giờ dùng khóa thật.
:::

## Khi nào chưa nên làm

- Khách quen trả tại sân, ít bùng: một cờ đã thu là đủ.
- Chưa có người lo đối soát, khiếu nại và hoàn tiền mỗi ngày: đó là việc vận hành, không chỉ là code.
- Muốn "tự giữ số dư cho khách": hỏi pháp lý trước, không phải sau.

# doan

## 2 giờ sáng, điện thoại reo

Đội marketing bấm gửi "Giảm giá giờ vàng" cho 50.000 khách lúc nửa đêm. Hàng đợi chỉ có một. Đến 2 giờ sáng điện thoại khách vẫn reo, còn mã OTP của người đang đăng nhập thì kẹt sau 40.000 tin quảng cáo. (Chuyện ví dụ.)

:::predict
q: Thay đổi nào sửa được việc OTP bị kẹt sau tin quảng cáo?
- Tăng gấp đôi số worker đọc hàng đợi chung đó
- Ghi nhãn "gấp" vào nội dung của tin OTP
* Tách hàng và worker cho tin giao dịch gấp
- Gửi đợt quảng cáo nhanh hơn để nó xong sớm
why: Thêm worker chỉ rút ngắn chỗ chờ, OTP vẫn đứng sau cả đợt. Hàng riêng làm OTP không phụ thuộc vào độ dài của đợt quảng cáo.
:::

Xem một hàng chia nhiều partition xử lý tin kẹt ra sao.

:::sim partition-log
Đặt "Số partition" là 2 và "Số consumer trong group" là 1, rồi bấm "Chạy" và xem "Tổng lag" tăng. Tăng consumer lên 2 và xem lại. Bấm "Gửi một message độc" với "Thử lại tại chỗ", rồi đổi sang "Chuyển DLQ". Mô phỏng không có hàng ưu tiên: mọi message đối xử như nhau.
:::

# hieu

## Đường đi của một thông báo

1. Một sự kiện xảy ra, ví dụ đơn được xác nhận. Nó được ghi cùng transaction vào outbox, như bài Outbox.
2. Bộ lập kế hoạch đọc tùy chọn của người nhận và chọn kênh.
3. Mẫu được điền dữ liệu, thành nội dung cho từng kênh.
4. Tin vào hàng đợi theo mức ưu tiên.
5. Worker gọi nhà cung cấp, ghi kết quả, và xử lý lỗi.

Con số ví dụ: 10.000 đơn một tháng, mỗi đơn 2 thông báo. Nếu gửi hết bằng SMS giá ví dụ 800đ một tin, tiền là 20.000 × 800 = **16 triệu đồng** mỗi tháng. Chuyển 90% sang push thì còn 2.000 tin SMS, tức 1,6 triệu. Giá thật tùy nhà cung cấp.

## Ba loại tin, ba bộ luật

| Loại | Ví dụ | Người nhận tắt được? | Giờ yên tĩnh |
|---|---|---|---|
| bảo mật | OTP, đổi mật khẩu | không | bỏ qua |
| giao dịch | đơn xác nhận, hủy sân | chọn kênh | hoãn nếu không gấp |
| quảng cáo | khuyến mãi | có, mặc định phải xin | không gửi |

Xếp nhầm quảng cáo vào "giao dịch" là cách nhanh nhất để mất lòng tin và phạm luật.

Ở Việt Nam, Nghị định 91/2020 quy định tin quảng cáo phải được đồng ý trước, gắn nhãn, có cách từ chối, và chỉ gửi từ 7 giờ đến 22 giờ nếu không có thỏa thuận khác. Tra ngày 25/12/2026, đã có dự thảo thay thế, nên hãy xem bản đang hiệu lực. Đây không phải tư vấn pháp lý.

## Mẫu, tùy chọn và chống trùng

**Mẫu** có tên và phiên bản, biến được khai rõ. Thiếu biến thì báo lỗi, đừng gửi "Chào {name}". Nội dung do người dùng nhập phải được escape trong email HTML.

**Tùy chọn** lưu theo từng người, từng loại, từng kênh. Đọc nó **lúc gửi**, không phải lúc xếp hàng: khách vừa bấm hủy đăng ký thì tin đang chờ cũng không được đi.

**Chống trùng**: tạo khóa từ sự việc, ví dụ `booking-42:confirmed:push`. Ràng buộc duy nhất trong database giữ cho mỗi khóa chỉ một tin, kể cả khi hàng đợi giao lại.

**Giờ yên tĩnh** tính theo múi giờ của người nhận. Khoảng 22 giờ đến 7 giờ vắt qua nửa đêm, nên phép so sánh phải là "sau 22 **hoặc** trước 7".

## Ưu tiên và nhịp gửi

Mỗi mức ưu tiên có hàng và worker riêng. Nhà cung cấp có giới hạn tốc độ, nên worker dùng chung một bộ đếm nhịp, và dành phần cho tin gấp. Đợt lớn thì rải ra, như cách chia hạn mức ở bài Hạn mức đối tác.

Mỗi tin có **hạn dùng**. OTP quá 5 phút, hay "sân của bạn bắt đầu sau 1 giờ" đến muộn 3 giờ, thì bỏ, đừng gửi.

## Lỗi và đổi nhà cung cấp

| Kết quả | Ví dụ | Việc làm |
|---|---|---|
| tạm thời | SMTP 4xx, 429, 503 | lùi rồi thử lại, hoặc đổi nhà cung cấp |
| vĩnh viễn | địa chỉ không tồn tại, SMTP 5xx | dừng, đưa vào danh sách chặn |
| không rõ | hết giờ sau khi đã gửi yêu cầu | không đổi nhà ngay, tra trạng thái sau |

Đổi sang nhà thứ hai khi kết quả **không rõ** là cách tạo ra hai SMS. Lỗi 5xx của SMTP cũng có loại do chính sách, không phải địa chỉ sai, nên đọc mã chi tiết trước khi chặn vĩnh viễn.

Push có luật riêng. Theo RFC 8030, dịch vụ push trả `404` cho đăng ký đã hết hạn. FCM trả `UNREGISTERED` khi token không còn dùng được. Cả hai trường hợp: xóa đăng ký đó.

## Uy tín gửi email

Máy nhận cần biết thư có thật từ tên miền của bạn.

- **SPF** (RFC 7208): bản ghi DNS liệt kê máy được gửi cho tên miền ở phong bì. Việc tra DNS khi kiểm bị giới hạn 10 lần.
- **DKIM** (RFC 6376): máy gửi ký thư, khóa công khai nằm ở DNS.
- **DMARC** (RFC 9989): đòi SPF hoặc DKIM đạt **và** tên miền khớp với địa chỉ `From`. Chính sách là `none`, `quarantine` hay `reject`, kèm báo cáo.

Bắt đầu bằng `p=none`, đọc báo cáo, sửa các nguồn gửi còn thiếu, rồi mới siết.

Gmail đòi người gửi trên 5.000 thư mỗi ngày phải có cả SPF, DKIM, DMARC. Thư tiếp thị phải hủy đăng ký được bằng một chạm (RFC 8058), và tỷ lệ bị báo spam phải dưới 0,3%.

## Theo dõi

Ghi trạng thái từng tin: đã xếp hàng, nhà cung cấp nhận, đã giao, bị trả lại, bị chặn. "Nhà cung cấp nhận" chưa phải "người nhận thấy". Đừng tin lượt mở thư: nhiều ứng dụng mail tải ảnh theo dõi trước. Đo thứ người dùng làm, ví dụ họ có tới sân không.

:::key
**Một thông báo là một việc có loại, khóa chống trùng và hạn dùng.** Kiểm tùy chọn lúc gửi, và không đoán khi kết quả chưa rõ.
:::

# lam-theo

## Kiểm giờ yên tĩnh

:::walk go quiet.go
func QuietUntil(now time.Time, loc *time.Location) (time.Time, bool) {
	local := now.In(loc)
	h := local.Hour()
	if h >= 7 && h < 22 {
		return time.Time{}, false
	}
	day := local.Day()
	if h >= 22 {
		day++
	}
	return time.Date(local.Year(), local.Month(), day, 7, 0, 0, 0, loc), true
}
---
2-3 | Đổi sang giờ của người nhận trước khi hỏi "mấy giờ".
4-6 | Ban ngày: gửi ngay.
7-11 | Sau 22 giờ thì 7 giờ **ngày mai**. `time.Date` tự sang tháng mới khi ngày vượt quá.
:::

:::parsons go
prompt: Xếp các bước worker xử lý một tin lấy từ hàng đợi.
m := receive()
if expired(m) { drop(m); return }
if !allowed(prefs(m.User), m) { drop(m); return }
if !claim(m.DedupeKey) { ack(m); return }
result := provider.Send(render(m))
record(m, result)
ack(m)
:::

Chú ý khe hở: worker chết sau `Send` mà trước `record`. Muốn không gửi đôi, khóa chống trùng phải tới được nhà cung cấp, hoặc bạn chấp nhận và nói rõ.

## Trong MONSPORT

MONSPORT có thông báo trong app, Web Push, và SMS cho mã OTP. Không thấy code gửi email hay bảng tùy chọn thông báo.

:::monsport apps/api/src/modules/push/push.service.ts
Push service trả `404` hoặc `410` thì đăng ký bị xóa ngay:

```ts
if (statusCode === 404 || statusCode === 410) {
  await this.prisma.pushSubscription.deleteMany({ where: { id: subscription.id } });
```

Mỗi thông báo được một instance nhận bằng `UPDATE ... WHERE "pushedAt" IS NULL` trước khi gửi, như bài Outbox đã giải thích.
:::

Phần SMS đi qua một giao diện `OtpSender`, có bản ghi vào database cho môi trường thử và bản gọi nhà cung cấp thật (`otp-sender.ts`). Đó là chỗ đặt nhà thứ hai nếu sau này cần.

## Bẫy thường gặp

:::pitfall Gửi trong request của người dùng
Gọi nhà cung cấp ngay trong request đặt sân làm đơn hàng chậm theo họ. Ghi vào outbox rồi trả lời.
:::

:::pitfall Dữ liệu nhạy cảm trong tin
Màn hình khóa ai cũng đọc được. Đừng để địa chỉ, số tiền lớn hay link đăng nhập sống lâu trong push. Link hủy đăng ký mang token khó đoán, không mang email trần.
:::

## Khi nào chưa nên làm

- Chỉ có vài thông báo giao dịch qua một kênh: một bảng outbox và một job là đủ.
- Chưa cần nhà thứ hai khi nhà đầu chưa từng hỏng và tin nhắn chậm vài phút không sao. Nhà thứ hai cũng phải được thử thường xuyên.
- Gửi email hàng loạt: dùng dịch vụ có sẵn, đừng tự dựng máy chủ thư.

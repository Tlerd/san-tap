# doan

## Tối thứ sáu, sân trống mà không ai đặt được

Đây là một app đặt sân **giả định**. Khách giữ một khung giờ, chủ sân xác nhận sau. Sáng thứ sáu, mọi khung 18:00 tới 21:00 đều "đang chờ xác nhận". Gọi vào số khách để lại thì không ai nghe.

Server không quá tải. CPU thấp, không có lỗi. Một script đã tạo hàng loạt tài khoản và giữ chỗ.

:::predict
q: Đội vận hành định thêm server và đặt CDN phía trước. Việc đó giúp gì?
- Chặn được script, vì CDN lọc mọi request tự động
- Giúp một phần, vì script sẽ chậm lại khi có nhiều server
* Không giúp, vì từng request hợp lệ và hệ thống không hề thiếu sức
- Giúp hẳn, vì thêm server thì khung giờ trống cũng tăng theo
why: Đây không phải vấn đề **công suất** mà là vấn đề **luật nghiệp vụ**: ai được giữ bao nhiêu chỗ, trong bao lâu. OWASP xếp nó vào API6, truy cập không giới hạn vào luồng nghiệp vụ nhạy cảm.
:::

:::scene load-balancer-3d
Bấm tab "Thử thay đổi". Kéo "Request tới mỗi nhịp" lên 6, rồi kéo "Số server" lên 6. So ô "Đang chờ" trước và sau. Scene không phân biệt khách thật với bot, và không chặn ai.
:::

# hieu

## Ba loại việc khác nhau

| Loại | Ví dụ | Chặn ở đâu |
|---|---|---|
| DDoS tầng mạng (L3/4) | SYN flood, UDP flood, khuếch đại DNS | nhà mạng, CDN, dịch vụ lọc |
| DDoS tầng ứng dụng (L7) | dội request tìm kiếm, Slowloris | proxy, giới hạn theo client, code |
| Lạm dụng nghiệp vụ | giữ chỗ ảo, bơm SMS, vét mã giảm giá | luật trong ứng dụng |

**DDoS** là làm dịch vụ tê liệt bằng lưu lượng từ nhiều máy. L3/4 là tầng mạng và giao vận. Kiểu này thường nhắm vào băng thông hay bảng kết nối, nên phải hấp thụ **trước** khi tới máy bạn. Code của bạn không cứu được đường truyền đã đầy.

L7 là tầng ứng dụng. Request trông giống thật, ít băng thông, nhưng đánh vào đường đắt như tìm kiếm. **Slowloris** mở nhiều kết nối rồi gửi header nhỏ giọt. Cách chống là thời hạn đọc, trần kết nối và trần cỡ.

## CDN và WAF làm được tới đâu

**CDN** giữ bản sao nội dung ở gần người dùng, nên đỡ được nhiều request đọc. Request riêng cho từng người thường không cache được và vẫn về máy bạn. Nếu người ta gọi thẳng được địa chỉ máy gốc thì CDN bị đi vòng: chỉ cho máy gốc nhận kết nối từ CDN.

**WAF** (tường lửa ứng dụng web) lọc request theo mẫu và ngưỡng. Nó không biết "tài khoản này đang giữ tám sân và chưa đến lần nào". Luật đó chỉ code của bạn biết.

## Đếm theo khóa nào

Bài Rate limiting đã dạy thuật toán. Phần mới là kẻ tấn công **đổi khóa**. Đổi IP qua mạng proxy là qua được giới hạn theo IP. Cheat sheet quản lý bot của OWASP khuyên đếm ở nhiều chiều: IP, phiên, tài khoản, đường API, mạng của nhà cung cấp. Với đăng nhập, dùng **hai** bộ đếm riêng, một theo tên và một theo IP, đừng ghép thành một khóa.

:::sim token-bucket
Đặt "Tốc độ nạp (ví dụ)" thấp và kéo "Burst: sức chứa của bucket", rồi bấm "Gửi 10". Hình dung mỗi khóa có một bucket riêng. Sim chỉ có một bucket, không mô hình kẻ đổi khóa.
:::

## Tín hiệu bot, và giới hạn của chúng

Không tín hiệu nào đủ một mình. Ví dụ: tốc độ thao tác, dấu vân tay TLS hay trình duyệt, mạng của nhà cung cấp máy chủ, tài khoản mới, số điện thoại ảo, ô ẩn mà người thật không điền (**honeypot**). Client tự khai `User-Agent` và thuộc tính trình duyệt, nên giả được.

**CAPTCHA** làm chậm bot đơn giản nhưng có dịch vụ giải thuê, và gây khó cho người khuyết tật. OWASP nói nó không giúp chống DoS. Dùng nó khi có dấu hiệu nghi ngờ, không đặt cho mọi người.

## Phản ứng theo bậc

Thay vì chỉ có "cho" và "cấm", dùng bậc: ghi log, làm chậm, thử thách thêm (**step-up**: CAPTCHA, OTP, đặt cọc), chặn tạm, khóa chờ người xem. Chặn nên có hạn và tự gỡ.

## Ba luồng hay bị vét

**Giữ chỗ.** Trần số đơn chờ mỗi người, hạn giữ ngắn tự hết, đặt cọc ở giờ cao điểm. Khách không đến nhiều lần thì phải cọc trước.

**Bơm SMS** (SMS pumping). Kẻ gian cho form OTP gửi tin tới dải số mà họ được chia doanh thu. Dấu hiệu: nhiều số liên tiếp, mã gửi đi nhưng không ai nhập. Biện pháp: chỉ gửi tới nước bạn phục vụ, giãn cách mỗi số, trần theo nguồn và **trần chi mỗi ngày**.

**Mã giảm giá.** Mã phải ngẫu nhiên và đủ dài. Giới hạn số lần thử, mỗi người dùng một lần. Trừ lượt bằng một thao tác nguyên tử. Ngân sách khuyến mãi cũng cần trần.

## Trần chi phí là chốt cuối

Mọi bộ lọc đều có lúc lọt. Trần chi mỗi ngày giữ cho thiệt hại có giới hạn. Đổi lại, kẻ gian có thể làm cạn trần để khách thật không nhận được OTP. Vì thế cần cảnh báo trước khi chạm trần, và đường đăng nhập khác.

## Đo chặn nhầm

**False positive** là chặn nhầm người thật. Quán cà phê, công ty chung IP, trình duyệt chống theo dõi đều dễ bị. Theo dõi số lần chặn, tỉ lệ qua thử thách, và khiếu nại. Luật mới nên chạy ở chế độ **chỉ ghi log** trước, xem nó sẽ chặn ai.

:::key
Mạng thì hấp thụ từ ngoài, ứng dụng thì giới hạn theo nhiều khóa, nghiệp vụ thì đặt luật và trần. Mỗi luật chặn đều phải có số đo chặn nhầm.
:::

# lam-theo

## Trần giữ chỗ trong một câu lệnh

Đếm rồi mới ghi là check-then-act: hai request cùng thấy còn chỗ. Với Postgres, khóa theo người trong transaction:

:::walk go hold.go
func (r *Repo) Hold(ctx context.Context, userID, slotID string, max int) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, userID); err != nil {
		return err
	}
	var n int
	err = tx.QueryRowContext(ctx, `SELECT count(*) FROM holds WHERE user_id = $1 AND expires_at > now()`, userID).Scan(&n)
	if err != nil {
		return err
	}
	if n >= max {
		return ErrTooManyHolds
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO holds (user_id, slot_id, expires_at) VALUES ($1, $2, now() + interval '15 minutes')`, userID, slotID)
	if err != nil {
		return err
	}
	return tx.Commit()
}
---
7 | Khóa theo người, tự nhả khi transaction kết thúc.
11 | Chỉ đếm lượt giữ **còn hạn**.
15-17 | Vượt trần thì trả lỗi nghiệp vụ rõ ràng.
18 | Hạn 15 phút là số ví dụ. Chống hai người cùng giữ một khung là việc của ràng buộc trong database, như `EXCLUDE` ở bài Transaction.
:::

Trước khi `INSERT`, hãy xóa hoặc đánh dấu các lượt đã hết hạn, để lượt chết không làm ràng buộc đó từ chối người mới.

:::parsons go
prompt: Xếp các bước xử lý một yêu cầu gửi OTP.
if !allowedCountry(phone) { return Block }
if recentlySent(phone, now) { return Wait }
if spentToday(now) >= dailyCap { return Block }
if suspicious(ip, now) && !solvedChallenge { return Challenge }
record(phone, ip, now)
return send(phone)
:::

Chỉ tạo tải thử vào hệ thống do bạn quản lý. Bắn tải hay chạy bot vào dịch vụ của người khác cần giấy phép bằng văn bản.

:::monsport apps/api/src/modules/bookings/booking-sync.ts
Đơn chờ xác nhận trong MONSPORT có hạn. Quá hạn, `expireBookings` đổi trạng thái và hủy kèo gắn với đơn:

```ts
UPDATE "Booking" SET status = 'EXPIRED'
WHERE id IN (
  SELECT id FROM "Booking" WHERE ${scope} AND status = 'PENDING' AND "confirmDeadline" < ${now}
  ORDER BY id FOR UPDATE
)
```

Chỗ giữ không sống mãi là phần nền của chống giữ chỗ ảo.
:::

:::pitfall Một bộ lọc duy nhất
Chỉ giới hạn theo IP thì bot đổi IP lọt, còn cả văn phòng chung IP bị chặn.
:::

:::pitfall Đếm cả request đã bị từ chối
Người bấm lại nhiều lần sẽ kéo dài thời gian chờ của chính họ mãi mãi. Chỉ ghi lượt được gửi, và đếm riêng lượt bị chặn để cảnh báo.
:::

## Khi nào không cần

App nội bộ sau VPN không cần chấm điểm bot. Chưa có lạm dụng thì bắt đầu bằng trần đơn giản, log và cảnh báo. Đừng tự xây hệ lọc DDoS tầng mạng: thuê nhà cung cấp.

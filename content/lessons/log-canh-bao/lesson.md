# doan

## Ba tuần sau mới biết

Đây là app đặt sân **giả định**. Chủ sân hỏi: "Sao tháng này có nhiều lượt hoàn tiền thế?" Bạn mở log. Có 40 triệu dòng kiểu `request done`, không dòng nào nói **ai** hoàn tiền (số ví dụ).

Rồi bạn thấy thêm một chuyện. Hôm dịch vụ kiểm quyền bị chập chờn, code bắt lỗi, ghi một dòng cảnh báo, và **chạy tiếp**.

:::predict
q: Code là `ok, err := canRefund(user)`, rồi `if err != nil { log } else if !ok { return denied }`. Khi dịch vụ kiểm quyền lỗi, chuyện gì xảy ra?
- Mọi lượt hoàn tiền bị từ chối cho tới khi dịch vụ sống lại
- Go tự dừng hàm vì `err` chưa được xử lý
* Mọi người đều hoàn tiền được, kể cả người không có quyền
- Chỉ những người vốn có quyền mới hoàn tiền được
why: Nhánh lỗi chỉ ghi log rồi đi tiếp xuống phần hoàn tiền. Đây là **fail open**: hỏng thì mở cửa.
:::

:::sim incident-timeline
Kéo "Ngưỡng cảnh báo" lần lượt tới 3, 10 và 15. So "Báo động giả trong một ngày thường" với "Phát hiện sau". Sim đo tỉ lệ lỗi bằng số ví dụ, không phải sự kiện bảo mật, nhưng sự đánh đổi là một.
:::

# hieu

## Hai rủi ro, hai mục OWASP

**A09** là thiếu log và thiếu cảnh báo bảo mật: tấn công xảy ra mà không ai thấy. **A10** là mục mới của bản 2025, xử lý sai **tình huống ngoại lệ**: lỗi, mất mạng, đầu vào lạ, hết tài nguyên. Hai mục gặp nhau ở đúng đoạn code phía trên.

## Ghi cái gì

Một sự kiện bảo mật tốt trả lời đủ: **ai**, làm **gì**, trên **đối tượng** nào, **lúc** nào, **kết quả**, từ **đâu**, và `request_id` để nối với log khác.

Nên ghi:

- đăng nhập thành công và thất bại;
- bị từ chối quyền;
- việc rủi ro cao: đổi vai trò, hoàn tiền, xuất dữ liệu, khóa tài khoản;
- đầu vào bị từ chối, lỗi hệ thống, app khởi động và tắt.

Không ghi: mật khẩu, token, cookie phiên, OTP, khóa, chuỗi kết nối database. Dữ liệu cá nhân thì che bớt hoặc băm. Trong Go, cho kiểu chứa bí mật một phương thức `LogValue()` trả về `REDACTED`, thì `slog` không in giá trị thật.

**Log injection** là khi dữ liệu người dùng chứa ký tự xuống dòng và tạo ra một dòng log giả. Ghi log dạng cấu trúc (JSON) và đưa dữ liệu vào **trường**, đừng ghép vào câu.

## Làm cho việc sửa log bị lộ

Kẻ vào được hệ thống sẽ muốn xóa dấu vết. Hai lớp:

1. Đẩy log **ra ngay** khỏi máy chạy app, tới nơi tài khoản của app chỉ được ghi thêm.
2. **Hash chain** (chuỗi băm): mã của mỗi dòng tính trên nội dung dòng đó **và mã của dòng trước**.

Sửa hay xóa một dòng ở giữa thì chuỗi đứt. Có hai chỗ hở. Ai biết cách tính có thể tính lại cả chuỗi, nên dùng **HMAC** với khóa mà nơi lưu log không có. Cắt bỏ vài dòng cuối thì phần còn lại vẫn khớp, nên phải giữ **mã cuối cùng** ở một nơi khác.

Chuỗi băm chỉ **phát hiện**, không ngăn được, và không khôi phục được dòng đã mất.

:::scene observability {"mode": "log"}
Ở "Thử thay đổi", xóa một dòng log khi chưa bật gì, rồi bật chuỗi băm, rồi đẩy log ra ngoài, và so ba kết quả.
:::

## Luật phát hiện

Log không ai đọc thì chỉ tốn đĩa. **Detection rule** là câu hỏi máy chạy liên tục trên log. Ví dụ, mọi con số là số ví dụ:

| Luật | Vì sao đáng ngờ |
|---|---|
| 10 lần sai mật khẩu vào một tài khoản trong 5 phút | đoán mật khẩu |
| sai nhiều rồi đúng | có thể đã đoán trúng |
| một nhân viên xuất dữ liệu gấp nhiều lần thường ngày | lạm dụng quyền |
| có người dùng **honeytoken** | khóa giả không ai được dùng |
| không còn log nào trong 10 phút | đường log đã đứt hoặc bị tắt |

Luật cuối hay bị quên: **im lặng** không phải là bình yên.

## Mệt vì báo động

Báo quá nhiều thì người trực tắt tiếng, và cảnh báo thật chìm theo. SRE Workbook đo một cách báo động bằng bốn thứ. Đó là **precision** (trong số đã báo, bao nhiêu đáng báo), **recall** (trong số việc đáng báo, bắt được bao nhiêu). Hai thứ còn lại là thời gian phát hiện, và thời gian báo động còn kêu sau khi đã yên.

Cách giảm ồn: gộp các sự kiện cùng nguồn thành **một** cảnh báo. Chỉ gọi người khi có việc cần làm ngay. Mỗi cảnh báo ghi sẵn bước đầu tiên.

## Hỏng thì đóng

**Fail closed**: khi không chắc, câu trả lời là **không**. Áp cho quyền, chữ ký, hạn mức tiền.

Khi một thao tác hỏng giữa chừng:

1. **Hoàn tác cả transaction**, đừng vá nửa chừng.
2. **Trả lại tài nguyên**: kết nối, khóa, file. Trong Go, đặt `defer` ngay sau khi lấy được.
3. Trả cho khách câu chung chung kèm mã lỗi, ghi chi tiết vào log.
4. Có một handler bắt lỗi chung làm lưới cuối, ví dụ `recover` cho panic. Nó không thay cho xử lý lỗi tại chỗ.

Đừng nuốt lỗi bằng `_ =` ở chỗ quyết định tiền hay quyền.

Fail closed có giá: dịch vụ kiểm quyền chết thì việc hợp lệ cũng dừng. Với hoàn tiền, dừng là đúng. Với xem danh sách sân công khai, không cần kiểm quyền thì đừng buộc nó vào dịch vụ đó.

:::key
Ghi đủ để trả lời "ai làm gì", giữ log ở chỗ app không sửa được. Mọi đường lỗi phải kết thúc ở **đóng và sạch**.
:::

# lam-theo

## Một luật phát hiện có cửa sổ thời gian

:::walk go detect.go
type Detector struct {
	Limit  int
	Window time.Duration
	fails  map[string][]time.Time
}

func (d *Detector) Failed(account string, at time.Time) (alert bool) {
	keep := d.fails[account][:0]
	for _, t := range d.fails[account] {
		if at.Sub(t) < d.Window {
			keep = append(keep, t)
		}
	}
	keep = append(keep, at)
	d.fails[account] = keep
	return len(keep) == d.Limit
}
---
1-5 | Nhớ thời điểm các lần sai theo từng tài khoản. Khởi tạo map trước khi dùng.
8-13 | Bỏ những lần đã ra ngoài cửa sổ.
16 | Dùng `==`, không dùng `>=`: báo **một lần** khi chạm ngưỡng, không báo lại ở mỗi lần sai tiếp theo.
:::

Bản này nằm trong một process. Nhiều bản app thì đếm ở kho chung hoặc ở hệ thống log. Nó cũng không bắt được kiểu thử một mật khẩu trên rất nhiều tài khoản: cần thêm luật theo nguồn.

:::parsons go
prompt: Xếp khung của một thao tác ghi hỏng thì đóng và sạch.
if ok, err := canRefund(actor, id); err != nil || !ok {
	return ErrDenied
}
tx, err := db.Begin()
if err != nil { return err }
defer tx.Rollback()
if err := refund(tx, id); err != nil { return err }
return tx.Commit()
:::

:::monsport apps/api/src/modules/bookings/venue-scope.ts
MONSPORT quyết định chủ sân hay nhân viên được thấy sân nào bằng một hàm. Hai vai trò có nhánh riêng, còn mọi thứ khác rơi xuống dòng cuối:

```ts
if (user.role === 'OWNER') {
  return { ownerId: user.id };
}
```

```ts
throw new ForbiddenException('Bạn không có quyền làm việc này');
```

Vai trò mới thêm sau này mặc định bị **từ chối**. Nhân viên chưa được gắn cụm sân cũng bị từ chối. Đó là fail closed viết bằng code thường.

Trong `schema.prisma`, bảng đếm lần đăng nhập `AuthThrottle` dùng khóa là HMAC của số điện thoại hoặc IP. Bảng không giữ số đọc được, và cách này dùng được cho log.
:::

:::pitfall Log cả request và response
Ghi nguyên body cho "dễ dò lỗi" là gom mật khẩu, token và số điện thoại vào một nơi nhiều người đọc được. Chọn từng trường cần ghi.
:::

:::pitfall Tưởng có log là đã giám sát
Log nằm trên đúng máy bị chiếm, không ai cảnh báo, không ai từng thử khôi phục. Hãy tạo một sự kiện thử và xem cảnh báo có đến người trực không.
:::

## Khi nào làm ít hơn

- App nội bộ vài người: log có cấu trúc đẩy ra một nơi riêng và hai ba luật là đủ.
- Chuỗi băm đáng làm cho sự kiện tiền và quyền, không cần cho log gỡ lỗi.
- Đừng dựng hệ thống phân tích log lớn khi chưa có người trực đọc cảnh báo của nó.

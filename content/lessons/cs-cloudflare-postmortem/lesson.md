# doan

## Một luật mới, chạy thử thôi, cả mạng vẫn sập

Ngày 2 tháng 7 năm 2019, Cloudflare thêm một luật vào **WAF**, bộ lọc request độc hại đứng trước website của khách. Luật được đặt ở chế độ **simulate**: request đi qua luật, nhưng không request nào bị chặn.

Vài phút sau, CPU phục vụ HTTP trên toàn mạng tăng gần 100%. Người dùng nhận trang lỗi 502. Công ty viết lại toàn bộ chuyện này trong một postmortem công khai.

:::predict
q: Luật chỉ chạy thử, không chặn ai. Vì sao nó vẫn làm sập dịch vụ?
- Vì chế độ chạy thử vô tình chặn luôn mọi request thật
* Vì luật vẫn phải chạy trên mọi request, và nó ngốn hết CPU
- Vì chế độ chạy thử ghi quá nhiều log làm đầy đĩa máy
- Vì kẻ tấn công lợi dụng đúng lúc luật chưa chặn gì
why: Chạy thử chỉ bỏ qua **hành động chặn**. Biểu thức chính quy trong luật vẫn chạy trên từng request. Nó **backtrack**, tức là thử đi thử lại vô số cách khớp, tới khi CPU cạn.
:::

Trước khi đọc tiếp, hãy đóng vai người trực đêm.

:::sim incident-timeline
Giữ "Sự cố 1", bấm "Xem log (4′)" rồi "Rollback bản mới (3′)". Ghi lại "Chặn đà sau". Bấm "Làm lại", thử "Restart API (2′)" và so.
:::

Mô phỏng này là sự cố của app đặt sân, không phải của Cloudflare. Nó chưa mô tả phát hành theo tầng. Phần đó ở dưới.

# hieu

## Đọc một postmortem để lấy gì

Cách viết postmortem không đổ lỗi đã học ở bài ứng phó sự cố. Bài này học cách **đọc** bản của người khác. Đọc với bốn câu hỏi:

- **Mồi nổ** là gì? Thay đổi cụ thể làm sự cố bắt đầu.
- **Điều kiện** nào làm nó lan rộng? Thường có nhiều hơn một.
- **Gỡ** bằng cách nào, và cái gì làm việc gỡ chậm?
- Họ sẽ đổi gì, và app của mình có lỗ hổng cùng loại không?

## Sự cố 2019: regex, và một quy trình không chia tầng

Thời gian theo bài của Cloudflare, giờ UTC (2019):

| Giờ | Chuyện xảy ra |
|---|---|
| 13:42 | Luật mới được tự động đẩy ra |
| 13:45 | Cảnh báo đầu tiên gọi người trực |
| 14:07 | Tắt toàn cục bộ WAF |
| 14:09 | Lưu lượng và CPU về mức thường |
| 14:52 | Bật lại WAF sau khi sửa và kiểm tra |

Từ 13:42 tới 14:09 là 27 phút. Biểu thức chính quy là mồi nổ. Postmortem liệt kê nhiều điều kiện đi kèm, trong đó:

- Một lớp bảo vệ CPU bị xóa nhầm trong đợt refactor vài tuần trước.
- Bộ test không đo CPU, nên luật vẫn qua CI.
- Quy trình cho phép đẩy luật ra toàn cầu một lần, không chia tầng. Kho cấu hình của họ truyền thay đổi đi trong vài giây.
- Kế hoạch quay lui cần build bộ WAF hai lần, nên quá chậm.
- Công cụ nội bộ cũng đi qua Cloudflare, nên người trực khó đăng nhập để tắt.

Phần mềm thường của họ đi qua nhiều tầng: nhân viên dùng trước, rồi một phần nhỏ khách, rồi mới tới tất cả. Luật WAF được **cố ý** bỏ qua các tầng đó, để chặn lỗ hổng mới thật nhanh. Đây là đánh đổi: tốc độ phản ứng lấy bán kính thiệt hại.

Sau sự cố, họ hứa đưa luật qua các tầng như phần mềm, vẫn giữ đường đẩy khẩn cấp khi đang bị tấn công. Họ cũng chuyển sang engine regex có bảo đảm thời gian chạy. Gói `regexp` của Go cũng hứa chạy tuyến tính theo độ dài đầu vào.

## Sự cố 2025: file cấu hình phình to

Ngày 18 tháng 11 năm 2025, một thay đổi quyền trong database ClickHouse được đưa ra lúc 11:05. Sau đó, một câu query quên lọc theo tên database trả về dòng trùng. Câu query đó sinh ra **feature file**, danh sách đầu vào cho mô hình chấm điểm bot.

File được sinh lại mỗi 5 phút và đẩy tới mọi máy. Bộ đọc trên máy đặt trần 200 feature để cấp phát bộ nhớ trước, trong khi bình thường dùng khoảng 60. File vượt trần, code Rust gọi `unwrap()` trên lỗi và **panic**. Request qua đó nhận lỗi 5xx.

Hai chi tiết đáng nhớ:

- Database được cập nhật dần, nên file lúc tốt lúc xấu. Hệ thống tự hồi rồi lại hỏng, và đội nghi là bị DDoS.
- Đến 14:30 lưu lượng chính về gần bình thường, sau khi họ chặn file xấu và chèn lại bản tốt. Mọi thứ bình thường lúc 17:06.

Trần kích thước là đúng. Lỗi là **cách phản ứng khi chạm trần**: sập tiến trình thay vì giữ bản cũ và báo động. Trong việc cần làm, họ ghi: coi file cấu hình nội bộ như dữ liệu người dùng gửi vào, và thêm nhiều **kill switch**, tức công tắc tắt một tính năng.

## Thử phát hành từng phần

Rolling update của Kubernetes thay pod từng ít một. Đó là một dạng phát hành theo tầng.

:::sim rolling-update
Bật "Bản v2 bị hỏng", bấm "Chạy" và xem rollout kẹt. Bấm "Đặt lại", tắt "Có readiness probe" rồi chạy lại. So "Tổng lỗi".
:::

Mô hình này chỉ chặn được pod không khởi động nổi. Nó không xét tỷ lệ lỗi, và không chia tầng cho **cấu hình**. File đẩy thẳng qua kho key-value không đi qua rollout nào.

## Bốn hàng rào rút ra

| Hàng rào | Chặn điều gì | Cái giá |
|---|---|---|
| Phát hành theo tầng | Lỗi chỉ chạm một phần nhỏ người dùng | Thay đổi tới tay mọi người chậm hơn |
| Kill switch | Tắt một tính năng mà không cần build lại | Phải diễn tập, và công tắc không được phụ thuộc thứ đang hỏng |
| Cấu hình là code | Có review, test và quay lui | Thêm việc cho mỗi thay đổi |
| Giới hạn đầu vào | File bất thường bị từ chối sớm | Phải chọn trần và theo dõi khi gần chạm |

"Cấu hình là code" nghĩa là file dữ liệu cũng đổi được hành vi hệ thống. Vậy nó cần cùng các bước kiểm tra như code.

Một tầng chỉ nói được gì khi có đủ mẫu. Ví dụ app đặt sân nhận 50 request mỗi phút. Tầng 1% chỉ có 0,5 request mỗi phút. Không thấy lỗi ở đó không chứng minh được gì.

:::key
Sự cố lớn hiếm khi do một lỗi đơn lẻ. Một thay đổi sai gặp đường phát hành **quá nhanh**, đầu vào **không kiểm tra** và đường gỡ **quá chậm**.
:::

# lam-theo

## Một tính năng mới, mở dần và tắt được

App đặt sân thay cách tính giá giờ cao điểm. Bạn mở cho vài phần trăm người dùng, và phải tắt được ngay.

:::walk go rollout.go
type Flag struct {
	percent atomic.Int32 // 0 là tắt hẳn
}

func (f *Flag) Set(p int) { f.percent.Store(int32(p)) }

func (f *Flag) On(userID string) bool {
	h := fnv.New32a()
	h.Write([]byte("gia-moi:" + userID))
	return int32(h.Sum32()%100) < f.percent.Load()
}

func (s *Service) Price(u string, b Booking) (price int) {
	if !s.newPrice.On(u) {
		return oldPrice(b)
	}
	defer func() {
		if r := recover(); r != nil {
			log.Printf("giá mới panic: %v", r)
			price = oldPrice(b)
		}
	}()
	return newPrice(b)
}
---
1-5 | Tỷ lệ là một số đọc ghi an toàn giữa nhiều goroutine. Đặt 0 là kill switch.
7-11 | Băm mã người dùng kèm tên tính năng. Cùng một người luôn thấy cùng một giá, và tăng tỷ lệ chỉ **thêm** người.
13-16 | Ngoài nhóm thử thì đi đường cũ, không chạm code mới.
17-22 | Đường mới có panic thì ghi log và quay về giá cũ. Đây là phản ứng khác với `unwrap()` rồi sập.
23 | Chỉ nhóm thử chạy code mới.
:::

`Set` phải được gọi từ một nguồn đổi được lúc đang chạy, và mọi bản của app phải đọc cùng nguồn đó. Một biến môi trường chỉ đọc lúc khởi động thì không phải công tắc tức thì.

:::parsons go
prompt: Xếp các bước nạp cấu hình mới mà không bao giờ để bản xấu thay bản tốt.
data, err := io.ReadAll(io.LimitReader(r, maxBytes+1))
if err != nil { return err }
if len(data) > maxBytes { return ErrTooBig }
cfg, err := parse(data)
if err != nil { return err }
if len(cfg.Rules) > maxRules { return ErrTooMany }
current.Store(cfg)
:::

:::monsport apps/api/src/main.ts
MONSPORT kiểm tra cấu hình **ngay lúc khởi động**, trước khi mở cổng nhận request:

```ts
assertSessionSecret();
assertOtpConfig();
assertGoogleConfig();
if (process.env.MIGRATE_ON_START) await migrateIfNeeded();
```

Cấu hình sai thì tiến trình ném lỗi và không chạy. Đây là chỗ sập **đúng**: chưa có bản tốt nào đang phục vụ bên trong tiến trình này. Cấu hình nạp lại lúc đang chạy thì ngược lại: giữ bản cũ.
:::

:::pitfall Test chỉ kiểm tra đúng sai
Luật của Cloudflare qua hết test chức năng. Với code chạy trên mọi request, hãy đo cả thời gian và bộ nhớ, với đầu vào dài và xấu.
:::

:::pitfall Coi "không có dữ liệu" là khỏe
`0 lỗi / 0 request` không phải 0% lỗi. Cổng phát hành phải dừng khi chưa đủ mẫu, chứ không đi tiếp.
:::

## Khi nào đừng làm theo

- Một app nhỏ, ít traffic, không cần năm tầng phát hành. Một bản thử nội bộ, rồi toàn bộ, kèm lệnh rollback đã diễn tập là đủ.
- Bản vá lỗ hổng đang bị khai thác có thể phải đi đường nhanh. Hãy viết trước ai được phép chọn đường đó.
- Đừng thêm kill switch cho mọi hàm. Mỗi công tắc là một nhánh code phải test, và công tắc cũ phải được xóa.
- Đừng chép danh sách việc cần làm của họ. Hỏi bốn câu ở trên cho hệ của mình.

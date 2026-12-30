# doan

## "Xóa tài khoản của tôi"

Đây là app đặt sân **giả định**. Khách nhắn: "Xóa hết dữ liệu của tôi." Bạn chạy `DELETE` trên bảng khách hàng và trả lời "xong rồi".

Một tuần sau, database hỏng và bạn khôi phục từ backup đêm trước ngày xóa. Khách lại nhận tin khuyến mãi, gửi từ chính app đã hứa xóa (ngày và số là ví dụ).

:::predict
q: Cách nào giữ được lời hứa xóa sau khi khôi phục backup?
- Mở từng file backup cũ ra và sửa tay để bỏ khách đó
- Tắt backup cho các bảng có dữ liệu cá nhân
* Ghi sổ yêu cầu xóa và áp lại sổ sau mỗi lần khôi phục
- Chỉ đánh dấu `deleted` để còn dễ khôi phục
why: Backup khó sửa. Sổ xóa (chỉ giữ id và thời điểm) được áp lại, còn backup thì tự hết hạn.
:::

:::sim threat-dfd
Bấm "Database" và tìm thẻ nói về bản backup bị lấy mất. Bật "Mã hóa dữ liệu lưu và backup" rồi xem điểm rủi ro đổi thế nào. Điểm trong sim là thang ví dụ.
:::

# hieu

## Trước khi đọc

Phần luật dưới đây đọc từ Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP, cả hai hiệu lực từ 1/1/2026. Kiểm ngày **25/12/2026**. Nghị định 392/2026/NĐ-CP (hiệu lực 15/11/2026) đã sửa một số điều của Nghị định 356, chủ yếu về hồ sơ và thủ tục. Đây **không phải tư vấn pháp lý**. Việc thật thì đọc văn bản gốc và hỏi người có chuyên môn.

## Thế nào là dữ liệu cá nhân

Điều 2 của Luật: thông tin xác định hoặc giúp xác định một con người cụ thể. Dữ liệu **đã khử nhận dạng** (không còn xác định được ai) thì không còn là dữ liệu cá nhân. Dữ liệu **đã mã hóa** thì vẫn là (Điều 12).

Điều 3 và 4 của Nghị định chia hai loại. **Cơ bản**: tên, số điện thoại, địa chỉ, ảnh. **Nhạy cảm**: sức khỏe, sinh trắc học, vị trí lấy qua dịch vụ định vị, thông tin thẻ ngân hàng, dữ liệu theo dõi hành vi. Loại nhạy cảm cần phân quyền truy cập và biện pháp bảo mật riêng.

## Kiểm kê và thu tối thiểu

Lập một bảng, mỗi dòng một trường:

| Trường | Để làm gì | Giữ bao lâu | Ai đọc | Đi đâu |
|---|---|---|---|---|
| số điện thoại | liên hệ về đơn | còn tài khoản | chủ sân | nhà cung cấp SMS |
| ngày sinh | (không rõ) | | | |

Dòng không trả lời được "để làm gì" thì **đừng thu**. Điều 3 đòi thu đúng phạm vi và mục đích, giữ trong thời gian phù hợp. Nhớ cả log, file xuất, bảng phân tích và bên thứ ba.

## Đồng ý

Theo Điều 9, đồng ý phải tự nguyện và biết rõ: loại dữ liệu, mục đích, ai xử lý, quyền của mình. Đồng ý **theo từng mục đích**. Không được bắt đồng ý mục đích khác mới cho dùng dịch vụ. **Im lặng không phải đồng ý**.

Vì vậy bảng đồng ý nên lưu: ai, mục đích nào, phiên bản văn bản, lúc nào, rút lúc nào. Điều 19 liệt kê các trường hợp không cần đồng ý, ví dụ thực hiện thỏa thuận với chính người đó.

## Quyền và thời hạn

Người dùng có quyền được biết, rút đồng ý, xem, sửa, yêu cầu xóa (Điều 4). Điều 5 của Nghị định: phản hồi trong **2 ngày làm việc**, rồi thực hiện:

| Yêu cầu | Thời hạn | Khi phải nhờ bên xử lý hoặc bên thứ ba |
|---|---|---|
| rút đồng ý, hạn chế, phản đối | 15 ngày | 20 ngày |
| xem, sửa, cung cấp | 10 ngày | 15 ngày |
| xóa | 20 ngày | 30 ngày |

Được gia hạn một lần trong một số trường hợp, và phải nói lý do. Có trường hợp không xóa (Điều 14 và 19). Khi vì lý do chính đáng không xóa được, phải báo cho người yêu cầu.

## Xóa trong hệ thống có backup và event

Một dòng dữ liệu thường có nhiều bản: database, cache, file, log, kho phân tích, backup, hệ thống nhận event. Cách làm thường dùng (kinh nghiệm kỹ thuật, không phải chữ của luật):

1. Xóa hoặc khử nhận dạng trong database chính, trong một transaction.
2. Cùng transaction, ghi **sổ xóa** và một event `customer.erased` vào outbox.
3. Nơi nhận event tự xóa bản của mình, chạy lại nhiều lần vẫn đúng.
4. Backup để tự hết hạn. Sau khi khôi phục thì **áp lại sổ xóa** trước khi mở cho người dùng.

Đơn đặt sân còn cần cho sổ sách thì giữ số tiền, bỏ tên và số điện thoại. Giữ gì và bao lâu là câu hỏi cho kế toán và pháp lý.

**Pseudonymisation** (giả danh) là thay định danh bằng mã, ví dụ HMAC của số điện thoại. Còn giữ khóa thì còn nối lại được, nên đừng coi đó là khử nhận dạng.

:::scene crypto-keys {"mode": "privacy", "erasureMethod": "erasure-log", "restoreBackup": true}
Đổi giữa "Chỉ đánh dấu ẩn" và "Xóa + sổ xóa tách riêng" khi khôi phục backup đêm qua, rồi bấm Chạy xem khách đã xóa có sống lại không.
:::

## Log truy cập và khi bị lộ

Ghi ai đã xem hay xuất dữ liệu khách nào, không chép chính dữ liệu vào log.

Điều 23 của Luật áp cho vi phạm có thể hại tính mạng, sức khỏe, danh dự, tài sản của người có dữ liệu, hoặc hại an ninh, trật tự. Khi đó phải báo cơ quan chuyên trách **chậm nhất 72 giờ** từ khi phát hiện. Lộ dữ liệu vị trí hoặc sinh trắc còn phải báo người bị ảnh hưởng (Điều 29 Nghị định).

Đặt server hay cloud ở nước ngoài có thể là **chuyển dữ liệu xuyên biên giới** (Điều 20), kèm hồ sơ đánh giá tác động. Điều 21 còn có hồ sơ đánh giá tác động xử lý. Doanh nghiệp nhỏ có ngoại lệ, có điều kiện (Điều 38). Nghị định 330/2026/NĐ-CP quy định mức xử phạt.

:::key
Trường không thu thì không lộ và không phải xóa. Trường đã thu phải có mục đích, thời hạn và đường xóa đi tới mọi bản sao.
:::

# lam-theo

## Dịch vụ nhận event xóa

:::walk go erase.go
type Store struct {
	Profiles map[int]Profile
	Erased   map[int]time.Time
}

func (s *Store) OnErased(id int, at time.Time) {
	delete(s.Profiles, id)
	if _, done := s.Erased[id]; !done {
		s.Erased[id] = at
	}
}

func (s *Store) OnProfile(id int, p Profile) {
	if _, gone := s.Erased[id]; gone {
		return
	}
	s.Profiles[id] = p
}
---
6-11 | Nhận event hai lần cũng ra cùng kết quả, và giữ thời điểm đầu tiên.
13-18 | Event cập nhật đến **muộn** không được làm người đã xóa sống lại.
:::

:::parsons bash
prompt: Xếp quy trình khôi phục database từ backup mà không làm sống lại người đã xóa.
lấy sổ xóa mới nhất từ nơi lưu riêng
dựng database tạm từ file backup, chưa cho người dùng vào
áp lại mọi yêu cầu xóa trong sổ
kiểm một vài id đã xóa không còn dữ liệu
chuyển traffic sang database vừa khôi phục
:::

:::monsport apps/api/prisma/schema.prisma
MONSPORT lưu lúc đồng ý và phiên bản văn bản đã đồng ý:

```prisma
consentAt       DateTime? @db.Timestamptz(3)
/// Brief F-044: LEGAL_DOCS_VERSION of the documents the user agreed to at consentAt. Null: agreed to no versioned document.
consentVersion  String?   @db.VarChar(20)
```

Trong cùng file, ghi chú của `PushSubscription` coi đăng ký push là dữ liệu cá nhân của thiết bị. `push.service.ts` xóa dòng đó khi nhà cung cấp push trả `404` hoặc `410`. Dữ liệu hết dùng thì có đường tự xóa.
:::

:::pitfall Coi cờ deleted là đã xóa
`deleted_at` chỉ ẩn dòng. Tên và số vẫn còn nguyên. Ghi đè hoặc xóa hẳn các cột định danh.
:::

:::pitfall Gom một ô "đồng ý tất cả"
Một ô tích cho cả đặt sân lẫn quảng cáo không đồng ý theo từng mục đích. Tách ra, và để trống sẵn.
:::

## Khi nào làm gọn

- App nhỏ, một database: sổ xóa và thời hạn backup ngắn là đủ, chưa cần event.
- Số liệu tổng không gắn được với ai thì không cần kéo theo quy trình xóa.
- Đừng tự dựng kho khóa theo từng người chỉ để "xóa bằng cách hủy khóa" khi chưa cần: mất khóa là mất dữ liệu thật.

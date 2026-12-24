# doan

## Hai con số doanh thu, không ai biết số nào đúng

Chuyện giả định, số là ví dụ. Để trang tổng quan mở nhanh, bạn thêm bảng `daily_revenue`. Mỗi lần có đơn được thanh toán, code cộng thêm vào bảng đó.

Cuối tháng, trang tổng quan ghi 48.600.000đ. File xuất từ danh sách đơn ghi 47.900.000đ. Chủ sân hỏi số nào đúng.

:::predict
q: Bạn nên tin số nào, và vì sao?
- Số trên trang tổng quan, vì nó được cập nhật ngay khi có tiền
* Số tính từ danh sách đơn, vì bảng tổng chỉ là bản dẫn xuất từ các đơn
- Số lớn hơn, vì lỗi thường là thiếu chứ không thừa
- Không số nào, cho tới khi thêm một bảng thứ ba để phân xử
why: Đơn là nơi sự việc được ghi lần đầu. `daily_revenue` được suy ra từ đơn, nên khi hai bên lệch thì bảng tổng sai. Sửa bằng cách tính lại nó, không phải sửa đơn cho khớp.
:::

Câu hỏi "cái này nằm ở đâu, và mất thì sao" không chỉ dành cho bảng. Nó dành cả cho bộ nhớ của từng máy chạy code.

:::scene cloud-datacenter
Mở tab "Thử thay đổi". Chọn "Máy ảo hay serverless", chọn "Serverless", bấm "Chạy" và xem số instance tăng giảm. Thứ gì bạn cất trong một instance sẽ đi đâu khi nó tắt?
:::

# hieu

## Đường đi của request và chỗ ở của trạng thái

Vẽ một request: trình duyệt, CDN, load balancer, API, rồi database, cache, object storage, dịch vụ ngoài. Ở mỗi ô, hỏi: **ô này đang giữ gì mà nơi khác không có?**

Một ô không giữ gì riêng gọi là **stateless** (không trạng thái). Bạn thêm, bớt, khởi động lại nó tùy ý. Trên Cloud Run, instance có thể bị tắt, và hệ thống file của nó nằm trong bộ nhớ, mất theo nó.

| Thứ cất trong process API | Khi process tắt | Chỗ đúng |
|---|---|---|
| Bộ đếm, hàng việc | Mất việc | Database, hàng đợi |
| File người dùng tải lên | Mất file | Object storage |
| Cache đọc | Chỉ chậm lại | Để được, nếu chấp nhận lệch giữa các máy |

## Gốc và bản dẫn xuất

**Nguồn sự thật** (source of truth) là nơi duy nhất được ghi trước, và được tin khi có mâu thuẫn. **Bản dẫn xuất** là thứ tính ra từ nguồn: cache, replica, bảng tổng hợp, index tìm kiếm, ảnh thu nhỏ.

Phép thử: **xóa nó đi, bạn dựng lại được y hệt không?** Được thì là bản dẫn xuất.

Cẩn thận với dữ liệu trông như tính được. Giá ghi trên đơn không tính lại được từ bảng giá sân, vì giá sân đổi theo thời gian. Nó là **dữ liệu gốc**: ảnh chụp tại lúc đặt.

Mỗi bản dẫn xuất cần ghi ra ba điều:

1. Nguồn của nó.
2. Được cũ tối đa bao lâu. "Trang tổng quan trễ tối đa 15 phút" là một lời hứa đo được.
3. Lệnh dựng lại nó.

Lệnh dựng lại nên **idempotent**: xóa phần của một ngày rồi tính lại từ nguồn. Chạy một hay ba lần đều ra cùng kết quả. Cộng dồn từng sự kiện thì không có tính đó: một sự kiện tới hai lần là số sai mãi.

Quyết định quan trọng đọc từ nguồn. Đặt sân không được dựa vào một bản sao có thể cũ, như bài cache và replication đã nói.

## Bảng khổng lồ: partition trước, shard sau

Giả sử bảng nhật ký sự kiện thêm 2 triệu dòng mỗi ngày, và bạn chỉ giữ 6 tháng.

**Partition** là chia một bảng thành nhiều bảng con trong **cùng một database**, ví dụ mỗi tháng một bảng. Query vẫn viết vào bảng cha. Hai lợi ích chính:

- Query có điều kiện ngày chỉ đọc các partition liên quan.
- Bỏ dữ liệu cũ bằng `DROP TABLE` một partition, thay vì `DELETE` khoảng 60 triệu dòng rồi chờ vacuum dọn. Đổi lại, nó khóa bảng cha trong chốc lát.

Cái giá trên PostgreSQL:

- Khóa chính và `UNIQUE` phải chứa cột chia.
- Ràng buộc loại trừ cũng phải chứa cột chia và so nó bằng phép bằng. Vì thế chia bảng đơn đặt sân theo thời gian làm mất ràng buộc chống đặt trùng toàn bảng.
- Không có partition cho tháng mới thì `INSERT` lỗi. Phải tạo trước theo lịch.
- Query không lọc theo ngày phải ghé mọi partition.

SQLite không có partition.

**Sharding** (bài trước) chia dữ liệu sang **nhiều máy**. Nó tăng được sức ghi, còn partition thì không thêm máy nào. Thử index, partition, dọn dữ liệu cũ trước.

## File: ra khỏi database

Ảnh 3 MB cất trong database làm mỗi bản backup phình ra, và mỗi lượt xem đi qua API lẫn database.

**Object storage** (S3, Cloud Storage) giữ file theo khóa. Database chỉ giữ khóa, chủ sở hữu, kích thước, trạng thái. **CDN** giữ bản sao gần người xem. Tỷ lệ byte được CDN trả thay (byte hit ratio) quyết định bạn đỡ được bao nhiêu: 90% của 500 GB là 450 GB không chạm tới kho gốc.

File cũng không cần đi qua API khi tải lên:

1. Client xin phép. API kiểm tra quyền, **tự đặt khóa**, rồi trả **link ký sẵn** (signed URL) có hạn ngắn.
2. Client tải thẳng lên kho.
3. API xác nhận file đã tới, đúng loại, đúng cỡ, rồi mới ghi `ready`.

Chữ ký là HMAC hoặc chữ ký số trên những gì được phép. Sửa một ký tự là sai chữ ký. Link ký sẵn dùng được **nhiều lần** tới khi hết hạn, nên hạn phải ngắn. Trên S3, giới hạn khoảng dung lượng nằm trong chính sách POST (`content-length-range`).

Thay ảnh thì dùng **khóa mới**. Ghi đè khóa cũ khiến CDN còn phát ảnh cũ. File đã tải mà không bao giờ được xác nhận là file mồ côi, cần job dọn.

## Một thiết kế nhỏ trọn vẹn: link đặt sân ngắn

Yêu cầu: chủ sân in `/s/k7Qm2x` lên tờ rơi, khách bấm là tới trang đặt. Đọc nhiều gấp hàng trăm lần ghi. Link sai đích tệ hơn link chậm.

- Nguồn sự thật: bảng `link(code PRIMARY KEY, target)`.
- Mã ngẫu nhiên, không đếm tăng, để không ai đoán được link khác. Trùng thì `PRIMARY KEY` từ chối, sinh mã mới.
- Đọc qua cache-aside. Cache mất thì chỉ chậm.
- Trả `302`, không phải `301`: trình duyệt có thể nhớ `301` và bạn không đổi đích được nữa.
- Đếm lượt bấm ghi bất đồng bộ, được phép trễ.

Không cần shard: vài triệu dòng ngắn nằm gọn trên một máy.

:::key
Với mỗi dữ liệu, trả lời: gốc hay dẫn xuất, được cũ bao lâu, mất thì dựng lại bằng gì. Process tính toán không giữ thứ gì chỉ nó có.
:::

# lam-theo

## Tạo link ngắn chịu được trùng mã

:::walk go link.go
func (s *Service) Shorten(ctx context.Context, target string) (string, error) {
	for range 5 {
		b := make([]byte, 6)
		rand.Read(b) // crypto/rand
		for i := range b {
			b[i] = alphabet[int(b[i])%len(alphabet)]
		}
		code := string(b)
		res, err := s.db.ExecContext(ctx, `INSERT INTO link (code, target)
			VALUES ($1, $2) ON CONFLICT (code) DO NOTHING`, code, target)
		if err != nil {
			return "", err
		}
		if n, err := res.RowsAffected(); err != nil {
			return "", err
		} else if n == 1 {
			return code, nil
		}
	}
	return "", errors.New("trùng mã 5 lần liền")
}
---
2 | Thử lại có giới hạn. Năm lần trùng liền nghĩa là có gì đó hỏng.
3-8 | Sáu ký tự ngẫu nhiên từ `crypto/rand`. Phép chia lấy dư làm lệch nhẹ xác suất, ở đây chấp nhận được.
9-10 | Database phân xử trùng mã. Đừng `SELECT` rồi mới `INSERT`.
16-17 | Chỉ trả mã khi chính câu này đã chèn được.
:::

:::parsons go
prompt: Xếp các bước tải ảnh sân lên mà file không đi qua API.
client xin tải ảnh, gửi loại và kích thước
API kiểm tra client là chủ sân
API sinh khóa mới và ghi dòng ảnh ở trạng thái pending
API ký khóa, loại, cỡ, hạn rồi trả link
client tải file thẳng lên object storage
API kiểm tra file trong kho đúng loại và cỡ
đổi dòng ảnh sang ready và hiển thị qua CDN
:::

:::monsport apps/api/src/modules/finance/finance.service.ts
Trang doanh thu của MONSPORT không có bảng tổng hợp. `getDashboard` đọc đơn bằng `booking.findMany` ở mỗi lần gọi, rồi cộng `priceTotal` của đơn đã xác nhận và đã thu tiền:

```ts
const revenue = confirmedBookings
  // ...
  .reduce((sum, b) => sum + b.priceTotal, 0);
```

Không có bản dẫn xuất thì không có gì để lệch. `priceTotal` được tính lúc đặt và lưu trên đơn, nên đổi giá sân không viết lại doanh thu cũ. Chỉ thêm bảng tổng hợp khi đo được câu đọc này quá chậm.
:::

:::pitfall Sửa bảng tổng bằng tay
Vá số trên `daily_revenue` cho khớp che mất bug. Lần dựng lại sau sẽ xóa bản vá. Sửa nguồn hoặc sửa phép tính.
:::

:::pitfall Tin tên file và loại do client gửi
Để client chọn khóa thì họ ghi đè được ảnh người khác. API tự sinh khóa, và kiểm tra lại file đã tới.
:::

## Khi nào không cần

- Query trực tiếp trên nguồn còn nhanh: đừng tạo bản dẫn xuất.
- Bảng vài chục triệu dòng, có index hợp, không cần bỏ dữ liệu theo đợt: chưa cần partition.
- Vài ảnh nội bộ, vài KB: cất đâu cũng được, miễn có backup.
- App một máy, ít người: chưa cần CDN.

# doan

## 14:03, một câu DELETE thiếu WHERE

Chuyện giả định, số là ví dụ. Bạn định xóa các đơn thử của hôm qua. Lúc 14:03, bạn chạy `DELETE FROM booking;` trên production, thiếu mệnh đề `WHERE`.

Hệ thống có một replica để đọc và một bản dump chạy lúc 02:00 mỗi đêm.

:::predict
q: Bạn lấy lại đơn bằng cách nào, và mất gì?
- Chuyển sang replica, không mất gì
* Khôi phục bản dump 02:00, mất mọi đơn tạo từ 02:00 tới 14:03
- Khởi động lại database, transaction sẽ tự hoàn lại
- Đọc lại từ cache của ứng dụng là đủ
why: Replica chép **mọi** thay đổi, kể cả câu xóa, thường chỉ sau chưa tới một giây. Lệnh đã commit thì khởi động lại không hoàn lại. Chỉ có bản chụp của quá khứ mới giúp, và bản dump thì cách đó 12 tiếng.
:::

:::sim replication-lag
Đặt "Kiểu commit" là "Async", kéo "Lag replica 1 (ví dụ)" và lag replica 2 lên 3000ms. Bấm "Ghi" rồi "Primary chết" ngay. Sim chỉ cho thấy độ trễ, không mô phỏng lệnh xóa hay backup.
:::

# hieu

## Hai con số phải chốt trước

- **RPO** (Recovery Point Objective): chấp nhận mất tối đa bao nhiêu dữ liệu, tính bằng thời gian.
- **RTO** (Recovery Time Objective): chấp nhận ngừng phục vụ tối đa bao lâu.

Dump mỗi đêm cho RPO xấu nhất gần 24 giờ. Muốn RPO 5 phút thì phải lưu thay đổi liên tục. RTO thì phụ thuộc kích thước dữ liệu và việc bạn đã tập hay chưa.

Đây là quyết định nghiệp vụ. Hãy hỏi chủ sân: "Mất đơn đặt trong một giờ thì anh xử lý được không?".

## Logical và physical

| | Logical (`pg_dump`) | Physical (`pg_basebackup`) |
|---|---|---|
| Là gì | Câu lệnh và dữ liệu để tạo lại | Bản sao file của cả cụm database |
| Khôi phục | Chạy lại, dựng lại index | Đặt file vào chỗ rồi replay |
| Được | Lấy một bảng, chuyển phiên bản lớn | Nhanh hơn với dữ liệu lớn, làm nền cho PITR |
| Mất | Chậm khi lớn | Phải cùng phiên bản lớn |

`pg_dump` cho một ảnh **nhất quán** tại lúc bắt đầu, và không chặn đọc ghi bình thường. Nó chỉ dump **một** database. Role và quyền toàn cụm lấy bằng `pg_dumpall`.

## WAL và khôi phục về một thời điểm

Trước khi sửa file dữ liệu, PostgreSQL ghi thay đổi vào **WAL** (write-ahead log). Lưu lại mọi file WAL gọi là **WAL archiving**.

**PITR** (point-in-time recovery) làm hai bước:

1. Dựng lại một **base backup** đã **xong** trước mốc muốn về.
2. Replay WAL từ lúc bản đó bắt đầu, dừng đúng mốc.

Ba điều hay bị quên. Chuỗi WAL phải **liền mạch**: thiếu một file là dừng ở đó. Không thể dừng ở một thời điểm nằm trong lúc base backup đang chạy. File WAL chỉ được lưu khi đầy, nên hệ ít ghi cần `archive_timeout` để RPO không kéo dài.

Với sự cố trên, bạn khôi phục về 14:02:59 ra một **instance mới**. Đừng đè lên instance đang chạy: bạn còn cần những đơn tạo sau 14:03 ở đó. Cloud SQL cũng luôn tạo instance mới khi PITR.

Phần còn lại là việc tay: chép những đơn bị xóa sang production, và đối soát.

## Replica không phải backup

Replica chống **máy hỏng**. Backup chống **dữ liệu sai**: xóa nhầm, bug ghi đè, mã độc. Replica trễ cố ý vài giờ giúp được một phần, nhưng quên nhìn là hết giờ.

:::scene disk-storage
Đưa vài đơn xuống ổ, sao lưu, thêm một đơn, rồi DELETE nhầm và khôi phục.
:::

## 3-2-1, mã hóa và ransomware

Quy tắc **3-2-1**: 3 bản dữ liệu, trên 2 loại phương tiện, 1 bản ở nơi khác.

Ransomware thường tìm và xóa backup trước. Cần ít nhất một bản mà kẻ chiếm được tài khoản production **không xóa được**: offline, hoặc kho ghi một lần (WORM) như S3 Object Lock. Tài khoản ghi backup không cần quyền xóa.

Backup chứa toàn bộ dữ liệu khách. Mã hóa nó, giới hạn người đọc, và cất khóa **ngoài** nơi chứa backup. Mất khóa là mất backup, nên khóa cũng phải có bản dự phòng.

Nhớ liệt kê thứ nằm ngoài database: file trên object storage, secret, cấu hình hạ tầng.

## Diễn tập khôi phục

Job backup báo "thành công" chỉ nói rằng có một file được ghi. Muốn biết dùng được, phải **khôi phục thử**:

1. Dựng ra một nơi cách ly, không nối email, thanh toán hay thông báo thật.
2. Chạy câu kiểm tra: số dòng, đơn mới nhất, ràng buộc và extension.
3. Đo thời gian từ lúc bắt đầu tới lúc app đọc được. Đó là RTO thật.
4. Ghi lại các bước bị vướng, sửa tài liệu, xóa bản thử.

:::key
Backup chưa khôi phục thử thì chỉ là **hy vọng**. RPO đo ở lúc ghi backup, RTO đo ở lúc khôi phục.
:::

# lam-theo

## Kiểm tra một bản vừa khôi phục

:::walk go drill.go
func Check(ctx context.Context, db *sql.DB, takenAt time.Time, rpo time.Duration) error {
	var newest sql.NullTime
	const q = `SELECT max(created_at) FROM booking WHERE created_at <= $1`
	if err := db.QueryRowContext(ctx, q, takenAt).Scan(&newest); err != nil {
		return fmt.Errorf("đọc bản khôi phục: %w", err)
	}
	if !newest.Valid {
		return errors.New("bảng booking trống")
	}
	if lag := takenAt.Sub(newest.Time); lag > rpo {
		return fmt.Errorf("đơn mới nhất cũ hơn mốc %s, vượt RPO %s", lag, rpo)
	}
	return nil
}
---
1 | `takenAt` là mốc bạn yêu cầu khôi phục về.
4-6 | Query chạy được đã chứng minh bảng và kết nối còn sống.
7-9 | Bảng trống vẫn là một lần restore "thành công" về mặt kỹ thuật. Phải bắt riêng.
10-12 | Đơn mới nhất quá cũ nghĩa là thiếu WAL hoặc lấy nhầm bản.
:::

Câu này giả định có đơn đều đặn. Ban đêm vắng khách thì so với một dòng "nhịp tim" do job ghi mỗi phút.

## Thứ tự khi sự cố xảy ra

:::parsons go
prompt: Xếp các bước xử lý khi phát hiện dữ liệu bị xóa nhầm.
stopBadWrites()                  // chặn job và code đang xóa
t := findIncidentTime()          // tìm mốc ngay trước câu xóa trong log
clone := restoreTo(t - second)   // khôi phục ra instance MỚI
verify(clone)                    // đếm dòng, kiểm ràng buộc
copyMissingRows(clone, prod)     // chép phần bị mất, không đè đơn mới
reconcile(prod)                  // đối soát rồi mới mở lại
:::

:::monsport docs/vi/van-hanh/2026/10/2026-10-17-deploy-gcp.md
Tài liệu triển khai của MONSPORT ghi ba lớp bảo vệ cho database trên Cloud SQL:

- Sao lưu tự động hằng ngày.
- Khôi phục về một thời điểm (PITR).
- Chống xóa instance (deletion protection).

Tài liệu cũng nhắc một điều dễ quên: xóa hẳn instance thì mất cả bản sao lưu của nó. Cấu hình ghi trong tài liệu chỉ là ý định. Muốn chắc thì kiểm trên hệ đang chạy rồi diễn tập khôi phục.
:::

:::pitfall Backup nằm chung nơi với database
Cùng máy, cùng tài khoản, cùng quyền xóa. Một sự cố hay một token lộ lấy đi cả hai.
:::

:::pitfall Khôi phục thẳng đè lên production
Bạn mất luôn dữ liệu tạo sau sự cố, và mất hiện trường để điều tra. Khôi phục ra bên cạnh trước.
:::

## Khi nào làm đơn giản hơn

- Dữ liệu dựng lại được từ nguồn, như cache hay bảng tổng hợp. Cần lệnh dựng lại, không cần PITR.
- Dự án học, mất một ngày không sao. Một dump đêm cất nơi khác là đủ, nhưng vẫn thử restore một lần.
- Dùng database quản lý: bật sẵn tính năng của nhà cung cấp, rồi vẫn tự diễn tập.

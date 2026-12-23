# doan

## Chuyển xong, khách bảo đơn đã hủy sống lại

Chuyện giả định, số là ví dụ. Bạn chuyển bảng booking của một nhóm cụm sân sang database mới. Cách làm: xuất toàn bộ bảng (dump), nạp vào máy mới, rồi đổi cấu hình. Dump và nạp mất 3 giờ.

Trong 3 giờ đó app vẫn chạy. Sau khi đổi cấu hình, chủ sân báo: đơn mới đặt chiều nay biến mất, đơn đã hủy lại hiện "đã xác nhận". Không có dòng lỗi nào.

:::predict
q: Vì sao đơn mới mất và đơn đã hủy sống lại?
- Lệnh nạp bị lỗi nửa chừng mà không ai thấy
* Dump chỉ chứa ảnh tại lúc bắt đầu, mọi thay đổi sau đó không được chép
- Database mới sắp xếp dòng theo thứ tự khác
- App đọc cache cũ, chờ vài phút là tự đúng
why: Dump là một bức ảnh. Máy mới nhận đúng bức ảnh đó. Đơn tạo sau lúc chụp không có, còn đơn bị hủy sau lúc chụp vẫn mang trạng thái cũ.
:::

:::scene hash-ring
Mở tab "Thử thay đổi". Thêm một node và đếm số khóa phải chuyển. Mỗi khóa đó là dữ liệu phải chép trong lúc vẫn có người ghi.
:::

# hieu

## Vì sao "ghi đôi" không đủ

Ý đầu tiên hay gặp: cho app ghi vào cả hai database, gọi là **dual write**. Hai database không chung transaction. Ghi máy cũ xong, app chết trước khi ghi máy mới thì hai bên lệch. Hai request chạy song song còn có thể tới hai máy theo thứ tự khác nhau.

Cách đáng tin: một nguồn sự thật duy nhất (máy cũ), và một đường chép mọi thay đổi của nó sang máy mới.

## Năm bước

1. **Bắt thay đổi** trước. Gọi là **change capture**.
2. **Backfill**: chép dữ liệu cũ theo lô nhỏ, lưu vị trí đã làm.
3. **Đối soát**: chứng minh hai bên giống nhau.
4. **Cutover**: chặn ghi vài giây, rút hết hàng đợi, chuyển quyền.
5. **Giữ đường lui** một thời gian, rồi dọn.

Thứ tự 1 trước 2 là bắt buộc. Bật capture sau khi đã chép một lô thì mọi thay đổi ở giữa biến mất.

## Bắt thay đổi mà không tin số thứ tự

Cách phổ biến là **logical replication** của PostgreSQL. Nó đọc WAL và áp dụng theo đúng thứ tự của bên nguồn.

Nếu tự làm bằng trigger ghi vào bảng `change_log`, có một bẫy. Số `seq` được cấp lúc ghi, không phải lúc commit. Transaction nhận `seq = 10` có thể commit **sau** transaction nhận `seq = 11`. Worker nhớ "đã xử lý tới 11" sẽ bỏ sót 10 mãi mãi.

Cách an toàn:

- Worker lấy các dòng chưa xử lý, **không** dùng mốc `seq` lớn nhất. Xử lý xong mới xóa.
- Dòng thay đổi chỉ cần nói "booking 42 vừa đổi". Worker đọc lại bản hiện tại ở nguồn rồi ghi sang đích.

## Version và bia mộ

Backfill và worker chạy cùng lúc, nên một lô cũ có thể tới đích **sau** bản mới. Mỗi dòng cần một cột **version**, tăng một mỗi lần sửa. Đích chỉ nhận bản có version lớn hơn bản đang giữ.

Còn xóa thì sao? Lô backfill đọc booking 42, sau đó người dùng xóa nó. Worker xóa ở đích. Lô cũ tới sau và chèn lại, vì đích không còn gì để so. Đơn đã xóa sống lại.

Cách sửa: đích không xóa hẳn mà để lại **tombstone** (bia mộ): một dòng đánh dấu "đã xóa ở version 7". Bản cũ hơn gặp bia mộ thì bị từ chối. Dọn bia mộ sau khi backfill đã xong.

:::key
Đích chỉ nhận bản **mới hơn**, và phải nhớ cả việc đã xóa. Nếu không, chạy lại hay chạy trễ sẽ viết đè quá khứ lên hiện tại.
:::

## Đối soát

So số dòng là chưa đủ: hai bảng cùng 1 triệu dòng vẫn khác nội dung. Chia theo khoảng id, tính checksum mỗi khoảng, khoảng nào lệch thì so từng dòng.

Hai bên phải được so **tại cùng một vị trí dữ liệu**. So nguồn đang chạy với đích đang trễ sẽ báo lệch giả. Hãy so sau khi đã chặn ghi, hoặc kiểm tra lại các dòng lệch vài giây sau.

## Cutover có epoch

Danh bạ ghi mỗi bucket thuộc database nào, kèm **epoch**: số tăng mỗi lần đổi chủ. Mỗi lệnh ghi mang theo epoch mà app đang biết. **Database** kiểm tra epoch trong cùng transaction với lệnh ghi.

1. Đánh dấu bucket ở máy cũ là "đang chuyển". Việc này phải đợi các transaction ghi dở xong. Ví dụ, lệnh ghi giữ `FOR SHARE` trên dòng sở hữu, cutover lấy `FOR UPDATE`.
2. Rút hết hàng đợi thay đổi.
3. Đối soát lần cuối.
4. Mở quyền ở máy mới với `epoch + 1`, rồi sửa danh bạ.

Instance còn cache danh bạ cũ sẽ ghi vào máy cũ với epoch cũ. Máy cũ trả lỗi "đã chuyển". App đọc lại danh bạ và thử lại một lần. Chỉ thông báo cho các instance là không đủ: request đang chạy dở vẫn đi theo đường cũ.

Nhớ liệt kê mọi đường ghi: job đêm, script admin, callback thanh toán. Đường nào không mang epoch là một lỗ.

## Đường lui

Trong vài ngày đầu, chép ngược thay đổi từ máy mới về máy cũ. Lỗi nặng thì cắt ngược lại, cũng bằng epoch mới. Không có đường chép ngược thì sau khi máy mới nhận đơn, quay lại nghĩa là mất đơn.

## Expand và contract: cùng ý đó cho schema

Đổi `price` kiểu số nguyên sang hai cột, hoặc đổi tên cột, cũng không làm một bước.

1. **Expand**: thêm cột mới, cho phép `NULL`. Code cũ vẫn chạy.
2. Code mới ghi cả hai cột trong **cùng một transaction**.
3. Backfill dòng cũ theo lô.
4. Chuyển đọc sang cột mới.
5. **Contract**: ngừng ghi cột cũ, rồi xóa ở lần phát hành sau.

Ghi đôi ở đây an toàn vì cả hai cột nằm trong một database.

# lam-theo

## Áp dụng một bản sao một cách an toàn

:::walk go copy.go
func Copy(dst *Shard, r Row) {
	if v, gone := dst.Gone[r.ID]; gone && r.Version <= v {
		return
	}
	if old, ok := dst.Rows[r.ID]; ok && r.Version <= old.Version {
		return
	}
	dst.Rows[r.ID] = r
}
---
2-4 | Dòng đã xóa ở đích. Bản không mới hơn bia mộ thì bỏ. Đây là chỗ chặn "sống lại".
5-7 | Đích đã có bản bằng hoặc mới hơn. Bỏ, nên chạy lại lô bao nhiêu lần cũng được.
8 | Chỉ bản mới hơn thật sự mới được ghi.
:::

:::parsons go
prompt: Xếp các bước cutover sao cho không mất đơn nào.
src.Open = false // chặn ghi ở nguồn
Drain(src, dst)
if !maps.Equal(src.Rows, dst.Rows) {
	src.Open = true // lui: nguồn nhận ghi lại
	return ErrMismatch
}
dst.Epoch = src.Epoch + 1
dst.Open = true // mở sau cùng
:::

:::monsport apps/api/prisma/migrations/20261112100000_f031_staff/migration.sql
Migration thêm tài khoản nhân viên được ghi rõ là "Expand only": chỉ thêm, không đổi và không xóa.

```sql
ALTER TYPE "Role" ADD VALUE 'STAFF';
ALTER TABLE "User" ADD COLUMN "staffVenueId" UUID;
CREATE INDEX "User_staffVenueId_idx" ON "User"("staffVenueId");
```

Cột mới cho phép `NULL`, nên bản app cũ vẫn chạy được trong lúc bản mới đang triển khai. Đó là nửa đầu của expand/contract.
:::

:::pitfall Merge theo khóa chính, không theo version
`INSERT ... ON CONFLICT DO UPDATE` không điều kiện sẽ cho lô backfill cũ đè lên sửa đổi mới. Thêm `WHERE target.version < EXCLUDED.version`.
:::

:::pitfall Backfill hết tốc lực
Chép hàng trăm triệu dòng làm đĩa nguồn bận và replica trễ. Điều tiết theo độ trễ p99 của nguồn, như ở bài replication.
:::

## Khi nào dump và restore là đủ

- Bảng nhỏ, có khung giờ bảo trì, chép xong trong khung đó và **chặn ghi** suốt lúc chép.
- Dữ liệu không đổi, ví dụ log cũ chỉ đọc.

Năm bước ở trên tốn công: trigger, worker, đối soát, chép ngược. Dùng khi chép lâu hơn thời gian được phép ngừng, hoặc mất một đơn là không chấp nhận được.
